@echo off
title Organize Yonetim - bu pencereyi kapatma
cd /d "%~dp0"
call npm run preview -- --open --port 4180 --strictPort
pause
