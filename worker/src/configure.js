/**
 * Página de configuración del addon, estética «Boleto» (ver DESIGN.md).
 *
 * Tres pasos numerados y claros: elegir idiomas, instalar en Stremio y ver la
 * película. El estado vive en la URL (`/c/<idiomas>/configure`), así que la
 * página se puede recargar, compartir y el botón «Configurar» de Stremio la
 * vuelve a abrir con los idiomas actuales marcados.
 *
 * Sin JavaScript sigue mostrando la URL con los idiomas de la ruta; el
 * JavaScript añade la selección en vivo, copiar e instalar.
 */

/** Idiomas ofrecidos: código de OpenSubtitles + nombre nativo. */
export const LANGUAGES = [
  ["spa", "Español"],
  ["eng", "English"],
  ["por", "Português"],
  ["ita", "Italiano"],
  ["fra", "Français"],
  ["deu", "Deutsch"],
  ["nld", "Nederlands"],
  ["rus", "Русский"],
  ["pol", "Polski"],
  ["tur", "Türkçe"],
  ["ara", "العربية"],
  ["heb", "עברית"],
  ["hin", "हिन्दी"],
  ["jpn", "日本語"],
  ["kor", "한국어"],
  ["zho", "中文"],
  ["vie", "Tiếng Việt"],
  ["tha", "ไทย"],
  ["ind", "Bahasa Indonesia"],
  ["ron", "Română"],
  ["ell", "Ελληνικά"],
  ["ces", "Čeština"],
  ["hun", "Magyar"],
  ["swe", "Svenska"],
  ["dan", "Dansk"],
  ["nor", "Norsk"],
  ["fin", "Suomi"],
  ["ukr", "Українська"],
  ["bul", "Български"],
  ["cat", "Català"],
];

/** Máximo de idiomas por addon (igual que en el Worker). */
export const MAX_LANGUAGES = 5;

/**
 * Genera el HTML de la página de configuración.
 *
 * @param {{origin: string, prefix: string, langs: string[], version: string}} options
 * @returns {string}
 */
