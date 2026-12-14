/**
 * Addon remoto de subtítulos para Stremio.
 *
 * Rutas:
 *   GET /manifest.json                        addon por defecto (español + inglés)
 *   GET /c/<idiomas>/manifest.json            addon con idiomas a medida (ej. /c/spa,eng)
 *   GET /subtitles/<tipo>/<id>.json           lista de subtítulos (protocolo de Stremio)
 *   GET /sub/<token>.srt                      descarga y normaliza el subtítulo
 *   GET /                                     página de instalación
 */

import {
  decodeToken,
  encodeToken,
  nameOf,
  rank,
  searchByHash,
  searchByImdb,
} from "./opensubtitles.js";
import { cleanSrt, decodeSubtitle, maybeGunzip } from "./subtitles.js";

const VERSION = "1.0.0";
const DEFAULT_LANGS = ["spa", "eng"];
const CACHE_SECONDS = 3600;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export default {
  /**
   * @param {Request} request
   * @param {unknown} _env
   * @param {{waitUntil: (p: Promise<unknown>) => void}} ctx
   * @returns {Promise<Response>}
   */
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const { prefix, rest } = splitConfig(url.pathname);
    const langs = langsFromPrefix(prefix);

    if (rest === "/" || rest === "") {
      return landing(url.origin, prefix, langs);
    }
    if (rest === "/manifest.json") {
      return json(manifest(langs), 3600);
    }
    if (rest.startsWith("/subtitles/")) {
      return subtitles(request, url, rest, prefix, langs, ctx);
    }
    if (rest.startsWith("/sub/")) {
      return proxySubtitle(rest.slice("/sub/".length).replace(/\.srt$/, ""));
    }
    if (rest === "/debug") {
      return debug(url);
    }
    return text("No encontrado", 404);
  },
};

// ---------------------------------------------------------------------------
// Manifest y página de instalación
// ---------------------------------------------------------------------------

/**
 * Manifest del addon para el protocolo de Stremio.
 *
 * @param {string[]} langs
 * @returns {object}
 */
function manifest(langs) {
  return {
    id: "org.addsubs.remote",
    version: VERSION,
    name: "AddSubs",
    description:
      "Subtítulos emparejados por hash y por release, con descarga normalizada a UTF-8. Idiomas: " +
      langs.join(", ") +
      ".",
    resources: ["subtitles"],
    types: ["movie", "series"],
    idPrefixes: ["tt"],
    catalogs: [],
    behaviorHints: { adult: false },
  };
}

/**
 * Página simple con la URL de instalación.
 *
 * @param {string} origin
 * @param {string} prefix
 * @param {string[]} langs
 * @returns {Response}
 */
function landing(origin, prefix, langs) {
  const manifestUrl = `${origin}${prefix}/manifest.json`;
  const html = `<!doctype html><meta charset="utf-8">
<title>AddSubs para Stremio</title>
<body style="font-family:Segoe UI,sans-serif;background:#0e0e14;color:#eee;padding:32px;line-height:1.6">
<h1 style="margin:0 0 8px">AddSubs</h1>
<p>Subtítulos para Stremio emparejados con tu archivo exacto.</p>
<p><strong>Idiomas:</strong> ${langs.join(", ")}</p>
<p>Pega esta URL en Stremio → Addons → instalar por URL:</p>
<p style="background:#1b1b26;padding:12px;border-radius:8px;word-break:break-all">
<code>${manifestUrl}</code></p>
<p>Para otros idiomas: <code>${origin}/c/spa,eng,por/manifest.json</code></p>
<p style="opacity:.7">Versión ${VERSION}</p>
</body>`;
  return new Response(html, {
    headers: { ...CORS, "Content-Type": "text/html; charset=utf-8" },
  });
}

// ---------------------------------------------------------------------------
// Subtítulos
// ---------------------------------------------------------------------------

/**
 * Devuelve la lista de subtítulos para una película o episodio.
 *
 * @param {Request} request
 * @param {URL} url
 * @param {string} rest ruta sin el prefijo de configuración
 * @param {string} prefix prefijo de configuración (`""` o `/c/spa,eng`)
 * @param {string[]} langs
 * @param {{waitUntil: (p: Promise<unknown>) => void}} ctx
 * @returns {Promise<Response>}
 */
