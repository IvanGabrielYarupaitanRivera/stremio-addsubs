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

import { BOLETO_CSS } from "./styles.js";
import {
  buildConfigSegment,
  DEFAULT_LANGS,
  DEFAULT_VARIANTS,
  MAX_LANGS,
  MAX_VARIANTS,
  PREFERENCES,
} from "./paths.js";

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
export const MAX_LANGUAGES = MAX_LANGS;

/**
 * Genera el HTML de la página de configuración.
 *
 * @param {{origin: string, prefix?: string, langs: string[], version: string, pref?: string|null, variants?: number}} options
 * @returns {string}
 */
export function configurePage({ origin, langs, version, pref = null, variants = DEFAULT_VARIANTS }) {
  const known = new Set(LANGUAGES.map(([code]) => code));
  const selected = [...new Set(langs)].filter((code) => known.has(code));
  const initial = selected.length ? selected : [...DEFAULT_LANGS];
  const initialPref = PREFERENCES.includes(pref) ? pref : null;
  const initialVariants =
    Number.isInteger(Number(variants)) && Number(variants) >= 1 && Number(variants) <= MAX_VARIANTS
      ? Number(variants)
      : DEFAULT_VARIANTS;
  const segment = buildConfigSegment({ langs: initial, pref: initialPref, variants: initialVariants });
  const path = `/c/${segment}/manifest.json`;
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
<style>${BOLETO_CSS}</style>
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

      <p class="group-label" id="pref-label">¿Cómo prefieres el español?</p>
      <p class="group-help">Solo ordena las pistas de español; nunca quita idiomas.</p>
      <div class="opts" role="radiogroup" aria-labelledby="pref-label">
        <label class="opt"><input type="radio" name="pref" value="any"${initialPref ? "" : " checked"}><span>Me da igual</span></label>
        <label class="opt"><input type="radio" name="pref" value="latino"${initialPref === "latino" ? " checked" : ""}><span>Latino</span></label>
        <label class="opt"><input type="radio" name="pref" value="castellano"${initialPref === "castellano" ? " checked" : ""}><span>De España</span></label>
      </div>

      <p class="group-label" id="variants-label">¿Cuántas pistas por idioma?</p>
      <p class="group-help">Con 1 solo verás la mejor; con 3 puedes probar alternativas.</p>
      <div class="opts" role="radiogroup" aria-labelledby="variants-label">
        <label class="opt"><input type="radio" name="variants" value="1"${initialVariants === 1 ? " checked" : ""}><span>1 · Solo la mejor</span></label>
        <label class="opt"><input type="radio" name="variants" value="2"${initialVariants === 2 ? " checked" : ""}><span>2</span></label>
        <label class="opt"><input type="radio" name="variants" value="3"${initialVariants === 3 ? " checked" : ""}><span>3 · Todas</span></label>
      </div>
    </div>
  </section>

  <section class="card" aria-labelledby="step2">
    <div class="card-head">
      <h2 id="step2">Paso 2 · Instálalo en Stremio</h2>
      <span class="badge">URL</span>
    </div>
    <div class="card-body">
      <p class="help">Toca el botón azul. Si no se abre Stremio, copia esta dirección y pégala en Stremio → Complementos → «+ Agregar complemento».</p>
      <p class="url" id="manifest-url" title="${manifestUrl}">${manifestUrl}</p>
      <div class="actions">
        <a class="btn primary" id="install" href="${deepLink}">Instalar en Stremio</a>
        <button type="button" class="btn" id="copy">Copiar URL</button>
      </div>
      <p class="help small">¿Ya lo tenías instalado? Cambia los idiomas cuando quieras con el botón <strong>Configurar</strong> de Stremio. <a href="/guia">Guía con capturas</a></p>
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
    <a href="/status">Estado</a>
    <a href="https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs">Código en GitHub</a>
    <span>Hecho para Stremio</span>
  </footer>
</main>

<script>
(function () {
  'use strict';
  var MAX = ${MAX_LANGUAGES};
  var boxes = Array.prototype.slice.call(document.querySelectorAll('input[name="lang"]'));
  var prefs = Array.prototype.slice.call(document.querySelectorAll('input[name="pref"]'));
  var variantBoxes = Array.prototype.slice.call(document.querySelectorAll('input[name="variants"]'));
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

  function radioValue(list) {
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].checked) return list[i].value;
    }
    return '';
  }

  function configSegment(langs) {
    var tokens = langs.slice();
    var pref = radioValue(prefs);
    if (pref === 'latino' || pref === 'castellano') tokens.push(pref);
    var variants = Number(radioValue(variantBoxes) || 3);
    if (variants !== 3) tokens.push('n' + variants);
    return tokens.join(',');
  }

  function update() {
    var langs = selected();
    var seg = configSegment(langs);
    var tail = '/c/' + seg + '/manifest.json';
    var manifest = location.origin + tail;
    urlEl.textContent = manifest;
    urlEl.title = manifest;
    installEl.setAttribute('href', 'stremio://' + location.host + tail);
    installEl.setAttribute('aria-disabled', langs.length ? 'false' : 'true');
    countEl.textContent = langs.length;
    orderEl.textContent = langs.join(' · ');
    if (langs.length) {
      history.replaceState(null, '', '/c/' + seg + '/configure');
    }
  }

  prefs.concat(variantBoxes).forEach(function (radio) {
    radio.addEventListener('change', update);
  });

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
