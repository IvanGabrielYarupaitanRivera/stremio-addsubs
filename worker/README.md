# Addon remoto (Cloudflare Worker)

Versión del addon que no necesita nada instalado en el equipo: vive en
Cloudflare y se usa pegando una URL en Stremio. Es la vía para **celular, TV y
cualquier persona** que no quiera instalar Python.

- URL base: `https://stremio-addsubs.kokoreto.workers.dev`
- Manifest: `/manifest.json`
- Con opciones: `/c/<config>/manifest.json`, por ejemplo
  `/c/spa,eng,latino,n1/manifest.json`
- Esas opciones viven en el segmento `<config>` (separadas por comas):
  hasta 5 códigos de idioma de 3 letras, `latino` o `castellano` para
  preferir el español, y `n1`/`n2`/`n3` para cuántas pistas dar por idioma
  (por defecto 3). `/c/spa,eng/manifest.json` sigue funcionando igual.

## Cómo funciona

```
Stremio ──► /subtitles/movie/tt1228705/videoHash=…&filename=…json
                        │
                        ├─ OpenSubtitles por hash (subtítulo de ese archivo exacto)
                        └─ OpenSubtitles por IMDb (y temporada/episodio en series)
                        │
                        ▼
             lista ordenada: hash > mismo release > descargas
                        │
Stremio ──► /sub/<token>.srt ──► descarga .gz, descomprime, CP1252 → UTF-8,
                                  quita publicidad y renumera
```

Diferencias con la versión de escritorio:

| | Escritorio | Remoto |
|---|---|---|
| Referencia para medir sincronía | `.srt` del propio torrent | Ninguna (usa hash y release) |
| Corrección de FPS | Sí | No |
| Instalación | Python + addon local | Pegar una URL |
| Series | No | Sí |

## Re-sincronización automática

Cada subtítulo que se sirve lleva en su token el id de IMDb, el release que se
está viendo y el idioma. Cuando Stremio pide el `.srt`:

1. Se descarga el subtítulo y se limpia.
2. Si no es inglés, se busca el **inglés del mismo release** en OpenSubtitles.
3. Se comparan los tiempos de las líneas y se calcula el desfase real (barrido
   grueso + mediana de residuos, que corrige la meseta del margen de 0,3 s).
4. Si el desfase supera 0,15 s y no empeora la sincronía, se reescribe el SRT
   con los tiempos corregidos.

Ejemplo real (Thor 2011, release YIFY 720p): el español entraba 0,20 s
desfasado y se sirvió ya corregido, pasando de 92% a 93% con desfase 0,00 s.

Si no hay inglés del release o el subtítulo ya encaja (≥95%), se sirve tal cual.

## Página de configuración

`/configure` abre una página de tres pasos, diseñada con el sistema
**[Boleto](DESIGN.md)** (neo-brutalista de taquilla: papel crema, tinta negra,
azul eléctrico y amarillo de subtítulo; pensada para que se entienda a la
primera):

1. **Paso 1 · Elige tus idiomas** — casillas para 30 idiomas (mínimo 1, máximo
   5), contador y aviso si te pasas. Debajo, dos grupos de opciones:
   - **¿Cómo prefieres el español?**: «Me da igual», «Latino» o «De España».
     Ordena primero las pistas de ese sabor según el nombre del archivo
     (`latino`/`latinoam`/`latam`/`lat`; `castellano`/`españa`/`spain`/`esp`).
   - **¿Cuántas pistas por idioma?**: 1 (solo la mejor), 2 o 3 (todas).
2. **Paso 2 · Instálalo en Stremio** — la URL del manifest y el botón **Instalar
   en Stremio** (`stremio://…`) se actualizan en vivo; **Copiar URL** para
   pegarla a mano.
3. **Paso 3 · Mira tu película** — qué hacer en Stremio una vez instalado.

