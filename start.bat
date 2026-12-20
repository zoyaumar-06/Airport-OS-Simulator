@echo off
rem Starts AirportOS: the C++ server, the web page, and the browser.
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org and run this again.
  pause
  exit /b 1
)

rem Build the server if it is missing or older than its source code.
powershell -NoProfile -Command "$e=Get-Item core\server.exe -ErrorAction SilentlyContinue; if(-not $e -or (Get-ChildItem core\*.cpp,core\*.h | Where-Object LastWriteTime -gt $e.LastWriteTime)){exit 1}"
if errorlevel 1 (
  echo Building the C++ server, this takes a moment...
  powershell -NoProfile -ExecutionPolicy Bypass -File core\build.ps1
  if errorlevel 1 (
    echo The build failed. Close any running AirportOS server window, and check the MSYS2 path in core\build.ps1.
    pause
    exit /b 1
  )
)

if not exist web\node_modules (
  echo Installing the web packages, first time only...
  pushd web
  call npm install
  popd
)

start "AirportOS server" /D core cmd /k .\server.exe
start "AirportOS web page" /D web cmd /k npm run dev -- --open
