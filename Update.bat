@echo off
chcp 65001 >nul
title VideoTool: обновление
cd /d "%~dp0"
set "NODE=node"
if exist "node\node.exe" set "NODE=%~dp0node\node.exe"
rem One line on purpose: cmd reads a .bat as it runs, and this file is replaced by the update.
( "%NODE%" src\update.js %* & pause & exit /b )
