@echo off
setlocal
title CIRIL - reset browser cache
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0reset.ps1" -BrowsersOnly
set "result=%ERRORLEVEL%"
if not "%result%"=="0" echo Operation stopped. Read the error above.
pause
exit /b %result%
