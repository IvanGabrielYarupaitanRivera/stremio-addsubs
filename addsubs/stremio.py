"""Cliente del servidor de streaming que Stremio levanta en local.

Stremio expone en ``127.0.0.1:11470`` el torrent que está reproduciendo. De ahí
sacamos el nombre del release, la lista de archivos y el ``.srt`` que algunos
torrents traen dentro. También sirve de proxy para descargar subtítulos de
internet sin pelearse con TLS ni con CORS.
"""

import json
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

from . import config
from .models import Torrent, TorrentFile

USER_AGENT = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

VIDEO_EXTENSIONS = (".mp4", ".mkv", ".avi", ".mov", ".webm")
SUBTITLE_EXTENSIONS = (".srt", ".vtt")

#: Codificaciones que usan los subtítulos que circulan por ahí.
ENCODINGS = ("utf-8-sig", "utf-8", "cp1252", "latin-1")


class StremioError(RuntimeError):
    """El servidor de Stremio no responde o no hay nada reproduciéndose."""


def get_text(url: str, timeout: int = 45) -> str:
    """Descarga una URL y devuelve el texto ya decodificado."""
    request = urllib.request.Request(url, headers=USER_AGENT)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        data = response.read()
    return _decode(data)


def get_json(url: str, timeout: int = 45) -> Any:
    """Descarga una URL y devuelve el JSON."""
    return json.loads(get_text(url, timeout=timeout))


def check_server() -> None:
    """Comprueba que el servidor de Stremio esté escuchando.

    Raises:
        StremioError: si no responde.
    """
    try:
        get_text(config.STREMIO_URL + "/settings", timeout=5)
    except Exception as exc:  # noqa: BLE001 - cualquier fallo significa "no está"
        raise StremioError(
            "No encuentro el servidor de Stremio en %s. Abre Stremio y reproduce algo."
            % config.STREMIO_URL
        ) from exc


def active_torrent() -> Torrent:
    """Devuelve el torrent que se está usando.

    Se elige el que contactó a sus trackers más recientemente, que en la
    práctica es el que está reproduciéndose. No se exige ``downloaded > 0``:
    una película pausada puede seguir siendo el torrent activo aunque el
    contador de descarga figure en cero.

    Raises:
        StremioError: si no hay ningún torrent con archivos.
    """
    data: Dict[str, Dict[str, Any]] = get_json(config.STREMIO_URL + "/stats.json")
    best_key = None
    best_torrent = None

    for info_hash, item in data.items():
        if not item.get("files"):
            continue
        sources = item.get("sources") or []
        last_seen = max([source.get("lastStarted", "") for source in sources] or [""])
        key = (last_seen, item.get("downloaded") or 0)
        if best_key is None or key > best_key:
            best_key = key
            best_torrent = _to_torrent(info_hash, item)

    if best_torrent is None:
        raise StremioError("No hay ningún torrent activo. Pon la película en Stremio.")
    return best_torrent


def find_files(torrent: Torrent) -> Tuple[Optional[TorrentFile], Optional[TorrentFile]]:
    """Devuelve ``(subtítulo, vídeo)``; el subtítulo es el ``.srt`` más grande."""
    subtitle: Optional[TorrentFile] = None
    video: Optional[TorrentFile] = None
    for item in torrent.files:
        name = item.name.lower()
        if name.endswith(SUBTITLE_EXTENSIONS):
            if subtitle is None or item.length > subtitle.length:
                subtitle = item
        elif name.endswith(VIDEO_EXTENSIONS):
            if video is None or item.length > video.length:
                video = item
    return subtitle, video


def fetch_torrent_file(torrent: Torrent, item: TorrentFile, timeout: int = 60) -> str:
    """Descarga un archivo del torrent a través del servidor local."""
    url = "%s/%s/%d" % (config.STREMIO_URL, torrent.info_hash, item.index)
    return get_text(url, timeout=timeout)


def fetch_subtitle(url: str, timeout: int = 60) -> str:
    """Descarga un subtítulo de internet usando el proxy del servidor de Stremio.

    Evita problemas de TLS y CORS, y devuelve el SRT ya convertido a texto.
    """
    proxy = config.STREMIO_URL + "/subtitles.srt?from=" + urllib.parse.quote(url, safe="")
    return get_text(proxy, timeout=timeout)


def _decode(data: bytes) -> str:
    for encoding in ENCODINGS:
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", "replace")


def _to_torrent(info_hash: str, item: Dict[str, Any]) -> Torrent:
    files: List[TorrentFile] = [
        TorrentFile(index, entry.get("name") or "", int(entry.get("length") or 0))
        for index, entry in enumerate(item.get("files") or [])
    ]
    return Torrent(info_hash, item.get("name") or info_hash, files)
