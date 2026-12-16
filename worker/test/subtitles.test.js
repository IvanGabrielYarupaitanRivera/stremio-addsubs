import assert from "node:assert/strict";
import test from "node:test";

import { decodeToken, encodeToken, rank } from "../src/opensubtitles.js";
import { cleanSrt, decodeCp1252, shiftSrt, startTimes } from "../src/subtitles.js";

const SAMPLE = [
  "1",
  "00:00:06,000 --> 00:00:12,074",
  "Apóyanos y conviértete en miembro VIP www.OpenSubtitles.org",
  "",
  "2",
  "00:00:50,833 --> 00:00:53,585",
  "PUENTE ANTIGUO,",
  "NUEVO MÉXICO",
  "",
].join("\n");

test("limpia publicidad y renumera", () => {
  const clean = cleanSrt(SAMPLE);
  assert.ok(!clean.includes("OpenSubtitles"));
  assert.match(clean, /^1\n00:00:50,833 --> 00:00:53,585\nPUENTE ANTIGUO,/);
});

test("limpia la publicidad en inglés de ai.OpenSubtitles.com", () => {
  const sample = [
    "1",
    "00:00:06,000 --> 00:00:12,074",
    "Do you want subtitles for any video?",
    "-=[ ai.OpenSubtitles.com ]=-",
    "",
    "2",
    "00:00:50,833 --> 00:00:53,585",
    "PUENTE ANTIGUO,",
    "",
  ].join("\n");
  const clean = cleanSrt(sample);
  assert.ok(!clean.includes("OpenSubtitles"));
  assert.match(clean, /^1\n00:00:50,833/);
});

test("lee los inicios de cada línea", () => {
  const times = startTimes(cleanSrt(SAMPLE));
  assert.deepEqual(times, [50.833]);
});

test("desplaza los tiempos", () => {
  const shifted = shiftSrt(cleanSrt(SAMPLE), 1.5);
  assert.match(shifted, /00:00:52,333 --> 00:00:55,085/);
});

test("no baja de cero al desplazar hacia atrás", () => {
  const shifted = shiftSrt("1\n00:00:01,000 --> 00:00:02,000\nhola\n", -5);
  assert.match(shifted, /00:00:00,000 --> 00:00:00,000/);
});

test("decodifica CP1252", () => {
  const bytes = new Uint8Array([0x41, 0xf1, 0x6f, 0x80]);
  assert.equal(decodeCp1252(bytes), "Año€");
});

test("el token va y vuelve", () => {
  const payload = {
    url: "https://dl.opensubtitles.org/en/download/filead/1.gz",
    id: "1",
    imdb: "tt0800369",
    rel: "Thor.2011.720p.BrRip.264.YIFY",
    lang: "spa",
    v: 3,
  };
  assert.deepEqual(decodeToken(encodeToken(payload)), payload);
});

test("ordena hash > mismo release > descargas", () => {
  const candidates = [
    { MatchedBy: "imdbid", SubFileName: "Otra.Cosa.srt", SubDownloadsCnt: "999" },
    { MatchedBy: "imdbid", SubFileName: "Thor.2011.720p.BrRip.264.YIFY.srt", SubDownloadsCnt: "10" },
    { MatchedBy: "moviehash", SubFileName: "cualquiera.srt", SubDownloadsCnt: "1" },
  ];
  const ordered = rank(candidates, "Thor.2011.720p.BrRip.264.YIFY", 3).map((c) => c.SubFileName);
  assert.deepEqual(ordered, [
    "cualquiera.srt",
    "Thor.2011.720p.BrRip.264.YIFY.srt",
    "Otra.Cosa.srt",
  ]);
});
