@echo off
setlocal
title VANTYX - Crear instalador
cd /d "%~dp0"
echo ============================================
echo       VANTYX - Generador del instalador
echo ============================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: No se encontro Node.js.
  echo Instala Node.js LTS desde https://nodejs.org/
  echo Despues vuelve a ejecutar este archivo.
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo ERROR: No se encontro npm. Reinstala Node.js LTS.
  pause
  exit /b 1
)
echo [1/3] Instalando dependencias del proyecto...
call npm install
if errorlevel 1 (
  echo ERROR al instalar dependencias.
  pause
  exit /b 1
)
echo.
echo [2/3] Compilando la aplicacion...
call npm run build:win
if errorlevel 1 (
  echo ERROR al compilar la aplicacion.
  pause
  exit /b 1
)
echo.
echo [3/3] Verificando el instalador Windows x64...
if not exist "release\VANTYX-Setup-0.4.1.exe" (
  echo ERROR: No se encontro el instalador esperado en release.
  pause
  exit /b 1
)
echo.
echo ============================================
echo INSTALADOR CREADO. Busca VANTYX-Setup-0.4.1.exe
echo en la carpeta release.
echo ============================================
explorer "%~dp0release"
pause
