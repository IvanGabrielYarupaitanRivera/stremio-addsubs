/**
 * Validaciones de seguridad y filtros de calidad para el addon.
 *
 * El token que viaja en la URL del subtítulo lo construye el propio Worker,
 * pero un cliente podría fabricar uno apuntando a cualquier sitio. Estas
 * funciones aseguran que los únicos destinos permitidos sean las fuentes de
 * subtítulos conocidas.
 */

/** Hosts desde los que se permite descargar subtítulos. */
const ALLOWED_HOSTS = [
  "dl.opensubtitles.org",
  "dl.opensubtitles.com",
  "subs5.strem.io",
];

/**
 * Comprueba que una URL apunte a una de las fuentes permitidas.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isAllowedUrl(value) {
  if (typeof value !== "string" || !value) return false;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  return ALLOWED_HOSTS.includes(parsed.hostname.toLowerCase());
}

/**
 * Dice si un subtítulo es de baja calidad (TS, CAM, screener…).
 *
 * @param {string} name nombre del archivo del subtítulo
 * @returns {boolean}
 */
export function isJunkSubtitle(name) {
  return /(telesync|tele[ .-]?sync|cam[ .-]?rip|hdts|ts[ .-]?hq|\bts\b|screener|dvdscr|hdcam|workprint)/i.test(
    name ?? "",
  );
}

/**
 * Comprueba que un id de archivo de OpenSubtitles sea numérico.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
export function isNumericId(value) {
  return /^\d+$/.test(String(value ?? ""));
}
