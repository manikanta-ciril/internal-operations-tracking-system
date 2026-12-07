@echo off
setlocal
title CIRIL CRM and IOTS - Stop all services
echo ============================================================
echo   CIRIL CRM and IOTS - Local shutdown
echo ============================================================
echo.
echo Stops CRM website/API, IOTS frontend/API, and both databases.
echo Databases are shut down cleanly. No records are deleted.
echo.
if not exist "%~dp0start_everything\stop-services.ps1" goto missing_helper
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_everything\stop-services.ps1"
set "shutdown_result=%ERRORLEVEL%"
if not "%shutdown_result%"=="0" goto failed
echo.
echo All CIRIL CRM and IOTS services are stopped.
echo Run Start_CIRIL_IOTS.bat when you want to start again.
pause
exit /b 0
:missing_helper
echo ERROR: Keep this BAT in the internal-operations-tracking-system folder.
set "shutdown_result=1"
goto finished_error
:failed
echo.
echo Shutdown did not complete. Read the error above.
echo Some services may still be running. No database was force-killed.
:finished_error
echo.
pause
exit /b %shutdown_result%
