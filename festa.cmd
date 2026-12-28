@echo off
rem Duplo clique para comecar a festa.
cd /d "%~dp0"
title Karaokeivison
if not exist node_modules call npm install --no-audit --no-fund
call npm start
pause
