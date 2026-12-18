/**
 * Respaldo con la API oficial de OpenSubtitles.com (v1).
 *
 * La API antigua (`rest.opensubtitles.org`) no tiene garantizada la
 * continuidad. Si deja de responder o no encuentra nada, se recurre a esta:
 *
 *   - requiere una clave gratuita en `env.OPENSUBTITLES_API_KEY`
 *     (se guarda como secreto del Worker: `wrangler secret put OPENSUBTITLES_API_KEY`)
 *   - usa códigos de idioma ISO 639-1 (es, en, pt-BR…) en vez de spa, eng…
 *   - la descarga es en dos pasos: POST /download con el file_id devuelve un
 *     enlace firmado y temporal que luego se descarga.
 */

const API = "https://api.opensubtitles.com/api/v1";
const USER_AGENT = "StremioAddSubs v1.0.0";
const TIMEOUT_MS = 12000;

/** Códigos de idioma de la API antigua → ISO 639-1 de la nueva. */
const LANGUAGE_MAP = {
  spa: "es",
  eng: "en",
  por: "pt-BR",
  ita: "it",
  fra: "fr",
  deu: "de",
  nld: "nl",
  rus: "ru",
  jpn: "ja",
  kor: "ko",
  ara: "ar",
  ron: "ro",
  ell: "el",
  heb: "he",
  tur: "tr",
  vie: "vi",
  tha: "th",
  pol: "pl",
  ces: "cs",
  hun: "hu",
  swe: "sv",
  dan: "da",
  nor: "no",
  fin: "fi",
  ind: "id",
  zho: "zh",
  hin: "hi",
  ukr: "uk",
  bul: "bg",
  cat: "ca",
};

/**
 * Traduce un código de idioma del addon al que espera la API v1.
 *
 * @param {string} lang
 * @returns {string}
 */
export function toApiLanguage(lang) {
  return LANGUAGE_MAP[lang] ?? lang;
}

/**
 * Indica si el respaldo está configurado (hay clave de API).
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @returns {boolean}
 */
export function isConfigured(env) {
  return Boolean(env && env.OPENSUBTITLES_API_KEY);
}

/**
 * Busca subtítulos en la API v1 y los adapta al formato de la API antigua,
 * para que el resto del addon (ranking, filtros, tokens) no cambie.
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {{imdb: string, lang: string, season?: string, episode?: string, hash?: string, size?: string}} options
 * @returns {Promise<object[]>}
 */
export async function searchV1(env, options) {
  if (!isConfigured(env)) return [];

  const params = new URLSearchParams();
  const imdbNumber = String(options.imdb ?? "").replace(/^tt/, "").replace(/^0+/, "");
  if (imdbNumber) params.set("imdb_id", imdbNumber);
  params.set("languages", toApiLanguage(options.lang));
  if (options.season && options.episode) {
    params.set("season_number", String(Number(options.season)));
    params.set("episode_number", String(Number(options.episode)));
  }
  if (options.hash && options.hash !== "0") params.set("moviehash", options.hash);
  if (options.size && options.size !== "0") params.set("moviebytesize", options.size);

  const data = await request(env, `${API}/subtitles?${params.toString()}`);
  if (!data) return [];
  const items = Array.isArray(data.data) ? data.data : [];
  return items.map((item) => normalizeItem(item)).filter(Boolean);
}

/**
 * Comprueba que el enlace de descarga de la API oficial sea de confianza.
 *
 * La API devuelve enlaces del tipo
 * `https://www.opensubtitles.com/download/<token>`; antes usaba
 * `dl.opensubtitles.com`. Solo se aceptan esos hosts y HTTPS.
 *
 * @param {unknown} link
 * @returns {boolean}
 */
export function isV1DownloadLink(link) {
  try {
    const parsed = new URL(String(link ?? ""));
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "www.opensubtitles.com" || parsed.hostname === "dl.opensubtitles.com") &&
      parsed.pathname.startsWith("/download/")
    );
  } catch {
    return false;
  }
}

/**
 * Pide el enlace de descarga de un `file_id` con la API v1.
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {string} fileId
 * @returns {Promise<string|null>} URL de descarga (dl.opensubtitles.com)
 */
export async function downloadLinkV1(env, fileId) {
  if (!isConfigured(env)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${API}/download`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "Api-Key": env.OPENSUBTITLES_API_KEY,
        "Content-Type": "application/json",
        "User-Agent": USER_AGENT,
      },
      body: JSON.stringify({ file_id: Number(fileId) }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const link = String(payload.link ?? "");
    return isV1DownloadLink(link) ? link : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Convierte un resultado de la API v1 al formato de la API antigua.
 *
 * @param {object} item
 * @returns {object|null}
 */
export function normalizeItem(item) {
  const attributes = item?.attributes;
  if (!attributes) return null;
  const file = Array.isArray(attributes.files) ? attributes.files[0] : null;
  const fileId = file?.file_id;
  if (!fileId) return null;
  return {
    MatchedBy: attributes.moviehash_match ? "moviehash" : "imdbid",
    SubFileName: String(file.file_name ?? attributes.release ?? "subtitulo.srt"),
    SubDownloadsCnt: String(attributes.download_count ?? 0),
    IDSubtitleFile: String(fileId),
    SubDownloadLink: "",
    source: "v1",
  };
}

/**
 * Ejecuta una petición GET a la API v1.
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {string} url
 * @returns {Promise<any|null>}
 */
async function request(env, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        "Api-Key": env.OPENSUBTITLES_API_KEY,
        Accept: "application/json",
        "User-Agent": USER_AGENT,
      },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
