import assert from "node:assert/strict";
import test from "node:test";

import { normalizeItem, searchV3 } from "../src/osv3.js";

test("normaliza un resultado del addon v3", () => {
  const item = normalizeItem({
    id: "4228730",
    url: "https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/1952915864",
    lang: "spa",
    subtitleFileName: "Thor.2011.720p.BluRay.x264-Felony.esp.srt",
  });
  assert.deepEqual(item, {
    MatchedBy: "imdbid",
    SubFileName: "Thor.2011.720p.BluRay.x264-Felony.esp.srt",
    SubDownloadsCnt: "0",
    IDSubtitleFile: "4228730",
    SubDownloadLink: "https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/1952915864",
    source: "v3",
  });
  assert.equal(normalizeItem({}), null);
});

test("searchV3 arma la URL de película y filtra por idioma", async () => {
  const originalFetch = globalThis.fetch;
  let requested = "";
  globalThis.fetch = async (url) => {
    requested = String(url);
    return {
      ok: true,
      json: async () => ({
        subtitles: [
          { id: "1", url: "https://subs5.strem.io/a", lang: "spa", subtitleFileName: "A.srt" },
          { id: "2", url: "https://subs5.strem.io/b", lang: "eng", subtitleFileName: "B.srt" },
        ],
      }),
    };
  };
  try {
    const items = await searchV3({
      imdb: "tt0800369",
      lang: "spa",
      hash: "ec77a923f16ca812",
      size: "737969465",
      filename: "Thor.2011.720p.BrRip.264.YIFY.mp4",
    });
    assert.match(requested, /opensubtitles-v3\.strem\.io\/subtitles\/movie\/tt0800369\//);
    assert.match(requested, /videoHash=ec77a923f16ca812/);
    assert.match(requested, /filename=Thor\.2011\.720p\.BrRip\.264\.YIFY\.mp4/);
    assert.equal(items.length, 1);
    assert.equal(items[0].SubFileName, "A.srt");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("searchV3 usa el id de serie con temporada y episodio", async () => {
  const originalFetch = globalThis.fetch;
  let requested = "";
  globalThis.fetch = async (url) => {
    requested = String(url);
    return { ok: false };
  };
  try {
    const items = await searchV3({ type: "series", imdb: "tt0944947", season: "1", episode: "2", lang: "spa" });
    assert.match(requested, /\/subtitles\/series\/tt0944947%3A1%3A2\.json$/);
    assert.deepEqual(items, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
