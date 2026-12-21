@echo off
chcp 65001 >nul
title VideoTool
cd /d "%~dp0"

rem Portable Node.js from the Windows bundle if present, otherwise the installed one.
set "NODE=node"
set "NPM=npm"
if exist "node\node.exe" (
  set "NODE=%~dp0node\node.exe"
  set "PATH=%~dp0node;%PATH%"
)

"%NODE%" -v >nul 2>&1
if errorlevel 1 (
  echo Не найден Node.js. Установите LTS-версию с https://nodejs.org и запустите VideoTool.bat снова.
  pause
  exit /b 1
)

if not exist "node_modules\express" (
  echo Устанавливаю зависимости, это один раз...
  call %NPM% install --omit=dev --no-audit --no-fund
  if errorlevel 1 (
    echo Не удалось установить зависимости. Проверьте интернет и запустите снова.
    pause
    exit /b 1
  )
)

if not exist ".env" (
  "%NODE%" src\setup.js
  if errorlevel 1 ( pause & exit /b 1 )
)

echo VideoTool запускается. Не закрывайте это окно, пока работаете в студии.
"%NODE%" src\main.js
pause
