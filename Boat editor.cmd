@echo off
rem Opens the boat editor in the browser. Leave this window open while you work.
cd /d "%~dp0"
call npx vite --open /editor.html || start "" http://localhost:5291/editor.html
