"""Pruebas del motor de sincronización."""

import unittest

from addsubs import sync
from addsubs.models import Cue

# Referencia sintética con espacios irregulares (si fueran uniformes, un
# desfase de un múltiplo del hueco puntuaría igual y la prueba no valdría).
GAPS = [1.2, 3.4, 0.8, 5.1, 2.3, 4.0, 1.7, 2.9]
REFERENCE = []
_time = 0.0
for _index in range(120):
    _time += GAPS[_index % len(GAPS)]
    REFERENCE.append(Cue(_time, _time + 1.8, "linea %d" % _index))

REF_STARTS = [cue.start for cue in REFERENCE]


def make_cues(scale=1.0, shift=0.0):
    return [Cue(cue.start * scale + shift, cue.end * scale + shift, cue.text) for cue in REFERENCE]


class ShiftTests(unittest.TestCase):
    def test_detects_no_offset(self):
        result = sync.best_shift(make_cues(), REF_STARTS)
        self.assertGreater(result.accuracy, 0.99)
        self.assertLessEqual(abs(result.shift), 0.15)
        self.assertFalse(result.has_fps_correction)

    def test_detects_constant_offset(self):
        result = sync.best_shift(make_cues(shift=3.7), REF_STARTS)
        self.assertGreater(result.accuracy, 0.99)
        self.assertAlmostEqual(result.shift, -3.7, delta=0.15)


class FitTests(unittest.TestCase):
    def test_detects_pal_speedup(self):
        # Subtítulo de 25 fps: los tiempos quedan un 4.1% más cortos.
        cues = make_cues(scale=23.976 / 25, shift=3.7)
        result = sync.best_fit(cues, REF_STARTS)
        self.assertGreater(result.accuracy, 0.9)
        self.assertAlmostEqual(result.scale, 25 / 23.976, delta=0.003)
        self.assertAlmostEqual(result.shift, -3.7 * 25 / 23.976, delta=0.4)
        self.assertTrue(result.has_fps_correction)

    def test_apply_fit_moves_cues(self):
        moved = sync.apply_fit([Cue(10.0, 12.0, "hola")], sync.SyncResult(1.0, 2.0, -1.0))
        self.assertEqual(moved, [Cue(19.0, 23.0, "hola")])


class ResultTests(unittest.TestCase):
    def test_percent(self):
        self.assertEqual(sync.SyncResult(0.913, 1.0, 0.0).percent, 91)


if __name__ == "__main__":
    unittest.main()
