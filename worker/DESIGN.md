---
version: alpha
name: Boleto
description: "Sistema neo-brutalista de taquilla para la página de configuración de AddSubs: papel crema, tinta negra, azul eléctrico y amarillo de subtítulo."
colors:
  primary: "#111111"
  secondary: "#FFFFFF"
  tertiary: "#2447FF"
  neutral: "#FDF3DC"
  highlight: "#FFD23F"
  on-primary: "#FDF3DC"
  on-secondary: "#111111"
  on-tertiary: "#FFFFFF"
  muted: "#4D4636"
  danger: "#C9331A"
typography:
  display:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 52px
    fontWeight: 900
    lineHeight: 0.95
    letterSpacing: -0.03em
  heading:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 26px
    fontWeight: 900
    lineHeight: 1.05
    letterSpacing: -0.02em
  card-title:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 13px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: 0.06em
  body:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: Segoe UI, system-ui, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.2
  mono:
    fontFamily: ui-monospace, "Cascadia Mono", Consolas, monospace
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
  mono-badge:
    fontFamily: ui-monospace, "Cascadia Mono", Consolas, monospace
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.2
rounded:
  none: 0px
  sm: 2px
spacing:
  "2xs": 4px
  xs: 8px
  sm: 12px
  md: 16px
  lg: 24px
  xl: 32px
  "2xl": 48px
motion:
  press:
    duration: 90ms
    delay: 0ms
    timingFunction: ease-out
  hover:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
components:
  card:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    rounded: "{rounded.none}"
    padding: 16px
  card-header:
    backgroundColor: "{colors.highlight}"
    textColor: "{colors.primary}"
    typography: "{typography.card-title}"
    padding: 10px 16px
  chip:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: 9px 10px
  chip-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  chip-hover:
    backgroundColor: "{colors.highlight}"
    textColor: "{colors.primary}"
  option-pill:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.primary}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: 8px 14px
  option-pill-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
  option-pill-hover:
    backgroundColor: "{colors.highlight}"
    textColor: "{colors.primary}"
  button-primary:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: 11px 18px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: 11px 18px
  url-field:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    typography: "{typography.mono}"
    rounded: "{rounded.none}"
    padding: 11px 12px
  ribbon:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.mono-badge}"
    padding: 6px 12px
  helper-text:
    textColor: "{colors.muted}"
    typography: "{typography.body-small}"
  notice:
    textColor: "{colors.danger}"
    typography: "{typography.body-small}"
---

# Boleto — sistema de diseño de AddSubs

## Overview

**Boleto** es un sistema neo-brutalista de taquilla de cine: papel crema como
fondo, tinta negra para todo, bordes gruesos, sombras duras (sin difuminar) y
dos acentos funcionales — azul eléctrico para la única acción principal y
amarillo de subtítulo para las cabeceras de paso.

La regla de oro es **claridad para un niño de cinco años**: pasos numerados,
frases cortas, un botón azul por pantalla, estados seleccionados que se ven
desde lejos y cero adornos que no ayuden a entender qué hacer.

- **Personalidad:** alegre, directa y ordenada. Como un boleto impreso.
- **Público:** cualquiera que vaya a instalar el addon, en cualquier dispositivo.
- **Sensación:** papel impreso, sellos y etiquetas; nada de brillos, cristales
  ni degradados.

## Colors

Cada color tiene un oficio claro y no se mezcla con otro.

