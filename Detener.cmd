@echo off
setlocal
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | Where-Object { $_.CommandLine -match 'servidor\.py' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host ('Detenido PID ' + $_.ProcessId) }"
timeout /t 2 >nul
