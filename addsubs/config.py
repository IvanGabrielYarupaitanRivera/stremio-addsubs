"""Configuración y rutas del proyecto."""

import os
from pathlib import Path

VERSION = "1.0.0"

#: Raíz del repositorio (donde viven los lanzadores y la carpeta Subtitulos).
ROOT = Path(__file__).resolve().parent.parent

#: Carpeta donde se dejan los .srt que sirve el addon local.
SUBS_DIR = Path(os.environ.get("ADDSUBS_SUBS_DIR", ROOT / "Subtitulos"))

#: Servidor de streaming que levanta Stremio en local.
STREMIO_URL = os.environ.get("ADDSUBS_STREMIO_URL", "http://127.0.0.1:11470")

#: Puerto del addon local de subtítulos.
PORT = int(os.environ.get("ADDSUBS_PORT", "8991"))

#: Interfaz donde escucha el addon (solo local por seguridad).
HOST = os.environ.get("ADDSUBS_HOST", "127.0.0.1")

#: Idiomas que descarga por defecto (códigos de OpenSubtitles).
LANGS = ("spa", "eng")

#: Nombres legibles para los mensajes.
LANG_NAMES = {"spa": "español", "eng": "inglés", "por": "portugués", "ita": "italiano"}
