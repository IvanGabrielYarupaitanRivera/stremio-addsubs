/**
 * Página `/status`: comprueba en vivo la salud de las fuentes del addon.
 *
 * Hace un sondeo real (con una película de ejemplo que existe en todas las
 * fuentes) y muestra qué caminos funcionan desde el Worker:
 *   - búsqueda: API antigua, addon público v3 y API oficial v1 (si hay clave);
 *   - descarga: API antigua, v3 (subs5) y API oficial (POST /download).
 * La descarga desde la conexión del usuario (el salvavidas 302) se prueba en
 * el navegador con un fetch desde la propia página.
 */

import { searchByImdb } from "./opensubtitles.js";
import { searchV3 } from "./osv3.js";
import { isConfigured, searchV1 } from "./opensubtitles-v1.js";
import { fetchWithTimeout } from "./resilience.js";
import { subs5Url } from "./fallback.js";
import { BOLETO_CSS } from "./styles.js";

/** Película de ejemplo (Captain America: The First Avenger, 2011). */
const SAMPLE_IMDB = "tt0458339";
const SAMPLE_FILENAME = "Captain.America.The.First.Avenger.2011.1080p.BrRip.x264.YIFY.mp4";

const STATUS_CSS = `
  .checks { list-style: none; margin: 0; padding: 0; }
  .checks li {
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px;
    padding: 10px 0; border-bottom: 2px solid var(--ink);
  }
  .checks li:last-child { border-bottom: 0; }
  .pill {
    font-family: var(--mono); font-size: 12px; font-weight: 700;
    padding: 2px 8px; border: 2px solid var(--ink); white-space: nowrap;
  }
  .pill.ok { background: var(--ink); color: var(--cream); }
  .pill.fail { background: var(--red); color: #fff; }
  .pill.na { background: var(--white); color: var(--ink); }
  .check-label { font-weight: 800; }
  .check-summary { color: var(--muted); font-size: 14px; flex-basis: 100%; padding-left: 2px; }
  .pill.ok + .check-label { color: var(--ink); }
  .verdict { margin-top: 16px; }
  .verdict p { margin: 0; font-size: 15px; }
  .verdict strong { font-weight: 800; }
  .stamp { font-family: var(--mono); font-size: 12px; color: var(--muted); margin: 0 0 14px; }
  #client-check { margin: 10px 0 0; }
  .pill-row { display: flex; gap: 10px; flex-wrap: wrap; margin: 10px 0 0; }
`;

/**
 * Ejecuta el sondeo. No lanza: cada comprobación atrapa sus fallos.
 *
 * @param {{OPENSUBTITLES_API_KEY?: string}} env
 * @param {string} version
 * @returns {Promise<{version: string, at: string, ok: boolean, canSync: boolean, checks: object[], fallbackUrl: string|null}>}
 */
