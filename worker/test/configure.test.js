import assert from "node:assert/strict";
import test from "node:test";

import { LANGUAGES, MAX_LANGUAGES, configurePage } from "../src/configure.js";

const page = configurePage({
  origin: "https://stremio-addsubs.example",
  langs: ["spa", "por"],
  version: "1.0.0",
});

test("la página trae un checkbox por idioma", () => {
  const boxes = page.match(/<input type="checkbox" name="lang" value="[a-z]{3}"/g) ?? [];
  assert.equal(boxes.length, LANGUAGES.length);
  assert.ok(page.includes('value="spa"') && page.includes('value="eng"') && page.includes('value="jpn"'));
});

test("preselecciona los idiomas de la URL", () => {
  const checked = page.match(/name="lang" value="[a-z]{3}" checked/g) ?? [];
  assert.equal(checked.length, 2);
  assert.ok(checked.some((tag) => tag.includes('value="spa"')));
  assert.ok(checked.some((tag) => tag.includes('value="por"')));
  assert.match(page, /<code id="manifest-url"[^>]*>https:\/\/stremio-addsubs\.example\/c\/spa,por\/manifest\.json<\/code>/);
  assert.ok(page.includes('href="stremio://stremio-addsubs.example/c/spa,por/manifest.json"'));
});

test("sin idiomas válidos vuelve a español e inglés", () => {
  const fallback = configurePage({ origin: "https://x.dev", langs: [], version: "1.0.0" });
  assert.match(fallback, /https:\/\/x\.dev\/c\/spa,eng\/manifest\.json/);
});

test("el tope de idiomas está en la página", () => {
  assert.ok(page.includes(`Máximo ${MAX_LANGUAGES} idiomas`) || page.includes(`Máximo ' + MAX`));
  assert.ok(page.includes(`const MAX = ${MAX_LANGUAGES};`));
  assert.equal(MAX_LANGUAGES, 5);
});
