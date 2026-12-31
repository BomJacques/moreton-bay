@echo off
rem Opens the boat editor to an iPad on the same Wi-Fi, and in the browser here. Leave this window open while you work.
cd /d "%~dp0"
call npx vite --mode ipad --host --open /editor.html
if errorlevel 1 echo. & echo The editor could not start. If another Boat editor window is open, close it and try again.
pause
