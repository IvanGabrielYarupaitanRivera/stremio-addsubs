"""Sincronización de subtítulos contra una referencia.

Hay dos problemas distintos y dos soluciones:

* **Desfase constante** (el subtítulo empieza antes o después de donde toca):
  basta con sumar o restar segundos. Ver :func:`best_shift`.
* **Velocidad distinta** (típico de un subtítulo de DVD PAL a 25 fps usado en
  una copia a 23.976): además hay que reescalar los tiempos. Ver
  :func:`best_fit`.

Ambas funciones devuelven un :class:`~addsubs.models.SyncResult` con la
precisión conseguida, la escala y el desfase a aplicar.
"""

import bisect
from typing import Iterable, List, Sequence

from .models import Cue, SyncResult

#: Margen (segundos) para considerar que una línea encaja con la referencia.
TOLERANCE = 0.3

#: Rango de desfases que se exploran, en segundos.
MAX_SHIFT = 8.0
SHIFT_STEP = 0.1

#: Escalas que se consideran (0.90x a 1.10x cubre 25↔23.976 y 29.97↔23.976).
MIN_SCALE = 0.90
MAX_SCALE = 1.10


def score(starts: Sequence[float], reference: Sequence[float], shift: float) -> float:
    """Fracción de líneas que caen a menos de :data:`TOLERANCE` de la referencia."""
    hits = 0
    for start in starts:
        target = start + shift
        index = bisect.bisect_left(reference, target)
        if index < len(reference) and abs(reference[index] - target) < TOLERANCE:
            hits += 1
        elif index > 0 and abs(reference[index - 1] - target) < TOLERANCE:
            hits += 1
    return hits / max(1, len(starts))


def best_shift(cues: Sequence[Cue], reference: Sequence[float]) -> SyncResult:
    """Busca el desfase constante que mejor encaja.

    El barrido tiene una meseta (con 0,3 s de margen varios desfases puntúan
    igual), así que después se afina con la mediana de los residuos reales.
    """
    starts = [cue.start for cue in cues]
    accuracy, coarse = _scan_shifts(starts, reference)

    residuals = _matched_residuals(starts, reference, coarse)
    if len(residuals) >= 5:
        refined = round(coarse + _median(residuals), 2)
        refined_accuracy = score(starts, reference, refined)
        if refined_accuracy >= accuracy - 0.02:
            return SyncResult(refined_accuracy, 1.0, refined)
    return SyncResult(accuracy, 1.0, coarse)


def best_fit(cues: Sequence[Cue], reference: Sequence[float]) -> SyncResult:
    """Busca escala y desfase para corregir también subtítulos de otro FPS.

    La escala se estima comparando la duración de ambos subtítulos (un subtítulo
    de 25 fps "dura" menos), se prueban valores alrededor y se afina el desfase.
    """
    estimate = _estimate_scale(cues, reference)
    scales = sorted(
        {1.0, round(estimate, 4)}
        | {round(estimate + delta * 0.001, 4) for delta in (-2, -1, 1, 2)}
    )
    scales = [value for value in scales if MIN_SCALE <= value <= MAX_SCALE]

    best = SyncResult(-1.0, 1.0, 0.0)
    for scale in scales:
        starts = [cue.start * scale for cue in cues]
        for step in range(-40, 41):
            shift = step * 0.25
            accuracy = _fit_score(starts, reference, shift, stride=4)
            if accuracy > best.accuracy:
                best = SyncResult(accuracy, scale, shift)

    return _refine(best, cues, reference)


def apply_fit(cues: Iterable[Cue], result: SyncResult) -> List[Cue]:
    """Devuelve los cues con la escala y el desfase de ``result`` aplicados."""
    return [
        Cue(cue.start * result.scale + result.shift, cue.end * result.scale + result.shift, cue.text)
        for cue in cues
    ]


# --------------------------------------------------------------------------
# Internos
# --------------------------------------------------------------------------


def _scan_shifts(starts: Sequence[float], reference: Sequence[float]):
    best_accuracy = -1.0
    best_shift = 0.0
    shift = -MAX_SHIFT
    while shift <= MAX_SHIFT + 1e-9:
        accuracy = score(starts, reference, shift)
        if accuracy > best_accuracy:
            best_accuracy = accuracy
            best_shift = round(shift, 2)
        shift = round(shift + SHIFT_STEP, 2)
    return best_accuracy, best_shift


def _fit_score(
    starts: Sequence[float], reference: Sequence[float], shift: float, stride: int = 1
) -> float:
    hits = 0
    total = 0
    for start in starts[::stride]:
        target = start + shift
        index = bisect.bisect_left(reference, target)
        if index < len(reference) and abs(reference[index] - target) < TOLERANCE:
            hits += 1
        elif index > 0 and abs(reference[index - 1] - target) < TOLERANCE:
            hits += 1
        total += 1
    return hits / max(1, total)


def _refine(result: SyncResult, cues: Sequence[Cue], reference: Sequence[float]) -> SyncResult:
    """Afina escala y desfase alrededor del mejor resultado de la pasada gruesa."""
    best = SyncResult(-1.0, result.scale, result.shift)
    for scale_step in range(-10, 11):
        scale = round(result.scale + scale_step * 0.0002, 5)
        starts = [cue.start * scale for cue in cues]
        for shift_step in range(-4, 5):
            shift = round(result.shift + shift_step * 0.05, 2)
            accuracy = _fit_score(starts, reference, shift)
            if accuracy > best.accuracy:
                best = SyncResult(accuracy, scale, shift)

    starts = [cue.start * best.scale for cue in cues]
    residuals = _matched_residuals(starts, reference, best.shift)
    if len(residuals) >= 5:
        refined = round(best.shift + _median(residuals), 2)
        refined_accuracy = _fit_score(starts, reference, refined)
        if refined_accuracy >= best.accuracy - 0.02:
            return SyncResult(refined_accuracy, best.scale, refined)
    return best


def _estimate_scale(cues: Sequence[Cue], reference: Sequence[float]) -> float:
    span_cues = max(1.0, cues[-1].start - cues[0].start)
    span_reference = reference[-1] - reference[0]
    return span_reference / span_cues


def _matched_residuals(
    starts: Sequence[float], reference: Sequence[float], shift: float, tolerance: float = 0.6
) -> List[float]:
    """Diferencia entre cada línea y la más cercana de la referencia."""
    residuals: List[float] = []
    for start in starts:
        target = start + shift
        index = bisect.bisect_left(reference, target)
        candidates = [reference[j] for j in (index - 1, index) if 0 <= j < len(reference)]
        if not candidates:
            continue
        closest = min(candidates, key=lambda value: abs(value - target))
        if abs(closest - target) <= tolerance:
            residuals.append(closest - target)
    return residuals


def _median(values: Sequence[float]) -> float:
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2
