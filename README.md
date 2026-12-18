# Stremio AddSubs

[![tests](https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs/actions/workflows/tests.yml/badge.svg)](https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs/actions/workflows/tests.yml)
[![worker tests](https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs/actions/workflows/worker.yml/badge.svg)](https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs/actions/workflows/worker.yml)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Subtítulos que **sí** están sincronizados con la película que estás viendo en
Stremio.

El addon busca el subtítulo del *release exacto* que estás reproduciendo, mide
el desfase contra el audio real y lo corrige —incluido el caso de subtítulos de
otro FPS— y después lo publica dentro del reproductor como una pista más.

```
Torrent en Stremio ──► nombre del release ──► IMDb ──► OpenSubtitles
        │                                                   │
        └── .srt que trae el torrent (referencia) ──► sincronización
                                                            │
                                        carpeta Subtitulos ─┴─► addon local ──► Stremio
```

## Instalación rápida

La forma más simple es el **addon remoto**: no instala nada y funciona en
escritorio, Android, TV y navegador.

1. Abre la **página de configuración**:
   <https://stremio-addsubs.kokoreto.workers.dev/configure>
   Marca tus idiomas (de 1 a 5) y, si quieres, elige tu **preferencia de
   español** («Latino» o «De España») y **cuántas pistas por idioma** quieres
   (1 = solo la mejor, 3 = todas). Pulsa **Instalar en Stremio** o
   **Copiar URL**.
2. Si copiaste la URL, pégala en Stremio:

   | Plataforma | Ruta en Stremio |
   |---|---|
   | **Escritorio** | **Complementos** → **«+ Agregar complemento»** → pega la URL → **Agregar** |
   | **Android** | **Complementos** (abajo) → **«+»** → pega la URL → **Agregar** |

   La URL por defecto (español + inglés) es
   `https://stremio-addsubs.kokoreto.workers.dev/manifest.json`.
3. Abre una película → icono de subtítulos → tu idioma → variante **AddSubs**.

![Página de configuración de AddSubs](docs/img/09-config-pagina.jpg)

**Estado de las fuentes:** <https://stremio-addsubs.kokoreto.workers.dev/status>

**Guía ilustrada, paso a paso con capturas reales:**
<https://stremio-addsubs.kokoreto.workers.dev/guia> · en el repo:
[`docs/instalacion.md`](docs/instalacion.md) (escritorio y Android, atajo
`stremio://` y problemas frecuentes).

Si ya tienes el addon instalado, Stremio muestra un botón **Configurar** que
abre la misma página con tus idiomas actuales; al pulsarlo Stremio avisa de que
sales a un sitio externo (es su aviso normal para cualquier addon).

¿Quieres el modo completo (corrige también FPS)? Sigue con la instalación local.

## El problema

Stremio te ofrece subtítulos de *alguna* versión de la película, no de la tuya.
Un subtítulo de un DVDRip no encaja con un BluRay: cambia el logo inicial, la
duración y a veces hasta el FPS. El menú del reproductor solo muestra el idioma
y el nombre del addon, así que eliges a ciegas entre diez filas idénticas.

Resultado: subtítulos adelantados, atrasados o que se van desfasando solos.

## Cómo lo resuelve

1. **Lee lo que estás viendo.** El servidor de Stremio expone en
   `127.0.0.1:11470` el torrent en reproducción, con sus archivos.
2. **Saca el subtítulo que trae el torrent.** Muchos releases (YIFY, por
   ejemplo) incluyen su propio `.srt`: es la referencia perfecta.
3. **Identifica la película** por el nombre del release y la busca en Cinemeta.
4. **Descarga candidatos** en tu idioma desde OpenSubtitles.
5. **Mide y corrige**: prueba cada candidato contra la referencia, calcula el
   desfase (y la escala, si el FPS no coincide) y se queda con el que más
   líneas hace coincidir.
6. **Lo publica** en la carpeta `Subtitulos`, que el addon local sirve dentro
   de Stremio.

## Requisitos

- Windows (probado en Windows 10/11). En Linux/macOS funciona el CLI; los
  lanzadores `.cmd` son solo para Windows.
- Python 3.9 o superior.
- Stremio de escritorio, con la película abierta (o pausada) mientras se ejecuta.

Sin dependencias externas: todo es biblioteca estándar.

## Instalación local (modo completo)

```bash
git clone https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs.git
cd stremio-addsubs
```

