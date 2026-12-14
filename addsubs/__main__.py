"""Permite ejecutar ``python -m addsubs``."""

import sys

from .cli import main

if __name__ == "__main__":
    sys.exit(main())
