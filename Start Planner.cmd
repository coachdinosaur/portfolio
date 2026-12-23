@echo off
setlocal
cd /d "%~dp0"
where ollama >nul 2>nul
if errorlevel 1 (
    echo To generate minutes privately, install Ollama from https://ollama.com/download/windows
    echo Then run ollama pull qwen3:4b
) else (
    ollama show qwen3:4b >nul 2>nul
    if errorlevel 1 echo To get the free local model, run ollama pull qwen3:4b
)
python scripts\planner.py
if errorlevel 1 pause
