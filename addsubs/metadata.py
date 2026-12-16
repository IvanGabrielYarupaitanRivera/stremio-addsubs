"""Identificación de la película a partir del nombre del archivo.

El nombre del release (``Iron.Man.2.2010.1080p.BrRip.x264.YIFY``) se busca en
Cinemeta, el catálogo que usa Stremio, para obtener el id de IMDb. No todos los
nombres traen el año (``Captain.America.The.First.Avenger.1080p.BrRip.x264.YIFY``),
así que en ese caso se recorta la parte técnica (resolución, códec, grupo…)
para quedarse con el título.
"""

import re
import urllib.parse
from typing import NamedTuple, Optional, Tuple

from . import stremio

CINEMETA = "https://v3-cinemeta.strem.io/catalog/movie/top/search=%s.json"
IMDB_PATTERN = re.compile(r"(tt\d{7,8})")

#: Palabras técnicas que marcan el final del título cuando no hay año.
QUALITY_PATTERN = re.compile(
    r"(?:^|[.\-_ ])(?:2160p|1440p|1080p|1080i|720p|576p|480p|4k|uhd|"
    r"bluray|blu-ray|bdrip|brrip|bdremux|remux|webrip|web-dl|webdl|hdrip|dvdrip|"
    r"dvdscr|hdtv|hdts|x264|x265|h264|h265|hevc|xvid|divx|avc|"
    r"aac\d*|ac3|eac3|dts(?:-hd)?|truehd|atmos|flac|mp3|"
    r"yify|yts|rarbg|galaxyrg|proper|repack|internal|extended|remastered|imax|unrated|multi|dual)",
    re.IGNORECASE,
)


class Lookup(NamedTuple):
    """Resultado de identificar una película."""

    imdb: Optional[str]
    title: Optional[str]
    year: Optional[str]

    def __bool__(self) -> bool:
        return bool(self.imdb)


def split_title_year(name: str) -> Tuple[str, Optional[str]]:
    """Separa el título y el año de un nombre de release.

    - Con año: ``"Iron Man 2 2010 1080p..."`` → ``("Iron Man 2", "2010")``.
    - Sin año: recorta desde la primera palabra técnica
      (``"Captain America The First Avenger 1080p BrRip..."`` →
      ``("Captain America The First Avenger", None)``).
    - Títulos que son un año (``"1917 2019 1080p..."``) se reconocen por tener
      otro año detrás.
    """
    clean = re.sub(r"[\._]+", " ", name or "")
    clean = re.sub(r"\s+", " ", clean).strip()

    for match in re.finditer(r"(?<!\d)((?:19|20)\d{2})(?!\d)", clean):
        title = clean[: match.start()].strip(" -[]()")
        if title:
            return title, match.group(1)

    only_year = re.match(r"^((?:19|20)\d{2})\s+((?:19|20)\d{2})(?!\d)", clean)
    if only_year:
        return only_year.group(1), only_year.group(2)

    cut = QUALITY_PATTERN.search(clean)
    title = clean[: cut.start()] if cut else clean
    return title.strip(" -[]()"), None


def lookup(release: str) -> Lookup:
    """Devuelve el id de IMDb, el título y el año de un nombre de release.

    Si el nombre ya trae el id de IMDb, se usa directamente y no se consulta
    el catálogo.
    """
    direct = IMDB_PATTERN.search(release or "")
    if direct:
        return Lookup(direct.group(1), None, None)

    title, year = split_title_year(release or "")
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
