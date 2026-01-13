@echo off
setlocal
echo Setting up Git repository...

:: 1. Try to find Git
set "GIT_PATH=git"

:: Check PATH
where git >nul 2>&1
if %errorlevel% equ 0 goto :FOUND

:: Check Common Locations
if exist "C:\Program Files\Git\cmd\git.exe" (
    set "GIT_PATH=C:\Program Files\Git\cmd\git.exe"
    goto :FOUND
)
if exist "C:\Program Files\Git\bin\git.exe" (
    set "GIT_PATH=C:\Program Files\Git\bin\git.exe"
    goto :FOUND
)
if exist "C:\Program Files (x86)\Git\cmd\git.exe" (
    set "GIT_PATH=C:\Program Files (x86)\Git\cmd\git.exe"
    goto :FOUND
)
if exist "%LOCALAPPDATA%\Programs\Git\cmd\git.exe" (
    set "GIT_PATH=%LOCALAPPDATA%\Programs\Git\cmd\git.exe"
    goto :FOUND
)

echo.
echo [ERROR] Git not found! 
echo Please make sure you installed Git and restarted your computer if needed.
pause
exit /b

:FOUND
echo Found Git at: "%GIT_PATH%"

:: 2. Initialize and Commit
echo.
"%GIT_PATH%" init
"%GIT_PATH%" add .
"%GIT_PATH%" commit -m "Initial commit"

:: 3. Setup Remote (using the URL you provided)
echo.
echo Setting remote...
"%GIT_PATH%" branch -M main
"%GIT_PATH%" remote remove origin >nul 2>&1
"%GIT_PATH%" remote add origin https://github.com/orzievmuxammad4-cpu/telegram-order-bot.git

:: 4. Push
echo.
echo Pushing to GitHub...
"%GIT_PATH%" push -u origin main

echo.
echo ============================================
echo DONE! If there were no errors above, your code is on GitHub.
echo Now go to Railway/Render and deploy!
echo ============================================
pause