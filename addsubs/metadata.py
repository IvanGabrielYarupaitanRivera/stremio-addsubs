"""Identificación de la película a partir del nombre del archivo.

El nombre del release (``Iron.Man.2.2010.1080p.BrRip.x264.YIFY``) se busca en
Cinemeta, el catálogo que usa Stremio, para obtener el id de IMDb.
"""

import re
import urllib.parse
from typing import NamedTuple, Optional

from . import stremio

CINEMETA = "https://v3-cinemeta.strem.io/catalog/movie/top/search=%s.json"
YEAR_PATTERN = re.compile(r"^(?P<title>.*?)\s*[\(\[]?(?P<year>(19|20)\d{2})")
IMDB_PATTERN = re.compile(r"(tt\d{7,8})")


class Lookup(NamedTuple):
    """Resultado de identificar una película."""

    imdb: Optional[str]
    title: Optional[str]
    year: Optional[str]

    def __bool__(self) -> bool:
        return bool(self.imdb)


def lookup(release: str) -> Lookup:
    """Devuelve el id de IMDb, el título y el año de un nombre de release.

    Si el nombre ya trae el id de IMDb, se usa directamente y no se consulta
    el catálogo.
    """
    direct = IMDB_PATTERN.search(release or "")
    if direct:
        return Lookup(direct.group(1), None, None)

    clean = re.sub(r"[\._]+", " ", release or "")
    clean = re.sub(r"\s+", " ", clean).strip()
    match = YEAR_PATTERN.match(clean)
    title = (match.group("title") if match else clean).strip(" -[]()")
    year = match.group("year") if match else None

    queries = [title + " " + year, title] if year else [title]
    for query in queries:
        results = _search(query)
        for meta in results:
            imdb = str(meta.get("imdb_id") or "")
            if not imdb.startswith("tt"):
                continue
            release_info = str(meta.get("releaseInfo") or "")
            if year and year not in release_info and year not in str(meta.get("name") or ""):
                continue
            return Lookup(imdb, meta.get("name"), release_info or year)
        if results and str(results[0].get("imdb_id") or "").startswith("tt"):
            first = results[0]
            return Lookup(first["imdb_id"], first.get("name"), str(first.get("releaseInfo") or year))
    return Lookup(None, title, year)


def _search(query: str) -> list:
    try:
        url = CINEMETA % urllib.parse.quote(query)
        return stremio.get_json(url).get("metas") or []
    except Exception:  # noqa: BLE001 - sin catálogo no hay identificación
        return []
