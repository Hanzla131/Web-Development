@echo off
cd /d "%~dp0"
title Hanzla's AI - download offline models
if not exist ".venv\Scripts\python.exe" (
    echo Virtual environment not found. Run setup_windows.bat first.
    pause
    exit /b 1
)
echo Downloading Whisper (speech-to-text) and the Kokoro voice. This is a one-time download.
echo Add --wake to also fetch the wake-word models:  download_models.bat --wake
".venv\Scripts\python.exe" -m jarvis.models %*
pause
