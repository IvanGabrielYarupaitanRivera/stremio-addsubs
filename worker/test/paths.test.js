import assert from "node:assert/strict";
import test from "node:test";

import { buildConfigSegment, parseConfigSegment } from "../src/paths.js";

test("por defecto: español e inglés, sin preferencia y 3 pistas", () => {
  assert.deepEqual(parseConfigSegment(""), { langs: ["spa", "eng"], pref: null, variants: 3 });
  assert.deepEqual(parseConfigSegment("spa,eng"), {
    langs: ["spa", "eng"],
    pref: null,
    variants: 3,
  });
});

test("lee preferencia de español y cantidad de pistas", () => {
  assert.deepEqual(parseConfigSegment("spa,eng,latino,n1"), {
    langs: ["spa", "eng"],
    pref: "latino",
    variants: 1,
  });
  assert.deepEqual(parseConfigSegment("spa,castellano,n2"), {
    langs: ["spa"],
    pref: "castellano",
    variants: 2,
  });
});

test("ignora tokens raros y duplicados, y se queda con 5 idiomas", () => {
  const config = parseConfigSegment("spa,spa,eng,por,ita,fra,deu,rus,xxx,n9,latino,foo");
  assert.deepEqual(config.langs, ["spa", "eng", "por", "ita", "fra"]);
  assert.equal(config.pref, "latino");
  assert.equal(config.variants, 3);
});

test("construye el segmento omitiendo los valores por defecto", () => {
  assert.equal(buildConfigSegment({ langs: ["spa", "eng"] }), "spa,eng");
  assert.equal(buildConfigSegment({ langs: ["spa", "eng"], pref: "latino" }), "spa,eng,latino");
  assert.equal(buildConfigSegment({ langs: ["spa"], variants: 1 }), "spa,n1");
  assert.equal(
    buildConfigSegment({ langs: ["spa", "eng"], pref: "castellano", variants: 2 }),
    "spa,eng,castellano,n2",
  );
});

test("construir y leer son inversos", () => {
  const config = { langs: ["spa", "por"], pref: "castellano", variants: 2 };
  assert.deepEqual(parseConfigSegment(buildConfigSegment(config)), config);
});
