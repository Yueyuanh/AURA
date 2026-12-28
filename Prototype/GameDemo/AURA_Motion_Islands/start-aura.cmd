@echo off
setlocal
cd /d "%~dp0" || exit /b 1
set "PY=.venv\Scripts\python.exe"
set "PKG=.venv\Lib\site-packages"
if exist "%PY%" if exist "%PKG%\aiohttp\__init__.py" if exist "%PKG%\serial\__init__.py" if exist "%PKG%\qrcode\__init__.py" goto run
rem Serialize first-time dependency installation. Closing CMD releases the file handle.
set "PREPARING="
set "READY="
set /a attempts=0
:wait
set /a attempts+=1
if %attempts% GTR 180 goto failed
call :prepare 2>nul 9>".aura-setup.lock"
if not defined PREPARING (
  ping -n 2 127.0.0.1 >nul
  goto wait
)
if not defined READY goto failed
:run
"%PY%" -X utf8 bridge.py --desktop %1
if not errorlevel 1 exit /b 0
:failed
echo Failed to start AURA. Check Python dependencies and port 8010.
pause
exit /b 1

:prepare
set "PREPARING=1"
if exist "%PY%" if exist "%PKG%\aiohttp\__init__.py" if exist "%PKG%\serial\__init__.py" if exist "%PKG%\qrcode\__init__.py" goto ready
where uv >nul 2>nul
if errorlevel 1 goto pip
if not exist "%PY%" (
  uv venv .venv 2>&1 || exit /b 1
)
uv pip install --python "%PY%" -r requirements.txt 2>&1 || exit /b 1
goto ready
:pip
if not exist "%PY%" (
  python -m venv .venv 2>&1 || exit /b 1
)
"%PY%" -m pip install -r requirements.txt 2>&1 || exit /b 1
:ready
set "READY=1"
exit /b 0
