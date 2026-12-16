"""Pruebas del modo automático (sin red ni Stremio real)."""

import tempfile
import unittest
from pathlib import Path
from unittest import mock

from addsubs import config, models, stremio
from addsubs.metadata import Lookup
from addsubs.watcher import Watcher, has_subtitles

TORRENT_A = models.Torrent(
    "aaaa", "Thor (2011)", [models.TorrentFile(0, "Thor.2011.1080p.BrRip.x264.YIFY.mp4", 1000)]
)
TORRENT_B = models.Torrent(
    "bbbb", "Hulk (2008)", [models.TorrentFile(0, "Hulk.2008.1080p.BrRip.x264.YIFY.mp4", 900)]
)
NO_VIDEO = models.Torrent("cccc", "Solo texto", [models.TorrentFile(0, "leeme.txt", 10)])


class FakeClock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


class WatcherTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.dir = Path(temp.name)
        patcher = mock.patch.object(config, "SETTLE_SECONDS", 5)
        patcher.start()
        self.addCleanup(patcher.stop)
        log_patch = mock.patch("addsubs.watcher._log")
        log_patch.start()
        self.addCleanup(log_patch.stop)

    def make(self, torrent, *, run=None, exists=None, lookup=None, notes=None, state="w.json"):
        """Crea un vigilante con dobles de prueba; devuelve (watcher, reloj, avisos, holder)."""
        notes = notes if notes is not None else []
        holder = [torrent]

        def get_torrent():
            item = holder[0]
            if isinstance(item, Exception):
                raise item
            return item

        clock = FakeClock()
        watcher = Watcher(
            get_torrent=get_torrent,
            run_pipeline=run or (lambda: True),
            notify=lambda title, message: notes.append((title, message)),
            existing=exists or (lambda imdb: False),
            lookup=lookup or (lambda release: Lookup("tt0800369", "Thor", "2011")),
            state_path=self.dir / state,
            clock=clock,
        )
        return watcher, clock, notes, holder

    def test_sin_reproduccion_no_hace_nada(self):
        watcher, _, _, _ = self.make(stremio.StremioError("no hay nada"))
        self.assertEqual(watcher.tick(), "idle")

    def test_espera_confirmacion_y_luego_genera_y_avisa(self):
        runs = []
        watcher, clock, notes, _ = self.make(TORRENT_A, run=lambda: runs.append(1) or True)
        self.assertEqual(watcher.tick(), "waiting")
        clock.now = 3.0
        self.assertEqual(watcher.tick(), "waiting")
        self.assertEqual(runs, [])
        clock.now = 5.0
        self.assertEqual(watcher.tick(), "done")
        self.assertEqual(len(runs), 1)
        self.assertEqual(len(notes), 1)
        self.assertIn("Thor", notes[0][1])
        self.assertIn("Pausa y dale play", notes[0][1])
        # misma reproducción: no se repite
        clock.now = 100.0
        self.assertEqual(watcher.tick(), "already")
        self.assertEqual(len(runs), 1)

    def test_torrent_que_no_se_mantiene_no_dispara(self):
        runs = []
        watcher, clock, notes, holder = self.make(TORRENT_A, run=lambda: runs.append(1) or True)
        self.assertEqual(watcher.tick(), "waiting")
        holder[0] = stremio.StremioError("cerrado")
        clock.now = 10.0
        self.assertEqual(watcher.tick(), "idle")
        self.assertEqual(runs, [])
        self.assertEqual(notes, [])

    def test_si_ya_habia_subtitulos_no_regenera_ni_avisa(self):
        runs = []
        watcher, clock, notes, _ = self.make(
            TORRENT_A,
            run=lambda: runs.append(1) or True,
            exists=lambda imdb: imdb == "tt0800369",
        )
        watcher.tick()
        clock.now = 10.0
        self.assertEqual(watcher.tick(), "skip")
        self.assertEqual(runs, [])
        self.assertEqual(notes, [])
        self.assertEqual(watcher.state["last_result"], "exists")

    def test_fallo_del_pipeline_no_avisa_y_no_repite(self):
        runs = []
        watcher, clock, notes, _ = self.make(
            TORRENT_A, run=lambda: runs.append(1) or False
        )
        watcher.tick()
        clock.now = 10.0
        self.assertEqual(watcher.tick(), "fail")
        self.assertEqual(len(runs), 1)
        self.assertEqual(notes, [])
        self.assertEqual(watcher.tick(), "already")

    def test_un_fallo_se_reintenta_pasado_el_tiempo(self):
        runs = []
        watcher, clock, notes, _ = self.make(
            TORRENT_A, run=lambda: runs.append(1) or (len(runs) > 1)
        )
        with mock.patch("addsubs.watcher.time.time", return_value=1000):
            watcher.tick()
            clock.now = 10.0
            self.assertEqual(watcher.tick(), "fail")
            self.assertEqual(watcher.tick(), "already")
        with mock.patch("addsubs.watcher.time.time", return_value=1200):
            clock.now = 30.0
            self.assertEqual(watcher.tick(), "waiting")
            clock.now = 36.0
            self.assertEqual(watcher.tick(), "done")
        self.assertEqual(len(runs), 2)
        self.assertEqual(len(notes), 1)

    def test_torrent_sin_video_se_omite(self):
        watcher, clock, notes, _ = self.make(NO_VIDEO)
        watcher.tick()
        clock.now = 10.0
        self.assertEqual(watcher.tick(), "skip")
        self.assertEqual(notes, [])

    def test_pelicula_no_identificada_usa_el_nombre_del_archivo(self):
        watcher, clock, notes, _ = self.make(
            TORRENT_A, lookup=lambda release: Lookup(None, None, None)
        )
        watcher.tick()
        clock.now = 10.0
        self.assertEqual(watcher.tick(), "done")
        self.assertIn("Thor.2011.1080p", notes[0][1])

    def test_el_estado_sobrevive_a_un_reinicio(self):
        watcher, clock, _, _ = self.make(TORRENT_A)
        watcher.tick()
        clock.now = 10.0
        watcher.tick()
        saved = (self.dir / "w.json").read_text(encoding="utf-8")
        self.assertIn("aaaa", saved)

        def explode():
            raise AssertionError("no debía volver a ejecutarse")

        again, _, _, _ = self.make(TORRENT_A, run=explode)
        self.assertEqual(again.tick(), "already")

    def test_otra_pelicula_se_procesa_despues_de_la_primera(self):
        runs = []
        names = {"tt0800369": "Thor", "tt0800367": "Hulk"}

        def lookup(release):
            imdb = "tt0800369" if "Thor" in release else "tt0800367"
            return Lookup(imdb, names[imdb], "2008")

        watcher, clock, notes, holder = self.make(
            TORRENT_A, run=lambda: runs.append(1) or True, lookup=lookup
        )
        watcher.tick()
        clock.now = 10.0
        self.assertEqual(watcher.tick(), "done")

        holder[0] = TORRENT_B
        clock.now = 20.0
        self.assertEqual(watcher.tick(), "waiting")
        clock.now = 25.0
        self.assertEqual(watcher.tick(), "done")
        self.assertEqual(len(runs), 2)
        self.assertIn("Hulk", notes[-1][1])


class HasSubtitlesTests(unittest.TestCase):
    def test_detecta_archivos_por_imdb(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            (path / "Thor (2011) [tt0800369].es.srt").write_text("x", encoding="utf-8")
            with mock.patch.object(config, "SUBS_DIR", path):
                self.assertTrue(has_subtitles("tt0800369"))
                self.assertFalse(has_subtitles("tt9999999"))


if __name__ == "__main__":
    unittest.main()
