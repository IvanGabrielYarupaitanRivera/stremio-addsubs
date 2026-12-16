"""Aviso flotante en la esquina de Windows para el modo automático.

Se lanza como proceso aparte (`python -m addsubs.notify "Título" "Mensaje"`)
para no bloquear al vigilante. Usa Tkinter (viene con Python en Windows) y se
cierra solo; un clic lo cierra antes. Si algo falla, no hace ruido: el aviso es
un extra, nunca imprescindible.
"""

import subprocess
import sys


def notify(title: str, message: str, timeout_ms: int = 8000) -> None:
    """Muestra el aviso sin esperar a que se cierre."""
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen(
            [sys.executable, "-m", "addsubs.notify", title, message, str(timeout_ms)],
            creationflags=flags,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
    except Exception:  # noqa: BLE001
        pass


def _show(title: str, message: str, timeout_ms: int) -> None:
    try:
        import tkinter as tk
    except Exception:  # noqa: BLE001
        return
    try:
        root = tk.Tk()
    except Exception:  # noqa: BLE001
        return

    root.overrideredirect(True)
    root.attributes("-topmost", True)
    root.configure(bg="#111111")

    outer = tk.Frame(root, bg="#111111", highlightbackground="#FFD23F", highlightthickness=3)
    outer.pack(fill="both", expand=True)
    inner = tk.Frame(outer, bg="#111111", padx=16, pady=12)
    inner.pack(fill="both", expand=True)

    tk.Label(
        inner,
        text=("ADDSUBS · " + title).upper(),
        font=("Segoe UI", 9, "bold"),
        fg="#FFD23F",
        bg="#111111",
    ).pack(anchor="w")
    tk.Label(
        inner,
        text=message,
        font=("Segoe UI", 10),
        fg="#FFFFFF",
        bg="#111111",
        justify="left",
        wraplength=360,
    ).pack(anchor="w", pady=(4, 0))

    root.update_idletasks()
    width = root.winfo_reqwidth()
    height = root.winfo_reqheight()
    x = root.winfo_screenwidth() - width - 24
    y = root.winfo_screenheight() - height - 72
    root.geometry("%dx%d+%d+%d" % (width, height, x, y))
    root.bind("<Button-1>", lambda _event: root.destroy())
    root.after(timeout_ms, root.destroy)
    root.mainloop()


if __name__ == "__main__":
    args = sys.argv[1:]
    _title = args[0] if args else "Aviso"
    _message = args[1] if len(args) > 1 else ""
    _timeout = int(args[2]) if len(args) > 2 else 8000
    _show(_title, _message, _timeout)
