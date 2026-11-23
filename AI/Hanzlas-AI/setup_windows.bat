@echo off
setlocal
cd /d "%~dp0"
title Hanzla's AI - setup

set "PY="
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if not defined PY (
    where python >nul 2>nul
    if not errorlevel 1 set "PY=python"
)
if not defined PY (
    echo Python 3.10 or newer was not found.
    echo Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH".
    pause
    exit /b 1
)

if not exist ".venv\Scripts\python.exe" (
    echo Creating virtual environment...
    %PY% -m venv .venv
    if errorlevel 1 goto :fail
)

echo Installing dependencies (free, open source)...
".venv\Scripts\python.exe" -m pip install --upgrade pip
if errorlevel 1 goto :fail

rem Core packages must install. Everything else is tried one by one so one failure never blocks the app.
".venv\Scripts\python.exe" -m pip install sounddevice numpy psutil
if errorlevel 1 goto :fail
".venv\Scripts\python.exe" -m pip install pypdf
if errorlevel 1 echo [warning] pypdf did not install - PDF reading will be unavailable.
".venv\Scripts\python.exe" -m pip install pywebview
if errorlevel 1 echo [warning] pywebview did not install - the app will open in your normal browser instead of its own window.
".venv\Scripts\python.exe" -m pip install mss Pillow
if errorlevel 1 echo [warning] mss/Pillow did not install - Screen Vision will be unavailable.
".venv\Scripts\python.exe" -m pip install faster-whisper
if errorlevel 1 echo [warning] faster-whisper did not install - offline speech recognition will be unavailable.
".venv\Scripts\python.exe" -m pip install kokoro-onnx
if errorlevel 1 echo [warning] kokoro-onnx did not install - the built-in Windows voice will be used.
".venv\Scripts\python.exe" -m pip install openwakeword
if errorlevel 1 echo [warning] openwakeword did not install - wake word will use Whisper phrase spotting.
".venv\Scripts\python.exe" -m pip install playwright
if errorlevel 1 echo [warning] playwright did not install - headless web actions will be unavailable.
".venv\Scripts\python.exe" -m pip install SpeechRecognition
".venv\Scripts\python.exe" -m pip install "audioop-lts>=0.2.1; python_version >= '3.13'"

if not exist ".env" copy ".env.example" ".env" >nul

echo.
echo Setup complete.
echo   download_models.bat - ONE-TIME download of the offline voice models (about 250 MB)
echo   run_web.bat    - open Hanzla's AI in its own desktop window (recommended)
echo   run_browser.bat - same, but in your normal browser
echo   run_voice.bat  - voice mode in this window
echo   run_text.bat   - typed commands in this window
echo   check_mic.bat  - test your microphone and speakers
echo.
echo Make sure Ollama is running and you have a model:  ollama pull llama3.2
echo For Screen Vision also run:                          ollama pull moondream
pause
exit /b 0

:fail
echo.
echo Setup failed. See the messages above.
echo If a package has no wheel for your Python version, install Python 3.12 or 3.13 and run this again.
pause
exit /b 1
