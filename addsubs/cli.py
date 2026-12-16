"""Interfaz de línea de comandos: subtítulos para lo que estés viendo."""

import argparse
import os
import re
import sys
from typing import List, Optional, Sequence, Tuple

from . import config, metadata, opensubtitles, stremio, subtitles, sync
from .models import Cue, SyncResult

MAX_CANDIDATES = 6
MAX_REFINED = 2

LANG_EXTENSIONS = {"spa": "es", "eng": "en", "por": "pt", "ita": "it"}


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="addsubs",
        description="Busca y sincroniza subtítulos para la película que estás viendo en Stremio.",
    )
    parser.add_argument(
        "--lang", default="spa", help="idioma a descargar (código de OpenSubtitles, por defecto spa)"
    )
    parser.add_argument(
        "--imdb", help="id de IMDb (tt1234567) para cuando el nombre del archivo no se reconoce"
    )
    parser.add_argument("--dry-run", action="store_true", help="analiza sin escribir archivos")
    parser.add_argument("--verbose", "-v", action="store_true", help="detalle de cada candidato")
    parser.add_argument("--version", action="version", version="%(prog)s " + config.VERSION)
    return parser


def run(args: argparse.Namespace) -> int:
    """Ejecuta el flujo completo. Devuelve el código de salida."""
    _say("AddSubs %s — subtítulos para lo que estás viendo en Stremio" % config.VERSION)
    _say("-" * 62)

    stremio.check_server()
    torrent = stremio.active_torrent()
    _say("Torrent: %s" % torrent.name)

    subtitle_file, video_file = stremio.find_files(torrent)
    if video_file is None:
        _say("No encontré el vídeo dentro del torrent.")
        return 1
    release = os.path.splitext(video_file.name)[0]
    _say("Archivo: %s" % video_file.name)

    movie = _identify(release, args.imdb, torrent.name)
    if not movie:
        _say("No pude identificar la película. Prueba con:  addsubs --imdb tt1234567")
        return 1
    if not re.fullmatch(r"tt\d{6,9}", movie.imdb or ""):
        _say("El id de IMDb debe tener el formato tt1234567 (recibido: %s)." % movie.imdb)
        return 1
    _say("Película: %s (%s)  %s" % (movie.title, movie.year, movie.imdb))

    reference = _reference_cues(torrent, subtitle_file, movie.imdb, args.verbose)
    if not reference:
        _say("No conseguí un subtítulo de referencia. Abortando.")
        return 1
    reference_starts = sorted(cue.start for cue in reference)

    chosen = _choose_candidate(movie.imdb, release, reference_starts, args)
    if chosen is None:
        _say("Ningún candidato sirvió.")
        return 1

    result, cues, name = chosen
    _say("-" * 62)
    _say("Elegido: %s" % name)
    _say(_describe(result))
    if result.accuracy < 0.5:
        _say("OJO: sincronía baja. Puede que no exista un subtítulo para este release.")

    if args.dry_run:
        _say("(dry-run: no se escribió nada)")
        return 0

    _save(movie, reference, cues, result, args.lang)
    return 0


# --------------------------------------------------------------------------
# Pasos
# --------------------------------------------------------------------------


def _identify(release: str, imdb: Optional[str], fallback_name: Optional[str] = None) -> metadata.Lookup:
    if imdb:
        _say("Película: %s (indicada a mano)" % imdb)
        return metadata.Lookup(imdb, None, None)
    _say("Identificando la película...")
    movie = metadata.lookup(release)
    if not movie and fallback_name and fallback_name != release:
        # el nombre del torrent a veces trae el año que falta en el archivo
        movie = metadata.lookup(fallback_name)
    return movie


def _reference_cues(torrent, subtitle_file, imdb: str, verbose: bool) -> List[Cue]:
    """Subtítulo que sirve de referencia para medir la sincronía."""
    if subtitle_file is not None:
        try:
            cues = subtitles.parse(stremio.fetch_torrent_file(torrent, subtitle_file))
        except Exception as exc:  # noqa: BLE001
            _say("   ! no pude leer el .srt del torrent: %s" % exc)
            cues = []
        if len(cues) > 50:
            _say("   inglés del torrent: %d líneas" % len(cues))
            return cues

    _say("   el torrent no trae .srt; busco inglés en OpenSubtitles...")
    candidates = opensubtitles.search(imdb, "eng")
    candidates.sort(key=lambda candidate: -opensubtitles.downloads_of(candidate))
    for candidate in candidates[:4]:
        try:
            cues = subtitles.parse(stremio.fetch_subtitle(opensubtitles.link_of(candidate)))
        except Exception:  # noqa: BLE001
            continue
        if len(cues) > 100:
            if verbose:
                _say("   usando: %s" % opensubtitles.name_of(candidate))
            return cues
    return []


