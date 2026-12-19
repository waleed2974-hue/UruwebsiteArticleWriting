@echo off
title Article website
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get version 22 or newer from https://nodejs.org and try again.
  pause
  exit /b 1
)

if not exist "node_modules\next" (
  echo Installing. This takes a few minutes the first time.
  call npm install
  if errorlevel 1 (
    echo The installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)

node scripts\launch.mjs
if errorlevel 1 pause
