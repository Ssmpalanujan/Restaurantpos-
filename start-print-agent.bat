@echo off
setlocal
cd /d "%~dp0"
set "PY=py"
where py >nul 2>nul
if errorlevel 1 (
  set "PY=python"
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python 3 was not found. Install it from python.org, then retry.
    pause
    exit /b 1
  )
)
%PY% -c "import win32print" >nul 2>nul
if errorlevel 1 (
  echo Installing Windows printer support (pywin32)...
  %PY% -m pip install -r requirements.txt
  if errorlevel 1 (
    echo Could not install pywin32. Make sure Python and pip are installed and retry.
    pause
    exit /b 1
  )
)
%PY% print_agent.py
pause
