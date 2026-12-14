"""AddSubs: subtítulos sincronizados para Stremio.

El paquete tiene dos partes:

* :mod:`addsubs.cli` — busca y sincroniza subtítulos para lo que estés viendo.
* :mod:`addsubs.addon.server` — addon local que publica esos subtítulos dentro
  del reproductor de Stremio.
"""

from .config import VERSION

__version__ = VERSION
__all__ = ["__version__"]
