"""Lectura y escritura de subtítulos en formato SRT.

Los archivos que llegan de OpenSubtitles vienen con codificaciones y saltos de
línea de todo tipo (incluido el molesto ``\\r\\r\\n``), así que aquí se
normaliza todo antes de trabajar.
"""

import re

TIME_RE = re.compile(
    r"(\d\d):(\d\d):(\d\d)[,.](\d\d\d)\s*-->\s*(\d\d):(\d\d):(\d\d)[,.](\d\d\d)"
)

#: Líneas de publicidad que algunos subtítulos traen al principio.
AD_RE = re.compile(
    r"osdb\.link|opensubtitles\.org|tryray|watch online|subtitles downloaded",
    re.IGNORECASE,
)

Cue = tuple  # (inicio: float, fin: float, texto: str)


def normalize(text: str) -> str:
    """Unifica los saltos de línea a ``\\n``."""
    return text.replace("\r\r\n", "\n").replace("\r\n", "\n").replace("\r", "\n")


def parse(text: str) -> list:
    """Convierte el texto de un SRT en una lista de ``(inicio, fin, texto)``."""
    text = normalize(text)
    cues = []
    for block in re.split(r"\n\n+", text.strip()):
        match = TIME_RE.search(block)
        if not match:
            continue
        start = (
            int(match.group(1)) * 3600
            + int(match.group(2)) * 60
            + int(match.group(3))
            + int(match.group(4)) / 1000
        )
        end = (
            int(match.group(5)) * 3600
            + int(match.group(6)) * 60
            + int(match.group(7))
            + int(match.group(8)) / 1000
        )
        body = block[match.end():].strip()
        if AD_RE.search(body) and len(body) < 130:
            continue
        cues.append((start, end, body))
    return cues


def format_time(seconds: float) -> str:
    """Devuelve ``HH:MM:SS,mmm``."""
    seconds = max(0.0, seconds)
    hours = int(seconds // 3600)
    seconds -= hours * 3600
    minutes = int(seconds // 60)
    seconds -= minutes * 60
    whole = int(seconds)
    millis = int(round((seconds - whole) * 1000))
    if millis == 1000:
        whole += 1
        millis = 0
    return "%02d:%02d:%02d,%03d" % (hours, minutes, whole, millis)


def write(path, cues) -> None:
    """Escribe una lista de cues como SRT en UTF-8."""
    with open(path, "w", encoding="utf-8") as handle:
        for index, (start, end, body) in enumerate(cues, start=1):
            handle.write(
                "%d\n%s --> %s\n%s\n\n"
                % (index, format_time(start), format_time(end), body)
            )
