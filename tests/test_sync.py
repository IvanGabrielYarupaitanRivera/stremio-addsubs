"""Pruebas del motor de sincronización."""

import unittest

from addsubs import sync

# Referencia sintética con espacios irregulares (si fueran uniformes, un
# desfase de un múltiplo del hueco puntuaría igual y la prueba no valdría).
GAPS = [1.2, 3.4, 0.8, 5.1, 2.3, 4.0, 1.7, 2.9]
REFERENCE = []
_time = 0.0
for _index in range(120):
    _time += GAPS[_index % len(GAPS)]
    REFERENCE.append((_time, _time + 1.8, "linea %d" % _index))

REF_STARTS = [cue[0] for cue in REFERENCE]


def make_cues(scale=1.0, shift=0.0):
    return [(start * scale + shift, end * scale + shift, text) for start, end, text in REFERENCE]


class ShiftTests(unittest.TestCase):
    def test_detects_no_offset(self):
        accuracy, shift = sync.best_shift(make_cues(), REF_STARTS)
        self.assertGreater(accuracy, 0.99)
        self.assertLessEqual(abs(shift), 0.15)

    def test_detects_constant_offset(self):
        accuracy, shift = sync.best_shift(make_cues(shift=3.7), REF_STARTS)
        self.assertGreater(accuracy, 0.99)
        self.assertAlmostEqual(shift, -3.7, delta=0.15)


class FitTests(unittest.TestCase):
    def test_detects_pal_speedup(self):
        # Subtítulo de 25 fps: los tiempos quedan un 4.1% más cortos.
        cues = make_cues(scale=23.976 / 25, shift=3.7)
        accuracy, scale, shift = sync.best_fit(cues, REF_STARTS)
        self.assertGreater(accuracy, 0.9)
        self.assertAlmostEqual(scale, 25 / 23.976, delta=0.003)
        self.assertAlmostEqual(shift, -3.7 * 25 / 23.976, delta=0.4)

    def test_apply_fit_moves_cues(self):
        moved = sync.apply_fit([(10.0, 12.0, "hola")], scale=2.0, shift=-1.0)
        self.assertEqual(moved, [(19.0, 23.0, "hola")])


if __name__ == "__main__":
    unittest.main()
