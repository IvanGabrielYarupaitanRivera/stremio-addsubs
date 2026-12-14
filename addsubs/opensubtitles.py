"""Búsqueda de subtítulos en OpenSubtitles.

Se usa la API pública antigua (``rest.opensubtitles.org``) porque no pide clave
y devuelve las releases exactas, que es justo lo que hace falta para que el
subtítulo encaje con el archivo.
"""

import json
from typing import Any, Dict, List

from . import stremio

API = "https://rest.opensubtitles.org/search/imdbid-%s/sublanguageid-%s"

Candidate = Dict[str, Any]


def search(imdb: str, lang: str) -> List[Candidate]:
    """Subtítulos disponibles para una película e idioma.

    Si la API falla o no hay resultados devuelve una lista vacía: para el flujo
    del programa "no hay candidatos" y "la API falló" se tratan igual.
    """
    number = imdb.replace("tt", "")
    try:
        data = json.loads(stremio.get_text(API % (number, lang)))
    except Exception:  # noqa: BLE001 - se degrada a "sin resultados"
        return []
    return data if isinstance(data, list) else []


def name_of(candidate: Candidate) -> str:
    """Nombre del archivo del subtítulo."""
    return str(candidate.get("SubFileName") or "?")


def downloads_of(candidate: Candidate) -> int:
    """Cuántas veces se descargó (se usa como señal de calidad)."""
    try:
        return int(candidate.get("SubDownloadsCnt") or 0)
    except (TypeError, ValueError):
        return 0


def link_of(candidate: Candidate) -> str:
    """URL de descarga del subtítulo."""
    return str(candidate.get("SubDownloadLink") or "")


def release_key(name: str) -> str:
    """Normaliza un nombre de release para poder compararlo."""
    return "".join(character for character in (name or "").lower() if character.isalnum())


def is_same_release(candidate: Candidate, release: str) -> bool:
    """True si el subtítulo parece hecho para ese mismo release."""
    key = release_key(release)
    name = release_key(name_of(candidate))
    return bool(key) and (key in name or name in key)


def rank(candidates: List[Candidate], release: str) -> List[Candidate]:
    """Ordena: primero los del mismo release, después los más descargados."""
    return sorted(
        candidates,
        key=lambda candidate: (
            0 if is_same_release(candidate, release) else 1,
            -downloads_of(candidate),
        ),
    )
