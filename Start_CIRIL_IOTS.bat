@echo off
setlocal
title CIRIL CRM and IOTS - Start all services

echo ============================================================
echo   CIRIL CRM and IOTS - Local startup
echo ============================================================
echo.
echo Starts or reuses:
echo   CIRIL CRM database       3306
echo   CIRIL CRM website/API    8080
echo   IOTS database            3307
echo   IOTS API                 3001
echo   IOTS application         5174
echo.
echo Existing data and accounts are preserved.
echo Please wait for the readiness checks to finish.
echo.

if not exist "%~dp0start_everything\services.ps1" goto missing_helper
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_everything\services.ps1" -Action All
set "startup_result=%ERRORLEVEL%"
if not "%startup_result%"=="0" goto failed

echo.
echo ============================================================
echo   All services are ready.
echo ============================================================
echo   CIRIL CRM:  http://localhost:8080
echo   CRM API:    http://localhost:8080/api/integration/v1/leads
echo   IOTS:       http://localhost:5174
echo   IOTS API:   http://localhost:3001/api/health/ready
echo.
echo The CRM API requires its configured integration token.
echo Services keep running when you close this window.
echo Logs: "%~dp0.local\launcher-logs"
echo.
pause
exit /b 0

:missing_helper
echo ERROR: Startup helper was not found.
echo Keep this BAT in the internal-operations-tracking-system folder.
set "startup_result=1"
goto finished_error

:failed
echo.
echo Startup did not complete. Read the error above.
echo Any services already started have been left running.
echo Logs: "%~dp0.local\launcher-logs"

:finished_error
echo.
pause
exit /b %startup_result%
