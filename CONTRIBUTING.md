# Contribuir

Gracias por el interés. El proyecto es pequeño y las reglas son simples.

## Preparar el entorno

```bash
git clone https://github.com/<tu-usuario>/stremio-addsubs.git
cd stremio-addsubs
python -m unittest discover -s tests -v
```

No hay dependencias: todo es biblioteca estándar de Python 3.8+.

## Estilo

- Código y documentación en español, nombres de variables y funciones en inglés.
- Líneas de hasta 100 caracteres.
- Cada módulo con docstring de cabecera; cada función pública con docstring.
- Tipos en las firmas (`List`, `Optional`, `NamedTuple`…) para que se lea solo.

## Pruebas

- Toda lógica nueva debe traer su prueba en `tests/`.
- Las pruebas no tocan red ni el Stremio del usuario: datos sintéticos.
- Antes de abrir un PR: `python -m unittest discover -s tests -v` en verde.

## Ideas abiertas

Mira el roadmap del [README](README.md). Si vas a trabajar en algo grande
(series, modo automático), abre un issue primero para acordar el enfoque.
