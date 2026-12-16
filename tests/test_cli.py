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


if __name__ == "__main__":
    unittest.main()
