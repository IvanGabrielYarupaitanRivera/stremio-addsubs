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
import { cleanSrt, decodeSubtitle, maybeGunzip, shiftSrt, startTimes } from "./subtitles.js";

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
  console.log(
    `subtitles imdb=${imdb} lang=${langs.join(",")} hash=${hash || "-"} size=${size || "-"} file=${filename || "-"}`,
  );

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
          imdb,
          rel: release,
          lang,
          v: 3,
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
 * Si el subtítulo no es inglés y sabemos qué release se está viendo, intenta
 * re-sincronizarlo contra el inglés de ese mismo release.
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

  const original = await downloadText(payload);
  if (!original) return text("No se pudo descargar el subtítulo", 502);

  let body = original;
  if (payload.lang && payload.lang !== "eng" && payload.imdb && payload.rel) {
    try {
      body = (await resync(original, payload)) ?? original;
    } catch (error) {
      console.log(`resync error: ${error}`);
    }
  }

  return new Response(body, {
    headers: {
      ...CORS,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

/**
 * Descarga un subtítulo y lo devuelve limpio, probando las fuentes disponibles.
 *
 * @param {{url?: string, id?: string}} payload
 * @returns {Promise<string|null>}
 */
async function downloadText(payload) {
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
      const bytes = await maybeGunzip(await response.arrayBuffer());
      const body = cleanSrt(decodeSubtitle(bytes));
      if (body.includes("-->")) return body;
    } catch {
      continue;
    }
  }
  return null;
}

/**
 * Corrige el desfase del subtítulo usando el inglés del mismo release.
 *
 * @param {string} text subtítulo ya limpio
 * @param {{imdb: string, rel: string}} payload
 * @returns {Promise<string|null>} subtítulo corregido, o null si no mejora
 */
async function resync(text, payload) {
  const candidates = rank(await searchByImdb(payload.imdb, "eng", {}), payload.rel, 2);
  if (!candidates.length) return null;

  const reference = await downloadText({
    url: candidates[0].SubDownloadLink,
    id: String(candidates[0].IDSubtitleFile ?? ""),
  });
  if (!reference) return null;

  const refTimes = startTimes(reference);
  const times = startTimes(text);
  if (refTimes.length < 100 || times.length < 100) return null;

  const base = scoreAt(times, refTimes, 0);
  const best = bestShift(times, refTimes);
  console.log(
    `resync rel=${payload.rel} base=${(base * 100).toFixed(0)}% best=${(best.score * 100).toFixed(0)}% shift=${best.shift.toFixed(2)}`,
  );

  if (base >= 0.95) return null; // ya encaja: no tocar
  if (Math.abs(best.shift) < 0.15 || best.score < base - 0.005) return null;

  return shiftSrt(text, best.shift);
}

/**
 * Fracción de líneas que caen a menos de 0.3 s de una línea de referencia.
 *
 * @param {number[]} times
 * @param {number[]} reference ordenada
 * @param {number} shift
 * @returns {number}
 */
function scoreAt(times, reference, shift) {
  let hits = 0;
  for (const time of times) {
    const target = time + shift;
    const index = lowerBound(reference, target);
    const before = index > 0 ? reference[index - 1] : null;
    const after = index < reference.length ? reference[index] : null;
    if ((after !== null && Math.abs(after - target) < 0.3) || (before !== null && Math.abs(before - target) < 0.3)) {
      hits += 1;
    }
  }
  return hits / Math.max(1, times.length);
}

/**
 * Busca el desfase que mejor encaja (pasada gruesa + refinamiento).
 *
 * @param {number[]} times
 * @param {number[]} reference
 * @returns {{shift: number, score: number}}
 */
function bestShift(times, reference) {
  const sample = times.filter((_, index) => index % 3 === 0);
  let best = { shift: 0, score: -1 };
  for (let shift = -6; shift <= 6.001; shift += 0.25) {
    const score = scoreAt(sample, reference, shift);
    if (score > best.score) best = { shift, score };
  }

  // La puntuación tiene una meseta: varios desfases encajan igual. El centro
  // real se obtiene con la mediana de los residuos de las líneas emparejadas.
  const residuals = [];
  for (const time of times) {
    const target = time + best.shift;
    const index = lowerBound(reference, target);
    const candidates = [reference[index - 1], reference[index]].filter((value) => value !== undefined);
    if (!candidates.length) continue;
    const closest = candidates.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    if (Math.abs(closest - target) <= 0.6) residuals.push(closest - target);
  }

  if (residuals.length >= 5) {
    residuals.sort((a, b) => a - b);
    const median = residuals[Math.floor(residuals.length / 2)];
    const refined = best.shift + median;
    const score = scoreAt(times, reference, refined);
    if (score >= best.score - 0.01) return { shift: refined, score };
  }
  return best;
}

/**
 * Índice del primer elemento mayor o igual que el valor (búsqueda binaria).
 *
 * @param {number[]} values
 * @param {number} target
 * @returns {number}
 */
function lowerBound(values, target) {
  let low = 0;
  let high = values.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (values[middle] < target) low = middle + 1;
    else high = middle;
  }
  return low;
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