export function configurePage({ origin, prefix, langs, version }) {
  const known = new Set(LANGUAGES.map(([code]) => code));
  const selected = [...new Set(langs)].filter((code) => known.has(code));
  const initial = selected.length ? selected : ["spa", "eng"];
  const path = `/c/${initial.join(",")}/manifest.json`;
  const manifestUrl = `${origin}${path}`;
  const deepLink = `stremio://${origin.replace(/^https?:\/\//, "")}${path}`;

  const chips = LANGUAGES.map(([code, label]) => {
    const isOn = initial.includes(code) ? " checked" : "";
    return `      <label class="chip">
        <input type="checkbox" name="lang" value="${code}"${isOn}>
        <span class="tick" aria-hidden="true"></span>
        <span class="chip-name">${label}</span>
      </label>`;
  }).join("\n");

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#FDF3DC">
<title>AddSubs · Elige tus idiomas</title>
<style>
  :root {
    --cream: #FDF3DC;
    --white: #FFFFFF;
    --ink: #111111;
    --blue: #2447FF;
    --yellow: #FFD23F;
    --red: #C9331A;
    --muted: #4D4636;
    --mono: ui-monospace, "Cascadia Mono", Consolas, monospace;
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body {
    margin: 0;
    background: var(--cream);
    color: var(--ink);
    font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
    line-height: 1.5;
  }
  .wrap { max-width: 760px; margin: 0 auto; padding: 34px 18px 60px; }
  .ribbon {
    display: inline-block; margin: 0;
    background: var(--ink); color: var(--cream);
    font-family: var(--mono); font-size: 11px; letter-spacing: .16em; text-transform: uppercase;
    padding: 6px 12px;
  }
  h1 {
    margin: 16px 0 10px;
    font-size: clamp(40px, 9vw, 56px); line-height: .95; font-weight: 900;
    letter-spacing: -0.03em; text-transform: uppercase;
  }
  h1 em { color: var(--blue); font-style: normal; }
  .lede { margin: 0 0 26px; font-size: 17px; max-width: 52ch; }
  .lede strong { font-weight: 800; }

  .card {
    background: var(--white);
    border: 2.5px solid var(--ink);
    box-shadow: 7px 7px 0 var(--ink);
  }
  .card + .card { margin-top: 26px; }
  .card-head {
    display: flex; justify-content: space-between; align-items: center; gap: 10px;
    padding: 10px 16px;
    background: var(--yellow);
    border-bottom: 2.5px solid var(--ink);
  }
  .card-head h2 {
    margin: 0;
    font-size: 13px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase;
  }
  .badge {
    flex: none;
    font-family: var(--mono); font-size: 12px; font-weight: 600;
    background: var(--ink); color: var(--cream);
    padding: 3px 9px; white-space: nowrap;
  }
  .card-body { padding: 16px; }
  .help { margin: 0 0 14px; font-size: 15px; }
  .help.small { font-size: 14px; color: var(--muted); margin: 12px 0 0; }

  .langs {
    display: grid; grid-template-columns: repeat(auto-fill, minmax(164px, 1fr)); gap: 10px;
  }
  .chip {
    position: relative; display: flex; align-items: center; gap: 10px;
    min-height: 48px; padding: 10px 12px;
    background: var(--white); color: var(--ink);
    border: 2px solid var(--ink);
    font-size: 15px; font-weight: 700; cursor: pointer; user-select: none;
    transition: background-color .12s ease-out, color .12s ease-out, transform .09s ease-out;
  }
  .chip input {
    position: absolute; opacity: 0; width: 1px; height: 1px; margin: 0;
  }
  .tick {
    width: 20px; height: 20px; flex: none;
    border: 2px solid var(--ink); background: var(--white);
    display: grid; place-items: center;
    transition: background-color .1s ease-out;
  }
  .tick::after {
    content: ""; width: 9px; height: 5px;
    border-left: 2px solid #fff; border-bottom: 2px solid #fff;
    transform: rotate(-45deg) translate(1px, -1px) scale(0);
    transition: transform .1s ease-out;
  }
  .chip:has(input:checked) { background: var(--ink); color: var(--cream); }
  .chip input:checked + .tick { background: var(--blue); }
  .chip input:checked + .tick::after { transform: rotate(-45deg) translate(1px, -1px) scale(1); }
  .chip:not(:has(input:checked)):hover { background: var(--yellow); }
  .chip:active { transform: translate(1px, 1px); }
  .chip:has(input:focus-visible) { outline: 3px solid var(--blue); outline-offset: 2px; }

  .notice {
    min-height: 1.4em; margin: 12px 0 0;
    color: var(--red); font-weight: 700; font-size: 14px;
  }
  .chosen {
    display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px;
    margin: 6px 0 0; font-size: 13px; color: var(--muted);
  }
  .chosen b { font-family: var(--mono); font-weight: 600; color: var(--ink); }

  .url {
    margin: 0 0 14px; padding: 12px;
    background: var(--cream); border: 2px solid var(--ink);
    font-family: var(--mono); font-size: 13px; line-height: 1.4;
    word-break: break-all; user-select: all;
  }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; }
  .btn {
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 48px; padding: 12px 18px;
    border: 2.5px solid var(--ink); background: var(--white); color: var(--ink);
    font: inherit; font-size: 14px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase;
    text-decoration: none; cursor: pointer;
    box-shadow: 4px 4px 0 var(--ink);
    transition: transform .12s ease-out, box-shadow .12s ease-out, background-color .12s ease-out;
  }
  .btn:hover { transform: translate(-1px, -1px); box-shadow: 5px 5px 0 var(--ink); }
  .btn:active { transform: translate(3px, 3px); box-shadow: 1px 1px 0 var(--ink); }
  .btn:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
  .btn.primary { background: var(--blue); color: #fff; }
  .btn.primary:hover { background: #1c3ae0; }
  .btn[aria-disabled="true"] { opacity: .5; pointer-events: none; }

  footer {
    display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;
    margin-top: 30px; font-size: 12px; font-weight: 700;
    letter-spacing: .06em; text-transform: uppercase;
  }
  footer a { color: var(--blue); }

  @media (max-width: 520px) {
    .langs { grid-template-columns: 1fr 1fr; gap: 8px; }
    .chip { font-size: 14px; padding: 8px 10px; }
    .card-head h2 { font-size: 12px; }
    .actions .btn { flex: 1 1 auto; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { transition: none !important; animation: none !important; }
  }
</style>
</head>
<body>
<main class="wrap">
  <header>
    <p class="ribbon">AddSubs · Stremio</p>
    <h1>Subtítulos<br><em>al grano.</em></h1>
    <p class="lede">Marca tus idiomas, toca el botón azul y listo. <strong>Sin cuentas. Sin instalar nada.</strong></p>
  </header>

  <section class="card" aria-labelledby="step1">
    <div class="card-head">
      <h2 id="step1">Paso 1 · Elige tus idiomas</h2>
      <span class="badge"><span id="count">${initial.length}</span> / ${MAX_LANGUAGES}</span>
    </div>
    <div class="card-body">
      <p class="help">Toca los idiomas que quieras ver en los subtítulos. Mínimo 1, máximo ${MAX_LANGUAGES}.</p>
      <div class="langs" role="group" aria-labelledby="step1">
${chips}
      </div>
      <p class="notice" id="notice" role="status" aria-live="polite"></p>
      <p class="chosen">Elegidos: <b id="order">${initial.join(" · ")}</b></p>
    </div>
  </section>

  <section class="card" aria-labelledby="step2">
    <div class="card-head">
      <h2 id="step2">Paso 2 · Instálalo en Stremio</h2>
      <span class="badge">URL</span>
    </div>
    <div class="card-body">
      <p class="help">Toca el botón azul. Si no se abre Stremio, copia esta dirección y pégala en Stremio → Addons → «Add addon».</p>
      <p class="url" id="manifest-url" title="${manifestUrl}">${manifestUrl}</p>
      <div class="actions">
        <a class="btn primary" id="install" href="${deepLink}">Instalar en Stremio</a>
        <button type="button" class="btn" id="copy">Copiar URL</button>
      </div>
      <p class="help small">¿Ya lo tenías instalado? Cambia los idiomas cuando quieras con el botón <strong>Configurar</strong> de Stremio.</p>
    </div>
  </section>

  <section class="card" aria-labelledby="step3">
    <div class="card-head">
      <h2 id="step3">Paso 3 · Mira tu película</h2>
      <span class="badge">Listo</span>
    </div>
    <div class="card-body">
      <p class="help">Abre cualquier película en Stremio. Toca la pantalla → icono de subtítulos → elige tu idioma → elige <strong>AddSubs</strong>.</p>
    </div>
  </section>

  <footer>
    <span>AddSubs v${version}</span>
    <a href="https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs">Código en GitHub</a>
    <span>Hecho para Stremio</span>
  </footer>
</main>

<script>
(function () {
  'use strict';
  var MAX = ${MAX_LANGUAGES};
  var boxes = Array.prototype.slice.call(document.querySelectorAll('input[name="lang"]'));
  var urlEl = document.getElementById('manifest-url');
  var installEl = document.getElementById('install');
  var copyEl = document.getElementById('copy');
  var countEl = document.getElementById('count');
  var orderEl = document.getElementById('order');
  var noticeEl = document.getElementById('notice');
  var noticeTimer = null;
  var copyTimer = null;

  function selected() {
    return boxes.filter(function (box) { return box.checked; }).map(function (box) { return box.value; });
  }

  function say(text) {
    noticeEl.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { noticeEl.textContent = ''; }, 4000);
  }

  function update() {
    var langs = selected();
    var tail = '/c/' + langs.join(',') + '/manifest.json';
    var manifest = location.origin + tail;
    urlEl.textContent = manifest;
    urlEl.title = manifest;
    installEl.setAttribute('href', 'stremio://' + location.host + tail);
    installEl.setAttribute('aria-disabled', langs.length ? 'false' : 'true');
    countEl.textContent = langs.length;
    orderEl.textContent = langs.join(' · ');
    if (langs.length) {
      history.replaceState(null, '', '/c/' + langs.join(',') + '/configure');
    }
  }

  boxes.forEach(function (box) {
    box.addEventListener('change', function () {
      var langs = selected();
      if (box.checked && langs.length > MAX) {
        box.checked = false;
        say('Máximo ' + MAX + ' idiomas. Quita uno para poner otro.');
      } else if (!box.checked && langs.length === 0) {
        box.checked = true;
        say('Elige al menos un idioma.');
      }
      update();
    });
  });

  function copied() {
    copyEl.textContent = '¡Copiado!';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(function () { copyEl.textContent = 'Copiar URL'; }, 1800);
  }

  copyEl.addEventListener('click', function () {
    var text = urlEl.textContent;
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } catch (error) { /* sin permiso: el usuario puede copiar a mano */ }
      document.body.removeChild(area);
      copied();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(copied, fallback);
    } else {
      fallback();
    }
  });

  update();
})();
</script>
</body>
</html>`;
}