En Windows ya vienen los lanzadores listos:

| Archivo | Para qué |
|---|---|
| `Iniciar subtitulos.cmd` | Arranca el addon local (puerto 8991) |
| `AddSubs.cmd` | Busca y sincroniza subtítulos para lo que estés viendo |
| `Detener.cmd` | Apaga el addon local |
| `Instalar en Stremio.cmd` | Abre Stremio con el enlace de instalación del addon |

Instala el addon **una sola vez**: Stremio → Complementos → «+ Agregar
complemento» → pega `http://127.0.0.1:8991/manifest.json`.

En Windows el servidor arranca solo al iniciar sesión (tarea **“Subtitulos
locales Stremio”**) y lo hace **sin abrir ninguna ventana**. Para apagarlo,
inicio manual o desactivar el autostart, ver
[`docs/instalacion.md`](docs/instalacion.md).

## Uso

### Modo automático (por defecto)

Con el servidor local en marcha (arranca solo al iniciar sesión), **no hace
falta ejecutar nada**: un vigilante escucha al servidor de Stremio y, cuando
detecta una reproducción nueva, genera los subtítulos por su cuenta.

1. Abre la película en Stremio y dale play.
2. A los pocos segundos sale un aviso en la esquina: **“Subtítulos listos ·
   Título”**.
3. Pausa y dale play una vez (Stremio pide la lista de subtítulos al empezar)
   → menú de subtítulos → idioma → **“Subtitulos locales”**.

Detalles:

- Si ya había subtítulos de esa película en `Subtitulos`, no se regenera nada
  y no avisa.
- Detecta también cuando cambias de película; espera 5 s para confirmar que la
  reproducción es de verdad.
- Si una generación falla (sin red, API caída), reintenta hasta 3 veces, una
  cada 2 minutos.
- Estado en `watcher.json`, registro en `watcher.log`.
- Para desactivarlo: variable de entorno `ADDSUBS_AUTO=0` (o detén el
  servidor). Ritmo: `ADDSUBS_POLL` (segundos entre sondeos, 4) y
  `ADDSUBS_SETTLE` (espera de confirmación, 5).

### A mano (respaldo)

1. Abre la película en Stremio y dale play (o déjala cargando).
2. Doble clic en **AddSubs**.
3. Cuando termine, reabre el menú de subtítulos → idioma → **“Subtitulos locales”**.

Opciones:

```bash
python -m addsubs                 # español (por defecto) + inglés de referencia
python -m addsubs --lang por      # portugués
python -m addsubs --imdb tt1228705  # si el nombre del archivo no se reconoce
python -m addsubs --dry-run -v    # solo analiza, no escribe nada
```

## Addon remoto (celular, TV y web)

Si no quieres instalar nada, hay una versión del addon viviendo en Cloudflare:

```
https://stremio-addsubs.kokoreto.workers.dev/manifest.json
```

Se pega en Stremio → Complementos → «+ Agregar complemento» y funciona en el
celular, en la TV o en el navegador. Las opciones van en la URL: por ejemplo
español e inglés, prefiriendo español latino y con una sola pista por idioma:

```
https://stremio-addsubs.kokoreto.workers.dev/c/spa,eng,latino,n1/manifest.json
```

(`latino` o `castellano` para la preferencia; `n1`, `n2` o `n3` para cuántas
pistas por idioma; `/c/spa,eng,manifest.json` sigue funcionando igual).

Diferencias: el addon remoto no puede leer el `.srt` que trae el torrent, así
que empareja por **hash del archivo** y por **nombre del release**. Aun así
corrige el desfase: al servir cada subtítulo busca el inglés del mismo release y
ajusta los tiempos si hace falta (ver [`worker/README.md`](worker/README.md)).
Si la API antigua de OpenSubtitles no devuelve nada, el Worker recurre como
respaldo al addon público OpenSubtitles v3 (sin crear ninguna cuenta) y, si
ese tampoco tiene, a la API oficial v1 (esta sí opcional y con clave gratuita;
sin ella simplemente no se usa).

Para activar la API oficial (opcional): crea una cuenta gratuita en
<https://www.opensubtitles.com> (no en `opensubtitles.org`), entra a
**Perfil → API consumers**, crea un consumer llamado `AddSubs` con
**«Allow anonymous downloads»** marcado (5 descargas/día; «Under dev» da 100) y
guarda la clave como secreto del Worker:

