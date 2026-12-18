# Instalar AddSubs en Stremio

Dos formas de usarlo. La primera no instala nada y funciona en cualquier
dispositivo; la segunda es el modo completo para Windows.

> **Versión con capturas en la web:**
> <https://stremio-addsubs.kokoreto.workers.dev/guia>
>
> **¿No cargan los subtítulos o quieres ver cómo están las fuentes?**
> <https://stremio-addsubs.kokoreto.workers.dev/status>

---

## Opción A — Addon remoto (recomendado)

Funciona en **escritorio, Android, TV y navegador**. No necesitas Python, ni
tener el PC encendido, ni instalar nada en el teléfono.

### 1. Elige tus idiomas (opcional)

Abre la página de configuración:

```
https://stremio-addsubs.kokoreto.workers.dev/configure
```

![Página de configuración de AddSubs](img/09-config-pagina.jpg)

Marca los idiomas que quieras (de 1 a 5; vienen español e inglés) y pulsa
**Copiar URL**. La URL a instalar será algo como:

```
https://stremio-addsubs.kokoreto.workers.dev/c/spa,eng,por/manifest.json
```

Si no quieres configurar nada, la URL por defecto es:

```
https://stremio-addsubs.kokoreto.workers.dev/manifest.json
```

Por defecto trae **español e inglés**. Los códigos son los de OpenSubtitles:
`spa` español, `eng` inglés, `por` portugués, `ita` italiano…

Debajo, en la misma página, puedes afinar:

- **¿Cómo prefieres el español?** «Latino» o «De España»: ordena primero las
  pistas de ese sabor según el nombre del archivo (`latino`, `latinoam`,
  `latam`, `lat` / `castellano`, `españa`, `spain`, `esp`). No quita ninguna.
- **¿Cuántas pistas por idioma?** 1 (solo la mejor), 2 o 3 (todas).

Todo viaja en la URL, por ejemplo:
`https://stremio-addsubs.kokoreto.workers.dev/c/spa,eng,latino,n1/manifest.json`
(`/c/spa,eng/manifest.json` sigue funcionando igual).

### 2. Añádelo a Stremio (escritorio)

1. Abre **Stremio** y ve a **Complementos** (el icono de piezas de la barra
   izquierda).
2. Toca el botón verde **«+ Agregar complemento»** (arriba a la derecha).
3. Pega la URL y pulsa **Agregar**.

![Complementos de Stremio con el botón verde Agregar complemento](img/01-complementos.jpg)

![Ventana Agregar complemento con el campo para pegar la URL](img/02-agregar.jpg)

![URL pegada en la ventana Agregar complemento](img/03-pegar-url.jpg)

Stremio muestra la ficha de **AddSubs**. Ya está instalado.

![Ficha de AddSubs con los botones Configurar, Desinstalar y Actualizar](img/04-instalado.jpg)

> **Atajo:** también puedes abrir este enlace en el navegador del PC y Stremio
> te preguntará si quieres instalar el addon:
>
> ```
> stremio://https%3A%2F%2Fstremio-addsubs.kokoreto.workers.dev%2Fmanifest.json
> ```

### 2 bis. Añádelo a Stremio (Android)

1. Abre **Stremio** y toca **Complementos** en la barra inferior.
2. Toca **«+»** o **«Agregar complemento»**.
3. Pega la URL de arriba y pulsa **Agregar**.

Es el mismo addon y la misma URL: no hace falta que el ordenador esté
encendido.

### 3. Cambiar los idiomas cuando quieras

En la ficha de AddSubs toca **Configurar**. Stremio avisa de que sales a un
sitio externo (es su aviso normal para cualquier addon): toca el botón morado
**«Go to stremio-addsubs…»** (o marca *Trust this site forever* y no vuelve a
preguntar).

![Aviso de enlace externo de Stremio](img/05-aviso.jpg)

Se abre la página de configuración con tus idiomas actuales marcados:

![Página de configuración abierta desde Stremio](img/06-configurar.jpg)

### 4. Úsalo en una película

1. Abre una película y dale play.
2. Toca la pantalla y pulsa el icono de **subtítulos** (un rectángulo con
   rayitas; no dice «CC»).
3. En **Idiomas** elige **Español** (o Inglés).
4. En **Variantes** verás las pistas de **AddSubs** (hasta 3 por idioma; se
   puede configurar de 1 a 3 en la página de configuración) además de las de
   otros addons. Prueba la primera.
5. Si va corrida de forma pareja, ajusta con **Atraso** (cada toque mueve
   0,25 s). Si se desfasa cada vez más, prueba otra variante.

![Menú de subtítulos con las variantes de AddSubs](img/07-menu.jpg)

![Subtítulo de AddSubs apareciendo sincronizado en pantalla](img/08-subtitulo.jpg)

