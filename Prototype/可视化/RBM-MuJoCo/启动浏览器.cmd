@echo off
setlocal
cd /d "%~dp0"
uv run --no-project --python 3.12 --with-requirements requirements.txt python demo.py --view web
pause