def _choose_candidate(imdb: str, release: str, reference_starts, args) -> Optional[Tuple]:
    """Prueba los candidatos y devuelve ``(resultado, cues, nombre)`` del mejor."""
    language = config.LANG_NAMES.get(args.lang, args.lang)
    _say("Buscando %s en OpenSubtitles..." % language)
    candidates = opensubtitles.search(imdb, args.lang)
    if not candidates:
        _say("No hay subtítulos en ese idioma para esta película.")
        return None
    candidates = opensubtitles.rank(candidates, release)
    _say("   %d candidatos" % len(candidates))

    scored = []
    for candidate in candidates[:MAX_CANDIDATES]:
        name = opensubtitles.name_of(candidate)
        try:
            cues = subtitles.parse(stremio.fetch_subtitle(opensubtitles.link_of(candidate)))
        except Exception:  # noqa: BLE001
            continue
        if len(cues) < 100:
            continue
        result = sync.best_shift(cues, reference_starts)
        if args.verbose or result.accuracy >= 0.5:
            _say("   %-56s %3.0f%% (desfase %+.1fs)" % (name[:56], result.percent, result.shift))
        scored.append((result.accuracy, cues, name))

    if not scored:
        return None

    scored.sort(key=lambda item: -item[0])
    best = None
    for _, cues, name in scored[:MAX_REFINED]:
        result = sync.best_fit(cues, reference_starts)
        if best is None or result.accuracy > best[0].accuracy:
            best = (result, cues, name)
    return best


_RESERVED_NAMES = (
    {"CON", "PRN", "AUX", "NUL"}
    | {"COM%d" % index for index in range(1, 10)}
    | {"LPT%d" % index for index in range(1, 10)}
)
MAX_BASE_LENGTH = 120


def safe_filename(name: str) -> str:
    """Nombre de archivo válido en Windows (sin ``:``, ``/``, ``\\``, ``?``…).

    Un título como ``Captain America: The First Avenger`` llevaría dos puntos:
    en Windows eso crea un flujo alternativo (ADS) en vez de un archivo normal.
    También evita nombres reservados (CON, NUL, COM1…) y recorta a 120
    caracteres para no pasar el límite de ruta.
    """
    cleaned = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", name or "")
    cleaned = re.sub(r"\s+", " ", cleaned).strip().rstrip(".")
    if not cleaned:
        return "subtitulo"
    if cleaned.split(".", 1)[0].strip().upper() in _RESERVED_NAMES:
        cleaned = "_" + cleaned
    if len(cleaned) > MAX_BASE_LENGTH:
        cleaned = cleaned[:MAX_BASE_LENGTH].rstrip(" .")
    return cleaned


def _save(movie, reference: List[Cue], cues: List[Cue], result: SyncResult, lang: str) -> None:
    base = (
        safe_filename("%s (%s) [%s]" % (movie.title, movie.year, movie.imdb))
        if movie.title
        else movie.imdb
    )
    os.makedirs(config.SUBS_DIR, exist_ok=True)
    reference_path = os.path.join(config.SUBS_DIR, base + ".en.srt")
    target_path = os.path.join(
        config.SUBS_DIR, base + "." + LANG_EXTENSIONS.get(lang, lang) + ".srt"
    )
    subtitles.write(reference_path, reference)
    subtitles.write(target_path, sync.apply_fit(cues, result))

    _say("Guardado:")
    _say("   " + reference_path)
    _say("   " + target_path)
    _say("")
    _say("En Stremio: menú de subtítulos → idioma → 'Subtitulos locales'.")


def _describe(result: SyncResult) -> str:
    extra = " + corrección de FPS x%.3f" % result.scale if result.has_fps_correction else ""
    return "Sincronía: %d%% de las líneas (desfase %+.1fs%s)" % (
        result.percent,
        result.shift,
        extra,
    )


def _say(message: str) -> None:
    print(message, flush=True)


def main(argv: Optional[Sequence[str]] = None) -> int:
    _configure_stdout()
    args = build_parser().parse_args(argv)
    try:
        return run(args)
    except stremio.StremioError as exc:
        _say(str(exc))
        return 1
    except KeyboardInterrupt:
        _say("\nCancelado.")
        return 130
    except Exception:  # noqa: BLE001 - queremos ver el error completo
        import traceback

        traceback.print_exc()
        return 1


def _configure_stdout() -> None:
    """Consolas de Windows con codificación antigua."""
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:  # noqa: BLE001
            pass


if __name__ == "__main__":
    sys.exit(main())
