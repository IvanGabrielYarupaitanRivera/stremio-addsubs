"""Lectura y escritura de subtítulos en formato SRT.

Los archivos que llegan de OpenSubtitles traen codificaciones y saltos de línea
de todo tipo (incluido el molesto ``\\r\\r\\n``), así que aquí se normaliza todo
antes de trabajar.
"""

import re
from pathlib import Path
from typing import List, Sequence, Union

from .models import Cue

TIME_PATTERN = re.compile(
    r"(\d\d):(\d\d):(\d\d)[,.](\d\d\d)\s*-->\s*(\d\d):(\d\d):(\d\d)[,.](\d\d\d)"
)

#: Líneas de publicidad que algunos subtítulos traen al principio.
AD_PATTERN = re.compile(
    r"osdb\.link|opensubtitles\.org|tryray|watch online|subtitles downloaded",
    re.IGNORECASE,
)

#: Un bloque de publicidad nunca es más largo que esto.
AD_MAX_LENGTH = 130


def normalize(text: str) -> str:
    """Unifica los saltos de línea a ``\\n``."""
    return text.replace("\r\r\n", "\n").replace("\r\n", "\n").replace("\r", "\n")


def parse(text: str) -> List[Cue]:
    """Convierte el texto de un SRT en una lista de :class:`Cue`.

    Descarta los bloques de publicidad que algunos archivos incluyen al
    principio y los bloques sin marcas de tiempo.
    """
    cues: List[Cue] = []
    for block in re.split(r"\n\n+", normalize(text).strip()):
        match = TIME_PATTERN.search(block)
        if not match:
            continue
        start = _to_seconds(match.group(1), match.group(2), match.group(3), match.group(4))
        end = _to_seconds(match.group(5), match.group(6), match.group(7), match.group(8))
        body = block[match.end():].strip()
        if AD_PATTERN.search(body) and len(body) < AD_MAX_LENGTH:
            continue
        cues.append(Cue(start, end, body))
    return cues


def format_time(seconds: float) -> str:
    """Devuelve ``HH:MM:SS,mmm`` para un número de segundos."""
    seconds = max(0.0, seconds)
    hours, rest = divmod(seconds, 3600)
    minutes, rest = divmod(rest, 60)
    whole = int(rest)
    millis = int(round((rest - whole) * 1000))
    if millis == 1000:
        whole += 1
        millis = 0
    return "%02d:%02d:%02d,%03d" % (int(hours), int(minutes), whole, millis)


def write(path: Union[str, Path], cues: Sequence[Cue]) -> None:
    """Escribe una secuencia de cues como SRT en UTF-8."""
    with open(path, "w", encoding="utf-8") as handle:
        for index, cue in enumerate(cues, start=1):
            handle.write(
                "%d\n%s --> %s\n%s\n\n"
                % (index, format_time(cue.start), format_time(cue.end), cue.text)
            )


def _to_seconds(hours: str, minutes: str, seconds: str, millis: str) -> float:
    return int(hours) * 3600 + int(minutes) * 60 + int(seconds) + int(millis) / 1000
