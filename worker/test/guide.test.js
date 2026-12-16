import assert from "node:assert/strict";
import test from "node:test";

import { guidePage } from "../src/guide.js";

const page = guidePage({ version: "1.0.0" });

test("la guía enlaza las capturas servidas por el Worker", () => {
  for (let i = 1; i <= 8; i += 1) {
    const name = String(i).padStart(2, "0");
    assert.match(page, new RegExp(`src="/img/${name}-[a-z-]+\\.jpg"`));
  }
  assert.match(page, /src="\/img\/10-config-movil\.jpg"/);
  assert.ok(page.includes("/img/09-config-pagina.jpg") === false); // la captura grande de config no va en la guía
});

test("la guía tiene las secciones y los textos clave", () => {
  for (const needle of [
    'id="escritorio"',
    'id="configurar"',
    'id="ver"',
    'id="celular"',
    "Agregar complemento",
    "Configurar",
    "AddSubs",
    "Trust this site forever",
    "Android",
  ]) {
    assert.ok(page.includes(needle), `falta: ${needle}`);
  }
});

test("la guía es HTML completo y usa la hoja Boleto", () => {
  assert.match(page, /^<!doctype html>/);
  assert.ok(page.includes("--yellow: #FFD23F"));
  assert.ok(page.includes("prefers-reduced-motion"));
});
