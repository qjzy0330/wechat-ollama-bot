@echo off
REM Quick launcher for the PowerShell task setup script
REM This file allows double-click execution of the setup script

setlocal enabledelayedexpansion

REM Get the directory where this batch file is located
set SCRIPT_DIR=%~dp0

REM Go up one level to project root (from scripts/ to outputs/)
for %%I in ("%SCRIPT_DIR%.") do set PROJECT_PATH=%%~dpI

REM Check if PowerShell script exists
if not exist "%SCRIPT_DIR%setup-cleanup-task.ps1" (
  echo Error: setup-cleanup-task.ps1 not found
  pause
  exit /b 1
)

REM Run PowerShell with the setup script
echo Setting up Windows Task Scheduler for automated cleanup...
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%setup-cleanup-task.ps1" -ProjectPath "%PROJECT_PATH%"

pause
