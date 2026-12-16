/**
 * Búsqueda y ordenación de subtítulos en OpenSubtitles.
 *
 * Se usa la API pública antigua (`rest.opensubtitles.org`): no pide clave y
 * devuelve la release exacta de cada subtítulo, que es lo que permite
 * emparejarlo con el archivo que el usuario está viendo.
 */

const API = "https://rest.opensubtitles.org/search";
const TIMEOUT_MS = 12000;

//: Señales de español latinoamericano en el nombre del archivo.
const LATINO_RE = /latino|latinoam|latam|(^|[.\-_ ])lat([.\-_ ]|$)/i;
//: Señales de español de España (castellano).
const SPAIN_RE = /castellano|espa[nñ]a|spain|(^|[.\-_ ])esp([.\-_ ]|$)|(^|[.\-_ ])spa([.\-_ ]|$)/i;

/**
 * Busca subtítulos por hash del archivo (los hechos para ese archivo exacto).
 *
 * @param {string} hash hash de OpenSubtitles que envía Stremio
 * @param {string} size tamaño del archivo en bytes
 * @param {string} lang código de idioma (spa, eng…)
 * @returns {Promise<object[]>}
 */
export async function searchByHash(hash, size, lang) {
  if (!hash || hash === "0" || !size || size === "0") return [];
  return request(
    `${API}/moviehash-${hash}/moviebytesize-${size}/sublanguageid-${lang}`,
  );
}

/**
 * Busca subtítulos por id de IMDb (y temporada/episodio si es una serie).
 *
 * @param {string} imdb id tipo `tt1228705`
 * @param {string} lang código de idioma
 * @param {{season?: string, episode?: string}} [episode]
 * @returns {Promise<object[]>}
 */
export async function searchByImdb(imdb, lang, episode = {}) {
  const number = String(imdb).replace("tt", "");
  const parts = [`imdbid-${number}`];
  if (episode.season && episode.episode) {
    parts.push(`season-${Number(episode.season)}`, `episode-${Number(episode.episode)}`);
  }
  parts.push(`sublanguageid-${lang}`);
  return request(`${API}/${parts.join("/")}`);
}

/**
 * Nombre del archivo del subtítulo.
 *
 * @param {object} candidate
 * @returns {string}
 */
export function nameOf(candidate) {
  return String(candidate?.SubFileName ?? "?");
}

/**
 * Descargas declaradas por OpenSubtitles (señal de calidad).
 *
 * @param {object} candidate
 * @returns {number}
 */
export function downloadsOf(candidate) {
  const value = Number.parseInt(candidate?.SubDownloadsCnt ?? "0", 10);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Normaliza un nombre de release para compararlo.
 *
 * @param {string} name
 * @returns {string}
 */
export function releaseKey(name) {
  return String(name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Indica si el subtítulo parece hecho para ese mismo release.
 *
 * @param {object} candidate
 * @param {string} release nombre del archivo de vídeo sin extensión
 * @returns {boolean}
 */
export function isSameRelease(candidate, release) {
  const key = releaseKey(release);
  const name = releaseKey(nameOf(candidate));
  return Boolean(key) && (key.includes(name) || name.includes(key));
}

/**
 * Sabor de español que anuncia el nombre del subtítulo.
 *
 * Es una heurística por nombre de archivo: OpenSubtitles señala el latino con
 * «latino/latinoam/latam» o un token `lat`, y el de España con
 * «castellano/españa/spain» o `.esp.`/`.spa.`.
 *
 * @param {object} candidate
 * @returns {"latino"|"castellano"|null}
 */
export function preferenceOf(candidate) {
  const name = nameOf(candidate);
  if (LATINO_RE.test(name)) return "latino";
  if (SPAIN_RE.test(name)) return "castellano";
  return null;
}

/**
 * Puntúa un candidato: hash exacto > mismo release > descargas.
 *
 * Si el usuario eligió preferencia de español, las pistas de ese sabor suman
 * y las del sabor contrario restan (sin eliminar ninguna).
 *
 * @param {object} candidate
 * @param {string} release
 * @param {"latino"|"castellano"|null} [pref]
 * @returns {number}
 */
export function scoreOf(candidate, release, pref = null) {
  let score = 0;
  if (candidate?.MatchedBy === "moviehash") score += 1000;
  if (isSameRelease(candidate, release)) score += 500;
  score += Math.min(200, downloadsOf(candidate) / 100);
  if (pref) {
    const flavour = preferenceOf(candidate);
    if (flavour === pref) score += 120;
    else if (flavour && flavour !== pref) score -= 60;
  }
  return score;
}

/**
 * Ordena candidatos y quita duplicados por id de archivo.
 *
 * @param {object[]} candidates
 * @param {string} release
 * @param {number} [limit]
 * @param {"latino"|"castellano"|null} [pref]
 * @returns {object[]}
 */
export function rank(candidates, release, limit = 6, pref = null) {
  const seen = new Set();
  const unique = [];
  for (const candidate of candidates) {
    const id = String(candidate?.IDSubtitleFile ?? candidate?.SubFileName ?? "");
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.push(candidate);
  }
  unique.sort((a, b) => scoreOf(b, release, pref) - scoreOf(a, release, pref));
  return unique.slice(0, limit);
}

/**
 * Codifica los datos de descarga para que viajen en la URL del addon.
 *
 * @param {{url: string, id?: string}} payload
 * @returns {string}
 */
export function encodeToken(payload) {
  const json = JSON.stringify(payload);
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Recupera los datos de descarga a partir del token de la URL.
 *
 * @param {string} token
 * @returns {{url: string, id?: string}}
 */
export function decodeToken(token) {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(padded + "=".repeat((4 - (padded.length % 4)) % 4)));
}

/**
 * Ejecuta una búsqueda y devuelve la lista (vacía si algo falla).
 *
 * @param {string} url
 * @returns {Promise<object[]>}
 */
async function request(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "stremio-addsubs/1.0", Accept: "application/json" },
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
