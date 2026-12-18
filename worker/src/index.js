/**
 * Addon remoto de subtítulos para Stremio.
 *
 * Rutas:
 *   GET /manifest.json                        addon por defecto (español + inglés)
 *   GET /c/<config>/manifest.json             addon con idiomas y preferencias
 *                                              (ej. /c/spa,eng,latino,n1)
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
import { downloadLinkV1, isConfigured, searchV1 } from "./opensubtitles-v1.js";
import { searchV3 } from "./osv3.js";
import { configurePage } from "./configure.js";
import { guidePage } from "./guide.js";
import { healthPage, probeHealth } from "./health.js";
import { parseConfigSegment } from "./paths.js";
import { BOLETO_CSS } from "./styles.js";
import { isAllowedUrl, isJunkSubtitle, isNumericId, isWrongEpisode } from "./guards.js";
import { directSubtitleUrl, subs5Url } from "./fallback.js";
import { fetchWithTimeout, isDown, isOutageStatus, markDown, markUp } from "./resilience.js";
import { cleanSrt, decodeSubtitle, maybeGunzip, shiftSrt, startTimes } from "./subtitles.js";

const VERSION = "1.1.4";
const CACHE_SECONDS = 3600;

/** Clave del cortacircuitos para la descarga de la API oficial. */
const V1_DOWNLOAD_CIRCUIT = "v1-download";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export default {
  /**
   * @param {Request} request
   * @param {{OPENSUBTITLES_API_KEY?: string}} env
   * @param {{waitUntil: (p: Promise<unknown>) => void}} ctx
   * @returns {Promise<Response>}
   */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    try {
      const { prefix, rest, config } = splitConfig(url.pathname);

      if (rest === "/" || rest === "") {
        return landing(url.origin, prefix, config);
      }
      if (rest === "/manifest.json") {
        return json(manifest(config.langs), 600);
      }
      if (rest === "/configure" || rest === "/configure/") {
        return html(
          configurePage({
            origin: url.origin,
            langs: config.langs,
            pref: config.pref,
            variants: config.variants,
            version: VERSION,
          }),
        );
      }
      if (rest === "/guia" || rest === "/guia/") {
        return html(guidePage({ version: VERSION }));
      }
      if (rest === "/status" || rest === "/status/") {
        return await statusPage(url, ctx, env, false);
      }
      if (rest === "/status.json") {
        return await statusPage(url, ctx, env, true);
      }
      if (rest.startsWith("/subtitles/")) {
        return await subtitles(request, url, rest, prefix, config, ctx, env);
      }
      if (rest.startsWith("/sub/")) {
        return await proxySubtitle(rest.slice("/sub/".length).replace(/\.srt$/, ""), url, ctx, env);
      }
      return text("No encontrado", 404);
    } catch {
      return json({ subtitles: [] }, 60);
    }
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
    behaviorHints: { adult: false, configurable: true },
  };
}

/**
 * Página de inicio: tres pasos claros y los accesos a configurar e instalar.
 *
 * @param {string} origin
 * @param {string} prefix
 * @param {{langs: string[], pref: string|null, variants: number}} config
 * @returns {Response}
 */
