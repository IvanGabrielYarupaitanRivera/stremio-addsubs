@echo off
setlocal
cd /d "%~dp0"
title AddSubs - subtitulos para Stremio

set "PYEXE="
where py >nul 2>nul && set "PYEXE=py -3"
if not defined PYEXE (
  where python >nul 2>nul && set "PYEXE=python"
)
if not defined PYEXE (
  echo No encontre Python. Instalalo desde https://www.python.org/downloads/
  pause
  exit /b 1
)

%PYEXE% "%~dp0AddSubs.py"
echo.
pause
