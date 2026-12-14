"""Genera subtítulos sincronizados para lo que estés viendo en Stremio."""

import argparse
import os
import sys

from . import config, metadata, opensubtitles, stremio, subtitles, sync

MAX_CANDIDATES = 6
MAX_REFINE = 2


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="addsubs",
        description="Busca y sincroniza subtítulos para la película que estás viendo en Stremio.",
    )
    parser.add_argument(
        "--lang",
        default="spa",
        help="idioma a descargar (código de OpenSubtitles, por defecto spa)",
    )
    parser.add_argument(
        "--imdb",
        help="id de IMDb (tt1234567) para cuando el nombre del archivo no se reconoce",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="analiza y muestra el resultado sin escribir archivos",
    )
    parser.add_argument(
        "--verbose", "-v", action="store_true", help="muestra el detalle de cada candidato"
    )
    return parser


def _pick_reference(info_hash: str, subtitle_index, imdb: str, verbose: bool):
    """Devuelve el subtítulo en inglés que sirve de referencia para sincronizar."""
    if subtitle_index is not None:
        try:
            cues = subtitles.parse(stremio.fetch_torrent_file(info_hash, subtitle_index))
        except Exception as exc:  # noqa: BLE001
            print("   ! no pude leer el .srt del torrent: %s" % exc)
            cues = []
        if len(cues) > 50:
            print("   inglés del torrent: %d líneas" % len(cues))
            return cues

    print("   el torrent no trae .srt; busco inglés en OpenSubtitles...")
    candidates = opensubtitles.search(imdb, "eng")
    candidates.sort(key=lambda item: -int(item.get("SubDownloadsCnt") or 0))
    for candidate in candidates[:4]:
        try:
            cues = subtitles.parse(stremio.fetch_subtitle(candidate["SubDownloadLink"]))
        except Exception:  # noqa: BLE001
            continue
        if len(cues) > 100:
            if verbose:
                print("   usando: %s" % candidate.get("SubFileName"))
            return cues
    return []


def run(args) -> int:
    print("AddSubs %s — subtítulos para lo que estás viendo en Stremio" % config.VERSION)
    print("-" * 62)

    stremio.check_server()
    info_hash, torrent = stremio.active_torrent()
    print("Torrent: %s" % (torrent.get("name") or info_hash))

    subtitle_index, video_index = stremio.find_files(torrent)
    if video_index is None:
        print("No encontré el vídeo dentro del torrent.")
        return 1
    video_name = torrent["files"][video_index]["name"]
    release = os.path.splitext(video_name)[0]
    print("Archivo: %s" % video_name)

    if args.imdb:
        imdb, title, year = args.imdb, None, None
        print("Película: %s (indicada a mano)" % imdb)
    else:
        print("Identificando la película...")
        imdb, title, year = metadata.lookup(release)
        if not imdb:
            print("No pude identificar la película. Prueba con:  addsubs --imdb tt1234567")
            return 1
        print("Película: %s (%s)  %s" % (title, year, imdb))

    reference = _pick_reference(info_hash, subtitle_index, imdb, args.verbose)
    if not reference:
        print("No conseguí un subtítulo de referencia. Abortando.")
        return 1
    reference_starts = sorted(cue[0] for cue in reference)

    print("Buscando %s en OpenSubtitles..." % config.LANG_NAMES.get(args.lang, args.lang))
    candidates = opensubtitles.search(imdb, args.lang)
    if not candidates:
        print("No hay subtítulos en ese idioma para esta película.")
        return 1
    candidates = opensubtitles.rank(candidates, release)
    print("   %d candidatos" % len(candidates))

    ranked = []
    for candidate in candidates[:MAX_CANDIDATES]:
        name = candidate.get("SubFileName") or "?"
        try:
            cues = subtitles.parse(stremio.fetch_subtitle(candidate["SubDownloadLink"]))
        except Exception:  # noqa: BLE001
            continue
        if len(cues) < 100:
            continue
        accuracy, shift = sync.best_shift(cues, reference_starts)
        if args.verbose or accuracy >= 0.5:
            print("   %-56s %3.0f%% (desfase %+.1fs)" % (name[:56], accuracy * 100, shift))
        ranked.append((accuracy, cues, name))

    if not ranked:
        print("Ningún candidato sirvió.")
        return 1

    ranked.sort(key=lambda item: -item[0])
    best = None
    for accuracy, cues, name in ranked[:MAX_REFINE]:
        accuracy, scale, shift = sync.best_fit(cues, reference_starts)
        if accuracy > (best[0] if best else -1):
            best = (accuracy, scale, shift, cues, name)

    accuracy, scale, shift, cues, name = best
    print("-" * 62)
    print("Elegido: %s" % name)
    fps_note = "" if abs(scale - 1.0) < 0.0005 else " + corrección de FPS x%.3f" % scale
    print("Sincronía: %.0f%% de las líneas (desfase %+.1fs%s)" % (accuracy * 100, shift, fps_note))
    if accuracy < 0.5:
        print("OJO: sincronía baja. Puede que no exista un subtítulo para este release.")

    if args.dry_run:
        print("(dry-run: no se escribió nada)")
        return 0

    base = "%s (%s) [%s]" % (title, year, imdb) if title else imdb
    os.makedirs(config.SUBS_DIR, exist_ok=True)
    reference_path = os.path.join(config.SUBS_DIR, base + ".en.srt")
    target_path = os.path.join(config.SUBS_DIR, base + "." + _short(args.lang) + ".srt")
    subtitles.write(reference_path, reference)
    subtitles.write(target_path, sync.apply_fit(cues, scale, shift))

    print("Guardado:")
    print("   " + reference_path)
    print("   " + target_path)
    print("")
    print("En Stremio: menú de subtítulos → idioma → 'Subtitulos locales'.")
    return 0


def _short(lang: str) -> str:
    return {"spa": "es", "eng": "en", "por": "pt", "ita": "it"}.get(lang, lang)


def main(argv=None) -> int:
    try:  # consolas de Windows con codificación antigua
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:  # noqa: BLE001
        pass
    args = build_parser().parse_args(argv)
    try:
        return run(args)
    except stremio.StremioError as exc:
        print(str(exc))
        return 1
    except KeyboardInterrupt:
        print("\nCancelado.")
        return 130
    except Exception:  # noqa: BLE001 - queremos ver el error completo
        import traceback

        traceback.print_exc()
        return 1


if __name__ == "__main__":
    sys.exit(main())
