# Historial de cambios

Formato inspirado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).
La versión vive en `addsubs/config.py` (escritorio) y en `worker/src/index.js`
(Worker remoto). Desde la 1.1.0 el escritorio va por su cuenta (sigue en 1.1.0);
las entradas 1.1.1 a 1.1.4 son solo del Worker.

## [1.1.4] — 2026-12-18

Solo addon remoto (Worker).

### Añadido

- **Página de estado `/status`** (y `/status.json`): sondeo en vivo de las
  fuentes con una película de ejemplo. Comprueba las búsquedas (API antigua,
  addon público v3 y API oficial v1 con clave), las descargas desde el Worker
  (API antigua, v3/subs5 y API oficial) y prueba desde el navegador el
  salvavidas (descarga desde tu conexión). El resultado se cachea 2 minutos.
- Enlaces **«Estado»** en los pies de la portada, la configuración y la guía.
- El sondeo de descarga de la API oficial usa un `file_id` inválido a propósito
  para no gastar cupo.

### Notas del día

- Al desplegar esta versión el sondeo mostró que **la descarga v3/subs5 desde
  el Worker volvió a responder 200** (antes daba 403) y los subtítulos de Iron
  Man 3 y The Matrix se sirvieron de nuevo por el camino normal (limpieza +
  re-sincronización). La API antigua sigue en 401 (Anubis) y la oficial v1 en
  503 desde Cloudflare.
- Pruebas del Worker: 48 (+3 de la página de estado).

## [1.1.3] — 2026-12-18

Solo addon remoto (Worker): resistencia y disponibilidad.

### Añadido

- **Topes de tiempo**: todas las descargas usan `fetchWithTimeout` (8 s por
  defecto; 15 s para el enlace de la API v1). Una fuente colgada ya no deja al
  cliente esperando.
- **Cortacircuitos por fuente** (`src/resilience.js`): si una fuente responde
  401/403/429/5xx o se agota el tiempo, se marca caída **10 minutos** y no se
  vuelve a intentar en cada petición; al expirar se prueba de nuevo. Un
  404/400 de un archivo concreto no castiga a toda la fuente. La descarga de
  la API v1 usa el mismo mecanismo (antes era una variable suelta).
- **Caché del subtítulo servido**: el `.srt` ya limpio y re-sincronizado se
  guarda 24 h en `caches.default` (clave: URL del token). Una segunda
  reproducción va al instante y sigue disponible aunque la fuente falle.
  Las redirecciones del salvavidas (302) no se cachean para no retrasar la
  recuperación cuando la fuente vuelva.
- Pruebas del Worker: 45 (+4 de resilience).

## [1.1.2] — 2026-12-18

Solo addon remoto (Worker). Se configura la clave `OPENSUBTITLES_API_KEY`.

### Añadido / corregido

- **Camino de la API oficial con clave**: cuando la descarga directa falla, el
  Worker busca el título en la API v1 (`searchV1`; comprobado: funciona desde
  Cloudflare) y pide el enlace del mejor candidato por release/preferencia.
  Los `file_id` de la API v1 son **distintos** de los de la API antigua: no
  sirve reutilizar el id viejo de la búsqueda.
- Los enlaces de `POST /download` ahora vienen como
  `https://www.opensubtitles.com/download/<token>` (antes
  `dl.opensubtitles.com`). `isV1DownloadLink` acepta ambos hosts con HTTPS y
  exige la ruta `/download/`.
- Comprobado el 18/12: desde el Worker, `/download` de la API oficial responde
  `503` (página «Service Temporarily Unavailable» de OpenSubtitles) a las IPs
  de Cloudflare, mientras que la misma llamada con la misma clave desde una
  conexión doméstica da 200. En ese caso se recuerda 10 minutos
  (`V1_RETRY_MS`) para no penalizar cada petición y se usa el salvavidas
  (`302` a subs5); la API se vuelve a intentar tras el enfriamiento.
- Pruebas del Worker: 41 (nueva de `isV1DownloadLink`).

## [1.1.1] — 2026-12-18

Solo addon remoto (Worker).

### Corregido

