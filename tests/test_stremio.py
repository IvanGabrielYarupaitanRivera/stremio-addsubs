"""Pruebas del cliente del servidor local de Stremio."""

import unittest
from unittest import mock

from addsubs import stremio


class ActiveTorrentTests(unittest.TestCase):
    def test_elige_el_mas_reciente_aunque_downloaded_sea_cero(self):
        data = {
            "viejo": {
                "name": "Viejo",
                "downloaded": 999,
                "files": [{"name": "a.mp4", "length": 1}],
                "sources": [{"lastStarted": "2026-01-01T00:00:00Z"}],
            },
            "nuevo": {
                "name": "Nuevo",
                "downloaded": 0,
                "files": [
                    {"name": "b.mp4", "length": 2},
                    {"name": "b.srt", "length": 1},
                ],
                "sources": [{"lastStarted": "2026-12-16T00:00:00Z"}],
            },
        }
        with mock.patch.object(stremio, "get_json", return_value=data):
            torrent = stremio.active_torrent()
        self.assertEqual(torrent.info_hash, "nuevo")
        self.assertEqual(torrent.name, "Nuevo")
        self.assertEqual([f.name for f in torrent.files], ["b.mp4", "b.srt"])

    def test_sin_torrentes_con_archivos_lanza_error(self):
        data = {"x": {"name": "x", "downloaded": 0, "files": [], "sources": []}}
        with mock.patch.object(stremio, "get_json", return_value=data):
            with self.assertRaises(stremio.StremioError):
                stremio.active_torrent()


if __name__ == "__main__":
    unittest.main()
