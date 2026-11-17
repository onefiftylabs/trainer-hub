@echo off
title Trainer Hub
cd /d "%~dp0app"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Trainer Hub needs Node.js, a free program that runs it.
  echo  Opening the download page: install the "LTS" version, then double-click START-TRAINER-HUB again.
  echo.
  start "" https://nodejs.org/en/download
  pause
  exit /b
)
echo.
echo  Starting Trainer Hub... your browser will open in a moment.
echo  Keep this window open while you use the hub (close it to stop).
echo.
node server.js
pause