```bash
cd worker
npx wrangler secret put OPENSUBTITLES_API_KEY
npx wrangler deploy
```

La clave no se guarda en el repositorio (detalles en
[`worker/README.md`](worker/README.md)).

Si OpenSubtitles bloquea la descarga desde las IPs de Cloudflare (desafío
anti-bot), el Worker responde con una redirección al addon público v3 para que
el reproductor lo pida desde tu conexión: el subtítulo carga igual, aunque sin
pasar por la re-sincronización. Con `OPENSUBTITLES_API_KEY` configurada se
intenta además la API oficial (búsqueda v1 + `POST /download`); si esa descarga
también es rechazada (503 desde Cloudflare), se vuelve al salvavidas y el
cortacircuitos reintenta la API pasados 10 minutos.

El Worker tiene topes de tiempo (8 s), cortacircuitos por fuente y caché
(listas 1 h, subtítulos servidos 24 h). El estado en vivo de las fuentes está en
<https://stremio-addsubs.kokoreto.workers.dev/status>.

El código está en [`worker/`](worker/) (Cloudflare Workers, plan gratuito).

## Cómo funciona la sincronización

El detalle está en [`docs/como-funciona.md`](docs/como-funciona.md). En corto:

- **Desfase constante** → se busca el desplazamiento que maximiza las líneas
  que caen a menos de 0,3 s de la referencia, y se afina con la mediana de los
  residuos.
- **FPS distinto** (25 fps vs 23.976) → se estima la escala comparando la
  duración de ambos subtítulos, se prueban valores alrededor y se afina igual.

Cada candidato se puntúa; gana el de mayor porcentaje de líneas sincronizadas.

## Capturas

| Variantes de AddSubs en el menú | Subtítulo sincronizado en pantalla |
|---|---|
| ![Menú de subtítulos con las variantes de AddSubs](docs/img/07-menu.jpg) | ![Subtítulo de AddSubs apareciendo en la película](docs/img/08-subtitulo.jpg) |

Todas las capturas del tutorial están en [`docs/img/`](docs/img) y se pueden
ver también en la guía web: <https://stremio-addsubs.kokoreto.workers.dev/guia>.

## Limitaciones

- El addon **local** solo entiende **películas**; el remoto ya soporta series.
- Si el torrent no trae `.srt`, la referencia se descarga de OpenSubtitles y es
  menos fiable.
- Si no existe un subtítulo decente para ese release, el programa avisa en vez
  de instalar basura (por debajo del 50 % de coincidencia).
- Depende de la API pública antigua de OpenSubtitles; si cambia, hay que
  adaptar `addsubs/opensubtitles.py`.
- El addon remoto depende de que Cloudflare pueda descargar el subtítulo; si la
  fuente lo bloquea, entra el salvavidas (redirección al addon v3 para que lo
  baje tu dispositivo) y el subtítulo llega sin re-sincronizar. El estado se ve
  en `/status`.

## Roadmap

- [x] Modo automático: detectar el inicio de reproducción y generar los
      subtítulos sin ejecutar nada.
- [x] Preferencia latino/castellano y número de pistas por idioma (remoto).
- [x] Configuración que vive en la URL (se comparte y se recarga).
- [ ] Series (`S01E02`) en el addon local (el remoto ya las soporta).
- [ ] Limpieza de subtítulos antiguos e historial.
- [ ] Instalador con icono para Windows.

## Desarrollo

```bash
python -m unittest discover -s tests -v
```

Estructura:

```
addsubs/
  cli.py             # flujo principal
  watcher.py         # modo automático (vigila la reproducción)
  notify.py          # aviso flotante de Windows (Tkinter)
  models.py          # tipos: Cue, SyncResult, Torrent
  stremio.py         # cliente del servidor local de Stremio
  opensubtitles.py   # búsqueda de subtítulos
  metadata.py        # nombre de release → IMDb
  subtitles.py       # parser/escritor SRT
  sync.py            # desfase y corrección de FPS
  addon/server.py    # addon local para Stremio
tests/               # 36 pruebas de Python, sin red
docs/                # documentación y capturas del tutorial (docs/img)
worker/              # addon remoto (Cloudflare Workers): guía web, configuración,
                     # DESIGN.md, imágenes y 48 pruebas
```

Historial de versiones: [`CHANGELOG.md`](CHANGELOG.md).

## Licencia

MIT. Ver [LICENSE](LICENSE).
