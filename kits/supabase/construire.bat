@echo off
rem Prepare le site branche sur Supabase, a deposer sur un hebergement (Windows). Le travail est fait par kit.mjs.
cd /d "%~dp0"
set "CODE=1"
if not exist kit.mjs (
  echo ARRET : kit.mjs est introuvable. Clic droit sur le fichier zip, Extraire tout, puis relancez.
  goto fin
)
where node >nul 2>nul
if errorlevel 1 (
  echo ARRET : Node.js n'est pas installe. Installez la version LTS depuis https://nodejs.org puis relancez.
  goto fin
)
node kit.mjs supabase
set "CODE=%ERRORLEVEL%"
:fin
echo.
pause
exit /b %CODE%
