"""Sincronización de subtítulos contra una referencia.

Dos problemas distintos, dos soluciones:

* **Desfase constante** (el subtítulo empieza antes o después): basta con sumar
  o restar segundos. Ver :func:`best_shift`.
* **Velocidad distinta** (típico de un subtítulo de DVD PAL a 25 fps usado en
  una copia a 23.976): además hay que reescalar los tiempos. Ver
  :func:`best_fit`.
"""

import bisect

TOLERANCE = 0.3  # segundos de margen para considerar que una línea "encaja"


def score(starts, ref_starts, shift: float) -> float:
    """Porcentaje de líneas que caen a menos de 0.3 s de una línea de referencia."""
    hits = 0
    for start in starts:
        target = start + shift
        index = bisect.bisect_left(ref_starts, target)
        if index < len(ref_starts) and abs(ref_starts[index] - target) < TOLERANCE:
            hits += 1
        elif index > 0 and abs(ref_starts[index - 1] - target) < TOLERANCE:
            hits += 1
    return hits / max(1, len(starts))


def best_shift(cues, ref_starts, limit: float = 8.0, step: float = 0.1):
    """Busca el desfase constante que mejor encaja. Devuelve (acierto, desfase).

    El barrido tiene una meseta (con 0.3 s de margen, varios desfases puntúan
    igual), así que después se afina con la mediana de los residuos reales.
    """
    starts = [cue[0] for cue in cues]
    best = (-1.0, 0.0)
    shift = -limit
    while shift <= limit + 1e-9:
        value = score(starts, ref_starts, shift)
        if value > best[0]:
            best = (value, round(shift, 2))
        shift = round(shift + step, 2)

    accuracy, coarse = best
    residuals = matched_residuals(starts, ref_starts, coarse)
    if len(residuals) >= 5:
        refined = round(coarse + median(residuals), 2)
        refined_score = score(starts, ref_starts, refined)
        if refined_score >= accuracy - 0.02:
            return refined_score, refined
    return best


def matched_residuals(starts, ref_starts, shift: float, tolerance: float = 0.6):
    """Diferencias entre cada línea y la más cercana de la referencia."""
    residuals = []
    for start in starts:
        target = start + shift
        index = bisect.bisect_left(ref_starts, target)
        near = [ref_starts[j] for j in (index - 1, index) if 0 <= j < len(ref_starts)]
        if not near:
            continue
        closest = min(near, key=lambda value: abs(value - target))
        if abs(closest - target) <= tolerance:
            residuals.append(closest - target)
    return residuals


def median(values):
    ordered = sorted(values)
    middle = len(ordered) // 2
    if len(ordered) % 2:
        return ordered[middle]
    return (ordered[middle - 1] + ordered[middle]) / 2


def _fit_score(starts, ref_starts, shift: float, stride: int = 1) -> float:
    hits = 0
    total = 0
    for start in starts[::stride]:
        target = start + shift
        index = bisect.bisect_left(ref_starts, target)
        if index < len(ref_starts) and abs(ref_starts[index] - target) < TOLERANCE:
            hits += 1
        elif index > 0 and abs(ref_starts[index - 1] - target) < TOLERANCE:
            hits += 1
        total += 1
    return hits / max(1, total)


def best_fit(cues, ref_starts):
    """Busca (escala, desfase) para corregir también subtítulos de otro FPS.

    La escala se estima comparando la duración de ambos subtítulos (un sub de
    25 fps "dura" menos), se prueban valores alrededor y se afina el desfase.

    Devuelve ``(acierto, escala, desfase)``.
    """
    first_cue, last_cue = cues[0][0], cues[-1][0]
    first_ref, last_ref = ref_starts[0], ref_starts[-1]
    span = max(1.0, last_cue - first_cue)
    estimate = (last_ref - first_ref) / span

    scales = sorted(
        {1.0, round(estimate, 4)}
        | {round(estimate + delta * 0.001, 4) for delta in (-2, -1, 1, 2)}
    )
    scales = [value for value in scales if 0.90 <= value <= 1.10]

    best = (-1.0, 1.0, 0.0)
    for scale in scales:
        starts = [cue[0] * scale for cue in cues]
        for step in range(-40, 41):
            shift = step * 0.25
            value = _fit_score(starts, ref_starts, shift, stride=4)
            if value > best[0]:
                best = (value, scale, shift)

    _, scale0, shift0 = best
    best = (-1.0, scale0, shift0)
    for delta_scale in range(-10, 11):
        scale = round(scale0 + delta_scale * 0.0002, 5)
        starts = [cue[0] * scale for cue in cues]
        for delta_shift in range(-4, 5):
            shift = round(shift0 + delta_shift * 0.05, 2)
            value = _fit_score(starts, ref_starts, shift)
            if value > best[0]:
                best = (value, scale, shift)

    accuracy, scale, shift = best
    starts = [cue[0] * scale for cue in cues]
    residuals = matched_residuals(starts, ref_starts, shift)
    if len(residuals) >= 5:
        refined = round(shift + median(residuals), 2)
        refined_score = _fit_score(starts, ref_starts, refined)
        if refined_score >= accuracy - 0.02:
            return refined_score, scale, refined
    return best


def apply_fit(cues, scale: float = 1.0, shift: float = 0.0):
    """Devuelve los cues con la escala y el desfase aplicados."""
    return [(start * scale + shift, end * scale + shift, text) for start, end, text in cues]
