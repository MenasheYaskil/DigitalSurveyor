@echo off
setlocal
title Digital Surveyor Launcher

echo ==================================================
echo    ROCKET LAUNCHER: Digital Surveyor AI 🚀
echo ==================================================

:: 0. Kill Zombie Processes (Clean Start)
echo [0/3] Killing stale processes...
taskkill /F /IM python.exe >nul 2>&1
taskkill /F /IM node.exe >nul 2>&1

:: 1. Detect Local IP
for /f "tokens=4" %%a in ('route print ^| findstr 0.0.0.0 ^| findstr /v "127.0.0.1"') do set LOCAL_IP=%%a

echo [INFO] Detected System IP: %LOCAL_IP%
echo.

:: 2. Start Backend
echo [1/2] Starting Backend Server...
cd server

:: Auto-heal: Create venv if missing
if not exist .venv (
    echo [INFO] Virtual environment not found. Creating...
    python -m venv .venv
    echo [INFO] Installing dependencies...
    call .venv\Scripts\activate
    pip install -r requirements.txt
) else (
    call .venv\Scripts\activate
)

:: Launch Backend
echo [INFO] Launching Python Server...
start "DigitalSurveyor-Backend" cmd /k "py main.py"
cd ..

:: 3. Start Frontend
echo [2/2] Starting Frontend Client...
cd client
start "DigitalSurveyor-Frontend" cmd /k "npm run dev -- --host 0.0.0.0"
cd ..

echo.
echo ==================================================
echo    SYSTEM IS RUNNING!
echo ==================================================
echo.
echo 1. Swagger (API Docs):   http://localhost:8000/docs
echo 2. Mobile Link (HTTPS):  https://%LOCAL_IP%:3000/wizard?t=[YOUR_TOKEN]
echo.
echo [NOTE] If mobile upload fails, check "DigitalSurveyor-Backend" window for logs.
echo.
pause