"""Lanzador compatible: ``python servidor.py``.

El servidor vive en :mod:`addsubs.addon.server`. Este archivo se mantiene para
que la tarea programada y los lanzadores existentes sigan funcionando.
"""

import sys

from addsubs.addon.server import main

if __name__ == "__main__":
    sys.exit(main())