El diseño está documentado como tokens + reglas en [`DESIGN.md`](DESIGN.md)
(formato abierto [design.md](https://github.com/google-labs-code/design.md)) y
se puede validar con:

```bash
npx -y @google/design.md lint worker/DESIGN.md
```

Detalles:

- El estado vive en la ruta: `/c/spa,eng,latino,n1/configure` es enlazable y
  recargable, y es exactamente la URL que abre el botón **Configurar** de
  Stremio (reemplaza `manifest.json` por `configure`). Los tokens de la ruta se
  interpretan en `src/paths.js`; los valores por defecto se omiten.
- Si el JavaScript está desactivado, la página sigue mostrando la URL con los
  idiomas de la ruta.
- Accesibilidad: contraste AA, foco visible, objetivos táctiles de 48 px,
  `prefers-reduced-motion`, `aria-live` en los avisos.

El manifest declara `behaviorHints.configurable: true`, así que Stremio muestra
el botón **Configurar** también en addons ya instalados (apunta a
`/c/<idiomas>/configure` con los idiomas actuales preseleccionados).

## Guía ilustrada

`/guia` es el tutorial paso a paso en la propia web, con las capturas reales
de Stremio (instalar por URL, el aviso de enlace externo al pulsar
**Configurar**, el menú de subtítulos y un subtítulo en pantalla). Las imágenes
están en [`public/img/`](public/img) y se sirven como assets estáticos del
Worker (`/img/<archivo>`), configurados en `wrangler.jsonc`:

```jsonc
"assets": { "directory": "./public", "binding": "ASSETS" }
```

El mismo material está en el repo en [`docs/instalacion.md`](../docs/instalacion.md)
y `docs/img/`. La página de inicio (`/`) y la de configuración enlazan a la guía.

## Respaldos (sin cuenta por defecto)

La búsqueda principal usa la API antigua (`rest.opensubtitles.org`). Si para un
idioma no devuelve nada, hay dos respaldos en cadena; **ninguno requiere que
crees una cuenta** para el primero:

### 1. Addon público OpenSubtitles v3 (sin clave, sin cuenta)

`https://opensubtitles-v3.strem.io` es un addon público de Stremio. Sus
resultados se adaptan al mismo formato interno (ranking, filtro de basura y
re-sincronización funcionan igual) y sus enlaces apuntan a `subs5.strem.io`,
que ya está en la lista de hosts permitidos. Se usa siempre que la API antigua
no devuelva nada. También sirve como referencia inglesa para la
re-sincronización.

### 2. API oficial de OpenSubtitles.com (opcional, con clave)

1. `GET /subtitles?imdb_id=…&languages=es` (o `moviehash`, `season_number`…).
2. Los resultados se adaptan al mismo formato interno, así que el ranking, el
   filtro de basura y la re-sincronización funcionan igual.
3. La descarga es en dos pasos: `POST /download` con el `file_id` devuelve un
   enlace temporal (`https://www.opensubtitles.com/download/<token>`, validado
   con `isV1DownloadLink`), que se descarga y procesa como siempre.
4. Los `file_id` de la API v1 **no** son los de la API antigua: si la descarga
   directa falla, el Worker busca en la API v1 y pide el enlace de su propio
   `file_id`.
5. Los códigos de idioma se traducen solos: `spa → es`, `eng → en`,
   `por → pt-BR`…

### Activarla (opcional)

1. Crea una cuenta gratuita en <https://www.opensubtitles.com> (no en
   `opensubtitles.org`, que es la web antigua).
2. Entra a **Perfil → API consumers** (<https://www.opensubtitles.com/es/consumers>)
   y crea un consumer:
   - Name: `AddSubs`
   - Description: `Addon de subtítulos para Stremio`
   - Marca **«Allow anonymous downloads»** (imprescindible: el Worker no inicia
     sesión como usuario). Con eso son 5 descargas/día.
   - Opcional: **«Under dev»** sube el cupo a 100 descargas/día.
3. Copia la **API key** que muestra y guárdala como secreto del Worker:

   ```bash
   cd worker
   npx wrangler secret put OPENSUBTITLES_API_KEY
   # pega la clave cuando la pida
   npx wrangler deploy
   ```

   La clave no se guarda en el repositorio. Para desarrollo local, crea
   `worker/.dev.vars` con `OPENSUBTITLES_API_KEY=tu_clave` (está en `.gitignore`).

Cada subtítulo servido con la API gasta cupo: el subtítulo en sí y, si toca
re-sincronizar, el inglés de referencia. Si el cupo se agota o `/download`
devuelve 503 desde Cloudflare, el addon sigue con el salvavidas.

Sin clave, este respaldo no se usa: el addon funciona con la API antigua y, si
esa falla, con el addon público v3. **No hace falta crear ninguna cuenta**
para usar el addon.

## Si OpenSubtitles bloquea la descarga (salvavidas)

El 18/12/2026 OpenSubtitles puso delante de las descargas un desafío anti-bot
(Anubis, 401 en `dl.opensubtitles.org`) y, durante unas horas, el CDN del addon
público v3 (`subs5.strem.io`) respondió 403 a los Workers. La búsqueda siguió
funcionando (la lista de pistas aparece); lo que fallaba era bajar el archivo
desde el Worker.

Ante un fallo de descarga, `/sub/<token>.srt` contesta `302` hacia el addon
público v3 (`subs5.strem.io`) con el mismo id de archivo: el cliente de Stremio
lo pide desde su propia conexión y el subtítulo carga (sin limpieza ni
re-sincronización). Con `OPENSUBTITLES_API_KEY`, además, se busca en la API
oficial v1 y se pide el enlace del mejor candidato; si `/download` responde 503
(comprobado ese día desde IPs de Cloudflare), el cortacircuitos lo recuerda
10 minutos y se usa el salvavidas mientras tanto.

Más tarde ese mismo día la descarga v3/subs5 desde el Worker **volvió a
responder 200** y el camino normal (limpieza + re-sincronización) volvió a
funcionar. La API antigua sigue en 401 y `POST /download` de la API oficial en
503 desde Cloudflare. Como esto cambia, lo mejor es mirar
[`/status`](https://stremio-addsubs.kokoreto.workers.dev/status): sondea las
fuentes en vivo. El salvavidas se queda como red de seguridad.

## Seguridad y privacidad

El Worker es público, así que no confía en lo que llega por la URL:

- **Solo descarga de fuentes permitidas**: las URLs de los tokens solo pueden
  apuntar a `dl.opensubtitles.org`, `dl.opensubtitles.com` y `subs5.strem.io`
  (https). Un token fabricado con otra URL responde 400 y no se pide. Los
  enlaces que devuelve la API oficial se validan aparte con `isV1DownloadLink`
  (solo `https://www.opensubtitles.com/download/…` o
  `https://dl.opensubtitles.com/download/…`).
- **Id de archivo numérico**: el `id` de respaldo solo se acepta si es dígitos.
- **Sin ruta de diagnóstico que haga peticiones por ti**: no hay `/debug` ni
  proxy genérico. La página pública `/status` solo ejecuta sondeos fijos y no
  muestra claves.
- **Sin registro de lo que ves**: no se escriben logs con el nombre del archivo
  ni el release.
- **Filtro de basura**: se descartan los subtítulos de TS, CAM, screener… y los
  episodios que no son los pedidos; se devuelven como máximo **3 pistas por
  idioma** (configurable: 1, 2 o 3).
- **Caché**: las listas (1 h) y los subtítulos ya servidos (24 h) se guardan en
  la caché de Cloudflare.

## Pruebas

```bash
cd worker
npm test          # node --test, sin dependencias
```

Cubren el filtro de hosts permitidos, el detector de subtítulos basura y de
episodios equivocados, el parser/limpiador/desplazador de SRT, la codificación
del token, el orden del ranking (incluida la preferencia de español), la
lectura/escritura de la configuración de la ruta, las páginas de configuración,
guía y estado, el salvavidas directo (`directSubtitleUrl`), los tiempos y
cortacircuitos (`resilience.js`) y la validación de los enlaces de la API v1.
El CI (`.github/workflows/worker.yml`) las ejecuta en cada push.
Además, los candidatos basura se descartan **antes** de recortar a las N
pistas por idioma, para que un TS/CAM del top no deje la lista vacía.

## Endpoints

| Ruta | Devuelve |
|---|---|
| `GET /` | página de inicio (3 pasos, enlaces a configurar y a la guía) |
| `GET /guia` | guía ilustrada de instalación |
| `GET /status` · `/status.json` | estado en vivo de las fuentes (sondeo cacheado 2 min) |
| `GET /configure` | página de configuración (y `/c/<config>/configure`) |
| `GET /img/<archivo>` | capturas estáticas de `public/img/` |
| `GET /manifest.json` | manifest del addon (español + inglés) |
| `GET /c/<config>/manifest.json` | manifest con idiomas, preferencia de español y nº de pistas (ej. `spa,eng,latino,n1`) |
| `GET /subtitles/<tipo>/<id>.json` | lista de subtítulos (protocolo de Stremio) |
| `GET /sub/<token>.srt` | subtítulo normalizado a UTF-8 (o `302` al salvavidas) |

## Desarrollo

```bash
cd worker
npx wrangler dev        # http://127.0.0.1:8787
npx wrangler deploy     # publica en workers.dev
npx wrangler tail       # logs en vivo
```

El plan gratuito de Workers (100.000 peticiones/día) sobra para uso personal:
cada película consume 2–3 peticiones; las listas se cachean 1 h y los
subtítulos 24 h.

## Caché

Las listas se guardan en `caches.default` con la URL como clave, una hora. Si
cambias el ranking y quieres ver el efecto, añade un parámetro a la URL
(`&cb=2`) o espera a que expire.

Los subtítulos servidos (`/sub/<token>.srt` ya limpios y re-sincronizados) se
guardan también **24 h** con la URL del token como clave: una segunda
reproducción sale al instante de la caché. Las redirecciones del salvavidas
(302) no se guardan.

## Resiliencia

`src/resilience.js` aporta `fetchWithTimeout` (8 s; 15 s para el enlace v1) y
un cortacircuitos en memoria del isolate: si una fuente devuelve
401/403/429/5xx o se agota el tiempo, se marca caída 10 min y se salta en las
siguientes peticiones (se reintenta al expirar). Un 404/400 de un archivo
concreto no marca la fuente. El estado es best-effort: cada isolate tiene el
suyo.