async function subtitles(request, url, rest, prefix, langs, ctx) {
  const cache = caches.default;
  const cacheKey = new Request(url.toString(), request);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const { imdb, season, episode, extra } = parseRequest(rest);
  if (!imdb) return json({ subtitles: [] }, 60);

  const filename = extra.get("filename") ?? "";
  const release = filename.replace(/\.[a-z0-9]{2,4}$/i, "");
  const hash = extra.get("videoHash") ?? "";
  const size = extra.get("videoSize") ?? "";

  const items = [];
  const imdbNumber = imdb.replace("tt", "");
  for (const lang of langs) {
    const [byHash, byImdb] = await Promise.all([
      searchByHash(hash, size, lang),
      searchByImdb(imdb, lang, { season, episode }),
    ]);
    // El hash puede coincidir con otro título: se descarta lo que no sea de esta película.
    const sameMovie = byHash.filter(
      (candidate) => !candidate.IDMovieImdb || String(candidate.IDMovieImdb) === imdbNumber,
    );
    const candidates = rank([...sameMovie, ...byImdb], release, 6);
    for (const candidate of candidates) {
      const link = String(candidate.SubDownloadLink ?? "");
      if (!link) continue;
      items.push({
        id: String(candidate.IDSubtitleFile ?? nameOf(candidate)),
        url: `${url.origin}${prefix}/sub/${encodeToken({
          url: link,
          id: String(candidate.IDSubtitleFile ?? ""),
        })}.srt`,
        lang,
        name: nameOf(candidate),
      });
    }
  }

  const response = json({ subtitles: items }, CACHE_SECONDS);
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

/**
 * Extrae id, temporada, episodio y parámetros extra de la ruta.
 *
 * @param {string} rest
 * @returns {{imdb: string, season?: string, episode?: string, extra: URLSearchParams}}
 */
function parseRequest(rest) {
  const path = rest.slice("/subtitles/".length).replace(/\.json$/, "");
  const [type, idPart, ...extraParts] = path.split("/");
  const id = idPart ?? "";
  const segments = id.split(":");
  return {
    type,
    imdb: segments[0] ?? "",
    season: segments[1],
    episode: segments[2],
    extra: new URLSearchParams(extraParts.join("/")),
  };
}

// ---------------------------------------------------------------------------
// Descarga del subtítulo
// ---------------------------------------------------------------------------

/**
 * Descarga el subtítulo, lo descomprime y lo devuelve en UTF-8.
 *
 * @param {string} token
 * @returns {Promise<Response>}
 */
async function proxySubtitle(token) {
  let payload;
  try {
    payload = decodeToken(token);
  } catch {
    return text("Token inválido", 400);
  }

  const sources = [
    payload.url,
    payload.id
      ? `https://subs5.strem.io/en/download/subencoding-stremio-utf8/src-api/file/${payload.id}`
      : null,
  ].filter(Boolean);

  for (const source of sources) {
    try {
      const response = await fetch(source, {
        headers: { "User-Agent": "stremio-addsubs/1.0" },
      });
      if (!response.ok) continue;
      const raw = await response.arrayBuffer();
      const bytes = await maybeGunzip(raw);
      const body = cleanSrt(decodeSubtitle(bytes));
      if (!body.includes("-->")) continue;
      return new Response(body, {
        headers: {
          ...CORS,
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      });
    } catch {
      continue;
    }
  }
  return text("No se pudo descargar el subtítulo", 502);
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/**
 * Diagnóstico: hace una petición y devuelve estado, tamaño y primeras letras.
 *
 * @param {URL} url
 * @returns {Promise<Response>}
 */
async function debug(url) {
  const target = url.searchParams.get("u") ?? "";
  if (!target) return text("falta ?u=", 400);
  try {
    const response = await fetch(target, { headers: { "User-Agent": "stremio-addsubs/1.0" } });
    const body = await response.text();
    return json(
      { status: response.status, length: body.length, head: body.slice(0, 200) },
      0,
    );
  } catch (error) {
    return json({ error: String(error) }, 0);
  }
}

/**
 * Separa el prefijo de configuración del resto de la ruta.
 *
 * @param {string} pathname
 * @returns {{prefix: string, rest: string}}
 */
function splitConfig(pathname) {
  const match = pathname.match(/^\/c\/([a-z,]+)(\/.*)?$/);
  if (!match) return { prefix: "", rest: pathname };
  return { prefix: `/c/${match[1]}`, rest: match[2] ?? "/" };
}

/**
 * Idiomas del prefijo (`/c/spa,eng`) o los de por defecto.
 *
 * @param {string} prefix
 * @returns {string[]}
 */
function langsFromPrefix(prefix) {
  if (!prefix) return DEFAULT_LANGS;
  const langs = prefix.replace("/c/", "").split(",").filter(Boolean);
  return langs.length ? langs : DEFAULT_LANGS;
}

/**
 * Respuesta JSON con cabeceras de CORS y caché.
 *
 * @param {unknown} body
 * @param {number} seconds
 * @returns {Response}
 */
function json(body, seconds) {
  return new Response(JSON.stringify(body), {
    headers: {
      ...CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": `public, max-age=${seconds}`,
    },
  });
}

/**
 * Respuesta de texto plano.
 *
 * @param {string} body
 * @param {number} status
 * @returns {Response}
 */
function text(body, status) {
  return new Response(body, {
    status,
    headers: { ...CORS, "Content-Type": "text/plain; charset=utf-8" },
  });
}
