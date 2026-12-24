@echo off
rem Demo locale du Tour des ecoles : donnees JSON fournies, aucun serveur.
cd /d "%~dp0site" || goto erreur
set "VITE_SUPABASE_URL="
set "VITE_SUPABASE_PUBLISHABLE_KEY="
set "VITE_MAPTILER_KEY="
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Installez la version LTS depuis https://nodejs.org puis relancez.
  goto fin
)
if exist .env goto installe
echo Cle MapTiler pour le fond de carte, ou Entree pour s'en passer.
set "CLE="
set /p "CLE=Cle : "
>.env echo VITE_MAPTILER_KEY=%CLE%
if exist dist rmdir /s /q dist
:installe
if exist node_modules\.installe goto construit
echo Premiere utilisation : installation, internet necessaire...
call npm ci --no-audit --no-fund
if errorlevel 1 goto erreur
echo ok>node_modules\.installe
:construit
echo Preparation du site...
call npm run build
if errorlevel 1 goto erreur
echo.
echo Demo ouverte sur http://localhost:4173 - laissez cette fenetre ouverte. Ctrl+C pour arreter.
call npm run preview -- --host localhost --port 4173 --strictPort --open
if errorlevel 1 goto erreur
goto fin
:erreur
echo.
echo ARRET : une etape a echoue. Le message ci-dessus indique la cause.
:fin
pause
