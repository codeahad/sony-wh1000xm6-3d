@echo off
title SONY WH-1000XM6 3D Atelier Server
echo Starting local server on http://localhost:8096/
start "" http://localhost:8096/
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port 8096
pause
