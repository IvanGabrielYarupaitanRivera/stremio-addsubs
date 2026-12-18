/**
 * Pequeñas piezas de resiliencia para las salidas a internet del Worker.
 *
 * - `fetchWithTimeout`: ningún `fetch` sale sin tope de tiempo (8 s por
 *   defecto), para que una fuente colgada no deje al cliente esperando.
 * - Cortacircuitos en memoria del isolate: si una fuente responde que está
 *   bloqueada/caída (401/403/429/5xx o timeout), se marca "caída" durante
 *   `CIRCUIT_MS` y no se vuelve a intentar en cada petición. Pasado ese tiempo
 *   se prueba de nuevo automáticamente.
 *
 * El estado es best-effort (cada isolate tiene el suyo y se reinicia al
 * reciclarse); es una optimización, no una garantía.
 */

export const CIRCUIT_MS = 10 * 60 * 1000;
export const FETCH_TIMEOUT_MS = 8000;

/** @type {Map<string, number>} clave → timestamp (ms) hasta el que está caída */
const down = new Map();

/**
 * Dice si la fuente está marcada como caída (y aún no ha expirado).
 *
 * @param {string} key
 * @param {number} [now]
 * @returns {boolean}
 */
export function isDown(key, now = Date.now()) {
  const until = down.get(key) || 0;
  if (until && until <= now) {
    down.delete(key);
    return false;
  }
  return until > now;
}

/**
 * Marca una fuente como caída durante `CIRCUIT_MS`.
 *
 * @param {string} key
 * @param {number} [now]
 */
export function markDown(key, now = Date.now()) {
  down.set(key, now + CIRCUIT_MS);
}

/** La fuente volvió a responder: se quita la marca. */
export function markUp(key) {
  down.delete(key);
}

/** Solo para pruebas. */
export function resetCircuits() {
  down.clear();
}

/**
 * `fetch` con tope de tiempo.
 *
 * @param {string} url
 * @param {RequestInit} [init]
 * @param {number} [timeoutMs]
 * @returns {Promise<Response>}
 */
export async function fetchWithTimeout(url, init = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * ¿Un estado HTTP indica que la fuente está caída/bloqueada (y no que ese
 * archivo concreto no exista)?
 *
 * 404/400 suelen ser de un archivo concreto: no se marca la fuente entera.
 *
 * @param {number} status
 * @returns {boolean}
 */
export function isOutageStatus(status) {
  return status === 401 || status === 403 || status === 429 || status >= 500;
}
