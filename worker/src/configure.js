/**
 * Página de configuración del addon.
 *
 * Muestra los idiomas disponibles y genera la URL del manifest con los
 * elegidos (`/c/spa,eng/manifest.json`). Funciona sin JavaScript para ver la
 * URL; el JavaScript solo añade la selección en vivo, copiar e instalar.
 *
 * El estado vive en la propia URL (`/c/<idiomas>/configure`), así que se puede
 * recargar, compartir o volver a abrir desde el botón "Configurar" de Stremio.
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
  const selected = new Set(langs);
  const selectedValid = [...selected].filter((code) => LANGUAGES.some(([c]) => c === code));
  const initial = selectedValid.length ? selectedValid : ["spa", "eng"];
  const manifestUrl = `${origin}/c/${initial.join(",")}/manifest.json`;
  const deepLink = `stremio://${origin.replace(/^https?:\/\//, "")}/c/${initial.join(",")}/manifest.json`;

  const chips = LANGUAGES.map(([code, label]) => {
    const isOn = initial.includes(code);
    return `<label class="chip" data-code="${code}">
        <input type="checkbox" name="lang" value="${code}"${isOn ? " checked" : ""}>
        <span class="chip-box" aria-hidden="true"></span>
        <span class="chip-label">${label}</span>
      </label>`;
  }).join("\n      ");

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>AddSubs · Configurar idiomas</title>
<style>
  :root {
    --bg: #0e0e16;
    --card: #161625;
    --card-2: #1d1d31;
    --line: #2b2b45;
    --text: #eef0f7;
    --muted: #9aa0b8;
    --accent: #7c6cff;
    --accent-2: #a99bff;
    --ok: #35d07f;
    --warn: #ffb020;
    --radius: 14px;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    background: radial-gradient(1100px 520px at 50% -10%, #241f4d 0%, var(--bg) 60%);
    color: var(--text);
    font-family: "Segoe UI", system-ui, -apple-system, Roboto, sans-serif;
    line-height: 1.5;
    padding: 28px 16px 40px;
  }
  main { max-width: 720px; margin: 0 auto; }
  header { text-align: center; margin-bottom: 22px; }
  .logo {
    width: 56px; height: 56px; margin: 0 auto 10px; display: grid; place-items: center;
    background: linear-gradient(135deg, var(--accent), #4b7bff);
    border-radius: 16px; box-shadow: 0 8px 30px rgba(124, 108, 255, .35);
  }
  h1 { margin: 0; font-size: 1.7rem; letter-spacing: .3px; }
  .tagline { margin: 6px 0 0; color: var(--muted); font-size: .95rem; }
  .card {
    background: var(--card); border: 1px solid var(--line); border-radius: var(--radius);
    padding: 20px; margin-top: 16px;
  }
  .card h2 { margin: 0 0 4px; font-size: 1rem; }
  .help { margin: 0 0 14px; color: var(--muted); font-size: .86rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
  .chip {
    display: flex; align-items: center; gap: 9px; cursor: pointer; user-select: none;
    padding: 9px 12px; border-radius: 10px; border: 1px solid var(--line);
    background: var(--card-2); transition: border-color .15s, background .15s;
  }
  .chip:hover { border-color: #44446a; }
  .chip input { position: absolute; opacity: 0; pointer-events: none; }
  .chip-box {
    width: 17px; height: 17px; border-radius: 5px; border: 1.5px solid #55557a; flex: none;
    display: grid; place-items: center; transition: background .15s, border-color .15s;
  }
  .chip input:checked + .chip-box { background: var(--accent); border-color: var(--accent); }
  .chip input:checked + .chip-box::after {
    content: ""; width: 9px; height: 5px; border-left: 2px solid #fff; border-bottom: 2px solid #fff;
    transform: rotate(-45deg) translate(1px, -1px);
  }
  .chip input:checked ~ .chip-label { color: #fff; }
  .chip input:focus-visible + .chip-box { outline: 2px solid var(--accent-2); outline-offset: 2px; }
  .chip:has(input:checked) { border-color: var(--accent); background: #231f45; }
  .counter { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; font-size: .85rem; color: var(--muted); }
  .counter strong { color: var(--text); }
  .notice { min-height: 1.2em; margin: 6px 0 0; font-size: .85rem; color: var(--warn); }
  .url-box {
    display: flex; gap: 8px; align-items: stretch; margin-top: 10px;
  }
  .url-box code {
    flex: 1; min-width: 0; overflow: auto; white-space: nowrap; padding: 11px 12px;
    background: #0f0f1e; border: 1px solid var(--line); border-radius: 10px;
    font-family: ui-monospace, Consolas, monospace; font-size: .82rem; color: var(--accent-2);
  }
  .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 14px; }
  button, .button {
    appearance: none; font: inherit; cursor: pointer; border-radius: 10px;
    padding: 11px 18px; border: 1px solid var(--line); background: var(--card-2); color: var(--text);
    text-decoration: none; display: inline-flex; align-items: center; gap: 8px;
  }
  button:hover, .button:hover { border-color: #55557a; }
  .primary { background: var(--accent); border-color: var(--accent); color: #fff; font-weight: 600; }
  .primary:hover { background: #6a5af0; }
  .primary[aria-disabled="true"] { opacity: .45; pointer-events: none; }
  .feedback { margin-left: 4px; font-size: .85rem; color: var(--ok); align-self: center; }
  details { margin-top: 16px; color: var(--muted); font-size: .86rem; }
  details summary { cursor: pointer; color: var(--text); }
  footer { text-align: center; margin-top: 26px; color: var(--muted); font-size: .8rem; }
  footer a { color: var(--accent-2); text-decoration: none; }
  @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
</style>
</head>
<body>
<main>
  <header>
    <div class="logo" aria-hidden="true">
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round">
        <rect x="3" y="5" width="18" height="14" rx="3"/>
        <path d="M7 14h6M7 10.5h10"/>
      </svg>
    </div>
    <h1>AddSubs</h1>
    <p class="tagline">Subtítulos sincronizados para Stremio. Elige tus idiomas y pega la URL.</p>
  </header>

  <section class="card" aria-labelledby="langs-title">
    <h2 id="langs-title">Idiomas de subtítulos</h2>
    <p class="help">Elige entre 1 y ${MAX_LANGUAGES}. Por defecto vienen español e inglés.</p>
    <div class="grid" id="grid" role="group" aria-labelledby="langs-title">
      ${chips}
    </div>
    <div class="counter">
      <span><strong id="count">${initial.length}</strong> de ${MAX_LANGUAGES} seleccionados</span>
      <span id="order"></span>
    </div>
    <p class="notice" id="notice" role="status" aria-live="polite"></p>
  </section>

  <section class="card" aria-labelledby="url-title">
    <h2 id="url-title">Tu addon</h2>
    <p class="help">Esta es la URL que tienes que instalar en Stremio:</p>
    <div class="url-box">
      <code id="manifest-url" title="${manifestUrl}">${manifestUrl}</code>
    </div>
    <div class="actions">
      <a class="button primary" id="install" href="${deepLink}">Instalar en Stremio</a>
      <button type="button" id="copy">Copiar URL</button>
      <span class="feedback" id="feedback" role="status" aria-live="polite"></span>
    </div>
    <details>
      <summary>¿Cómo instalarlo a mano?</summary>
      <p>1. Copia la URL de arriba.<br>
      2. Abre Stremio → <strong>Addons</strong>.<br>
      3. Pulsa <strong>Add addon</strong> / <strong>Instalar addon</strong> y pégala.<br>
      4. En el menú de subtítulos de cualquier película elige el idioma y luego <strong>AddSubs</strong>.</p>
      <p>Si el botón de instalar no abre Stremio (por ejemplo en el navegador de un iPhone), copia la URL y pégala en Stremio → Addons.</p>
    </details>
  </section>

  <footer>
    AddSubs v${version} · <a href="https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs">código en GitHub</a>
  </footer>
</main>

<script>
(() => {
  const MAX = ${MAX_LANGUAGES};
  const boxes = [...document.querySelectorAll('input[name="lang"]')];
  const urlEl = document.getElementById('manifest-url');
  const installEl = document.getElementById('install');
  const copyEl = document.getElementById('copy');
  const countEl = document.getElementById('count');
  const orderEl = document.getElementById('order');
  const noticeEl = document.getElementById('notice');
  const feedbackEl = document.getElementById('feedback');
  let noticeTimer = null;

  function selected() {
    return boxes.filter((b) => b.checked).map((b) => b.value);
  }

  function notice(text) {
    noticeEl.textContent = text;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { noticeEl.textContent = ''; }, 3500);
  }

  function update() {
    const langs = selected();
    const manifest = location.origin + '/c/' + langs.join(',') + '/manifest.json';
    urlEl.textContent = manifest;
    urlEl.title = manifest;
    installEl.href = 'stremio://' + location.host + '/c/' + langs.join(',') + '/manifest.json';
    installEl.setAttribute('aria-disabled', langs.length ? 'false' : 'true');
    countEl.textContent = langs.length;
    orderEl.textContent = langs.join(' · ');
    history.replaceState(null, '', '/c/' + langs.join(',') + '/configure');
  }

  boxes.forEach((box) => {
    box.addEventListener('change', () => {
      const langs = selected();
      if (box.checked && langs.length > MAX) {
        box.checked = false;
        notice('Máximo ' + MAX + ' idiomas. Desmarca uno para añadir otro.');
      } else if (!box.checked && langs.length === 0) {
        box.checked = true;
        notice('Elige al menos un idioma.');
      }
      update();
    });
  });

  copyEl.addEventListener('click', async () => {
    const manifest = urlEl.textContent;
    try {
      await navigator.clipboard.writeText(manifest);
    } catch {
      const range = document.createRange();
      range.selectNodeContents(urlEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand('copy');
      sel.removeAllRanges();
    }
    copyEl.textContent = '¡Copiado!';
    feedbackEl.textContent = '';
    setTimeout(() => { copyEl.textContent = 'Copiar URL'; }, 1800);
  });

  update();
})();
</script>
</body>
</html>`;
}
