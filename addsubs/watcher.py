"""Modo automático: detecta una reproducción nueva y genera los subtítulos solo.

El servidor local (que ya arranca oculto al iniciar sesión en Windows) lanza
este vigilante en un hilo. Cada pocos segundos pregunta al servidor de Stremio
qué torrent está activo; si es uno nuevo, espera unos segundos para confirmar
que es una reproducción de verdad y ejecuta el mismo flujo de `AddSubs` sin
que haya que tocar nada.

Aviso importante: Stremio pide la lista de subtítulos al empezar la
reproducción. La generación tarda unos segundos, así que tras el aviso hay que
pausar y reanudar una vez (o volver a entrar a la película) para que el menú
muestre la pista nueva.
"""

import contextlib
import io
import json
import os
import threading
import time
from pathlib import Path

from . import cli, config, metadata, stremio

LOG_MAX_BYTES = 128 * 1024

#: Si la generación falla, se reintenta por su cuenta pasados estos segundos…
RETRY_SECONDS = 120
#: …hasta este número de intentos por reproducción.
MAX_ATTEMPTS = 3


def _log(message: str) -> None:
    """Añade una línea al registro del vigilante (y a la consola si existe)."""
    if not message:
        return
    line = "%s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), message)
    try:
        print("  [auto] " + message, flush=True)
    except Exception:  # noqa: BLE001 - sin consola (pythonw) no pasa nada
        pass
    try:
        path = config.ROOT / "watcher.log"
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(line)
        if path.stat().st_size > LOG_MAX_BYTES:
            tail = path.read_text(encoding="utf-8", errors="replace")[-LOG_MAX_BYTES // 2 :]
            path.write_text(tail, encoding="utf-8")
    except OSError:
        pass


def has_subtitles(imdb: str) -> bool:
    """True si ya hay algún subtítulo guardado para esa película."""
    try:
        names = os.listdir(config.SUBS_DIR)
    except OSError:
        return False
    return any("[%s]" % imdb in name for name in names)


class Watcher:
    """Vigila la reproducción activa y lanza la generación cuando cambia.

    Las dependencias se pueden inyectar para probarlo sin red ni Stremio.
    """

    def __init__(
        self,
        get_torrent=None,
        run_pipeline=None,
        notify=None,
        existing=None,
        lookup=None,
        state_path=None,
        clock=None,
    ):
        self.get_torrent = get_torrent or stremio.active_torrent
        self.run_pipeline = run_pipeline or self._run_cli
        self.notify = notify or _notify
        self.existing = existing or has_subtitles
        self.lookup = lookup or metadata.lookup
        self.state_path = Path(state_path) if state_path else config.ROOT / "watcher.json"
        self.clock = clock or time.monotonic
        self.state = self._load()
        self._pending_hash = None
        self._pending_since = 0.0

    def _load(self):
        try:
            data = json.loads(self.state_path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}

    def _save(self):
        try:
            self.state_path.write_text(
                json.dumps(self.state, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        except OSError:
            pass

    def _clear_pending(self):
        self._pending_hash = None

    def _finish(self, info_hash, result, imdb=None, title=None, year=None):
        attempts = 0
        if result == "fail":
            previous = self.state.get("last_hash")
            if previous in (None, info_hash):
                attempts = int(self.state.get("attempts") or 0)
            attempts += 1
        self.state = {
            "last_hash": info_hash,
            "last_result": result,
            "attempts": attempts,
            "last_imdb": imdb,
            "last_title": title,
            "last_year": year,
            "last_at": int(time.time()),
        }
        self._save()

    def tick(self, now=None):
        """Una pasada del vigilante. Devuelve qué hizo:

        ``idle`` (sin reproducción), ``waiting`` (torrent nuevo, confirmando),
        ``already`` (esa reproducción ya se procesó), ``skip`` (no hay vídeo o
        ya había subtítulos), ``done`` (generados) o ``fail``.
        """
        now = self.clock() if now is None else now
        try:
            torrent = self.get_torrent()
        except stremio.StremioError:
            self._clear_pending()
            return "idle"

        info_hash = torrent.info_hash
        if info_hash == self.state.get("last_hash"):
            failed = self.state.get("last_result") == "fail"
            attempts = int(self.state.get("attempts") or 0)
            retry_at = int(self.state.get("last_at") or 0) + RETRY_SECONDS
            if failed and attempts < MAX_ATTEMPTS and time.time() >= retry_at:
                # un fallo (red, API caída) no condena la reproducción: se reintenta
                self.state["last_hash"] = None
                self._clear_pending()
            else:
                self._clear_pending()
                return "already"

        if info_hash != self._pending_hash:
            self._pending_hash = info_hash
            self._pending_since = now
            _log("Reproducción detectada: %s" % torrent.name)
            return "waiting"

        if now - self._pending_since < config.SETTLE_SECONDS:
            return "waiting"

        self._clear_pending()
        video = stremio.find_files(torrent)[1]
        if video is None:
            _log("Torrent sin vídeo reconocible; se omite: %s" % torrent.name)
            self._finish(info_hash, "skip")
            return "skip"

        release = os.path.splitext(video.name)[0]
        movie = None
        for candidate in (release, torrent.name):
            try:
                movie = self.lookup(candidate)
            except Exception:  # noqa: BLE001
                movie = None
            if movie:
                break
        imdb = getattr(movie, "imdb", None)
        title = getattr(movie, "title", None) or release
        year = getattr(movie, "year", None) or ""

        if imdb and self.existing(imdb):
            self._finish(info_hash, "exists", imdb, title, year)
            _log("Ya había subtítulos para %s [%s]; no se repite." % (title, imdb))
            return "skip"

        _log("Generando subtítulos para %s..." % title)
        ok = False
        try:
            ok = bool(self.run_pipeline())
        except Exception as exc:  # noqa: BLE001
            _log("Fallo generando subtítulos: %s" % exc)

        if ok:
            self._finish(info_hash, "ok", imdb, title, year)
            _log("Subtítulos listos para %s." % title)
            self.notify(
                "Subtítulos listos",
                "%s (%s)\nPausa y dale play para verlos." % (title, year or "—"),
            )
            return "done"

        self._finish(info_hash, "fail", imdb, title, year)
        _log("No se pudieron generar subtítulos para %s." % title)
        return "fail"

    @staticmethod
    def _run_cli():
        buffer = io.StringIO()
        with contextlib.redirect_stdout(buffer):
            code = cli.main([])
        output = buffer.getvalue().strip()
        if output:
            _log(output)
        return code == 0

    def run_forever(self):
        _log(
            "Modo automático activado (sondeo cada %ds, espera de %ds)."
            % (config.POLL_INTERVAL, config.SETTLE_SECONDS)
        )
        while True:
            try:
                self.tick()
            except Exception as exc:  # noqa: BLE001 - el vigilante nunca debe morir
                _log("Error inesperado en el vigilante: %s" % exc)
            time.sleep(config.POLL_INTERVAL)


def start_background():
    """Arranca el vigilante en un hilo daemon (lo usa el servidor local)."""
    watcher = Watcher()
    thread = threading.Thread(target=watcher.run_forever, name="addsubs-watcher", daemon=True)
    thread.start()
    return thread


def _notify(title, message):
    try:
        from . import notify as notifier

        notifier.notify(title, message)
    except Exception:  # noqa: BLE001 - el aviso es opcional
        pass


if __name__ == "__main__":
    Watcher().run_forever()
