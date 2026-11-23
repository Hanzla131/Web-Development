@echo off
cd /d "%~dp0"
title Hanzla's AI
if not exist ".venv\Scripts\python.exe" (
    echo Virtual environment not found. Run setup_windows.bat first.
    pause
    exit /b 1
)
".venv\Scripts\python.exe" -m jarvis.web
if errorlevel 1 pause
