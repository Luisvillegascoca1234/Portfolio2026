"""Prepare the public snapshot and export the static portfolio."""

import argparse
from hashlib import file_digest
from html import escape
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PurePosixPath
import re
from shutil import copyfile, copyfileobj
from tempfile import NamedTemporaryFile, TemporaryDirectory
from urllib.parse import urlsplit

from editor_profile import PROFILE_KEYS, validate_profile
from portfolio_demos import DEMO_FILES


ROOT = Path(__file__).resolve().parent
PUBLIC_FILES = (
    "index.html",
    "style.css",
    "glass.css",
    "app.js",
    "portfolio-content.js",
    "portfolio-tools.js",
    "tool-previews.js",
    "tool-previews.css",
    "profile.js",
    "works.css",
    "works.js",
    "cv/index.html",
    "cv/cv.css",
    "assets/portrait-futurista.webp",
    "assets/space-grotesk.woff2",
    "assets/space-grotesk-OFL.txt",
    "assets/tool-logos/LICENSE-lobe-icons.txt",
    "assets/tool-logos/adobe-firefly.svg",
    "assets/tool-logos/adobe-xd.svg",
    "assets/tool-logos/canva.svg",
    "assets/tool-logos/capcut.svg",
    "assets/tool-logos/claude.svg",
    "assets/tool-logos/codex.svg",
    "assets/tool-logos/figma.svg",
    "assets/tool-logos/illustrator.svg",
    "assets/tool-logos/photoshop.svg",
    "assets/tool-logos/premiere-pro.svg",
    "assets/tool-logos/runway.svg",
)
CATEGORIES = {"grafico", "web", "foto", "video"}
RESUMES = ("diseno", "docencia")
KINDS = {
    "image": ("uploads", "work", {".gif", ".jpg", ".jpeg", ".png", ".webp"}),
    "video": ("uploads", "work", {".mp4", ".webm"}),
    "pdf": ("cv", "cv", {".pdf"}),
}
SAFE_FILENAME = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9._-]*")
HREF = re.compile(r"""(?<=\s)href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""", re.IGNORECASE)


class PublishError(ValueError):
    """An error that prevented publishing the requested snapshot."""


def same_path(path):
    try:
        resolved = path.resolve()
    except RuntimeError:
        raise PublishError("Hay un enlace simbólico circular en los archivos de publicación.") from None
    if resolved != path:
        raise PublishError("La exportación no admite enlaces simbólicos en sus archivos.")
    return path


def required_file(root, relative):
    path = same_path(root / relative)
    if not path.is_file():
        raise PublishError(f"Falta el archivo público requerido: {relative}.")
    return path


def digest(path):
    with path.open("rb") as source:
        return file_digest(source, "sha256").hexdigest()


def public_catalog(root, source, allow_local):
    with source.open(encoding="utf-8-sig") as stream:
        data = json.load(stream)
    if not isinstance(data, dict) or not isinstance(data.get("works"), list) or not isinstance(data.get("resumes"), dict):
        raise PublishError("El catálogo debe contener la lista de trabajos y los currículums.")

    assets = {}

    def include_asset(value, kind, resume=None):
        if value in ("", None):
            return ""
        public_folder, local_folder, extensions = KINDS[kind]
        if not isinstance(value, str):
            raise PublishError(f"La ruta de un archivo de tipo {kind} no es válida.")
        public_prefix = f"assets/{public_folder}/"
        local_prefix = f"assets/editor-local/{local_folder}/"
        is_local = allow_local and value.startswith(local_prefix)
        prefix = local_prefix if is_local else public_prefix
        filename = value[len(prefix):]
        extension = PurePosixPath(filename).suffix.lower()
        if not value.startswith(prefix) or not SAFE_FILENAME.fullmatch(filename) or extension not in extensions:
            raise PublishError(f"La ruta de un archivo de tipo {kind} está fuera de la carpeta permitida.")

        source_file = required_file(root, value)
        if is_local:
            name = digest(source_file) + extension
            destination = public_prefix + (f"{resume}-{name}" if resume else name)
        else:
            destination = value
        assets[destination] = source_file
        return destination

    works = []
    seen_ids = set()
    for entry in data["works"]:
        if not isinstance(entry, dict):
            raise PublishError("El catálogo contiene un trabajo inválido.")
        if entry.get("visible") is not True:
            continue
        item = {field: entry.get(field, "") for field in ("id", "category", "title", "description", "imageAlt", "link")}
        if any(not isinstance(value, str) for value in item.values()):
            raise PublishError("Un trabajo visible contiene campos de texto inválidos.")
        if item["category"] not in CATEGORIES or not item["id"].strip() or not item["title"].strip():
            raise PublishError("Cada trabajo visible necesita identificador, categoría y título.")
        if item["id"] in seen_ids:
            raise PublishError("Hay dos trabajos visibles con el mismo identificador.")
        seen_ids.add(item["id"])
        if item["link"] and item["link"] not in DEMO_FILES:
            url = urlsplit(item["link"])
            if url.scheme not in {"http", "https"} or not url.hostname or url.username is not None or url.password is not None:
                raise PublishError("Un trabajo visible contiene un enlace público inválido.")
        item["image"] = include_asset(entry.get("image"), "image")
        item["video"] = include_asset(entry.get("video"), "video")
        if entry.get("featured") is True:
            item["featured"] = True
        item["visible"] = True
        works.append(item)

    catalog = {
        "showDemos": False,
        "works": works,
        "resumes": {kind: include_asset(data["resumes"].get(kind), "pdf", kind) for kind in RESUMES},
    }
    if data.get("profile") is not None:
        profile = data["profile"]
        if not isinstance(profile, dict):
            raise PublishError("El CV web del catálogo no es válido.")
        public_profile = {key: value for key, value in profile.items() if key != "address" and key in PROFILE_KEYS}
        profile = validate_profile(public_profile)
        del profile["address"]
        catalog["profile"] = profile
    return catalog, assets


