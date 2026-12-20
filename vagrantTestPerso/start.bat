@echo off
REM Lance le backend (Express, port 3000) et le frontend (Vite, port 5173)
REM chacun dans sa propre fenetre. Fermer une fenetre arrete le serveur.

set "ROOT=%~dp0"

REM Installe les dependances si besoin
if not exist "%ROOT%back\node_modules" (
  echo ^>^> npm install dans back\
  pushd "%ROOT%back" && call npm install && popd
)
if not exist "%ROOT%front\node_modules" (
  echo ^>^> npm install dans front\
  pushd "%ROOT%front" && call npm install && popd
)

echo ^>^> Backend  : http://localhost:3000
start "back" /D "%ROOT%back" cmd /k npm start

echo ^>^> Frontend : http://localhost:5173
start "front" /D "%ROOT%front" cmd /k npm run dev
