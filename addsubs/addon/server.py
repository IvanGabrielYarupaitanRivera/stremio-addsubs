"""Addon local de Stremio que publica los .srt de la carpeta ``Subtitulos``."""

import hashlib
import json
import os
import re
import sys
import urllib.parse
import http.server
from html import escape as html_escape

from .. import config

MANIFEST = {
    "id": "org.local.subtitulos",
    "version": config.VERSION,
    "name": "Subtitulos locales",
    "description": "Tus propios .srt puestos en la carpeta Subtitulos.",
    "resources": ["subtitles"],
    "types": ["movie", "series"],
    "idPrefixes": ["tt"],
    "catalogs": [],
    "behaviorHints": {"adult": False},
}

SUBTITLE_EXTENSIONS = (".srt", ".vtt")
IMDB_RE = re.compile(r"tt\d{6,9}")


def list_subtitles() -> list:
    """Nombres de los subtítulos disponibles en la carpeta."""
    os.makedirs(config.SUBS_DIR, exist_ok=True)
    return [
        name
        for name in sorted(os.listdir(config.SUBS_DIR))
        if os.path.isfile(os.path.join(config.SUBS_DIR, name))
        and name.lower().endswith(SUBTITLE_EXTENSIONS)
    ]


def detect_language(filename: str) -> str:
    """Idioma del subtítulo según el nombre del archivo."""
    name = filename.lower()
    if re.search(r"(^|[.\-_ ])(es|spa|esp|spanish|espanol)([.\-_ ]|$)", name):
        return "spa"
    if re.search(r"(^|[.\-_ ])(pt|por|portugues)([.\-_ ]|$)", name):
        return "por"
    return "eng"


def subtitles_for(request_id: str) -> list:
    """Subtítulos que corresponden a la película o serie pedida.

    Si hay archivos etiquetados con ese id de IMDb se devuelven solo esos; si
    no, se devuelven los que no llevan id (sirven para cualquier título).
    """
    files = list_subtitles()
    match = IMDB_RE.search(request_id or "")
    if not match:
        return [name for name in files if not IMDB_RE.search(name)]

    wanted = match.group(0)
    tagged = [name for name in files if wanted in IMDB_RE.findall(name)]
    if tagged:
        return tagged
    return [name for name in files if not IMDB_RE.search(name)]


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "SubsLocales/%s" % config.VERSION

    def log_message(self, fmt, *args):
        sys.stdout.write("  " + (fmt % args) + "\n")

    def _send(self, code, body, content_type="application/json; charset=utf-8"):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204, b"")

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        try:
            self._handle()
        except Exception:  # noqa: BLE001
            import traceback

            try:
                with open(os.path.join(config.ROOT, "error.log"), "a", encoding="utf-8") as handle:
                    handle.write(traceback.format_exc() + "\n")
            except Exception:  # noqa: BLE001
                pass
            try:
                self._send(500, "error interno", "text/plain; charset=utf-8")
            except Exception:  # noqa: BLE001
                pass

    def _handle(self):
        path = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        base = "http://%s:%d" % (config.HOST, config.PORT)

        if path in ("/manifest.json", "/manifest.json/"):
            return self._send(200, json.dumps(MANIFEST, ensure_ascii=False))

        if path.startswith("/subtitles/"):
            request_id = path[len("/subtitles/"):]
            if request_id.endswith(".json"):
                request_id = request_id[:-5]
            items = [
                {
                    "id": hashlib.md5(name.encode("utf-8")).hexdigest()[:16],
                    "url": base + "/sub/" + urllib.parse.quote(name),
                    "lang": detect_language(name),
                    "name": os.path.splitext(name)[0],
                }
                for name in subtitles_for(request_id)
            ]
            return self._send(200, json.dumps({"subtitles": items}, ensure_ascii=False))

        if path.startswith("/sub/"):
            name = os.path.basename(path[len("/sub/"):])
            full = os.path.join(config.SUBS_DIR, name)
            if not os.path.isfile(full):
                return self._send(404, "no existe", "text/plain; charset=utf-8")
            with open(full, "rb") as handle:
                data = handle.read()
            content_type = (
                "text/vtt; charset=utf-8"
                if name.lower().endswith(".vtt")
                else "text/plain; charset=utf-8"
            )
            return self._send(200, data, content_type)

        files = list_subtitles()
        rows = "".join("<li><code>%s</code></li>" % html_escape(name) for name in files) or (
            "<li><em>(vacía: pon aquí tus .srt)</em></li>"
        )
        page = """<!doctype html><meta charset="utf-8">
<title>Subtítulos locales para Stremio</title>
<body style="font-family:Segoe UI,sans-serif;background:#111;color:#eee;padding:28px;line-height:1.5">
<h2>Subtítulos locales para Stremio</h2>
<p>Servidor activo en <code>%s</code></p>
<p>URL para instalar el addon en Stremio:</p>
<p style="background:#222;padding:10px;border-radius:8px"><code>%s/manifest.json</code></p>
<p>Carpeta vigilada: <code>%s</code></p>
<ul>%s</ul>
</body>""" % (
            html_escape(base),
            html_escape(base),
            html_escape(str(config.SUBS_DIR)),
            rows,
        )
        return self._send(200, page, "text/html; charset=utf-8")


def main() -> int:
    os.makedirs(config.SUBS_DIR, exist_ok=True)
    try:
        server = http.server.ThreadingHTTPServer((config.HOST, config.PORT), Handler)
    except OSError as exc:
        print("No pude abrir el puerto %d (%s)." % (config.PORT, exc))
        print("Probablemente ya hay otra copia del servidor corriendo.")
        return 1

    print("Subtítulos locales listo.")
    print("  URL del addon: http://%s:%d/manifest.json" % (config.HOST, config.PORT))
    print("  Carpeta:       %s" % config.SUBS_DIR)
    print("  Deja esta ventana abierta mientras ves películas. Ctrl+C para salir.")
    if config.AUTO_ENABLED:
        try:
            from .. import watcher

            watcher.start_background()
            print("  Modo automático: activado (avisa cuando los subtítulos están listos).")
        except Exception as exc:  # noqa: BLE001 - el addon debe servir aunque falle esto
            print("  Modo automático no disponible: %s" % exc)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nCerrado.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
