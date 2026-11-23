@echo off
title Hanzla Store - Python Flask Backend & Webstore Server
echo ========================================================
echo        Starting HANZLA STORE (Flask Server & SQLite DB)
echo ========================================================
echo.
echo Initializing 1,020+ products, luxury watches, and APIs...
echo Launching storefront at http://127.0.0.1:5000 ...
echo.
start "" http://127.0.0.1:5000
python app.py
pause
