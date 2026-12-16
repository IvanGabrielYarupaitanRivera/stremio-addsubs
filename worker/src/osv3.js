/**
 * Respaldo sin cuenta: el addon público OpenSubtitles v3 de Stremio.
 *
 * `https://opensubtitles-v3.strem.io` es un addon público que no pide clave ni
 * registro. Se usa cuando la API antigua no devuelve nada para un idioma. Sus
 * enlaces apuntan a `subs5.strem.io`, que ya está en la lista de hosts
 * permitidos.
 */

const API = "https://opensubtitles-v3.strem.io/subtitles";
const TIMEOUT_MS = 12000;

/**
 * Busca subtítulos en el addon público v3 y los adapta al formato interno.
 *
 * @param {{type?: string, imdb: string, lang: string, season?: string, episode?: string, hash?: string, size?: string, filename?: string}} options
 * @returns {Promise<object[]>}
 */
export async function searchV3(options) {
  const type = options.type === "series" ? "series" : "movie";
  let id = options.imdb;
  if (type === "series" && options.season && options.episode) {
    id = `${options.imdb}:${Number(options.season)}:${Number(options.episode)}`;
  }

  const extra = [];
  if (options.hash && options.hash !== "0") extra.push(`videoHash=${encodeURIComponent(options.hash)}`);
  if (options.size && options.size !== "0") extra.push(`videoSize=${encodeURIComponent(options.size)}`);
  if (options.filename) extra.push(`filename=${encodeURIComponent(options.filename)}`);

  const suffix = extra.length ? `/${extra.join("&")}` : "";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${API}/${type}/${encodeURIComponent(id)}${suffix}.json`, {
      signal: controller.signal,
      headers: { "User-Agent": "StremioAddSubs v1.0.0", Accept: "application/json" },
    });
    if (!response.ok) return [];
    const data = await response.json();
    const items = Array.isArray(data?.subtitles) ? data.subtitles : [];
    return items
      .filter((item) => String(item.lang ?? "") === options.lang)
      .map((item) => normalizeItem(item))
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Convierte un subtítulo del addon v3 al formato de la API antigua.
 *
 * @param {object} item
 * @returns {object|null}
 */
export function normalizeItem(item) {
  if (!item || !item.url) return null;
  const name =
    item.subtitleFileName ||
    (item.movieReleaseName ? `${item.movieReleaseName}.srt` : "subtitulo.srt");
  return {
    MatchedBy: "imdbid",
    SubFileName: String(name),
    SubDownloadsCnt: "0",
    IDSubtitleFile: String(item.id ?? ""),
    SubDownloadLink: String(item.url),
    source: "v3",
  };
}