> **Importante:** Stremio pide la lista de subtítulos al empezar la
> reproducción. Si acabas de instalar el addon o de actualizar la lista, detén
> la película y dale play otra vez.

### Cómo elige el addon remoto

Busca primero por **hash del archivo** (subtítulos hechos para ese archivo
exacto). Si no hay, usa el **nombre del release** de tu torrent. Al servir el
subtítulo, compara su timing con el inglés del mismo release y lo re-sincroniza
si hace falta.

---

## Opción B — Addon local en Windows (modo completo)

Esta versión lee el `.srt` que trae el torrent y **corrige también diferencias
de FPS** (25 vs 23.976), además del desfase. Requiere Windows y Python 3.9+.

### 1. Clona el repositorio

```bash
git clone https://github.com/IvanGabrielYarupaitanRivera/stremio-addsubs.git
cd stremio-addsubs
```

### 2. Arranca el addon local

Doble clic en `Iniciar subtitulos.cmd`. Se abre una ventana negra que dice
*“Subtítulos locales listo”*; déjala abierta.

### 3. Instálalo en Stremio

Con la misma URL:

```
http://127.0.0.1:8991/manifest.json
```

Aparecerá como **“Subtitulos locales”**.

### 4. Genera los subtítulos de una película

1. Abre la película en Stremio y dale play (o déjala pausada cargando).
2. Doble clic en **AddSubs.cmd** (o en el acceso **“Subtitulos Automaticos”**).
3. Cuando termine, reabre el menú de subtítulos y elige tu idioma →
   **“Subtitulos locales”**.

Los archivos quedan en la carpeta `Subtitulos` con el id de IMDb en el nombre,
así que solo aparecen en la película que corresponde.

### Modo automático

Si tienes el servidor local en marcha (es lo normal: arranca solo con
Windows), **no hace falta el paso de `AddSubs.cmd`**. El servidor lleva un
vigilante que detecta la reproducción nueva y genera los subtítulos solo:

1. Abre la película en Stremio y dale play.
2. A los pocos segundos verás un aviso en la esquina inferior derecha:
   **“Subtítulos listos · Nombre de la película”**.
3. **Pausa y dale play una vez** y elige el idioma → **“Subtitulos locales”**
   (Stremio pide la lista de subtítulos al empezar la reproducción).

- Si esa película ya tenía subtítulos guardados, no se regenera nada.
- Si una generación falla (sin red, API caída), se reintenta hasta 3 veces,
  una cada 2 minutos.
- Estado en `watcher.json`; registro de lo que hace en `watcher.log`.
- Para desactivarlo: crea la variable de entorno `ADDSUBS_AUTO=0` (o detén el
  servidor). El modo manual con `AddSubs.cmd` sigue funcionando igual.

### Inicio automático (Windows)

El servidor arranca solo al iniciar sesión con la tarea programada
**“Subtitulos locales Stremio”**. Desde la versión actual lo hace **sin mostrar
ninguna ventana**: la tarea ejecuta `servidor_oculto.vbs`, que lanza el servidor
en segundo plano.

- **Comprobar que está corriendo:** abre `http://127.0.0.1:8991/` en el
  navegador; debe listar tus subtítulos.
- **Apagarlo:** `Detener.cmd`.
- **Encenderlo a mano (con ventana visible):** `Iniciar subtitulos.cmd` o el
  acceso directo **“Subtitulos Stremio”**.
- **Desactivar el inicio automático:** Programador de tareas → tarea
  **“Subtitulos locales Stremio”** → *Deshabilitar* (o borrarla). También con:

  ```bash
  schtasks /change /tn "Subtitulos locales Stremio" /disable
  ```

- **Ver el registro:** el arranque oculto no escribe logs; si necesitas verlos,
  ejecuta `Iniciar subtitulos.cmd` a mano (abre una ventana con los mensajes).

---

## Problemas frecuentes

| Problema | Solución |
|---|---|
| No veo el botón para pegar la URL | Usa el enlace `stremio://` o instala primero en el escritorio y sincroniza la cuenta en el teléfono |
| El addon está instalado pero no salen variantes de AddSubs | Reabre el menú de subtítulos; si sigue, detén la película y dale play |
| Sale **«No se pudieron cargar los subtítulos externos»** al elegir AddSubs | Entra a <https://stremio-addsubs.kokoreto.workers.dev/status> para ver qué fuente está fallando; vuelve a elegir la variante o pausa y dale play. Si el Worker no puede descargar, el addon recurre al salvavidas (lo descarga tu dispositivo) |
| Todo va corrido | Prueba otra variante de AddSubs y ajusta **Atraso** |
| Se desfasa cada vez más | El subtítulo es de otro montaje: prueba otra variante |
| El addon local no responde | ¿Está abierta la ventana de `Iniciar subtitulos.cmd`? Ábrela de nuevo |
