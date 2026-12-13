@echo off
setlocal
if not exist "%~dp0Update-Locate-Extension.ps1" (
  echo Missing Update-Locate-Extension.ps1. Extract both files into the same folder first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Update-Locate-Extension.ps1" %*
set "updateExit=%ERRORLEVEL%"
echo.
pause
exit /b %updateExit%
