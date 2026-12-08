@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo SmartPark - First-time Windows setup
echo ========================================
where python >nul 2>nul
if errorlevel 1 (
  echo Python was not found. Install Python 3.10 or newer and enable "Add Python to PATH".
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 18 or newer, then reopen this window.
  pause
  exit /b 1
)
if not exist "backend\.venv" (
  python -m venv backend\.venv
  if errorlevel 1 goto failed
)
call "backend\.venv\Scripts\activate.bat"
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
if errorlevel 1 goto failed
cd frontend
call npm install
if errorlevel 1 goto failed
cd ..
echo.
echo Setup complete. Double-click start-smartpark.bat to run the app.
pause
exit /b 0
:failed
echo.
echo Setup failed. Check the error above and try again.
pause
exit /b 1