- **OpenSubtitles bloqueó las descargas desde IPs de Cloudflare**: ahora
  `dl.opensubtitles.org` responde con el desafío anti-bot de Anubis (401
  «¡Asegurándonos de que no eres un robot!») y `subs5.strem.io` devuelve 403 a
  los Workers. Por eso Stremio mostraba «No se pudieron cargar los subtítulos
  externos» al elegir una pista de AddSubs.
- **Salvavidas**: si el Worker no puede descargar el archivo, responde `302`
  al addon público OpenSubtitles v3 (`subs5.strem.io`) para que el cliente lo
  pida desde su propia conexión. El subtítulo vuelve a cargar; ese camino no
  pasa por la limpieza ni por la re-sincronización.
- Con `OPENSUBTITLES_API_KEY` configurada, ante un fallo de la descarga directa
  se pide el enlace por la API oficial (`POST /download` con el `file_id` de la
  búsqueda antigua). Ese camino sí permite mantener la re-sincronización.
- Pruebas del Worker: 40 (2 nuevas del salvavidas directo).

## [1.1.0] — 2026-12-16

### Addon remoto (Cloudflare Worker)

- **Preferencia de español**: en la configuración se elige «Me da igual»,
  «Latino» o «De España». Ordena primero las pistas de ese sabor (heurística
  por nombre de archivo: `latino`/`latinoam`/`latam`/`lat`, o
  `castellano`/`españa`/`spain`/`esp`/`spa`). No elimina ninguna pista.
- **Cantidad de pistas por idioma**: 1 (solo la mejor), 2 o 3 (todas, por
  defecto). Se aplica también a los respaldos v3 y v1.
- Las opciones viajan en la URL: `/c/spa,eng,latino,n1/manifest.json`. Las
  URLs antiguas (`/c/spa,eng/manifest.json`) funcionan igual que antes.
- Página de configuración: nuevas opciones, URL que se actualiza en vivo y
  ruta recargable (`/c/<config>/configure`).
- Página de inicio rediseñada en el estilo **Boleto** (3 pasos, enlaces a la
  configuración y a la guía).
- **Guía ilustrada** `/guia` con capturas reales de Stremio y capturas
  optimizadas servidas como assets estáticos del Worker (`/img/…`).
- El addon es configurable desde Stremio (`behaviorHints.configurable: true`)
  y el botón **Configurar** abre la página con los ajustes actuales.
- Respaldo sin cuenta al addon público OpenSubtitles v3; respaldo opcional a
  la API v1 (`OPENSUBTITLES_API_KEY`).
- Re-sincronización automática de cada subtítulo servido contra el inglés del
  mismo release; filtro de basura; ranking hash > mismo release > descargas.
- Se descartan los episodios equivocados (p. ej. un `S04E22` colado en una
  película) y la basura se filtra **antes** de recortar las pistas, para que
  un TS/CAM del top no deje la lista vacía.

### Escritorio (Windows)

- **Modo automático**: el servidor local vigila la reproducción cada 4 s,
  confirma 5 s, genera los subtítulos solo y muestra un aviso en la esquina.
  Reintenta hasta 3 veces si falla y no regenera los que ya existen.
- Identificación más robusta: nombres sin año (`Captain.America...1080p.YIFY`)
  y respaldo con el nombre del torrent.
- El torrent activo ya no exige `downloaded > 0` (películas en pausa).
- Nombres de archivo seguros en Windows (`:` quitado, nombres reservados y
  longitud máxima) y página del addon local con HTML escapado.
- Validación del `--imdb` recibido a mano.
- Estado del modo automático en `watcher.json` y registro en `watcher.log`;
  se apaga con `ADDSUBS_AUTO=0`.

### Varios

- Pruebas: 36 de Python y 37 del Worker.
- Documentación: tutorial con capturas en `docs/instalacion.md`, guía web,
  README y `worker/README.md`.

## [1.0.0] — 2026-12-14

- Versión inicial: CLI `AddSubs`, addon local de Windows (`127.0.0.1:8991`),
  sincronización por desfase y FPS contra el `.srt` del torrent, y addon
  remoto en Cloudflare Workers.
