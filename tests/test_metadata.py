"""Pruebas de la extracción de título y año desde el nombre de un release."""

import unittest

from addsubs.metadata import split_title_year


class SplitTitleYearTests(unittest.TestCase):
    def test_nombre_con_ano(self):
        self.assertEqual(
            split_title_year("Iron Man 2 2010 1080p BrRip x264 YIFY"),
            ("Iron Man 2", "2010"),
        )
        self.assertEqual(
            split_title_year("The Incredible Hulk 2008 1080p BluRay x264 YIFY"),
            ("The Incredible Hulk", "2008"),
        )

    def test_nombre_sin_ano_recorta_la_parte_tecnica(self):
        self.assertEqual(
            split_title_year("Captain America The First Avenger 1080p BrRip x264 YIFY"),
            ("Captain America The First Avenger", None),
        )
        self.assertEqual(
            split_title_year("Thor 720p BluRay x264"),
            ("Thor", None),
        )

    def test_titulo_que_es_un_ano(self):
        self.assertEqual(split_title_year("1917 2019 1080p BluRay x264"), ("1917", "2019"))

    def test_nombre_simple(self):
        self.assertEqual(split_title_year("Thor"), ("Thor", None))
        self.assertEqual(split_title_year(""), ("", None))


if __name__ == "__main__":
    unittest.main()
