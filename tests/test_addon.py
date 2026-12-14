"""Pruebas del addon local (detección de idioma y filtrado por película)."""

import tempfile
import unittest
from pathlib import Path
from unittest import mock

from addsubs import config
from addsubs.addon import server


class LanguageTests(unittest.TestCase):
    def test_detects_spanish(self):
        self.assertEqual(server.detect_language("Iron Man (2008) [tt0371746].es.srt"), "spa")
        self.assertEqual(server.detect_language("Pelicula.espanol.srt"), "spa")

    def test_detects_portuguese(self):
        self.assertEqual(server.detect_language("Filme (2010).pt.srt"), "por")

    def test_defaults_to_english(self):
        self.assertEqual(server.detect_language("Iron Man (2008) [tt0371746].en.srt"), "eng")


class FilterTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        for name in (
            "Iron Man (2008) [tt0371746].es.srt",
            "Iron Man (2008) [tt0371746].en.srt",
            "Thor (2011) [tt0800369].es.srt",
            "suelto.srt",
        ):
            (Path(self.folder.name) / name).write_text("1\n00:00:01,000 --> 00:00:02,000\nx\n\n")
        patcher = mock.patch.object(config, "SUBS_DIR", Path(self.folder.name))
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_filters_by_imdb(self):
        self.assertEqual(
            server.subtitles_for("movie/tt0371746/videoHash=abc"),
            ["Iron Man (2008) [tt0371746].en.srt", "Iron Man (2008) [tt0371746].es.srt"],
        )

    def test_unknown_movie_only_gets_generic_files(self):
        self.assertEqual(server.subtitles_for("movie/tt9999999"), ["suelto.srt"])


if __name__ == "__main__":
    unittest.main()
