@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0finish-browser-cleanup.ps1"
set "result=%ERRORLEVEL%"
pause
exit /b %result%
