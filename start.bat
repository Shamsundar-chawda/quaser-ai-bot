@echo off
title QUASER AI Engine
echo ===================================================
echo           STARTING QUASER AI ENGINE
echo ===================================================
echo.
python run.py
if errorlevel 1 (
    echo.
    echo [ERROR] Python failed to start QUASER AI.
    echo Please make sure Python is installed and run:
    echo pip install -r requirements.txt
    echo.
)
pause
