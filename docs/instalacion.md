# Instalar AddSubs en Stremio

Dos formas de usarlo. La primera no instala nada y funciona en cualquier
dispositivo; la segunda es el modo completo para Windows.

---

## Opción A — Addon remoto (recomendado)

Funciona en **escritorio, Android, TV y navegador**. No necesitas Python, ni
tener el PC encendido, ni instalar nada en el teléfono.

### 1. Elige tus idiomas

Abre la página de configuración:

```
https://stremio-addsubs.kokoreto.workers.dev/configure
```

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

### 2. Añádelo a Stremio

#### Escritorio (Windows, macOS, Linux)

1. Abre **Stremio**.
2. Ve a **Addons** (el icono de piezas de rompecabezas).
3. Busca la opción de instalar por URL: un botón **“Add addon”**, **“Instalar
   addon”** o un campo de texto donde pegar la dirección.
4. Pega la URL y pulsa **Instalar**. Confirma el aviso.

> **Atajo:** abre este enlace en el navegador del PC y Stremio te preguntará si
> quieres instalar el addon:
>
> ```
> stremio://https%3A%2F%2Fstremio-addsubs.kokoreto.workers.dev%2Fmanifest.json
> ```

#### Android

1. Abre **Stremio**.
2. Toca **Addons** en la barra inferior.
3. Toca **“+”** o **“Add addon”** (arriba a la derecha).
4. Pega la URL y pulsa **Instalar**. Confirma.

> **Si no encuentras el botón:** copia el enlace `stremio://…` de arriba en el
> navegador del teléfono y ábrelo; te llevará a Stremio con el aviso de
> instalación.

### 3. Comprueba que quedó instalado

En la lista de addons instalados debe aparecer **AddSubs**. Si está ahí y
activado, ya funciona. Para cambiar los idiomas más tarde, pulsa **Configurar**
en la ficha del addon: abre la misma página con tus idiomas actuales marcados.

### 4. Úsalo en una película

1. Abre una película y dale play.
2. Toca la pantalla para mostrar los controles y pulsa el icono de
   **subtítulos** (un rectángulo con rayitas; no dice “CC”).
3. En **Idiomas** elige **Español** (o Inglés).
4. En **Variantes** verás varias entradas de **AddSubs** además de las de otros
   addons. Prueba la primera.
5. Si va corrida de forma pareja, ajusta con **Atraso** (cada toque mueve
   0,25 s). Si se desfasa cada vez más, prueba otra variante.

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
| Todo va corrido | Prueba otra variante de AddSubs y ajusta **Atraso** |
| Se desfasa cada vez más | El subtítulo es de otro montaje: prueba otra variante |
| El addon local no responde | ¿Está abierta la ventana de `Iniciar subtitulos.cmd`? Ábrela de nuevo |
