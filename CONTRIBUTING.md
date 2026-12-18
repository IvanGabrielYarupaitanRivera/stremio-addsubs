# Contribuir

Gracias por el interés. El proyecto es pequeño y las reglas son simples.

## Preparar el entorno

```bash
git clone https://github.com/<tu-usuario>/stremio-addsubs.git
cd stremio-addsubs
python -m unittest discover -s tests -v      # escritorio (36 pruebas)
cd worker && npm test                         # addon remoto (48 pruebas, node --test)
```

No hay dependencias: el escritorio es biblioteca estándar de Python 3.9+ y el
Worker usa Node 22+ sin paquetes externos.

## Estilo

- Código y documentación en español, nombres de variables y funciones en inglés.
- Líneas de hasta 100 caracteres.
- Cada módulo con docstring de cabecera; cada función pública con docstring.
- Tipos en las firmas (`List`, `Optional`, `NamedTuple`…) para que se lea solo.

## Pruebas

- Toda lógica nueva debe traer su prueba en `tests/` (Python) o `worker/test/`
  (Worker).
- Las pruebas no tocan red ni el Stremio del usuario: datos sintéticos.
- Antes de abrir un PR: `python -m unittest discover -s tests -v` en verde y,
  si tocas el Worker, `cd worker && npm test` también en verde.
- Si cambias comportamiento visible, actualiza `CHANGELOG.md`, `README.md` y/o
  `worker/README.md` según corresponda.

## Ideas abiertas

Mira el roadmap del [README](README.md). Si vas a trabajar en algo grande
(series en el addon local, limpieza de subtítulos antiguos, instalador), abre un
issue primero para acordar el enfoque.
