import assert from "node:assert/strict";
import test from "node:test";

import { isAllowedUrl, isJunkSubtitle, isNumericId, isWrongEpisode } from "../src/guards.js";

test("permite solo los hosts de subtítulos conocidos", () => {
  assert.equal(isAllowedUrl("https://dl.opensubtitles.org/en/download/filead/123.gz"), true);
  assert.equal(isAllowedUrl("https://subs5.strem.io/en/download/123"), true);
});

test("rechaza otros hosts, protocolos y basura", () => {
  assert.equal(isAllowedUrl("https://evil.example/sub.srt"), false);
  assert.equal(isAllowedUrl("http://dl.opensubtitles.org/en/download/1.gz"), false);
  assert.equal(isAllowedUrl("https://dl.opensubtitles.org.evil.example/x.gz"), false);
  assert.equal(isAllowedUrl("javascript:alert(1)"), false);
  assert.equal(isAllowedUrl(""), false);
  assert.equal(isAllowedUrl(null), false);
  assert.equal(isAllowedUrl(undefined), false);
});

test("detecta subtítulos basura por el nombre", () => {
  assert.equal(isJunkSubtitle("THOR TS HQ.srt"), true);
  assert.equal(isJunkSubtitle("Thor.2011.TELESYNC.srt"), true);
  assert.equal(isJunkSubtitle("Movie.CAMRip.avi.srt"), true);
  assert.equal(isJunkSubtitle("Thor.2011.720p.BluRay.x264-Felony.esp.srt"), false);
  assert.equal(isJunkSubtitle("Iron.Man.2008.1080p.BrRip.x264.YIFY.srt"), false);
});

test("valida ids numéricos", () => {
  assert.equal(isNumericId("1955320774"), true);
  assert.equal(isNumericId("abc"), false);
  assert.equal(isNumericId(""), false);
  assert.equal(isNumericId("123/../x"), false);
});

test("descarta episodios que no son los pedidos", () => {
  // En una película (sin temporada/episodio) sobra cualquier SxxExx.
  assert.equal(isWrongEpisode("The.Big.Bang.Theory.S04E22.srt", undefined, undefined), true);
  assert.equal(isWrongEpisode("Iron.Man.2008.720p.BrRip.x264.YIFY.srt", undefined, undefined), false);
  // En una serie debe coincidir temporada y episodio.
  assert.equal(isWrongEpisode("Show.S01E02.720p.BluRay.srt", "1", "2"), false);
  assert.equal(isWrongEpisode("Show.S01E02.720p.BluRay.srt", "1", "3"), true);
  assert.equal(isWrongEpisode("Show.S02E02.srt", "1", "2"), true);
  // Otros formatos sin SxxExx no se descartan.
  assert.equal(isWrongEpisode("Show.1x02.srt", "1", "2"), false);
});
