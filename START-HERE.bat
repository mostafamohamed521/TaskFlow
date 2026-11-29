@echo off
cd /d "%~dp0"
echo TaskFlow demo server: http://localhost:8000
echo Close this window (or press Ctrl+C) to stop it.
echo.

where py >nul 2>nul
if %errorlevel%==0 (
    start "" http://localhost:8000/frontend/pages/app/reports/project-progress.html
    py -m http.server 8000
    goto :eof
)

where python >nul 2>nul
if %errorlevel%==0 (
    start "" http://localhost:8000/frontend/pages/app/reports/project-progress.html
    python -m http.server 8000
    goto :eof
)

where npx >nul 2>nul
if %errorlevel%==0 (
    start "" http://localhost:8000/frontend/pages/app/reports/project-progress.html
    npx serve -l 8000 .
    goto :eof
)

echo Python or Node.js was not found.
echo Install one of them, or open this folder in VS Code and use the "Live Server" extension.
pause
