/**
 * Guía ilustrada de instalación (estilo Boleto, ver DESIGN.md).
 *
 * Página estática con capturas reales de Stremio: cómo abrir Complementos,
 * pegar la URL, configurar idiomas y elegir los subtítulos en el reproductor.
 */

import { BOLETO_CSS } from "./styles.js";

/** Reglas extra de la guía (no van en la hoja común). */
const GUIDE_CSS = `
  .toc { display: flex; flex-wrap: wrap; gap: 10px; margin: 0 0 6px; }
  .toc a { color: var(--ink); font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; text-decoration: none; border-bottom: 2px solid var(--blue); padding-bottom: 2px; }
  .shot { margin: 14px 0 0; }
  .shot img { display: block; width: 100%; height: auto; border: 2.5px solid var(--ink); background: #000; }
  .shot figcaption { margin-top: 8px; font-size: 13px; color: var(--muted); }
  .shot + .shot { margin-top: 16px; }
  .shot.narrow { max-width: 320px; }
  .shot.narrow img { border-width: 2px; }
  .inline-code { font-family: var(--mono); font-size: 13px; background: var(--cream); border: 2px solid var(--ink); padding: 2px 7px; word-break: break-all; }
  .url {
    margin: 0 0 14px; padding: 12px;
    background: var(--cream); border: 2px solid var(--ink);
    font-family: var(--mono); font-size: 13px; line-height: 1.4;
    word-break: break-all; user-select: all;
  }
  .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 14px; }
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
  .card-body ol { margin: 8px 0 0; padding-left: 20px; }
  .card-body li { margin: 4px 0; }
  @media (max-width: 520px) {
    .shot.narrow { max-width: 230px; }
  }
`;

/**
 * Genera el HTML de la guía ilustrada.
 *
 * @param {{version: string}} options
 * @returns {string}
 */
