# Cómo funciona la sincronización

## El problema en una frase

Un subtítulo es una lista de tiempos. Si la copia de la película que tienes no
es exactamente la misma que usó quien hizo el subtítulo, esos tiempos ya no
señalan el momento correcto.

Hay dos formas en que esto se rompe:

| Síntoma | Causa | Qué se hace |
|---|---|---|
| Va corrido siempre lo mismo (ej. 2 s adelantado de principio a fin) | Otro montaje, otros logos, otra intro | Sumar/restar un desfase constante |
| Empieza bien y se desfasa cada vez más | Otro FPS (25 vs 23.976), típico de DVD PAL | Reescalar los tiempos |

## La referencia

Para corregir algo hace falta saber dónde *debería* ir cada línea. La mejor
referencia posible es el subtítulo que viene dentro del propio torrent: lo hizo
alguien para ese archivo exacto.

Si el torrent no trae `.srt`, se descarga el inglés más votado de OpenSubtitles
y se usa como referencia. Es peor, porque ese inglés también puede estar
desfasado, pero sigue siendo mejor que nada.

## Puntuación de un candidato

Para cada subtítulo candidato se calcula qué porcentaje de sus líneas cae a
menos de 0,3 s de una línea de la referencia:

```python
score = líneas_que_encajan / líneas_totales
```

Un subtítulo bueno ronda el 85–95 %. Uno de otra versión, el 15–40 %.

## Desfase constante

Se barre el desplazamiento de −8 a +8 segundos en pasos de 0,1 y se toma el que
más puntúa. Ese barrido tiene una meseta: con 0,3 s de margen, varios desfases
puntúan igual. Por eso después se afina con la **mediana de los residuos**
(cuánto le falta a cada línea para caer exactamente sobre la referencia), que
devuelve el centro real de la meseta.

## FPS distinto

Un subtítulo hecho para 25 fps, reproducido a 23.976, va acumulando error:
aproximadamente un 4,3 % de la duración. En una película de dos horas son casi
cinco minutos al final, imposible de arreglar con un desfase fijo.

La escala se estima con la duración de ambos subtítulos:

```
escala ≈ (última_línea_referencia − primera) / (última_línea_candidato − primera)
```

Se prueban valores alrededor de esa estimación, se busca el mejor desfase para
cada uno y se afina en una segunda pasada más fina (pasos de 0,0002 en la
escala y 0,05 s en el desfase).

## Elección final

1. Se puntúan hasta 6 candidatos con el método rápido (solo desfase).
2. Los 2 mejores se refinan con el método completo (escala + desfase).
3. Gana el de mayor puntuación.

Si el ganador no llega al 50 %, el programa lo dice y no instala nada: es señal
de que no existe un subtítulo decente para ese release.

## Por qué el addon local

Stremio no permite cargar un `.srt` suelto en una reproducción por streaming: el
menú solo lista pistas del archivo o de addons. La única forma de meter un
subtítulo propio es publicarlo como addon, y eso es lo que hace
`addsubs/addon/server.py`: un servidor HTTP mínimo que implementa el protocolo
de subtítulos de Stremio sobre una carpeta local.

Los archivos llevan el id de IMDb en el nombre (`Iron Man 2 (2010)
[tt1228705].es.srt`) para que el addon solo los muestre en la película que
corresponde.
