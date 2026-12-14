"""Pruebas del parser de SRT."""

import unittest

from addsubs import subtitles
from addsubs.models import Cue

SAMPLE = (
    "1\r\r\n00:00:01,000 --> 00:00:04,000\r\r\n"
    "Subtitles downloaded from www.OpenSubtitles.org\r\r\n\r\r\n"
    "2\r\r\n00:01:27,003 --> 00:01:28,587\r\r\n"
    "<i>I feel like you're driving me</i>\r\n<i>to a court-martial.</i>\r\r\n\r\r\n"
)


class ParseTests(unittest.TestCase):
    def test_parses_cues_with_weird_line_endings(self):
        cues = subtitles.parse(SAMPLE)
        self.assertEqual(len(cues), 1)  # la línea de publicidad se descarta
        self.assertIsInstance(cues[0], Cue)
        self.assertAlmostEqual(cues[0].start, 87.003, places=3)
        self.assertAlmostEqual(cues[0].end, 88.587, places=3)
        self.assertIn("court-martial", cues[0].text)

    def test_ignores_empty_input(self):
        self.assertEqual(subtitles.parse(""), [])

    def test_format_time(self):
        self.assertEqual(subtitles.format_time(0), "00:00:00,000")
        self.assertEqual(subtitles.format_time(3661.5), "01:01:01,500")
        self.assertEqual(subtitles.format_time(-5), "00:00:00,000")


class WriteTests(unittest.TestCase):
    def test_roundtrip(self):
        import tempfile
        from pathlib import Path

        cues = [Cue(1.0, 2.5, "hola"), Cue(10.0, 11.0, "mundo")]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "salida.srt"
            subtitles.write(path, cues)
            self.assertEqual(subtitles.parse(path.read_text(encoding="utf-8")), cues)


if __name__ == "__main__":
    unittest.main()
