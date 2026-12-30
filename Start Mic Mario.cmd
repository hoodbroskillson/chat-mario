@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js is missing. Install version 22 or newer from https://nodejs.org and start this again. & pause & exit /b)
node server.mjs open
pause
