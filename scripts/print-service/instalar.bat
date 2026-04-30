@echo off
chcp 65001 >nul
title Instalador PrintService - PDV Caraibeiras

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║         INSTALADOR PRINTSERVICE - PDV CARAIBEIRAS            ║
echo ╠══════════════════════════════════════════════════════════════╣
echo ║  Este instalador vai configurar o servico de impressao       ║
echo ║  automatica para o PDV.                                      ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

REM Verificar se Python esta instalado
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERRO] Python nao encontrado!
    echo.
    echo Por favor, instale o Python primeiro:
    echo 1. Acesse: https://www.python.org/downloads/
    echo 2. Baixe e instale o Python
    echo 3. IMPORTANTE: Marque "Add Python to PATH" durante a instalacao
    echo 4. Execute este instalador novamente
    echo.
    pause
    exit /b 1
)

echo [OK] Python encontrado!
echo.

REM Instalar dependencias
echo Instalando dependencias...
echo.
pip install --upgrade pip >nul 2>&1
pip install python-escpos pillow requests supabase >nul 2>&1

if errorlevel 1 (
    echo [AVISO] Algumas dependencias podem nao ter sido instaladas.
    echo Tentando metodo alternativo...
    python -m pip install python-escpos pillow requests supabase >nul 2>&1
)

echo [OK] Dependencias instaladas!
echo.

REM Criar pasta de configuracao
set CONFIG_DIR=%USERPROFILE%\.pdv_print_service
if not exist "%CONFIG_DIR%" mkdir "%CONFIG_DIR%"

REM Copiar arquivos
echo Copiando arquivos...
copy /Y print_service.py "%CONFIG_DIR%\" >nul 2>&1
echo [OK] Arquivos copiados para %CONFIG_DIR%
echo.

REM Perguntar configuracoes
echo ╔══════════════════════════════════════════════════════════════╗
echo ║                    CONFIGURACAO                              ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

set /p SUPABASE_URL="URL do Supabase (ex: https://xxx.supabase.co): "
set /p SUPABASE_KEY="Chave Anon do Supabase: "
set /p EMPRESA_ID="ID da Empresa: "

REM Listar impressoras
echo.
echo Impressoras disponiveis:
echo.
wmic printer get name 2>nul | findstr /v "Name"
echo.
set /p PRINTER_NAME="Nome da impressora termica (copie exatamente como aparece acima): "

REM Criar arquivo de configuracao
echo {> "%CONFIG_DIR%\config.json"
echo   "supabase_url": "%SUPABASE_URL%",>> "%CONFIG_DIR%\config.json"
echo   "supabase_key": "%SUPABASE_KEY%",>> "%CONFIG_DIR%\config.json"
echo   "empresa_id": "%EMPRESA_ID%",>> "%CONFIG_DIR%\config.json"
echo   "printer_name": "%PRINTER_NAME%",>> "%CONFIG_DIR%\config.json"
echo   "check_interval": 3,>> "%CONFIG_DIR%\config.json"
echo   "paper_width": 80>> "%CONFIG_DIR%\config.json"
echo }>> "%CONFIG_DIR%\config.json"

echo.
echo [OK] Configuracao salva em %CONFIG_DIR%\config.json
echo.

REM Criar atalho na area de trabalho
echo Criando atalho na area de trabalho...
powershell -ExecutionPolicy Bypass -Command ^
  "$desktop = [Environment]::GetFolderPath('Desktop'); ^
   $WshShell = New-Object -ComObject WScript.Shell; ^
   $Shortcut = $WshShell.CreateShortcut($desktop + '\PrintService PDV.lnk'); ^
   $Shortcut.TargetPath = 'pythonw.exe'; ^
   $Shortcut.Arguments = '\"%CONFIG_DIR%\print_service.py\"'; ^
   $Shortcut.WorkingDirectory = '%CONFIG_DIR%'; ^
   $Shortcut.Description = 'PrintService - Impressao Automatica PDV'; ^
   $Shortcut.Save()"

echo [OK] Atalho criado!
echo.

REM Perguntar se quer iniciar com Windows
echo Deseja que o PrintService inicie automaticamente com o Windows?
set /p AUTO_START="(S/N): "
if /i "%AUTO_START%"=="S" (
    echo Configurando inicio automatico...
    powershell -ExecutionPolicy Bypass -Command ^
      "$startup = [Environment]::GetFolderPath('Startup'); ^
       $WshShell = New-Object -ComObject WScript.Shell; ^
       $Shortcut = $WshShell.CreateShortcut($startup + '\PrintService PDV.lnk'); ^
       $Shortcut.TargetPath = 'pythonw.exe'; ^
       $Shortcut.Arguments = '\"%CONFIG_DIR%\print_service.py\"'; ^
       $Shortcut.WorkingDirectory = '%CONFIG_DIR%'; ^
       $Shortcut.WindowStyle = 7; ^
       $Shortcut.Save()"
    echo [OK] PrintService iniciara automaticamente com o Windows!
)

echo.
echo ╔══════════════════════════════════════════════════════════════╗
echo ║              INSTALACAO CONCLUIDA COM SUCESSO!               ║
echo ╠══════════════════════════════════════════════════════════════╣
echo ║                                                              ║
echo ║  Para iniciar o PrintService:                                ║
echo ║  - Clique duas vezes no atalho "PrintService PDV"            ║
echo ║    na area de trabalho                                       ║
echo ║                                                              ║
echo ║  O icone aparecera na bandeja do sistema (ao lado do         ║
echo ║  relogio). Clique com botao direito para ver opcoes.         ║
echo ║                                                              ║
echo ║  No PDV, selecione o modo "PrintService" nas configuracoes.  ║
echo ║                                                              ║
echo ╚══════════════════════════════════════════════════════════════╝
echo.

set /p START_NOW="Deseja iniciar o PrintService agora? (S/N): "
if /i "%START_NOW%"=="S" (
    echo Iniciando PrintService...
    start "" pythonw.exe "%CONFIG_DIR%\print_service.py"
    echo [OK] PrintService iniciado! Verifique o icone na bandeja do sistema.
)

echo.
pause
