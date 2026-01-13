@echo off
echo ===================================================
echo   TELEGRAM BOT DEPLOYMENT SETUP
echo ===================================================

:: Try to check for Git
git --version >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Git is not working yet!
    echo.
    echo You must RESTART VS CODE (Close and Open again).
    echo After restart, run this file again.
    echo.
    pause
    exit /b
)

:: If Git works, do the magic
echo Git found! Initializing...

git init
git add .
git commit -m "Deployment commit"
git branch -M main
git remote add origin https://github.com/orzievmuxammad4-cpu/telegram-order-bot.git
git push -u origin main

echo.
echo ===================================================
echo SUCCESS! Your code is on GitHub.
echo Now go to Railway.app and click Deploy!
echo ===================================================
pause
