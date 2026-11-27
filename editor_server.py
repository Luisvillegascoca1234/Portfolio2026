"""Local editor for the static portfolio. Run with: python editor_server.py."""

import argparse
from email import policy
from email.parser import BytesParser
from http.cookies import CookieError, SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import tempfile
from threading import Lock
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from editor_auth import AuthError, COOKIE_NAME, EditorAuth, SESSION_AGE, default_auth_path
from editor_profile import ProfileError, validate_profile
from portfolio_demos import DEMO_FILES


ROOT = Path(__file__).resolve().parent
MIB = 1024 * 1024
MAX_IMAGE = 10 * MIB
MAX_PDF = 15 * MIB
MAX_VIDEO = 100 * MIB
MAX_PROFILE_BODY = 2 * MIB
CATEGORIES = {"grafico", "web", "foto", "video"}
RESUMES = {"diseno", "docencia"}
WORK_ID = re.compile(r"/api/works/([a-f0-9]{32})")
STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/login": ("login.html", "text/html; charset=utf-8"),
    "/login.js": ("login.js", "text/javascript; charset=utf-8"),
    "/editor.css": ("editor.css", "text/css; charset=utf-8"),
    "/editor.js": ("editor.js", "text/javascript; charset=utf-8"),
    "/profile.js": ("profile.js", "text/javascript; charset=utf-8"),
}


