import assert from "node:assert/strict";
import test from "node:test";

import { healthPage } from "../src/health.js";

const sample = {
  version: "1.1.4",
  at: "2026-12-18T19:00:00.000Z",
  elapsedMs: 500,
  ok: true,
  canSync: false,
  fallbackUrl:
    "https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/1954694728",
  checks: [
    { id: "search-legacy", label: "Búsqueda · API antigua", ok: true, summary: "48 resultados · 500 ms", ms: 500 },
    { id: "download-legacy", label: "Descarga · API antigua (desde el Worker)", ok: false, summary: "HTTP 401 (bloqueada o caída) · 500 ms", ms: 500 },
    { id: "search-v1", label: "Búsqueda · API oficial v1 (con clave)", ok: null, summary: "sin clave configurada", ms: 0 },
  ],
};

test("la página de estado muestra las comprobaciones y el veredicto", () => {
  const html = healthPage(sample);
  assert.match(html, /^<!doctype html>/);
  assert.ok(html.includes("Búsqueda · API antigua"));
  assert.ok(html.includes('class="pill ok">OK<'));
  assert.ok(html.includes('class="pill fail">FALLA<'));
  assert.ok(html.includes('class="pill na">N/D<'));
  assert.ok(html.includes("salvavidas"));
  assert.ok(html.includes("1954694728"));
  assert.ok(html.includes("Descarga desde el Worker: disponible") === false);
  assert.ok(html.includes('href="/status"'));
});

test("con canSync=true el veredicto dice que la descarga está disponible", () => {
  const html = healthPage({ ...sample, canSync: true });
  assert.ok(html.includes("Descarga desde el Worker: disponible"));
});

test("la página escapa el texto que viene de las comprobaciones", () => {
  const html = healthPage({
    version: "1.1.4",
    at: "",
    ok: true,
    canSync: true,
    checks: [{ id: "x", label: "<img src=x onerror=1>", ok: true, summary: "x" }],
    fallbackUrl: null,
  });
  assert.ok(!html.includes("<img src=x"));
  assert.ok(html.includes("&lt;img src=x"));
});
