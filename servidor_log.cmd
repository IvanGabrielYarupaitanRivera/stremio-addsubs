@echo off
rem Mantiene vivo el addon local: si el servidor se cae, lo vuelve a levantar.
cd /d "%~dp0"
:loop
netstat -an | findstr ":8991 " | findstr LISTENING >nul && (timeout /t 30 /nobreak >nul & goto loop)
py -3 "%~dp0servidor.py"
timeout /t 5 /nobreak >nul
goto loop
