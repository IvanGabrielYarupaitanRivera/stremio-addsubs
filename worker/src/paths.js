/**
 * Configuración que viaja en la ruta del addon.
 *
 * El addon no guarda estado en el servidor: todo lo que lo personaliza vive en
 * la URL, así que la misma URL se puede compartir, recargar o volver a abrir
 * desde el botón «Configurar» de Stremio.
 *
 * Formato del segmento (separado por comas):
 *   - códigos de idioma de 3 letras: ``spa``, ``eng``… (hasta 5)
 *   - preferencia de español: ``latino`` o ``castellano`` (opcional)
 *   - número de pistas por idioma: ``n1``, ``n2`` o ``n3`` (opcional; 3 por defecto)
 *
 * Ejemplos: ``spa,eng``, ``spa,eng,latino``, ``spa,eng,castellano,n1``.
 */

export const DEFAULT_LANGS = ["spa", "eng"];
export const MAX_LANGS = 5;
export const DEFAULT_VARIANTS = 3;
export const MAX_VARIANTS = 3;
export const PREFERENCES = ["latino", "castellano"];

const LANG_RE = /^[a-z]{3}$/;
const VARIANT_RE = /^n([1-3])$/;

/**
 * Interpreta el segmento de configuración de la ruta.
 *
 * Los tokens desconocidos se ignoran; si no queda ningún idioma válido se
 * usan los de por defecto (español e inglés).
 *
 * @param {string} segment
 * @returns {{langs: string[], pref: string|null, variants: number}}
 */
export function parseConfigSegment(segment) {
  const tokens = String(segment ?? "")
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  const langs = [];
  let pref = null;
  let variants = DEFAULT_VARIANTS;

  for (const token of tokens) {
    if (LANG_RE.test(token)) {
      if (langs.length < MAX_LANGS && !langs.includes(token)) langs.push(token);
    } else if (PREFERENCES.includes(token)) {
      pref = token;
    } else if (VARIANT_RE.test(token)) {
      variants = Number(token.slice(1));
    }
  }

  return { langs: langs.length ? langs : [...DEFAULT_LANGS], pref, variants };
}

/**
 * Construye el segmento de configuración que va después de ``/c/``.
 *
 * Omite los valores por defecto para que las URLs habituales queden cortas.
 *
 * @param {{langs: string[], pref?: string|null, variants?: number}} config
 * @returns {string}
 */
export function buildConfigSegment({ langs, pref = null, variants = DEFAULT_VARIANTS }) {
  const tokens = [...(langs || [])];
  if (pref && PREFERENCES.includes(pref)) tokens.push(pref);
  if (Number(variants) !== DEFAULT_VARIANTS) tokens.push("n" + Number(variants));
  return tokens.join(",");
}
