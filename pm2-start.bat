@echo off
call "%APPDATA%\npm\pm2.cmd" resurrect
call "%APPDATA%\npm\pm2.cmd" start "%~dp0ecosystem.config.cjs"
