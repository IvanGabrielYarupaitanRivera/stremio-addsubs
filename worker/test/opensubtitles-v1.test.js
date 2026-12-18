import assert from "node:assert/strict";
import test from "node:test";

import {
  downloadLinkV1,
  isConfigured,
  isV1DownloadLink,
  normalizeItem,
  searchV1,
  toApiLanguage,
} from "../src/opensubtitles-v1.js";

test("traduce códigos de idioma", () => {
  assert.equal(toApiLanguage("spa"), "es");
  assert.equal(toApiLanguage("eng"), "en");
  assert.equal(toApiLanguage("por"), "pt-BR");
  assert.equal(toApiLanguage("xyz"), "xyz");
});

test("sin clave no se usa el respaldo", async () => {
  assert.equal(isConfigured({}), false);
  assert.equal(isConfigured({ OPENSUBTITLES_API_KEY: "k" }), true);
  assert.deepEqual(await searchV1({}, { imdb: "tt0800369", lang: "spa" }), []);
  assert.equal(await downloadLinkV1({}, "123"), null);
});

test("normaliza un resultado de la API v1", () => {
  const candidate = normalizeItem({
    attributes: {
      language: "es",
      download_count: 500,
      moviehash_match: true,
      release: "Thor.2011.720p.BrRip.264.YIFY",
      files: [{ file_id: 987, file_name: "Thor.2011.720p.BrRip.264.YIFY.srt" }],
    },
  });
  assert.deepEqual(candidate, {
    MatchedBy: "moviehash",
    SubFileName: "Thor.2011.720p.BrRip.264.YIFY.srt",
    SubDownloadsCnt: "500",
    IDSubtitleFile: "987",
    SubDownloadLink: "",
    source: "v1",
  });
  assert.equal(normalizeItem({ attributes: {} }), null);
});

test("searchV1 construye la consulta y adapta la respuesta", async () => {
  const originalFetch = globalThis.fetch;
  let requested = "";
  globalThis.fetch = async (url, init) => {
    requested = String(url);
    assert.equal(init.headers["Api-Key"], "test-key");
    return {
      ok: true,
      json: async () => ({
        data: [
          {
            attributes: {
              download_count: 12,
              moviehash_match: false,
              release: "Thor.2011.720p.BluRay.x264-Felony",
              files: [{ file_id: 42, file_name: "Thor.2011.720p.BluRay.x264-Felony.esp.srt" }],
            },
          },
        ],
      }),
    };
  };
  try {
    const items = await searchV1(
      { OPENSUBTITLES_API_KEY: "test-key" },
      { imdb: "tt0800369", lang: "spa", season: "1", episode: "2" },
    );
    assert.match(requested, /imdb_id=800369/);
    assert.match(requested, /languages=es/);
    assert.match(requested, /season_number=1/);
    assert.match(requested, /episode_number=2/);
    assert.equal(items.length, 1);
    assert.equal(items[0].IDSubtitleFile, "42");
    assert.equal(items[0].source, "v1");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("acepta los enlaces de descarga de la API oficial y rechaza otros hosts", () => {
  assert.equal(isV1DownloadLink("https://www.opensubtitles.com/download/ABC123"), true);
  assert.equal(isV1DownloadLink("https://dl.opensubtitles.com/download/ABC123"), true);
  assert.equal(isV1DownloadLink("https://www.opensubtitles.com/other/ABC"), false);
  assert.equal(isV1DownloadLink("http://www.opensubtitles.com/download/ABC"), false);
  assert.equal(isV1DownloadLink("https://www.opensubtitles.com.evil.example/download/x"), false);
  assert.equal(isV1DownloadLink(""), false);
  assert.equal(isV1DownloadLink(null), false);
});
