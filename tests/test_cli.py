"""Pruebas de utilidades del CLI."""

import unittest

from addsubs.cli import safe_filename


class SafeFilenameTests(unittest.TestCase):
    def test_quita_dos_puntos_y_barras(self):
        self.assertEqual(
            safe_filename("Captain America: The First Avenger (2011) [tt0458339]"),
            "Captain America The First Avenger (2011) [tt0458339]",
        )
        self.assertEqual(safe_filename("a/b\\c?d*e|f<g>h"), "abcdefgh")

    def test_espacios_y_puntos_finales(self):
        self.assertEqual(safe_filename("  Nombre:   raro...  "), "Nombre raro")
        self.assertEqual(safe_filename(""), "subtitulo")

    def test_nombres_reservados_de_windows(self):
        self.assertEqual(safe_filename("CON.txt"), "_CON.txt")
        self.assertEqual(safe_filename("com1.2020.srt"), "_com1.2020.srt")
        self.assertEqual(safe_filename("Conspiracy.srt"), "Conspiracy.srt")

    def test_recorta_nombres_largos(self):
        result = safe_filename("A" * 300)
        self.assertLessEqual(len(result), 120)
        self.assertEqual(result, "A" * 120)


if __name__ == "__main__":
    unittest.main()
