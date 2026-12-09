@echo off
chcp 65001 >nul
setlocal
title VideoTool - установка
if not exist "%~dp0scripts\install-windows.ps1" (
  echo.
  echo   Сначала распакуйте архив: правой кнопкой - "Извлечь все",
  echo   затем запустите install-windows.bat из распакованной папки.
  echo.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-windows.ps1"
if errorlevel 1 (
  echo.
  echo   Установка не завершилась. Сообщение об ошибке - выше.
  echo.
  pause
  exit /b 1
)
echo.
pause
