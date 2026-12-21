@echo off
rem Starts the demonstration on this computer: database, API and website.
rem First-time set-up (database creation and sample data) is described in docs\demo-guide.md.
cd /d "%~dp0..\.."
set "PG=C:\Program Files\PostgreSQL\17\bin"
set "DATA=%USERPROFILE%\aquaflow-demo"

"%PG%\pg_isready.exe" -h 127.0.0.1 -p 5440 >nul 2>&1
if errorlevel 1 "%PG%\pg_ctl.exe" -D "%DATA%\pgdata" -o "-p 5440 -c listen_addresses=127.0.0.1" -l "%DATA%\postgres.log" -w start
if errorlevel 1 (echo The database did not start. See %DATA%\postgres.log & pause & exit /b 1)

start "AquaFlow API" cmd /k node --env-file=apps/api/.env apps/api/dist/src/main.js
start "AquaFlow website" cmd /k npm run start -w @aquaflow/web
timeout /t 8 >nul
start "" http://localhost:3200
