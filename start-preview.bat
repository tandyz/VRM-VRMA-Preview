@echo off
setlocal

cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found.
  echo Please install Node.js, then run this file again.
  pause
  exit /b 1
)

set "PORT=5173"
start "" "http://localhost:%PORT%"
node server.mjs

pause
