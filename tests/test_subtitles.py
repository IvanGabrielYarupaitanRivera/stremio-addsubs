"""Pruebas del parser de SRT."""

import unittest

from addsubs import subtitles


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
        start, end, text = cues[0]
        self.assertAlmostEqual(start, 87.003, places=3)
        self.assertAlmostEqual(end, 88.587, places=3)
        self.assertIn("court-martial", text)

    def test_ignores_empty_input(self):
        self.assertEqual(subtitles.parse(""), [])

    def test_format_time(self):
        self.assertEqual(subtitles.format_time(0), "00:00:00,000")
        self.assertEqual(subtitles.format_time(3661.5), "01:01:01,500")
        self.assertEqual(subtitles.format_time(-5), "00:00:00,000")


if __name__ == "__main__":
    unittest.main()