function landing(origin, prefix, config) {
  const langs = config.langs;
  const manifestUrl = `${origin}${prefix}/manifest.json`;
  const deepLink = `stremio://${origin.replace(/^https?:\/\//, "")}${prefix}/manifest.json`;
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#FDF3DC">
<title>AddSubs · Subtítulos para Stremio</title>
<style>${BOLETO_CSS}</style>
</head>
<body>
<main class="wrap">
  <header>
    <p class="ribbon">AddSubs · Stremio</p>
    <h1>Subtítulos<br><em>al grano.</em></h1>
    <p class="lede">Marca tus idiomas, pega una URL y listo. <strong>Sin cuentas. Sin instalar nada.</strong></p>
  </header>

  <section class="card" aria-labelledby="p1">
    <div class="card-head">
      <h2 id="p1">Paso 1 · Elige tus idiomas</h2>
      <span class="badge">${langs.length} idioma${langs.length === 1 ? "" : "s"}</span>
    </div>
    <div class="card-body">
      <p class="help">Hasta 5 idiomas por addon (vienen español e inglés). La página te da la URL lista.</p>
      <div class="actions">
        <a class="btn primary" href="${origin}${prefix}/configure">Elegir mis idiomas</a>
      </div>
    </div>
  </section>

  <section class="card" aria-labelledby="p2">
    <div class="card-head">
      <h2 id="p2">Paso 2 · Instálalo en Stremio</h2>
      <span class="badge">URL</span>
    </div>
    <div class="card-body">
      <p class="help">Toca el botón azul. Si no se abre Stremio, copia esta dirección y pégala en Stremio → Complementos → «Agregar complemento».</p>
      <p class="url">${manifestUrl}</p>
      <div class="actions">
        <a class="btn primary" href="${deepLink}">Instalar en Stremio</a>
        <a class="btn" href="${origin}/guia">Guía con capturas</a>
      </div>
      <p class="help small">La guía muestra cada paso con imágenes, incluido el celular.</p>
    </div>
  </section>

  <section class="card" aria-labelledby="p3">
    <div class="card-head">
      <h2 id="p3">Paso 3 · Mira tu película</h2>
      <span class="badge">Listo</span>
    </div>
    <div class="card-body">
      <p class="help">Abre cualquier película, toca la pantalla → icono de subtítulos → elige tu idioma → <strong>AddSubs</strong>.</p>
    </div>
  </section>

  <footer>
    <span>AddSubs v${VERSION}</span>
    <a href="${origin}/status">Estado</a>
    <a href="https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs">Código en GitHub</a>
    <span>Hecho para Stremio</span>
  </footer>
</main>
</body>
</html>`;
  return new Response(html, {
    headers: {
      ...CORS,
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}

// ---------------------------------------------------------------------------
// Estado (/status)
// ---------------------------------------------------------------------------

/**
 * Sirve `/status` (HTML) o `/status.json`: sondeo en vivo cacheado 2 minutos.
 *
 * @param {URL} url
 * @param {{waitUntil: (p: Promise<unknown>) => void}} ctx
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {boolean} asJson
 * @returns {Promise<Response>}
 */
async function statusPage(url, ctx, env, asJson) {
  const cacheKey = new Request(`${url.origin}/__status.json`, { method: "GET" });
  let result = null;
  try {
    const hit = await caches.default.match(cacheKey);
    if (hit) result = await hit.json();
  } catch {
    // sin caché: se sondea
  }

  if (!result) {
    result = await probeHealth(env, VERSION);
    try {
      const snapshot = new Response(JSON.stringify(result), {
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=120" },
      });
      ctx.waitUntil(caches.default.put(cacheKey, snapshot).catch(() => {}));
    } catch {
      // si la caché falla, se responde igual
    }
  }

  if (asJson) return json(result, 0);
  return html(healthPage(result));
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
 * @param {{langs: string[], pref: string|null, variants: number}} config
 * @param {{waitUntil: (p: Promise<unknown>) => void}} ctx
 * @returns {Promise<Response>}
 */
async function subtitles(request, url, rest, prefix, config, ctx, env) {
  const cache = caches.default;
  const cacheKey = new Request(url.toString(), request);
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const { type, imdb, season, episode, extra } = parseRequest(rest);
  if (!/^tt\d{6,9}$/.test(imdb)) return json({ subtitles: [] }, 60);

  const filename = extra.get("filename") ?? "";
  const release = filename.replace(/\.[a-z0-9]{2,4}$/i, "");
  const hash = extra.get("videoHash") ?? "";
  const size = extra.get("videoSize") ?? "";
  const { langs, pref, variants } = config;

  const items = [];
  const imdbNumber = imdb.replace("tt", "");
  /** Descarta basura (TS/CAM…) y episodios que no son los pedidos. */
  const usable = (candidate) => {
    const name = nameOf(candidate);
    return !isJunkSubtitle(name) && !isWrongEpisode(name, season, episode);
  };
  for (const lang of langs) {
    const [byHash, byImdb] = await Promise.all([
      searchByHash(hash, size, lang),
      searchByImdb(imdb, lang, { season, episode }),
    ]);
    // El hash puede coincidir con otro título: se descarta lo que no sea de esta película.
    const sameMovie = byHash.filter(
      (candidate) => !candidate.IDMovieImdb || String(candidate.IDMovieImdb) === imdbNumber,
    );
    // Se limpia antes de recortar: si no, la basura del top podría dejar la lista vacía.
    let candidates = rank([...sameMovie, ...byImdb].filter(usable), release, variants, pref);

    // Respaldo 1 (sin cuenta): addon público OpenSubtitles v3 de Stremio.
    if (candidates.length === 0) {
      const fromV3 = await searchV3({ type, imdb, lang, season, episode, hash, size, filename });
      candidates = rank(fromV3.filter(usable), release, variants, pref);
    }

    // Respaldo 2 (opcional, con clave): API oficial de OpenSubtitles.com.
    if (candidates.length === 0 && isConfigured(env)) {
      const fromV1 = await searchV1(env, { imdb, lang, season, episode, hash, size });
      candidates = rank(fromV1.filter(usable), release, variants, pref);
    }

    for (const candidate of candidates) {
      if (candidate.source === "v1") {
        const fileId = String(candidate.IDSubtitleFile ?? "");
        if (!isNumericId(fileId)) continue;
        items.push({
          id: fileId,
          url: `${url.origin}${prefix}/sub/${encodeToken({
            v1: fileId,
            imdb,
            rel: release,
            lang,
            type,
            s: season,
            ep: episode,
            pref: pref || undefined,
            v: 4,
          })}.srt`,
          lang,
          name: nameOf(candidate),
        });
        continue;
      }
      const link = String(candidate.SubDownloadLink ?? "");
      if (!link || !isAllowedUrl(link)) continue;
      items.push({
        id: String(candidate.IDSubtitleFile ?? nameOf(candidate)),
        url: `${url.origin}${prefix}/sub/${encodeToken({
          url: link,
          id: String(candidate.IDSubtitleFile ?? ""),
          imdb,
          rel: release,
          lang,
          type,
          s: season,
          ep: episode,
          pref: pref || undefined,
          v: 4,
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
 * El resultado limpio (y ya re-sincronizado) se guarda en la caché del Worker
 * 24 h: una segunda reproducción va al instante y sigue disponible aunque la
 * fuente falle entretanto. Las redirecciones del salvavidas no se cachean.
 *
 * @param {string} token
 * @param {URL} url
 * @param {{waitUntil: (p: Promise<unknown>) => void}} ctx
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @returns {Promise<Response>}
 */
async function proxySubtitle(token, url, ctx, env) {
  let payload;
  try {
    payload = decodeToken(token);
  } catch {
    return text("Token inválido", 400);
  }

  const hasUrl = payload && typeof payload.url === "string" && payload.url !== "";
  const valid =
    payload &&
    ((hasUrl && isAllowedUrl(payload.url)) ||
      (!hasUrl && isNumericId(payload.id)) ||
      isNumericId(payload.v1));
  if (!valid) return text("Token inválido", 400);

  /** @type {Request|null} */
  let cacheKey = null;
  try {
    cacheKey = new Request(url.toString(), { method: "GET" });
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;
  } catch {
    cacheKey = null; // sin Cache API: se sigue normal
  }

  const original = await downloadText(payload, env);
  if (!original) {
    // Plan B: que el cliente lo pida directo desde su conexión (ver directSubtitleUrl).
    const fallback = directSubtitleUrl(payload);
    if (fallback) {
      return new Response(null, {
        status: 302,
        headers: { ...CORS, Location: fallback, "Cache-Control": "no-store" },
      });
    }
    return text("No se pudo descargar el subtítulo", 502);
  }

  let body = original;
  if (payload.lang && payload.lang !== "eng" && payload.imdb && payload.rel) {
    try {
      body = (await resync(original, payload, env)) ?? original;
    } catch {
      // si falla la re-sincronización se sirve el original
    }
  }

  const response = new Response(body, {
    headers: {
      ...CORS,
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
  if (cacheKey && ctx && typeof ctx.waitUntil === "function") {
    try {
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()).catch(() => {}));
    } catch {
      // si la caché falla, la respuesta sale igual
    }
  }
  return response;
}

/**
 * Descarga un subtítulo y lo devuelve limpio, probando las fuentes disponibles.
 *
 * @param {{url?: string, id?: string, v1?: string, imdb?: string, lang?: string,
 *   rel?: string, type?: string, s?: string, ep?: string, pref?: string}} payload
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @returns {Promise<string|null>}
 */
async function downloadText(payload, env) {
  const sources = [];
  if (isAllowedUrl(payload.url)) sources.push(payload.url);

  if (isNumericId(payload.v1)) {
    const link = await downloadLinkV1(env, payload.v1);
    if (link) sources.push(link);
  }

  if (isNumericId(payload.id)) sources.push(subs5Url(String(payload.id)));

  for (const source of sources) {
    let circuitKey = "src:?";
    try {
      circuitKey = "src:" + new URL(source).hostname;
    } catch {
      // URL rara: se intenta igual
    }
    if (isDown(circuitKey)) continue;
    try {
      const response = await fetchWithTimeout(source, {
        headers: { "User-Agent": "stremio-addsubs/1.0" },
      });
      if (!response.ok) {
        if (isOutageStatus(response.status)) markDown(circuitKey);
        continue;
      }
      const bytes = await maybeGunzip(await response.arrayBuffer());
      const body = cleanSrt(decodeSubtitle(bytes));
      if (body.includes("-->")) {
        markUp(circuitKey);
        return body;
      }
    } catch {
      markDown(circuitKey);
      continue;
    }
  }

  // La API oficial maneja otros file_id (los de su propia búsqueda). Si hay
  // clave, se busca ahí el mismo título/release y se baja el mejor candidato.
  if (isConfigured(env) && payload.imdb && payload.lang) {
    const body = await downloadViaV1Search(env, payload);
    if (body) return body;
  }
  return null;
}

/**
 * Descarga vía API oficial: busca por IMDb (y temporada/episodio) y pide el
 * enlace del mejor candidato según el release que se está viendo.
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {{imdb: string, lang: string, rel?: string, type?: string, s?: string, ep?: string, pref?: string}} payload
 * @returns {Promise<string|null>}
 */
async function downloadViaV1Search(env, payload) {
  if (isDown(V1_DOWNLOAD_CIRCUIT)) return null;
  try {
    const items = await searchV1(env, {
      imdb: payload.imdb,
      lang: payload.lang,
      season: payload.s,
      episode: payload.ep,
    });
    if (!items.length) return null;

    const best = rank(items, payload.rel ?? "", 2, payload.pref ?? null);
    let gotLink = false;
    for (const item of best) {
      const link = await downloadLinkV1(env, item.IDSubtitleFile);
      if (!link) continue;
      gotLink = true;
      try {
        const response = await fetchWithTimeout(
          link,
          { headers: { "User-Agent": "stremio-addsubs/1.0" } },
          15000,
        );
        if (!response.ok) continue;
        const bytes = await maybeGunzip(await response.arrayBuffer());
        const body = cleanSrt(decodeSubtitle(bytes));
        if (body.includes("-->")) {
          markUp(V1_DOWNLOAD_CIRCUIT);
          return body;
        }
      } catch {
        continue;
      }
    }
    if (!gotLink) markDown(V1_DOWNLOAD_CIRCUIT);
  } catch {
    // sin suerte: se sigue con el salvavidas
  }
  return null;
}

/**
 * Busca el subtítulo inglés de referencia (API antigua → v3 público → v1).
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {{imdb: string, rel: string, type?: string, s?: string, ep?: string}} payload
 * @returns {Promise<{url?: string, id?: string, v1?: string}|null>}
 */
async function findReference(env, payload) {
  const episode = { season: payload.s, episode: payload.ep };

  const legacy = rank(await searchByImdb(payload.imdb, "eng", episode), payload.rel, 2);
  if (legacy.length && legacy[0].SubDownloadLink) {
    return { url: String(legacy[0].SubDownloadLink), id: String(legacy[0].IDSubtitleFile ?? "") };
  }

  const fromV3 = rank(
    await searchV3({ type: payload.type, imdb: payload.imdb, lang: "eng", ...episode }),
    payload.rel,
    2,
  );
  if (fromV3.length && fromV3[0].SubDownloadLink) {
    return { url: String(fromV3[0].SubDownloadLink), id: String(fromV3[0].IDSubtitleFile ?? "") };
  }

  if (isConfigured(env)) {
    const fromV1 = rank(
      await searchV1(env, { imdb: payload.imdb, lang: "eng", ...episode }),
      payload.rel,
      2,
    );
    if (fromV1.length && isNumericId(fromV1[0].IDSubtitleFile)) {
      return { v1: String(fromV1[0].IDSubtitleFile) };
    }
  }
  return null;
}

/**
 * Corrige el desfase del subtítulo usando el inglés del mismo release.
 *
 * @param {string} text subtítulo ya limpio
 * @param {{imdb: string, rel: string}} payload
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @returns {Promise<string|null>} subtítulo corregido, o null si no mejora
 */
async function resync(text, payload, env) {
  const referencePayload = await findReference(env, payload);
  if (!referencePayload) return null;

  const reference = await downloadText(
    {
      ...referencePayload,
      imdb: payload.imdb,
      lang: "eng",
      rel: payload.rel,
      type: payload.type,
      s: payload.s,
      ep: payload.ep,
    },
    env,
  );
  if (!reference) return null;

  const refTimes = startTimes(reference);
  const times = startTimes(text);
  if (refTimes.length < 100 || times.length < 100) return null;

  const base = scoreAt(times, refTimes, 0);
  const best = bestShift(times, refTimes);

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
 * Separa el prefijo de configuración del resto de la ruta.
 *
 * @param {string} pathname
 * @returns {{prefix: string, rest: string, config: {langs: string[], pref: string|null, variants: number}}}
 */
function splitConfig(pathname) {
  const match = pathname.match(/^\/c\/([a-z0-9,]+)(\/.*)?$/);
  if (!match) return { prefix: "", rest: pathname, config: parseConfigSegment("") };
  const segment = match[1];
  return { prefix: `/c/${segment}`, rest: match[2] ?? "/", config: parseConfigSegment(segment) };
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
 * Respuesta HTML (sin CORS: es para abrir en el navegador).
 *
 * @param {string} body
 * @returns {Response}
 */
function html(body) {
  return new Response(body, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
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

