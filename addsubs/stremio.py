"""Cliente del servidor de streaming que Stremio levanta en local.

Stremio expone en ``127.0.0.1:11470`` el torrent que está reproduciendo. De ahí
sacamos el nombre del release, la lista de archivos y el ``.srt`` que algunos
torrents traen dentro. También sirve de proxy para descargar subtítulos de
internet sin problemas de TLS.
"""

import json
import urllib.parse
import urllib.request

from . import config

USER_AGENT = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


class StremioError(RuntimeError):
    """El servidor de Stremio no responde o no hay nada reproduciéndose."""


def get_text(url: str, timeout: int = 45) -> str:
    request = urllib.request.Request(url, headers=USER_AGENT)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        data = response.read()
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", "replace")


def get_json(url: str, timeout: int = 45):
    return json.loads(get_text(url, timeout=timeout))


def check_server() -> None:
    try:
        get_text(config.STREMIO_URL + "/settings", timeout=5)
    except Exception as exc:  # noqa: BLE001 - cualquier fallo significa "no está"
        raise StremioError(
            "No encuentro el servidor de Stremio en %s. Abre Stremio y reproduce algo."
            % config.STREMIO_URL
        ) from exc


def active_torrent():
    """Devuelve ``(infohash, datos)`` del torrent que se está usando.

    Se elige el que contactó a sus trackers más recientemente, que en la
    práctica es el que está reproduciéndose.
    """
    data = get_json(config.STREMIO_URL + "/stats.json")
    best = None
    for info_hash, torrent in data.items():
        if not torrent.get("downloaded"):
            continue
        last_seen = max(
            [source.get("lastStarted", "") for source in (torrent.get("sources") or [])]
            or [""]
        )
        key = (last_seen, torrent.get("downloaded") or 0)
        if best is None or key > best[0]:
            best = (key, info_hash, torrent)
    if not best:
        raise StremioError("No hay ningún torrent activo. Pon la película en Stremio.")
    return best[1], best[2]


def find_files(torrent):
    """Devuelve ``(índice_del_srt, índice_del_video)`` del torrent."""
    files = torrent.get("files") or []
    subtitle = None
    video = None
    for index, item in enumerate(files):
        name = (item.get("name") or "").lower()
        if name.endswith((".srt", ".vtt")):
            if subtitle is None or item["length"] > files[subtitle]["length"]:
                subtitle = index
        elif name.endswith((".mp4", ".mkv", ".avi", ".mov", ".webm")):
            if video is None or item["length"] > files[video]["length"]:
                video = index
    return subtitle, video


def fetch_torrent_file(info_hash: str, index: int, timeout: int = 60) -> str:
    """Descarga un archivo del torrent a través del servidor local."""
    return get_text(
        "%s/%s/%d" % (config.STREMIO_URL, info_hash, index), timeout=timeout
    )


def fetch_subtitle(url: str, timeout: int = 60) -> str:
    """Descarga un subtítulo de internet usando el proxy del servidor de Stremio.

    Evita problemas de TLS/CORS y devuelve el SRT ya convertido a texto.
    """
    proxy = config.STREMIO_URL + "/subtitles.srt?from=" + urllib.parse.quote(url, safe="")
    return get_text(proxy, timeout=timeout)
