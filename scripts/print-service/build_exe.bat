@echo off
chcp 65001 >nul
echo.
echo ==========================================
echo   PrintService PDV - Gerando Executavel
echo ==========================================
echo.

REM Verificar se Python esta instalado
python --version >nul 2>&1
if errorlevel 1 (
    echo ERRO: Python nao encontrado!
    echo.
    echo Baixe e instale o Python em: https://www.python.org/downloads/
    echo Marque a opcao "Add Python to PATH" durante a instalacao.
    echo.
    pause
    exit /b 1
)

echo Python encontrado!
echo.

REM Instalar dependencias
echo Instalando dependencias...
pip install pywin32 pillow supabase pystray pyinstaller --quiet

echo.
echo Gerando executavel...

REM Gerar executavel com PyInstaller
pyinstaller --onefile --windowed --icon=printer.ico --name="PrintService" --add-data="printer.ico;." print_service.py

echo.
if exist "dist\PrintService.exe" (
    echo ==========================================
    echo   SUCESSO!
    echo ==========================================
    echo.
    echo Executavel criado em: dist\PrintService.exe
    echo.
    echo Para instalar:
    echo 1. Copie PrintService.exe para uma pasta permanente
    echo 2. Execute o PrintService.exe
    echo 3. Configure o Supabase e a impressora
    echo 4. O servico ficara rodando na bandeja do sistema
    echo.
    explorer dist
) else (
    echo ERRO ao gerar executavel!
)

pause
