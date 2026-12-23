@echo off
REM Arrete le backend (port 3000) et le frontend (port 5173) lances par start.bat.

REM 1. Ferme les fenetres "back" et "front" ouvertes par start.bat (et leurs processus)
taskkill /FI "WINDOWTITLE eq back*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq front*" /T /F >nul 2>&1

REM 2. Arrete ce qui ecoute encore sur les ports 3000 et 5173
for %%P in (3000 5173) do (
  for /f "tokens=5" %%I in ('netstat -ano ^| findstr /R /C:":%%P .*LISTENING"') do (
    echo ^>^> Arret du processus %%I sur le port %%P
    taskkill /PID %%I /T /F >nul 2>&1
  )
)

echo ^>^> Front et back arretes.
