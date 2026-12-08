@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.venv\Scripts\activate.bat" (
  echo Please run setup-windows.bat first.
  pause
  exit /b 1
)
if not exist "frontend\node_modules" (
  echo Frontend dependencies are missing. Please run setup-windows.bat first.
  pause
  exit /b 1
)
start "SmartPark Backend API" cmd /k call "%~dp0backend\run-backend.bat"
timeout /t 2 /nobreak >nul
start "SmartPark Frontend" cmd /k call "%~dp0frontend\run-frontend.bat"
echo.
echo SmartPark is starting.
echo Frontend: http://localhost:5173
echo API docs: http://localhost:8000/docs
