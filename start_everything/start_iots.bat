@echo off
setlocal
title CIRIL - start iots
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0services.ps1" -Action Iots
set "result=%ERRORLEVEL%"
if not "%result%"=="0" echo Operation stopped. Read the error above.
pause
exit /b %result%