def catalog_bytes(catalog):
    return (json.dumps(catalog, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def atomic_write(destination, write):
    same_path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with NamedTemporaryFile(dir=destination.parent, prefix=".publish-", delete=False) as stream:
            temporary = Path(stream.name)
            write(stream)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temporary, destination)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def snapshot(root):
    root = root.resolve()
    local = same_path(root / "content.local.json")
    source = local if local.exists() else required_file(root, "content.json")
    catalog, assets = public_catalog(root, source, allow_local=True)
    payload = catalog_bytes(catalog)

    copies = []
    for relative, source in assets.items():
        destination = same_path(root / relative)
        if source == destination:
            continue
        if destination.exists():
            if not destination.is_file() or digest(source) != digest(destination):
                raise PublishError(f"Ya existe un archivo diferente en la ruta pública {relative}.")
        else:
            copies.append((source, destination))

    for source, destination in copies:
        with source.open("rb") as stream:
            atomic_write(destination, lambda output: copyfileobj(stream, output))

    atomic_write(root / "content.json", lambda output: output.write(payload))
    print(f"Catálogo público preparado: {len(catalog['works'])} trabajos visibles y {len(copies)} archivos nuevos.")


class PublicMarkup(HTMLParser):
    """Patch only the project-specific publishing hooks, preserving surrounding HTML."""

    def __init__(self, source, resumes):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.resumes = resumes
        self.lines = [0, *(offset.end() for offset in re.finditer("\n", source))]
        self.edits = []
        self.block = None
        self.depth = 0

    def position(self):
        line, column = self.getpos()
        return self.lines[line - 1] + column

    def handle_starttag(self, tag, pairs):
        if self.block:
            if tag == self.block[0]:
                self.depth += 1
            return

        attributes = dict(pairs)
        classes = (attributes.get("class") or "").split()
        if ((tag == "article" and "work-entry" in classes and "data-work-category" in attributes)
                or (tag == "template" and attributes.get("id") == "work-motion-player")
                or (tag == "a" and "data-local-editor" in attributes)):
            self.block = (tag, self.position(), "")
            return
        if tag == "p" and "work-intro" in classes:
            self.block = (tag, self.position(), '<p class="work-intro" hidden></p>')
            return
        kind = attributes.get("data-resume")
        if tag != "a" or kind not in self.resumes:
            return
        resume = self.resumes[kind]
        if not resume:
            self.block = (tag, self.position(), "")
            return

        original = self.get_starttag_text()
        href = f'href="{escape(resume, quote=True)}"'
        updated, count = HREF.subn(lambda _: href, original, count=1)
        if not count:
            updated = original[:-1] + " " + href + ">"
        start = self.position()
        self.edits.append((start, start + len(original), updated))

    def handle_endtag(self, tag):
        if not self.block or tag != self.block[0]:
            return
        if self.depth:
            self.depth -= 1
            return

        _, start, replacement = self.block
        end = self.source.index(">", self.position()) + 1
        self.edits.append((start, end, replacement))
        self.block = None

    def render(self):
        self.feed(self.source)
        self.close()
        if self.block:
            raise PublishError("Hay un bloque de la portada sin cerrar.")

        result = self.source
        for start, end, replacement in reversed(self.edits):
            result = result[:start] + replacement + result[end:]
        return result


def build(root, output):
    root = root.resolve()
    output = output.absolute()
    if output.exists() or output.is_symlink():
        raise PublishError("La carpeta de salida ya existe. Elige una ruta nueva.")
    output = output.resolve()
    if output.is_relative_to(root / ".git"):
        raise PublishError("Elige una carpeta de salida fuera de los metadatos del repositorio.")

    catalog, media = public_catalog(root, required_file(root, "content.json"), allow_local=False)
    public_files = {name: required_file(root, name) for name in PUBLIC_FILES}
    for work in catalog["works"]:
        for relative in DEMO_FILES.get(work["link"], ()):
            public_files[relative] = required_file(root, relative)
    homepage = PublicMarkup(public_files.pop("index.html").read_text(encoding="utf-8-sig"), catalog["resumes"]).render()
    payload = catalog_bytes(catalog)

    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent, prefix=".portfolio-build-") as staging:
        site = Path(staging) / "site"
        site.mkdir()
        for relative, source in (public_files | media).items():
            destination = site / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            copyfile(source, destination)
        (site / "index.html").write_text(homepage, encoding="utf-8")
        (site / "content.json").write_bytes(payload)

        if output.exists() or output.is_symlink():
            raise PublishError("La carpeta de salida ya existe. Elige una ruta nueva.")
        site.rename(output)

    print(f"Sitio público generado en {output}.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("snapshot", help="Actualiza el catálogo público desde los cambios locales.")
    export = commands.add_parser("build", help="Exporta el sitio público a una carpeta nueva.")
    export.add_argument("output", type=Path)
    args = parser.parse_args()

    try:
        if args.command == "snapshot":
            snapshot(ROOT)
        else:
            build(ROOT, args.output)
    except (ValueError, OSError) as error:
        parser.exit(1, f"No se pudo preparar la publicación. {error}\n")


if __name__ == "__main__":
    main()
