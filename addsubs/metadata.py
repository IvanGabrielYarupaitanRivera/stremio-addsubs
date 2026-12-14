"""Identificación de la película a partir del nombre del archivo.

El nombre del release (``Iron.Man.2.2010.1080p.BrRip.x264.YIFY``) se busca en
Cinemeta, el catálogo que usa Stremio, para obtener el id de IMDb.
"""

import re
import urllib.parse

from . import stremio

CINEMETA = "https://v3-cinemeta.strem.io/catalog/movie/top/search=%s.json"
YEAR_RE = re.compile(r"^(?P<title>.*?)\s*[\(\[]?(?P<year>(19|20)\d{2})")


def lookup(release: str):
    """Devuelve ``(imdb_id, título, año)`` o ``(None, título, año)``."""
    direct = re.search(r"(tt\d{7,8})", release or "")
    if direct:
        return direct.group(1), None, None

    clean = re.sub(r"[\._]+", " ", release)
    clean = re.sub(r"\s+", " ", clean).strip()
    match = YEAR_RE.match(clean)
    title = (match.group("title") if match else clean).strip(" -[]()")
    year = match.group("year") if match else ""

    queries = [title + " " + year, title] if year else [title]
    for query in queries:
        try:
            url = CINEMETA % urllib.parse.quote(query)
            metas = stremio.get_json(url).get("metas") or []
        except Exception:  # noqa: BLE001
            metas = []
        for meta in metas:
            imdb = meta.get("imdb_id") or ""
            if not imdb.startswith("tt"):
                continue
            release_info = str(meta.get("releaseInfo", ""))
            if year and year not in release_info and year not in str(meta.get("name", "")):
                continue
            return imdb, meta.get("name"), release_info or year
        if metas:
            first = metas[0]
            if str(first.get("imdb_id", "")).startswith("tt"):
                return first["imdb_id"], first.get("name"), first.get("releaseInfo") or year
    return None, title, year
