"""Lanzador compatible: ``python AddSubs.py``.

La lógica vive en el paquete :mod:`addsubs`. Este archivo se mantiene para que
los accesos directos y las tareas programadas ya creadas sigan funcionando.
"""

import sys

from addsubs.cli import main

if __name__ == "__main__":
    sys.exit(main())
