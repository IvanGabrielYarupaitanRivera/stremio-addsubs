/**
 * Salvavidas de descarga: cuando el Worker no puede bajar el subtítulo,
 * se redirige al addon público OpenSubtitles v3 para que lo pida el cliente
 * desde su propia conexión.
 */

import { isNumericId } from "./guards.js";

/**
 * URL del subtítulo servida por el addon público OpenSubtitles v3 de Stremio.
 *
 * @param {string} id id de archivo de OpenSubtitles
 * @returns {string}
 */
export function subs5Url(id) {
  return `https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/${encodeURIComponent(id)}`;
}

/**
 * URL de descarga directa desde la conexión del usuario, o null si el token
 * no trae un id numérico de archivo.
 *
 * OpenSubtitles puede bloquear con un desafío anti-bot las descargas que
 * salen de los Workers (IPs de centro de datos) mientras que el mismo enlace
 * funciona desde la conexión doméstica. Si eso pasa, se responde con una
 * redirección al addon público v3 para que el cliente lo pida él mismo.
 * El subtítulo llega, aunque sin la limpieza ni la re-sincronización.
 *
 * @param {{id?: string}|null|undefined} payload
 * @returns {string|null}
 */
export function directSubtitleUrl(payload) {
  if (!payload) return null;
  if (isNumericId(payload.id)) return subs5Url(String(payload.id));
  return null;
}