class EditorError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def atomic_write(path, contents, *, create_only=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".editor-", delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(contents)
            stream.flush()
            os.fsync(stream.fileno())
        if create_only:
            os.link(temporary, path)
        else:
            os.replace(temporary, path)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def catalog_bytes(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def read_form(content_type, body):
    if not content_type.lower().startswith("multipart/form-data;") or any(char in content_type for char in "\r\n"):
        raise EditorError("El formulario debe enviarse como multipart/form-data.", 415)
    try:
        headers = f"Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n".encode("ascii")
        message = BytesParser(policy=policy.default).parsebytes(headers + body)
    except (ValueError, UnicodeError):
        raise EditorError("No se pudo leer el formulario.") from None

    if not message.is_multipart() or message.defects:
        raise EditorError("El formulario está incompleto o dañado.")

    fields, files = {}, {}
    seen = set()
    for part in message.iter_parts():
        name = part.get_param("name", header="content-disposition")
        if part.get_content_disposition() != "form-data" or not name or part.is_multipart():
            raise EditorError("El formulario contiene un campo inválido.")
        if name in seen or len(seen) >= 16:
            raise EditorError("El formulario contiene campos duplicados o demasiados campos.")
        seen.add(name)

        payload = part.get_payload(decode=True)
        if not isinstance(payload, bytes) or part.defects:
            raise EditorError("El formulario contiene un campo dañado.")
        if part.get_filename() is not None:
            if payload or part.get_filename():
                files[name] = payload
            continue
        if len(payload) > 16 * 1024:
            raise EditorError("Un campo de texto es demasiado largo.", 413)
        try:
            fields[name] = payload.decode("utf-8")
        except UnicodeDecodeError:
            raise EditorError("El texto del formulario debe estar codificado en UTF-8.") from None

    return fields, files


def field(fields, name, label, limit, default="", required=False):
    value = fields.get(name, default)
    if not isinstance(value, str):
        raise EditorError(f"El campo «{label}» debe ser texto.")
    value = value.strip()
    if required and not value:
        raise EditorError(f"Completa el campo «{label}».")
    if len(value) > limit or "\0" in value:
        raise EditorError(f"Revisa el campo «{label}». Admite hasta {limit} caracteres.")
    return value


def flag(fields, name, default=False):
    if name not in fields:
        return default
    value = fields[name]
    if value not in {"true", "false"}:
        raise EditorError("El formulario contiene un valor de selección inválido.")
    return value == "true"


def project_link(value):
    if not value or value in DEMO_FILES:
        return value
    try:
        target = urlsplit(value)
        valid = target.scheme in {"https", "http"} and target.hostname and not target.netloc.endswith(":")
        valid = valid and target.username is None and target.password is None
        valid = valid and not any(char.isspace() or ord(char) < 32 or char == "\\" for char in value)
        if valid and target.port != 0:
            return value
    except ValueError:
        pass
    raise EditorError("El enlace debe ser una dirección http:// o https:// válida, o la ruta de una demo incluida.")


def image_extension(body):
    if len(body) > MAX_IMAGE:
        raise EditorError("La portada supera los 10 MiB.", 413)
    if body.startswith(b"\xff\xd8\xff") and body.endswith(b"\xff\xd9"):
        return "jpg"
    if body.startswith(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"):
        return "png"
    if body[:4] == b"RIFF" and body[8:12] == b"WEBP" and body[12:16] in {b"VP8 ", b"VP8L", b"VP8X"}:
        return "webp"
    if len(body) > 13 and body[:6] in {b"GIF87a", b"GIF89a"}:
        return "gif"
    raise EditorError("La portada debe ser una imagen JPEG, PNG, WebP o GIF.")


def video_extension(body):
    if len(body) > MAX_VIDEO:
        raise EditorError("El video supera los 100 MiB.", 413)
    if body.startswith(b"\x1a\x45\xdf\xa3") and b"\x42\x82\x84webm" in body[:1024]:
        return "webm"
    if len(body) >= 16 and body[4:8] == b"ftyp":
        brand = body[8:12]
        if brand in {b"isom", b"mp41", b"mp42", b"avc1", b"M4V ", b"dash"} or brand.startswith(b"iso"):
            return "mp4"
    raise EditorError("El video debe ser un archivo MP4 o WebM.")


def check_pdf(body):
    if len(body) > MAX_PDF:
        raise EditorError("El currículum supera los 15 MiB.", 413)
    if not re.match(rb"%PDF-\d\.\d", body) or b"%%EOF" not in body[-4096:]:
        raise EditorError("Selecciona un archivo PDF válido.")


class ContentStore:
    def __init__(self, root):
        self.root = Path(root).resolve()
        self.path = self.root / "content.local.json"
        self.public_path = self.root / "content.json"
        self.lock = Lock()

    def initialize(self):
        with self.lock:
            if self.path.exists():
                return
            try:
                atomic_write(self.path, catalog_bytes(self.read()), create_only=True)
            except FileExistsError:
                pass  # An existing editor can initialize the local catalog first.
            except (OSError, UnicodeError):
                raise EditorError("No se pudo crear el catálogo local del editor.", 500) from None

    def read(self):
        try:
            try:
                raw = self.path.read_text(encoding="utf-8-sig")
            except FileNotFoundError:
                raw = self.public_path.read_text(encoding="utf-8-sig")
            data = json.loads(raw)
            if (isinstance(data, dict) and isinstance(data.get("showDemos"), bool)
                    and isinstance(data.get("works"), list) and all(isinstance(work, dict) for work in data["works"])
                    and isinstance(data.get("resumes"), dict) and RESUMES <= data["resumes"].keys()):
                return data
        except (OSError, ValueError):
            pass
        raise EditorError("No se pudo leer el contenido actual del portafolio.", 500)

    def _save(self, data, uploads=()):
        created = []
        try:
            for relative_path, body in uploads:
                destination = self.root / relative_path
                if not destination.resolve().is_relative_to(self.root):
                    raise OSError("Upload directory must remain inside the portfolio")
                atomic_write(destination, body)
                created.append(destination)
            atomic_write(self.path, catalog_bytes(data))
        except (OSError, UnicodeError):
            for file in created:
                try:
                    file.unlink(missing_ok=True)
                except OSError:
                    pass
            raise EditorError("No se pudieron guardar los cambios. Revisa el espacio y los permisos de la carpeta.", 500) from None
        return data

    def save_work(self, fields, files, work_id=None):
        if not files.keys() <= {"image", "video"}:
            raise EditorError("El formulario contiene un tipo de archivo no admitido.")
        request_id = fields.get("requestId", "")
        if request_id:
            try:
                request_id = UUID(request_id).hex
            except ValueError:
                raise EditorError("El identificador del formulario no es válido.") from None

        with self.lock:
            data = self.read()
            current = next((work for work in data["works"] if work.get("id") == (work_id or request_id)), None)
            if work_id and current is None:
                raise EditorError("No se encontró ese trabajo.", 404)
            if not work_id and current is not None:
                return data

            old = current or {}
            category = field(fields, "category", "Categoría", 12, old.get("category", ""), required=True)
            if category not in CATEGORIES:
                raise EditorError("Selecciona una categoría válida.")
            if "video" in files and category != "video":
                raise EditorError("El archivo de video se admite en la categoría Videos.")

            work = {
                "id": work_id or request_id or uuid4().hex,
                "category": category,
                "title": field(fields, "title", "Título", 100, old.get("title", ""), required=True),
                "description": field(fields, "description", "Descripción", 3000, old.get("description", ""), required=True),
                "image": old.get("image", ""),
                "imageAlt": field(fields, "imageAlt", "Texto alternativo", 220, old.get("imageAlt", "")),
                "video": old.get("video", ""),
                "link": project_link(field(fields, "link", "Enlace", 2048, old.get("link", ""))),
                "visible": flag(fields, "visible", old.get("visible", True)),
            }
            uploads = []
            if "image" in files:
                work["image"] = f"assets/editor-local/work/{uuid4().hex}.{image_extension(files['image'])}"
                uploads.append((work["image"], files["image"]))
            if not work["image"]:
                raise EditorError("Selecciona una imagen de portada.")
            if flag(fields, "removeVideo") or category != "video":
                work["video"] = ""
            if "video" in files:
                work["video"] = f"assets/editor-local/work/{uuid4().hex}.{video_extension(files['video'])}"
                uploads.append((work["video"], files["video"]))

            if current is None:
                data["works"].append(work)
            else:
                current.update(work)
            return self._save(data, uploads)

    def save_resume(self, kind, files):
        if files.keys() != {"file"}:
            raise EditorError("Selecciona el archivo PDF del currículum.")
        body = files["file"]
        check_pdf(body)
        with self.lock:
            data = self.read()
            destination = f"assets/editor-local/cv/{kind}-{uuid4().hex}.pdf"
            data["resumes"][kind] = destination
            return self._save(data, [(destination, body)])

    def save_settings(self, changes):
        if not isinstance(changes, dict) or not isinstance(changes.get("showDemos"), bool):
            raise EditorError("Selecciona si quieres mostrar los trabajos de ejemplo.")
        with self.lock:
            data = self.read()
            data["showDemos"] = changes["showDemos"]
            return self._save(data)

    def save_profile(self, profile):
        try:
            validated = validate_profile(profile)
        except ProfileError as error:
            raise EditorError(str(error)) from None
        with self.lock:
            data = self.read()
            data["profile"] = validated
            return self._save(data)


class EditorHandler(BaseHTTPRequestHandler):
    timeout = 25

    def log_message(self, _format, *args):
        pass

    def _local_request(self, mutation=False):
        port = self.server.server_port
        host = self.headers.get_all("Host", [])
        if len(host) != 1 or host[0] not in {f"127.0.0.1:{port}", f"localhost:{port}"}:
            raise EditorError("Abre el editor desde su dirección local.", 403)
        if mutation and self.headers.get_all("Origin", []) != [f"http://{host[0]}"]:
            raise EditorError("Guarda los cambios desde el editor local.", 403)

    def _session(self):
        cookies = SimpleCookie()
        try:
            cookies.load("; ".join(self.headers.get_all("Cookie", [])))
        except CookieError:
            return None
        session = cookies.get(COOKIE_NAME)
        return session.value if session else None

    def _require_auth(self):
        if not self.server.auth.authenticated(self._session()):
            raise EditorError("Inicia sesión para usar el editor.", 401)

    def _respond(self, status, contents, content_type, headers=()):
        try:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(contents)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Content-Security-Policy", (
                "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self';"
                " img-src 'self' blob: data: http://127.0.0.1:8001 http://localhost:8001;"
                " media-src 'self' blob: http://127.0.0.1:8001 http://localhost:8001;"
                " font-src 'self' http://127.0.0.1:8001 http://localhost:8001;"
            ))
            for name, value in headers:
                self.send_header(name, value)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(contents)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _json(self, status, data, headers=()):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self._respond(status, body, "application/json; charset=utf-8", headers)

    def _redirect(self, destination):
        self._respond(302, b"", "text/plain; charset=utf-8", [("Location", destination)])

    def _error(self, error):
        retry_after = getattr(error, "retry_after", None)
        headers = [("Retry-After", str(retry_after))] if retry_after else []
        self._json(error.status, {"error": str(error)}, headers)

    def _body(self, limit):
        lengths = self.headers.get_all("Content-Length", [])
        if self.headers.get("Transfer-Encoding") or len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,12}", lengths[0]):
            raise EditorError("La solicitud necesita un tamaño válido.", 411)
        length = int(lengths[0])
        if length > limit:
            raise EditorError("La solicitud supera el tamaño permitido.", 413)
        try:
            body = self.rfile.read(length)
        except TimeoutError:
            raise EditorError("Se agotó el tiempo para recibir el archivo.", 408) from None
        if len(body) != length:
            raise EditorError("La solicitud llegó incompleta.")
        return body

    def _form(self, limit):
        return read_form(self.headers.get("Content-Type", ""), self._body(limit))

    def _read_json(self, limit=4096):
        if self.headers.get_content_type() != "application/json":
            raise EditorError("Envía la solicitud como JSON.", 415)
        try:
            return json.loads(self._body(limit).decode("utf-8"))
        except ValueError:
            raise EditorError("No se pudo leer la solicitud.") from None

    def _auth_post(self, operation):
        auth = self.server.auth
        token = self._session()
        if operation == "logout":
            auth.sign_out(token)
            new_token, max_age = "", 0
        else:
            body = self._read_json()
            new_token = auth.setup(body) if operation == "setup" else auth.login(body)
            auth.sign_out(token)
            max_age = SESSION_AGE
        cookie = f"{COOKIE_NAME}={new_token}; Path=/; Max-Age={max_age}; HttpOnly; SameSite=Strict"
        self._json(200, auth.status(new_token), [("Set-Cookie", cookie)])

    def do_GET(self):
        try:
            self._local_request()
            path = self.path.partition("?")[0]
            if path == "/api/auth/status":
                self._json(200, self.server.auth.status(self._session()))
                return
            if path == "/api/content":
                self._require_auth()
                self._json(200, self.server.store.read())
                return
            if path in {"/", "/login"}:
                authenticated = self.server.auth.authenticated(self._session())
                if (path == "/" and not authenticated) or (path == "/login" and authenticated):
                    self._redirect("/login" if path == "/" else "/")
                    return
            if path not in STATIC:
                raise EditorError("No se encontró esa página.", 404)
            filename, content_type = STATIC[path]
            try:
                body = (self.server.store.root / "editor" / filename).read_bytes()
            except OSError:
                raise EditorError("Todavía no se encontró el archivo del editor.", 404) from None
            self._respond(200, body, content_type)
        except (EditorError, AuthError) as error:
            self._error(error)

    do_HEAD = do_GET

    def do_POST(self):
        try:
            self._local_request(mutation=True)
            path = self.path.partition("?")[0]
            if path in {"/api/auth/setup", "/api/auth/login", "/api/auth/logout"}:
                self._auth_post(path.rsplit("/", 1)[-1])
                return
            self._require_auth()
            store = self.server.store
            work_match = WORK_ID.fullmatch(path)
            if path == "/api/works" or work_match:
                fields, files = self._form(MAX_IMAGE + MAX_VIDEO + MIB)
                data = store.save_work(fields, files, work_match[1] if work_match else None)
            elif path.startswith("/api/resumes/") and path.rsplit("/", 1)[-1] in RESUMES and path.count("/") == 3:
                _, files = self._form(MAX_PDF + MIB)
                data = store.save_resume(path.rsplit("/", 1)[-1], files)
            elif path == "/api/settings":
                data = store.save_settings(self._read_json())
            elif path == "/api/profile":
                data = store.save_profile(self._read_json(MAX_PROFILE_BODY))
            else:
                raise EditorError("No se encontró esa operación.", 404)
            self._json(200, data)
        except (EditorError, AuthError) as error:
            self._error(error)


def make_server(root=ROOT, port=8002, auth_path=None):
    auth = EditorAuth(default_auth_path() if auth_path is None else auth_path)
    store = ContentStore(root)
    store.initialize()
    server = ThreadingHTTPServer(("127.0.0.1", port), EditorHandler)
    server.store = store
    server.auth = auth
    return server


def main():
    parser = argparse.ArgumentParser(description="Abre el editor local de Portfolio2026.")
    parser.add_argument("--port", type=int, default=8002)
    args = parser.parse_args()
    with make_server(port=args.port) as server:
        print(f"Editor disponible en http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
