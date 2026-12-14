"""Búsqueda de subtítulos en OpenSubtitles.

Se usa la API pública antigua (``rest.opensubtitles.org``) porque no pide clave
y devuelve las release exactas, que es justo lo que hace falta para que el
subtítulo encaje con el archivo.
"""

import json

from . import stremio

API = "https://rest.opensubtitles.org/search/imdbid-%s/sublanguageid-%s"


def search(imdb: str, lang: str) -> list:
    """Devuelve la lista de subtítulos disponibles para una película e idioma."""
    number = imdb.replace("tt", "")
    try:
        data = json.loads(stremio.get_text(API % (number, lang)))
    except Exception:  # noqa: BLE001 - si falla, simplemente no hay candidatos
        return []
    return data if isinstance(data, list) else []


def release_key(name: str) -> str:
    """Normaliza un nombre de release para compararlo."""
    return "".join(character for character in (name or "").lower() if character.isalnum())


def same_release(subtitle: dict, release: str) -> bool:
    key = release_key(release)
    name = release_key(subtitle.get("SubFileName"))
    return bool(key) and (key in name or name in key)


def rank(candidates: list, release: str) -> list:
    """Ordena: primero los del mismo release, luego los más descargados."""
    return sorted(
        candidates,
        key=lambda item: (
            0 if same_release(item, release) else 1,
            -int(item.get("SubDownloadsCnt") or 0),
        ),
    )
