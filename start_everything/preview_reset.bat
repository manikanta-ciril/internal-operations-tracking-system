@echo off
setlocal
title CIRIL - preview reset
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0reset.ps1" -Preview
set "result=%ERRORLEVEL%"
if not "%result%"=="0" echo Operation stopped. Read the error above.
pause
exit /b %result%
