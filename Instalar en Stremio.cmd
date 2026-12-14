@echo off
setlocal
echo Abriendo Stremio para instalar el addon "Subtitulos locales"...
echo Si Stremio muestra un aviso, aceptalo.
powershell -NoProfile -Command "Start-Process ('stremio://' + [uri]::EscapeDataString('http://127.0.0.1:8991/manifest.json'))"
timeout /t 3 >nul
