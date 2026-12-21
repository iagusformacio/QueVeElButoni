@echo off
rem JUGAR.bat - serveix el joc en el teu ordinador i l'obri al navegador.
rem
rem Per que fa falta un servidor: el joc usa moduls de JavaScript i el navegador,
rem si l'obris amb doble clic (file://), no els carrega per seguretat. Cal http.
rem
rem   JUGAR.bat         -> porta 8123
rem   JUGAR.bat 9000    -> una altra porta, si la 8123 la tens ocupada
setlocal EnableExtensions
chcp 65001 >nul 2>nul
title Que ve el Butoni!
cd /d "%~dp0"

set "PORTA=8123"
if not "%~1"=="" set "PORTA=%~1"
set "PAGINA=http://127.0.0.1:%PORTA%/joc/index.html"

echo.
echo   QUE VE EL BUTONI!
echo   La Nit de Tots Sants al cau de la Iaia
echo   ---------------------------------------
echo.

if not exist "joc\index.html" (
  echo   [X] No trobe joc\index.html.
  echo       Descomprimix TOT el zip i torna a obrir JUGAR.bat des de la carpeta
  echo       on estan LLEGIR-ME.txt i joc\.
  echo.
  pause
  exit /b 1
)

rem --- 1) Node.js (envia Cache-Control: no-cache i redirigix / -> /joc/index.html) ---
where node >nul 2>nul
if not errorlevel 1 goto :node

rem --- 2) Python: reserva si no hi ha Node.js ---
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY ( where python >nul 2>nul && set "PY=python" )
rem El "python" de la Microsoft Store es un apuntador buit: el comprovem.
if defined PY ( %PY% -c "import http.server" >nul 2>nul || set "PY=" )

if defined PY goto :python
goto :res

:python
echo   Servint el joc amb Python a la porta %PORTA%...
echo   ^(Deixa esta finestra oberta. Tanca-la per a acabar.^)
echo   %PAGINA%
echo.
start "" "%PAGINA%"
%PY% -m http.server %PORTA% --bind 127.0.0.1
goto :final

:node
where node >nul 2>nul
if errorlevel 1 goto :res
echo   Servint el joc amb Node.js a la porta %PORTA%...
echo   ^(Deixa esta finestra oberta. Tanca-la per a acabar.^)
echo   %PAGINA%
echo.
start "" "%PAGINA%"
node servidor.mjs %PORTA%
goto :final

:res
echo   [X] No he trobat ni Python ni Node.js en este ordinador.
echo.
echo       Opcions:
echo         * Instal.la Python des de python.org (marca "Add to PATH")
echo         * O instal.la Node.js des de nodejs.org
echo         * O demana-li a qui t'ho ha passat que t'ho obria
echo.
pause
exit /b 1

:final
echo.
echo   Fins la propera, que ve el Butoni!
echo.
pause
endlocal
