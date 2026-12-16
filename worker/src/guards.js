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

/** Patrón de «S01E02» en el nombre de un subtítulo. */
const EPISODE_PATTERN = /\bS(\d{1,2})[ ._-]?E(\d{1,2})\b/i;

/**
 * Dice si el nombre delata un episodio que no es el que se pidió.
 *
 * OpenSubtitles a veces cuelga subtítulos de episodios (p. ej.
 * «The.Big.Bang.Theory.S04E22.srt») de una película. Para una película
 * (sin temporada/episodio) cualquier nombre con `SxxExx` sobra; para una
 * serie, se descarta si la temporada/episodio no coincide.
 *
 * @param {string} name
 * @param {string|number|undefined} season
 * @param {string|number|undefined} episode
 * @returns {boolean}
 */
export function isWrongEpisode(name, season, episode) {
  const match = String(name ?? "").match(EPISODE_PATTERN);
  if (!match) return false;
  if (season === undefined || season === null || episode === undefined || episode === null) {
    return true;
  }
  return Number(match[1]) !== Number(season) || Number(match[2]) !== Number(episode);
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
