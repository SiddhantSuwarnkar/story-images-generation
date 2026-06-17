@echo off
echo Validating setup...
call .\venv\Scripts\activate.bat
if errorlevel 1 (
    echo Failed to activate virtual environment. Did you run the setup?
    pause
    exit /b 1
)

echo Starting World-Building Engine Backend...
uvicorn app.main:app --reload
