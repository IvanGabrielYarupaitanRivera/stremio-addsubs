import assert from "node:assert/strict";
import test from "node:test";

import { directSubtitleUrl, subs5Url } from "../src/fallback.js";

test("el salvavidas directo solo acepta un id numérico de archivo", () => {
  assert.equal(
    directSubtitleUrl({ id: "1954694728" }),
    "https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/1954694728",
  );
  assert.equal(directSubtitleUrl({ id: "abc" }), null);
  assert.equal(directSubtitleUrl({ id: "12/../x" }), null);
  assert.equal(directSubtitleUrl({ url: "https://dl.opensubtitles.org/x.gz" }), null);
  assert.equal(directSubtitleUrl(null), null);
  assert.equal(directSubtitleUrl(undefined), null);
});

test("subs5Url apunta al addon público v3 con el id", () => {
  assert.equal(
    subs5Url("123"),
    "https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/123",
  );
});
