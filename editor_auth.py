"""Credentials and short-lived sessions for the loopback editor."""

from collections import deque
from hashlib import pbkdf2_hmac, sha256
from hmac import compare_digest
import json
from math import ceil
import os
from pathlib import Path
import re
from secrets import token_bytes, token_urlsafe
import sys
import tempfile
from threading import Lock
from time import monotonic


COOKIE_NAME = "portfolio2026_editor_session"
SESSION_AGE = 8 * 60 * 60
PASSWORD_ROUNDS = 600_000
ATTEMPT_WINDOW = 60
MAX_FAILED_ATTEMPTS = 5
SESSION_TOKEN = re.compile(r"[A-Za-z0-9_-]{43}")


class AuthError(Exception):
    def __init__(self, message, status=400, retry_after=None):
        super().__init__(message)
        self.status = status
        self.retry_after = retry_after


def default_auth_path():
    if os.environ.get("LOCALAPPDATA"):
        location = Path(os.environ["LOCALAPPDATA"])
    elif sys.platform == "darwin":
        location = Path.home() / "Library" / "Application Support"
    else:
        location = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local" / "share")
    return location / "Portfolio2026" / "editor-auth.json"


def credentials(data):
    if not isinstance(data, dict):
        raise AuthError("Escribe un usuario y una contraseña.")
    username, password = data.get("username"), data.get("password")
    if isinstance(username, str):
        username = username.strip()
    if not isinstance(username, str) or not 1 <= len(username) <= 64 or not username.isprintable():
        raise AuthError("El usuario debe tener entre 1 y 64 caracteres visibles.")
    if not isinstance(password, str) or not 8 <= len(password) <= 128 or "\0" in password:
        raise AuthError("La contraseña debe tener entre 8 y 128 caracteres.")
    try:
        return username, password.encode("utf-8")
    except UnicodeError:
        raise AuthError("La contraseña contiene caracteres inválidos.") from None


def token_key(token):
    if not isinstance(token, str) or not SESSION_TOKEN.fullmatch(token):
        return None
    return sha256(token.encode("ascii")).digest()


def password_hash(password, salt):
    return pbkdf2_hmac("sha256", password, salt, PASSWORD_ROUNDS)


class EditorAuth:
    def __init__(self, path):
        self.path = Path(path).expanduser().resolve()
        self.lock = Lock()
        self.sessions = {}
        self.failures = deque()

    def _expire_sessions(self, now):
        for key, expiry in list(self.sessions.items()):
            if expiry <= now:
                del self.sessions[key]

    def _authenticated(self, token):
        self._expire_sessions(monotonic())
        return token_key(token) in self.sessions and self.path.is_file()

    def authenticated(self, token):
        with self.lock:
            return self._authenticated(token)

    def status(self, token=None):
        with self.lock:
            return {"setupRequired": not self.path.exists(), "authenticated": self._authenticated(token)}

    def _sign_in(self):
        now = monotonic()
        self._expire_sessions(now)
        token = token_urlsafe(32)
        self.sessions[token_key(token)] = now + SESSION_AGE
        return token

    def sign_out(self, token):
        with self.lock:
            self.sessions.pop(token_key(token), None)

    def _save_credentials(self, record):
        temporary = None
        try:
            self.path.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=self.path.parent, prefix=".editor-auth-", delete=False) as stream:
                temporary = Path(stream.name)
                stream.write((json.dumps(record, ensure_ascii=True) + "\n").encode("ascii"))
                stream.flush()
                os.fsync(stream.fileno())
            os.link(temporary, self.path)
        except FileExistsError:
            raise AuthError("El editor ya tiene un usuario. Inicia sesión con tus datos.", 409) from None
        except OSError:
            raise AuthError("No se pudo guardar la configuración de acceso del editor.", 500) from None
        finally:
            if temporary is not None:
                try:
                    temporary.unlink(missing_ok=True)
                except OSError:
                    pass

    def setup(self, data):
        username, password = credentials(data)
        with self.lock:
            if self.path.exists():
                raise AuthError("El editor ya tiene un usuario. Inicia sesión con tus datos.", 409)
            salt = token_bytes(16)
            record = {
                "version": 1,
                "username": username,
                "salt": salt.hex(),
                "passwordHash": password_hash(password, salt).hex(),
            }
            self._save_credentials(record)
            self.sessions.clear()
            self.failures.clear()
            return self._sign_in()

    def _read_credentials(self):
        try:
            record = json.loads(self.path.read_text(encoding="utf-8"))
            username = record["username"].encode("utf-8")
            salt = bytes.fromhex(record["salt"])
            stored_hash = bytes.fromhex(record["passwordHash"])
            if record["version"] != 1 or len(salt) != 16 or len(stored_hash) != 32:
                raise ValueError("Invalid credentials record")
            return username, salt, stored_hash
        except FileNotFoundError:
            raise AuthError("Primero crea tu usuario y contraseña.", 409) from None
        except (OSError, ValueError, KeyError, TypeError, AttributeError):
            raise AuthError("No se pudo leer la configuración de acceso del editor.", 500) from None

    def login(self, data):
        username, password = credentials(data)
        with self.lock:
            now = monotonic()
            while self.failures and self.failures[0] + ATTEMPT_WINDOW <= now:
                self.failures.popleft()
            if len(self.failures) >= MAX_FAILED_ATTEMPTS:
                retry_after = max(1, ceil(self.failures[0] + ATTEMPT_WINDOW - now))
                raise AuthError(f"Hubo varios intentos fallidos. Vuelve a intentar en {retry_after} segundos.", 429, retry_after)

            stored_username, salt, stored_hash = self._read_credentials()
            password_matches = compare_digest(stored_hash, password_hash(password, salt))
            username_matches = compare_digest(stored_username, username.encode("utf-8"))
            if not (password_matches and username_matches):
                self.failures.append(monotonic())
                raise AuthError("Usuario o contraseña incorrectos.", 401)
            self.failures.clear()
            return self._sign_in()
