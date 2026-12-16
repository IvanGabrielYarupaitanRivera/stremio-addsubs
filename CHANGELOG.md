# Historial de cambios

Formato inspirado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).
La versión vive en `addsubs/config.py` (escritorio) y en `worker/src/index.js`
(Worker remoto).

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
