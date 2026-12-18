import assert from "node:assert/strict";
import test from "node:test";
import http from "node:http";

import {
  CIRCUIT_MS,
  fetchWithTimeout,
  isDown,
  isOutageStatus,
  markDown,
  markUp,
  resetCircuits,
} from "../src/resilience.js";

test("el cortacircuitos marca caída y se limpia solo al expirar", () => {
  resetCircuits();
  assert.equal(isDown("src:x", 1000), false);
  markDown("src:x", 1000);
  assert.equal(isDown("src:x", 1001), true);
  assert.equal(isDown("src:x", 1000 + CIRCUIT_MS + 1), false);
  resetCircuits();
});

test("markUp quita la marca y no afecta a otras fuentes", () => {
  resetCircuits();
  markDown("src:a", 1000);
  markDown("src:b", 1000);
  markUp("src:a");
  assert.equal(isDown("src:a", 1001), false);
  assert.equal(isDown("src:b", 1001), true);
  resetCircuits();
});

test("solo los estados de caída abren el circuito", () => {
  for (const status of [401, 403, 429, 500, 502, 503]) {
    assert.equal(isOutageStatus(status), true, "debería abrir con " + status);
  }
  for (const status of [200, 400, 404, 406]) {
    assert.equal(isOutageStatus(status), false, "no debería abrir con " + status);
  }
});

test("fetchWithTimeout corta una respuesta demasiado lenta", async () => {
  const server = http.createServer((_request, response) => {
    setTimeout(() => response.end("tarde"), 800);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const url = `http://127.0.0.1:${server.address().port}/`;
    await assert.rejects(() => fetchWithTimeout(url, {}, 80), /abort/i);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});
