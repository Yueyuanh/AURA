@echo off
setlocal
cd /d "%~dp0" || exit /b 1
chcp 65001 >nul
"..\AURA_Motion_Islands\.venv\Scripts\python.exe" -X utf8 -u start_share.py
if errorlevel 1 pause
