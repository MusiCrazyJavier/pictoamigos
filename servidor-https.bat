@echo off
rem ===========================================================================
rem  SECCIÓN: SERVIDOR-LOCAL-HTTPS  (servidor-https.bat) — Windows
rem  ---------------------------------------------------------------------------
rem  Arranca el servidor local por HTTPS con un doble clic:
rem      servidor-https.bat
rem      servidor-https.bat --puerto 8443
rem
rem  Por qué HTTPS: los navegadores solo dejan usar el MICRÓFONO en contextos
rem  seguros (https:// o localhost). Si abres la app en http://192.168.x.x
rem  desde el móvil, la práctica de pronunciación está bloqueada; con esto
rem  se activa.
rem
rem  Requiere Python3 (https://python.org — marcar «Add Python to PATH»).
rem  Para el certificado hace falta openssl (viene con Git para Windows) o
rem  la librería:  pip install cryptography
rem ===========================================================================
setlocal
set "CARPETA=%~dp0"

where py >nul 2>nul
if %errorlevel%==0 (
  py -3 "%CARPETA%servidor-https.py" %*
  goto :fin
)

where python >nul 2>nul
if %errorlevel%==0 (
  python "%CARPETA%servidor-https.py" %*
  goto :fin
)

echo.
echo  No encuentro Python3 en este equipo.
echo  Instalalo desde https://python.org  (marca "Add Python to PATH").
echo.
pause

:fin
endlocal
