"""Tipos compartidos del proyecto."""

from typing import List, NamedTuple


class Cue(NamedTuple):
    """Una línea de subtítulo.

    Attributes:
        start: segundo en el que aparece.
        end: segundo en el que desaparece.
        text: texto de la línea (puede tener varias líneas y etiquetas HTML).
    """

    start: float
    end: float
    text: str


class SyncResult(NamedTuple):
    """Resultado de ajustar un subtítulo contra su referencia.

    Attributes:
        accuracy: fracción de líneas que quedan sincronizadas (0.0 a 1.0).
        scale: factor de escala temporal (1.0 = mismo FPS).
        shift: desplazamiento en segundos (positivo = más tarde).
    """

    accuracy: float
    scale: float = 1.0
    shift: float = 0.0

    @property
    def percent(self) -> float:
        """La precisión en porcentaje, redondeada."""
        return round(self.accuracy * 100)

    @property
    def has_fps_correction(self) -> bool:
        """True si hubo que reescalar los tiempos (otro FPS)."""
        return abs(self.scale - 1.0) >= 0.0005


class TorrentFile(NamedTuple):
    """Un archivo dentro del torrent que Stremio está sirviendo."""

    index: int
    name: str
    length: int


class Torrent(NamedTuple):
    """El torrent en reproducción, tal como lo ve el servidor de Stremio."""

    info_hash: str
    name: str
    files: List[TorrentFile]