- **Primary (#111111):** la tinta. Texto, bordes, sombras duras y el fondo del
  estado seleccionado. Es el 80 % de lo que se ve.
- **Secondary (#FFFFFF):** el papel de las tarjetas y casillas sin marcar.
- **Tertiary (#2447FF):** el azul eléctrico. Solo para **la acción principal**
  (Instalar) y para las marcas de selección. Si aparece en dos lados, ya no es
  la acción principal.
- **Neutral (#FDF3DC):** el papel crema de la página y de las cajas de URL.
- **Highlight (#FFD23F):** el amarillo de subtítulo. Solo para las cabeceras
  de paso y el hover de las casillas.
- **Muted (#4D4636):** texto de apoyo sobre crema; contraste AA garantizado.
- **Danger (#C9331A):** avisos (por ejemplo, “máximo 5 idiomas”).

Todos los pares texto/fondo definidos en los tokens cumplen WCAG AA (4.5:1).

## Typography

- **Display:** Segoe UI 900 a 52 px, interlineado apretado, para el titular.
- **Heading:** Segoe UI 900 a 26 px para los títulos de tarjeta si los hay.
- **Card title:** Segoe UI 800 a 13 px, mayúsculas con tracking, para las
  cabeceras de paso (“PASO 1 · ELIGE TUS IDIOMAS”).
- **Label:** Segoe UI 700 para casillas de idioma y botones.
- **Body / body small:** Segoe UI 400 para explicaciones.
- **Mono:** Cascadia Mono / Consolas para la URL, los códigos de idioma y los
  contadores. El código monoespaciado es parte del carácter de taquilla.

Sin fuentes externas: todo es del sistema.

## Layout

Una sola columna centrada de 760 px como máximo, con 18 px de margen en móvil.
Cada paso es una tarjeta independiente con su cabecera de color y una sombra
dura de 7 px hacia abajo y a la derecha. Escala de espacios: 4, 8, 12, 16, 24,
32 y 48 px.

La página se lee de arriba abajo como un boleto: cabecera → paso 1 (eligir) →
paso 2 (instalar) → paso 3 (cambiar idiomas / nota) → pie.

## Elevation & Depth

No hay desenfoque: la profundidad es **sombra dura** (`box-shadow: 7px 7px 0
#111` en tarjetas, `4px 4px 0 #111` en botones). Al pulsar, el botón se hunde:
se traslada 3 px y la sombra se reduce a 1 px. Al pasar el ratón, se levanta 1
px con 5 px de sombra.

## Shapes

Todo es casi cuadrado: radio 0 px en tarjetas y casillas y 2 px como máximo en
controles. La única curva decorativa es la línea de puntos que separa la
cabecera de la URL, como el troquel de un boleto.

## Motion & Micro-interaction

Solo hay movimiento en dos momentos y siempre con `transform` y `box-shadow`:

- **Hover** (120 ms, ease-out): la casilla se pinta de amarillo y el botón se
  levanta 1 px.
- **Press** (90 ms, ease-out): el botón baja 3 px y pierde sombra.
- **Cambio de estado** (100 ms): el color de la casilla seleccionada.

Nada rebota, nada gira, nada se anima en bucle. Con
`prefers-reduced-motion: reduce` se desactiva todo.

## Voice & Content Strategy

- **Tono:** directo, amable y sin tecnicismos. Frases cortas en presente.
- **Capitalización:** oraciones en frase normal; etiquetas y cabeceras en
  mayúsculas.
- **Términos:** “idiomas”, “URL”, “Stremio”, “addon”. Nada de “manifest” en el
  texto visible (solo en la URL).
- **Botones:** dicen qué hacen (“Instalar en Stremio”, “Copiar URL”).
- **Errores:** dicen qué pasar y cómo seguir: “Máximo 5 idiomas. Quita uno para
  poner otro.” o “Elige al menos un idioma.”
- **Estados vacíos:** nunca; siempre hay español e inglés por defecto.

## Components

- **Ribbon:** etiqueta negra con texto crema; “AddSubs · Stremio”.
- **Card + card-header:** caja blanca con borde 2.5 px; cabecera amarilla con
  el número de paso a la izquierda y un contador a la derecha (fondo negro,
  texto crema, mono).
- **Chip (casilla de idioma):** rectángulo blanco con borde 2 px, cuadradito de
  tinta de 16 px y nombre del idioma. Seleccionado: fondo tinta, texto crema y
  cuadradito azul con palomita blanca. Hover: fondo amarillo. Altura mínima
  48 px para el dedo.
- **Button:** borde 2.5 px, sombra dura 4 px, mayúsculas con tracking. Primario
  azul; secundario blanco. Nunca dos primarios en la misma pantalla.
- **URL field:** caja crema con borde de tinta y tipografía mono; la URL se
  enlaza como texto, sin acortar.
- **Tilde de pasos:** cada tarjeta lleva “PASO 1”, “PASO 2”, “PASO 3” en su
  cabecera; el número no se sustituye por iconos.

## Do's and Don'ts

- **Sí:** un solo botón azul por página; texto grande y contraste alto; pasos
  numerados; estados de foco visibles (outline azul de 3 px).
- **Sí:** dejar el texto real en el HTML (funciona sin JS) y actualizar la URL
  al cambiar idiomas.
- **No:** degradados, sombras difusas, vidrio, emojis decorativos ni fuentes
  externas.
- **No:** más de dos pesos tipográficos por tarjeta, ni radios grandes.
- **No:** mostrar códigos o jerga (“spa”, “manifest”) sin su explicación en
  español cuando el texto va dirigido a cualquiera.
