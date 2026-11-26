"""Validation for the web CV saved by the local editor."""

import re


TEXT_FIELDS = {
    "name": ("Nombre", 100, False),
    "headline": ("Titular", 200, False),
    "email": ("Correo", 160, False),
    "phone": ("Teléfono", 40, False),
    "location": ("Ubicación", 160, False),
    "address": ("Dirección", 300, False),
    "summary": ("Perfil", 3000, True),
}
ITEM_FIELDS = {
    "experience": ("Experiencia", {
        "role": ("Cargo", 200, False),
        "organization": ("Organización", 200, False),
        "period": ("Período", 100, False),
        "description": ("Descripción", 1600, True),
    }),
    "education": ("Formación", {
        "title": ("Título de la formación", 200, False),
        "details": ("Detalles de la formación", 1600, True),
    }),
    "courses": ("Cursos", {
        "title": ("Título del curso", 200, False),
        "details": ("Detalles del curso", 1600, True),
    }),
    "skills": ("Habilidades", {
        "name": ("Nombre de la habilidad", 200, False),
        "details": ("Detalles de la habilidad", 1600, True),
    }),
}
PROFILE_KEYS = TEXT_FIELDS.keys() | ITEM_FIELDS.keys() | {"areas"}
CONTROL_CHAR = re.compile(r"[\x00-\x1f\x7f-\x9f\ud800-\udfff]")
DOMAIN_LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", re.IGNORECASE)


class ProfileError(ValueError):
    """A validation error that can be shown inside the editor."""


def text(value, label, limit, multiline=False, required=False):
    if not isinstance(value, str):
        raise ProfileError(f"El campo «{label}» debe ser texto.")
    if multiline:
        value = value.replace("\r\n", "\n").replace("\r", "\n")
    value = value.strip()
    if required and not value:
        raise ProfileError(f"Completa el campo «{label}».")
    if len(value) > limit:
        raise ProfileError(f"El campo «{label}» admite hasta {limit} caracteres.")
    checked = value.replace("\n", "").replace("\t", "") if multiline else value
    if CONTROL_CHAR.search(checked):
        raise ProfileError(f"El campo «{label}» contiene caracteres inválidos.")
    return value


def items(value, label, limit):
    if not isinstance(value, list):
        raise ProfileError(f"«{label}» debe ser una lista.")
    if len(value) > limit:
        raise ProfileError(f"La lista «{label}» admite hasta {limit} elementos.")
    return value


def validate_email(value):
    if not value:
        return
    local, separator, domain = value.partition("@")
    valid_local = (
        1 <= len(local.encode("utf-8")) <= 64
        and all(char.isalnum() or char in "._+-" for char in local)
        and not local.startswith(".") and not local.endswith(".") and ".." not in local
    )
    try:
        ascii_domain = domain.encode("idna").decode("ascii")
    except UnicodeError:
        ascii_domain = ""
    if not separator or not valid_local or not all(DOMAIN_LABEL.fullmatch(label) for label in ascii_domain.split(".")):
        raise ProfileError("Escribe un correo válido, por ejemplo nombre@dominio.com.")


def validate_phone(value):
    if value and not re.fullmatch(r"\+?[0-9]+", re.sub(r"[ ().-]", "", value)):
        raise ProfileError("Escribe un teléfono con números y, si corresponde, el prefijo internacional.")


def validate_profile(profile):
    if not isinstance(profile, dict) or profile.keys() - PROFILE_KEYS:
        raise ProfileError("Los datos del CV contienen campos inválidos.")

    result = {
        name: text(profile.get(name, ""), *details, required=name in {"name", "headline"})
        for name, details in TEXT_FIELDS.items()
    }
    validate_email(result["email"])
    validate_phone(result["phone"])

    areas = [text(area, "Área de trabajo", 60) for area in items(profile.get("areas", []), "Áreas de trabajo", 12)]
    result["areas"] = [area for area in areas if area]

    for name, (label, columns) in ITEM_FIELDS.items():
        normalized = []
        for position, row in enumerate(items(profile.get(name, []), label, 40), start=1):
            if not isinstance(row, dict) or row.keys() - columns.keys():
                raise ProfileError(f"La fila {position} de «{label}» contiene campos inválidos.")
            entry = {key: text(row.get(key, ""), *details) for key, details in columns.items()}
            if not any(entry.values()):
                continue
            primary = next(iter(columns))
            if not entry[primary]:
                raise ProfileError(f"Completa «{columns[primary][0]}» en la fila {position} de «{label}».")
            normalized.append(entry)
        result[name] = normalized
    return result
