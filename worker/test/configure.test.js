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
  assert.match(page, /id="manifest-url"[^>]*>https:\/\/stremio-addsubs\.example\/c\/spa,por\/manifest\.json</);
  assert.ok(page.includes('href="stremio://stremio-addsubs.example/c/spa,por/manifest.json"'));
});

test("sin idiomas válidos vuelve a español e inglés", () => {
  const fallback = configurePage({ origin: "https://x.dev", langs: [], version: "1.0.0" });
  assert.match(fallback, /https:\/\/x\.dev\/c\/spa,eng\/manifest\.json/);
});

test("el tope de idiomas está en la página", () => {
  assert.ok(page.includes(`Máximo ${MAX_LANGUAGES} idiomas`) || page.includes(`Máximo ' + MAX`));
  assert.ok(page.includes(`MAX = ${MAX_LANGUAGES};`));
  assert.equal(MAX_LANGUAGES, 5);
});

test("por defecto no añade tokens de preferencia ni de pistas", () => {
  assert.ok(page.includes("/c/spa,por/manifest.json"));
  assert.match(page, /name="pref" value="any" checked/);
  assert.match(page, /name="variants" value="3" checked/);
});

test("renderiza preferencia y cantidad de pistas en la URL", () => {
  const custom = configurePage({
    origin: "https://x.dev",
    langs: ["spa", "eng"],
    pref: "latino",
    variants: 1,
    version: "1.1.0",
  });
  assert.match(
    custom,
    /id="manifest-url"[^>]*>https:\/\/x\.dev\/c\/spa,eng,latino,n1\/manifest\.json</,
  );
  assert.ok(custom.includes('href="stremio://x.dev/c/spa,eng,latino,n1/manifest.json"'));
  assert.match(custom, /name="pref" value="latino" checked/);
  assert.match(custom, /name="variants" value="1" checked/);
  assert.equal((custom.match(/name="pref" value="any" checked/g) ?? []).length, 0);
});

test("valores raros caen a los de por defecto", () => {
  const odd = configurePage({
    origin: "https://x.dev",
    langs: ["spa"],
    pref: "klingon",
    variants: 9,
    version: "1.1.0",
  });
  assert.ok(odd.includes("/c/spa/manifest.json"));
  assert.match(odd, /name="pref" value="any" checked/);
  assert.match(odd, /name="variants" value="3" checked/);
});