export async function probeHealth(env, version) {
  const started = Date.now();

  const timed = async (fn) => {
    const t0 = Date.now();
    let value = null;
    try {
      value = await fn();
    } catch {
      value = null;
    }
    return { value, ms: Date.now() - t0 };
  };

  const [legacy, v3, v1] = await Promise.all([
    timed(() => searchByImdb(SAMPLE_IMDB, "eng")),
    timed(() => searchV3({ type: "movie", imdb: SAMPLE_IMDB, lang: "eng", filename: SAMPLE_FILENAME })),
    isConfigured(env)
      ? timed(() => searchV1(env, { imdb: SAMPLE_IMDB, lang: "eng" }))
      : Promise.resolve({ value: null, ms: 0 }),
  ]);

  const legacyItems = Array.isArray(legacy.value) ? legacy.value : [];
  const checks = [];

  checks.push({
    id: "search-legacy",
    label: "Búsqueda · API antigua",
    ok: legacyItems.length > 0,
    summary: legacyItems.length ? legacyItems.length + " resultados · " + legacy.ms + " ms" : "sin resultados o sin respuesta · " + legacy.ms + " ms",
    ms: legacy.ms,
  });
  const v3Count = Array.isArray(v3.value) ? v3.value.length : 0;
  checks.push({
    id: "search-v3",
    label: "Búsqueda · addon público v3",
    ok: v3Count > 0,
    summary: v3Count ? v3Count + " resultados · " + v3.ms + " ms" : "sin resultados o sin respuesta · " + v3.ms + " ms",
    ms: v3.ms,
  });
  const v1Count = Array.isArray(v1.value) ? v1.value.length : 0;
  checks.push({
    id: "search-v1",
    label: "Búsqueda · API oficial v1 (con clave)",
    ok: isConfigured(env) ? v1Count > 0 : null,
    summary: isConfigured(env)
      ? v1Count
        ? v1Count + " resultados · " + v1.ms + " ms"
        : "sin resultados o sin respuesta · " + v1.ms + " ms"
      : "sin clave configurada",
    ms: v1.ms,
  });

  // Descarga desde el Worker por la API antigua (primer resultado en inglés).
  const legacyLink = legacyItems.length ? String(legacyItems[0].SubDownloadLink ?? "") : "";
  const legacyId = legacyItems.length ? String(legacyItems[0].IDSubtitleFile ?? "") : "";
  let legacyStatus = 0;
  let legacyDownloadMs = 0;
  if (legacyLink) {
    const t0 = Date.now();
    try {
      const response = await fetchWithTimeout(legacyLink, { headers: { "User-Agent": "stremio-addsubs/1.0" } });
      legacyStatus = response.status;
      try {
        await response.body?.cancel?.();
      } catch {
        // da igual el cuerpo
      }
    } catch {
      legacyStatus = 0;
    }
    legacyDownloadMs = Date.now() - t0;
  }
  checks.push({
    id: "download-legacy",
    label: "Descarga · API antigua (desde el Worker)",
    ok: legacyStatus === 200 ? true : legacyLink ? false : null,
    summary: legacyStatus ? "HTTP " + legacyStatus + (legacyStatus === 200 ? "" : " (bloqueada o caída)") + " · " + legacyDownloadMs + " ms" : legacyLink ? "sin respuesta · " + legacyDownloadMs + " ms" : "sin enlace que probar",
    ms: legacyDownloadMs,
  });

  // Descarga desde el Worker por el CDN del addon público v3 (subs5).
  let subs5Status = 0;
  let subs5Ms = 0;
  if (legacyId) {
    const t0 = Date.now();
    try {
      const response = await fetchWithTimeout(subs5Url(legacyId), { headers: { "User-Agent": "stremio-addsubs/1.0" } });
      subs5Status = response.status;
      try {
        await response.body?.cancel?.();
      } catch {
        // da igual el cuerpo
      }
    } catch {
      subs5Status = 0;
    }
    subs5Ms = Date.now() - t0;
  }
  checks.push({
    id: "download-v3",
    label: "Descarga · v3 / subs5 (desde el Worker)",
    ok: subs5Status === 200,
    summary: subs5Status ? "HTTP " + subs5Status + (subs5Status === 200 ? "" : " (bloqueado desde el Worker; suele funcionar desde tu conexión)") + " · " + subs5Ms + " ms" : "sin respuesta · " + subs5Ms + " ms",
    ms: subs5Ms,
  });

  // API oficial: se prueba POST /download con un file_id inválido a propósito.
  // No gasta cupo; 4xx (menos 401/403/429) significa que el endpoint responde.
  let v1DownloadOk = null;
  let v1DownloadSummary = "sin clave configurada";
  let v1DownloadMs = 0;
  if (isConfigured(env)) {
    const t0 = Date.now();
    let status = 0;
    try {
      const response = await fetchWithTimeout(
        "https://api.opensubtitles.com/api/v1/download",
        {
          method: "POST",
          headers: {
            "Api-Key": env.OPENSUBTITLES_API_KEY,
            "Content-Type": "application/json",
            "User-Agent": "StremioAddSubs v" + version,
          },
          body: JSON.stringify({ file_id: 1 }),
        },
        10000,
      );
      status = response.status;
      try {
        await response.body?.cancel?.();
      } catch {
        // da igual el cuerpo
      }
    } catch {
      status = 0;
    }
    v1DownloadMs = Date.now() - t0;
    v1DownloadOk = status >= 400 && status < 500 && status !== 401 && status !== 403 && status !== 429;
    v1DownloadSummary = status
      ? "HTTP " + status + (v1DownloadOk ? " (responde; la descarga real se intenta al servir)" : " (bloqueada o límite alcanzado)")
      : "sin respuesta";
  }
  checks.push({
    id: "download-v1",
    label: "Descarga · API oficial v1 (desde el Worker)",
    ok: v1DownloadOk,
    summary: v1DownloadSummary,
    ms: v1DownloadMs,
  });

  const anySearch = checks.some((c) => c.id.startsWith("search-") && c.ok === true);
  const canSync = checks.some((c) => c.id.startsWith("download-") && c.ok === true);
  return {
    version,
    at: new Date().toISOString(),
    elapsedMs: Date.now() - started,
    ok: anySearch,
    canSync,
    checks,
    fallbackUrl: legacyId ? subs5Url(legacyId) : null,
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Genera el HTML de `/status`.
 *
 * @param {{version: string, at: string, elapsedMs?: number, ok: boolean, canSync: boolean, checks: object[], fallbackUrl?: string|null}} result
 * @returns {string}
 */
export function healthPage(result) {
  const rows = (result.checks || [])
    .map((check) => {
      const cls = check.ok === true ? "ok" : check.ok === false ? "fail" : "na";
      const pill = check.ok === true ? "OK" : check.ok === false ? "FALLA" : "N/D";
      return `      <li>
        <span class="pill ${cls}">${pill}</span>
        <span class="check-label">${escapeHtml(check.label)}</span>
        <span class="check-summary">${escapeHtml(check.summary)}</span>
      </li>`;
    })
    .join("\n");

  const verdict = result.canSync
    ? "<p><strong>Descarga desde el Worker: disponible.</strong> La limpieza y la re-sincronización automática pueden funcionar.</p>"
    : "<p><strong>El Worker no puede descargar de las fuentes ahora mismo.</strong> Los subtítulos se sirven por el salvavidas (redirección al addon público v3, descarga desde tu conexión), sin re-sincronización automática.</p>";

  const stamp = result.at ? new Date(result.at).toLocaleString("es-PE", { timeZone: "America/Lima" }) : "";
  const fallback = result.fallbackUrl ? escapeHtml(result.fallbackUrl) : "";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#FDF3DC">
<title>AddSubs · Estado</title>
<style>${BOLETO_CSS}${STATUS_CSS}</style>
</head>
<body>
<main class="wrap">
  <header>
    <p class="ribbon">AddSubs · Estado</p>
    <h1>¿Cómo está<br><em>el addon?</em></h1>
    <p class="lede">Comprobación en vivo de las fuentes de subtítulos. Se guarda 2 minutos.</p>
  </header>

  <section class="card" aria-labelledby="t-checks">
    <div class="card-head">
      <h2 id="t-checks">Fuentes</h2>
      <span class="badge">v${escapeHtml(result.version)}</span>
    </div>
    <div class="card-body">
      <p class="stamp">Sondeado el ${escapeHtml(stamp)}${typeof result.elapsedMs === "number" ? " · " + result.elapsedMs + " ms" : ""}</p>
      <ul class="checks">
${rows}
      </ul>
      <div class="verdict">${verdict}</div>
    </div>
  </section>

  <section class="card" aria-labelledby="t-client">
    <div class="card-head">
      <h2 id="t-client">Desde tu conexión</h2>
      <span class="badge">Salvavidas</span>
    </div>
    <div class="card-body">
      <p class="help">El salvavidas hace que tu dispositivo descargue el subtítulo directo del addon público v3. Esto se prueba aquí mismo, en tu navegador:</p>
      <p id="client-check" role="status" aria-live="polite">Comprobando desde tu conexión…</p>
      ${fallback ? `<p class="url" style="margin:10px 0 0">${fallback}</p>` : ""}
    </div>
  </section>

  <div class="actions">
    <a class="btn primary" href="/status">Volver a comprobar</a>
    <a class="btn" href="/configure">Configurar</a>
    <a class="btn" href="/guia">Guía</a>
  </div>

  <footer>
    <span>AddSubs v${escapeHtml(result.version)}</span>
    <a href="https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs">Código en GitHub</a>
    <span>Hecho para Stremio</span>
  </footer>
</main>
<script>
(function () {
  var el = document.getElementById('client-check');
  var url = ${JSON.stringify(result.fallbackUrl || "")};
  if (!url) { el.textContent = 'No hay enlace de salvavidas que probar.'; return; }
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, 8000);
  fetch(url, { method: 'GET', signal: controller.signal }).then(function (response) {
    clearTimeout(timer);
    el.textContent = response.ok
      ? '✅ Desde tu conexión: se puede descargar (HTTP ' + response.status + ').'
      : '❌ Desde tu conexión: HTTP ' + response.status + '. Prueba otro momento.';
  }).catch(function () {
    clearTimeout(timer);
    el.textContent = '❌ Desde tu conexión no se pudo descargar (red o bloqueo).';
  });
})();
</script>
</body>
</html>`;
}