export function guidePage({ version }) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#FDF3DC">
<title>AddSubs · Guía de instalación</title>
<style>${BOLETO_CSS}${GUIDE_CSS}</style>
</head>
<body>
<main class="wrap">
  <header>
    <p class="ribbon">AddSubs · Guía</p>
    <h1>De cero a<br><em>subtítulos.</em></h1>
    <p class="lede">Cinco minutos y sin instalar nada. Estas capturas son de Stremio de verdad.</p>
    <nav class="toc" aria-label="Secciones">
      <a href="#escritorio">Escritorio</a>
      <a href="#configurar">Cambiar idiomas</a>
      <a href="#ver">Ver la película</a>
      <a href="#celular">Celular</a>
      <a href="#dudas">Dudas</a>
    </nav>
  </header>

  <section class="card" id="escritorio" aria-labelledby="t-escritorio">
    <div class="card-head">
      <h2 id="t-escritorio">Parte 1 · Instalar en la computadora</h2>
      <span class="badge">Stremio escritorio</span>
    </div>
    <div class="card-body">
      <p class="help"><strong>1.</strong> Abre Stremio y toca <strong>Complementos</strong>: el icono de piezas de la barra izquierda.</p>
      <figure class="shot">
        <img src="/img/01-complementos.jpg" width="1280" height="720" loading="lazy" alt="Pantalla de Complementos de Stremio con la lista de addons instalados y el botón verde Agregar complemento arriba a la derecha.">
        <figcaption>El botón verde <strong>«+ Agregar complemento»</strong> está arriba a la derecha.</figcaption>
      </figure>

      <p class="help" style="margin-top:18px"><strong>2.</strong> Toca <strong>«+ Agregar complemento»</strong>. Se abre una ventanita con un campo de texto.</p>
      <figure class="shot">
        <img src="/img/02-agregar.jpg" width="1280" height="720" loading="lazy" alt="Ventana Agregar complemento con el campo Pegar enlace de complemento y el botón verde Agregar.">
        <figcaption>El campo dice <strong>«Pegar enlace de complemento»</strong>.</figcaption>
      </figure>

      <p class="help" style="margin-top:18px"><strong>3.</strong> Copia esta dirección, pégala en el campo y toca <strong>«Agregar»</strong>:</p>
      <p class="url">https://stremio-addsubs.kokoreto.workers.dev/manifest.json</p>
      <figure class="shot">
        <img src="/img/03-pegar-url.jpg" width="1280" height="720" loading="lazy" alt="La ventana con la URL del addon ya pegada en el campo de texto.">
        <figcaption>La URL pegada, listo para tocar «Agregar».</figcaption>
      </figure>

      <p class="help" style="margin-top:18px"><strong>4.</strong> Stremio muestra la ficha de <strong>AddSubs</strong>. Ya está instalado: no hay que hacer nada más.</p>
      <figure class="shot">
        <img src="/img/04-instalado.jpg" width="1280" height="720" loading="lazy" alt="Ficha de AddSubs v1.0.0 en Stremio con los botones Configurar, Desinstalar y Actualizar.">
        <figcaption>Ficha de <strong>AddSubs</strong> con sus botones <strong>Configurar</strong>, <strong>Desinstalar</strong> y <strong>Actualizar</strong>.</figcaption>
      </figure>

      <p class="help" style="margin-top:18px">Si escribes la URL a mano, asegúrate de que termina en <span class="inline-code">/manifest.json</span>. Para elegir tus idiomas antes de instalar, usa la <a href="/configure">página de configuración</a>.</p>
    </div>
  </section>

  <section class="card" id="configurar" aria-labelledby="t-configurar">
    <div class="card-head">
      <h2 id="t-configurar">Parte 2 · Cambiar idiomas cuando quieras</h2>
      <span class="badge">Configurar</span>
    </div>
    <div class="card-body">
      <p class="help"><strong>5.</strong> En la ficha de AddSubs toca <strong>«Configurar»</strong>. Stremio avisa que sales a un sitio externo (es su aviso normal para cualquier addon): toca el botón morado.</p>
      <figure class="shot">
        <img src="/img/05-aviso.jpg" width="1280" height="786" loading="lazy" alt="Página de aviso de Stremio que dice que el sitio externo no es oficial, con el botón morado para continuar.">
        <figcaption>El aviso de enlace externo de Stremio. Toca <strong>«Go to stremio-addsubs…»</strong> (o marca «Trust this site forever»).</figcaption>
      </figure>
      <figure class="shot">
        <img src="/img/06-configurar.jpg" width="1280" height="786" loading="lazy" alt="Página de configuración de AddSubs abierta en el navegador con los idiomas Español e English marcados.">
        <figcaption>Se abre la página de configuración con tus idiomas actuales marcados.</figcaption>
      </figure>
      <p class="help" style="margin-top:18px">Marca o desmarca idiomas y toca <strong>Instalar en Stremio</strong> o <strong>Copiar URL</strong>. También puedes entrar directo a <a href="/configure">la configuración</a>.</p>
    </div>
  </section>

  <section class="card" id="ver" aria-labelledby="t-ver">
    <div class="card-head">
      <h2 id="t-ver">Parte 3 · Ver una película con subtítulos</h2>
      <span class="badge">Reproductor</span>
    </div>
    <div class="card-body">
      <p class="help"><strong>6.</strong> Abre una película, toca la pantalla y pulsa el icono de <strong>subtítulos</strong> (el rectángulo con rayitas). Elige <strong>Español</strong> y, en Variantes, una de <strong>AddSubs</strong>.</p>
      <figure class="shot">
        <img src="/img/07-menu.jpg" width="1280" height="695" loading="lazy" alt="Menú de subtítulos de Stremio con variantes de AddSubs en español seleccionadas.">
        <figcaption>En <strong>Variantes</strong> aparecen las pistas de AddSubs (tres en español y tres en inglés).</figcaption>
      </figure>
      <p class="help" style="margin-top:18px"><strong>7.</strong> Listo. El subtítulo aparece sincronizado en pantalla.</p>
      <figure class="shot">
        <img src="/img/08-subtitulo.jpg" width="1280" height="700" loading="lazy" alt="Fotograma de una película con un subtítulo en español de AddSubs visible abajo.">
        <figcaption>Subtítulo de AddSubs en pantalla, sincronizado con la película.</figcaption>
      </figure>
    </div>
  </section>

  <section class="card" id="celular" aria-labelledby="t-celular">
    <div class="card-head">
      <h2 id="t-celular">En el celular (Android)</h2>
      <span class="badge">Sin PC</span>
    </div>
    <div class="card-body">
      <p class="help">Es el mismo addon y la misma URL, no hace falta que el ordenador esté encendido:</p>
      <ol>
        <li>Abre Stremio → <strong>Addons</strong> (abajo).</li>
        <li>Toca <strong>«+»</strong> o <strong>«Add addon»</strong> y pega la URL de arriba.</li>
        <li>En una película: toca la pantalla → icono de subtítulos → <strong>Español</strong> → variante <strong>AddSubs</strong>.</li>
      </ol>
      <figure class="shot narrow">
        <img src="/img/10-config-movil.jpg" width="375" height="1150" loading="lazy" alt="Página de configuración de AddSubs en pantalla de móvil.">
        <figcaption>La página de configuración también funciona en el móvil.</figcaption>
      </figure>
    </div>
  </section>

  <section class="card" id="dudas" aria-labelledby="t-dudas">
    <div class="card-head">
      <h2 id="t-dudas">Dudas rápidas</h2>
      <span class="badge">Ayuda</span>
    </div>
    <div class="card-body">
      <p class="help"><strong>¿No aparece AddSubs?</strong> Reabre el menú de subtítulos; si sigue igual, sal de la película y vuelve a darle play (Stremio pide la lista al empezar).</p>
      <p class="help"><strong>¿Va corrido?</strong> En el menú de subtítulos prueba otra variante de AddSubs. Si todo sale adelantado por igual, ajusta <strong>Atraso</strong> (cada toque mueve 0,25 s).</p>
      <p class="help"><strong>¿No ves el icono de subtítulos?</strong> No dice «CC»: es el rectángulo con rayitas, entre el icono de cast y el de audio.</p>
      <p class="help"><strong>¿Necesito cuenta?</strong> No. Ni en OpenSubtitles ni en Stremio.</p>
      <div class="actions">
        <a class="btn primary" href="/configure">Elegir mis idiomas</a>
        <a class="btn" href="/">Inicio</a>
      </div>
    </div>
  </section>

  <footer>
    <span>AddSubs v${version}</span>
    <a href="/status">Estado</a>
    <a href="https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs">Código en GitHub</a>
    <span>Hecho para Stremio</span>
  </footer>
</main>
</body>
</html>`;
}
