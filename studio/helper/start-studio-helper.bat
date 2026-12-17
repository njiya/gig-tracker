@echo off
title Studio helper
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Run setup.bat first.
  pause
  exit /b 1
)
node studio-helper.mjs
pause
