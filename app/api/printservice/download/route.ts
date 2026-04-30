import { NextResponse } from "next/server"

// Script Python simplificado - config já vem pronto
const PRINT_SERVICE_PY = `#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PrintService - Servico de Impressao Automatica para PDV
"""
import os
import sys
import json
import time
import tempfile
import subprocess
from pathlib import Path

try:
    import requests
except ImportError:
    subprocess.check_call([sys.executable, "-m", "pip", "install", "requests", "-q"])
    import requests

CONFIG_DIR = Path.home() / ".pdv_print_service"
CONFIG_FILE = CONFIG_DIR / "config.json"

def carregar_config():
    if CONFIG_FILE.exists():
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return None

def salvar_config(config):
    CONFIG_DIR.mkdir(exist_ok=True)
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(config, f, indent=2)

def listar_impressoras():
    impressoras = []
    try:
        if sys.platform == "win32":
            import winreg
            key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\\Microsoft\\Windows NT\\CurrentVersion\\Devices")
            i = 0
            while True:
                try:
                    name, _, _ = winreg.EnumValue(key, i)
                    impressoras.append(name)
                    i += 1
                except:
                    break
    except:
        pass
    return impressoras

def selecionar_impressora(config):
    impressoras = listar_impressoras()
    if not impressoras:
        print("Nenhuma impressora encontrada.")
        return config.get("printer_name", "")
    
    # Se ja tem impressora configurada e ela existe, usa ela
    if config.get("printer_name") and config["printer_name"] in impressoras:
        return config["printer_name"]
    
    # SEMPRE mostra lista para o usuario escolher
    print("\\n" + "=" * 45)
    print("  SELECIONE A IMPRESSORA")
    print("=" * 45)
    print("\\nImpressoras disponiveis:\\n")
    for i, imp in enumerate(impressoras):
        # Marca impressoras termicas com asterisco
        marca = ""
        imp_lower = imp.lower()
        if any(x in imp_lower for x in ["tm-t", "receipt", "termica", "mp-"]):
            marca = " (*TERMICA)"
        print(f"  {i+1}. {imp}{marca}")
    
    print("\\n  (*) = Provavel impressora termica")
    
    while True:
        try:
            escolha = input("\\nDigite o NUMERO da impressora: ").strip()
            if escolha:
                idx = int(escolha) - 1
                if 0 <= idx < len(impressoras):
                    return impressoras[idx]
                print("Numero invalido. Tente novamente.")
            else:
                print("Digite o numero da impressora.")
        except ValueError:
            print("Digite apenas o numero.")
        except:
            break
    
    return impressoras[0] if impressoras else ""

def gerar_qrcode_escpos(url):
    """Gera comandos ESC/POS para imprimir QR Code"""
    # Comando ESC/POS para QR Code (modelo 2)
    # GS ( k pL pH cn fn [parametros]
    dados = url.encode('utf-8')
    tamanho = len(dados) + 3
    pL = tamanho % 256
    pH = tamanho // 256
    
    comandos = bytearray()
    # Seleciona modelo QR Code 2
    comandos += bytes([0x1D, 0x28, 0x6B, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00])
    # Define tamanho do modulo (4 = medio)
    comandos += bytes([0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x43, 0x04])
    # Define nivel de correcao (L=48, M=49, Q=50, H=51)
    comandos += bytes([0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x45, 0x31])
    # Armazena dados
    comandos += bytes([0x1D, 0x28, 0x6B, pL, pH, 0x31, 0x50, 0x30])
    comandos += dados
    # Imprime QR Code
    comandos += bytes([0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x51, 0x30])
    # Centraliza
    return bytes([0x1B, 0x61, 0x01]) + comandos + bytes([0x1B, 0x61, 0x00])

def processar_texto_impressao(texto):
    """Processa o texto e converte tags especiais em comandos ESC/POS"""
    import re
    resultado = bytearray()
    
    # Procura por tags [QRCODE:url]
    partes = re.split(r'\\[QRCODE:([^\\]]+)\\]', texto)
    
    # Se nao encontrou com regex, tenta busca simples
    if len(partes) == 1 and '[QRCODE:' in texto:
        import re as regex
        match = regex.search(r'\\[QRCODE:(.+?)\\]', texto)
        if match:
            url = match.group(1)
            texto_antes = texto[:match.start()]
            texto_depois = texto[match.end():]
            resultado += texto_antes.encode('cp850', errors='replace')
            resultado += gerar_qrcode_escpos(url)
            resultado += texto_depois.encode('cp850', errors='replace')
            return bytes(resultado)
    for i, parte in enumerate(partes):
        if i % 2 == 0:
            # Texto normal
            resultado += parte.encode('cp850', errors='replace')
        else:
            # URL do QR Code
            resultado += gerar_qrcode_escpos(parte)
    
    return bytes(resultado)

# ========== CONFIGURACOES ESC/POS ==========
# Mude para False para desabilitar
HABILITAR_CORTE = True   # Guilhotina
HABILITAR_GAVETA = False  # Abertura de gaveta

def comandos_escpos_finais():
    """Retorna comandos ESC/POS para corte e gaveta"""
    cmds = bytearray()
    if HABILITAR_CORTE:
        # Comando de corte parcial: GS V 66 0
        cmds += bytes([0x1D, 0x56, 0x42, 0x00])
    if HABILITAR_GAVETA:
        # Comando abrir gaveta: ESC p 0 25 250
        cmds += bytes([0x1B, 0x70, 0x00, 0x19, 0xFA])
    return bytes(cmds)

def imprimir(texto, impressora):
    # Tenta usar win32print (metodo direto RAW)
    try:
        import win32print
        hPrinter = win32print.OpenPrinter(impressora)
        try:
            hJob = win32print.StartDocPrinter(hPrinter, 1, ("Cupom PDV", None, "RAW"))
            try:
                win32print.StartPagePrinter(hPrinter)
                # Processa texto com possivel QR Code
                dados = processar_texto_impressao(texto)
                # Adiciona comandos ESC/POS (corte, gaveta)
                dados += comandos_escpos_finais()
                win32print.WritePrinter(hPrinter, dados)
                win32print.EndPagePrinter(hPrinter)
            finally:
                win32print.EndDocPrinter(hPrinter)
        finally:
            win32print.ClosePrinter(hPrinter)
        return True
    except ImportError:
        print("win32print nao instalado. Execute: pip install pywin32")
    except Exception as e:
        print(f"Erro win32print: {e}")
    
    # Fallback: arquivo temporario + notepad silencioso
    try:
        temp_path = os.path.join(tempfile.gettempdir(), "cupom_pdv.txt")
        with open(temp_path, 'w', encoding='cp850', errors='replace') as f:
            f.write(texto)
        # Imprime via notepad silencioso
        cmd = f'notepad /p "{temp_path}"' if not impressora else f'print /d:"{impressora}" "{temp_path}"'
        os.system(cmd)
        time.sleep(1)
        try:
            os.remove(temp_path)
        except:
            pass
        return True
    except Exception as e:
        print(f"Erro fallback: {e}")
        return False

def buscar_pendentes(url, key, empresa_id):
    headers = {"apikey": key, "Authorization": f"Bearer {key}"}
    try:
        resp = requests.get(
            f"{url}/rest/v1/fila_impressao?empresa_id=eq.{empresa_id}&status=eq.pendente&order=created_at&limit=10",
            headers=headers, timeout=10
        )
        if resp.status_code == 200:
            return resp.json()
    except:
        pass
    return []

def marcar_status(url, key, cupom_id, status, erro=None):
    headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json", "Prefer": "return=minimal"}
    data = {"status": status}
    if erro:
        data["erro"] = erro
    try:
        requests.patch(f"{url}/rest/v1/fila_impressao?id=eq.{cupom_id}", headers=headers, json=data, timeout=10)
    except:
        pass

def main():
    print("=" * 45)
    print("  PRINTSERVICE PDV - Impressao Automatica")
    print("=" * 45)
    
    config = carregar_config()
    if not config:
        print("\\n[ERRO] Arquivo de configuracao nao encontrado!")
        print("Execute o instalador novamente.")
        input("\\nPressione Enter para sair...")
        return
    
    # Valida config
    if not config.get("supabase_url") or not config.get("supabase_key") or not config.get("empresa_id"):
        print("\\n[ERRO] Configuracao incompleta!")
        input("\\nPressione Enter para sair...")
        return
    
    # Seleciona/confirma impressora
    if not config.get("printer_name"):
        config["printer_name"] = selecionar_impressora(config)
        salvar_config(config)
    
    print(f"\\nImpressora: {config.get('printer_name', 'Padrao do sistema')}")
    print(f"Verificando fila a cada 3 segundos...")
    print("\\nPressione Ctrl+C para sair\\n")
    
    url = config["supabase_url"]
    key = config["supabase_key"]
    empresa_id = config["empresa_id"]
    
    while True:
        try:
            cupons = buscar_pendentes(url, key, empresa_id)
            for cupom in cupons:
                print(f"Imprimindo cupom #{cupom.get('id','?')[:8]}...")
                texto = cupom.get("conteudo_texto") or cupom.get("conteudo") or ""
                if imprimir(texto, config.get("printer_name")):
                    marcar_status(url, key, cupom["id"], "impresso")
                    print("  [OK]")
                else:
                    marcar_status(url, key, cupom["id"], "erro", "Falha")
                    print("  [ERRO]")
            time.sleep(3)
        except KeyboardInterrupt:
            print("\\nEncerrando...")
            break
        except Exception as e:
            print(f"Erro: {e}")
            time.sleep(5)

if __name__ == "__main__":
    main()
`

// Instalador que funciona apenas com cliques
function gerarInstaladorBat(supabaseUrl: string, supabaseKey: string, empresaId: string) {
  return `@echo off
chcp 65001 >nul
title PrintService PDV - Instalador

echo.
echo ========================================
echo   PRINTSERVICE PDV - INSTALADOR
echo ========================================
echo.

REM Encontrar Python automaticamente
set "PYTHON="
where python >nul 2>&1 && set "PYTHON=python"
if "%PYTHON%"=="" where python3 >nul 2>&1 && set "PYTHON=python3"
if "%PYTHON%"=="" if exist "C:\\Python312\\python.exe" set "PYTHON=C:\\Python312\\python.exe"
if "%PYTHON%"=="" if exist "C:\\Python311\\python.exe" set "PYTHON=C:\\Python311\\python.exe"
if "%PYTHON%"=="" if exist "C:\\Python310\\python.exe" set "PYTHON=C:\\Python310\\python.exe"
if "%PYTHON%"=="" if exist "%LOCALAPPDATA%\\Programs\\Python\\Python312\\python.exe" set "PYTHON=%LOCALAPPDATA%\\Programs\\Python\\Python312\\python.exe"
if "%PYTHON%"=="" if exist "%LOCALAPPDATA%\\Programs\\Python\\Python311\\python.exe" set "PYTHON=%LOCALAPPDATA%\\Programs\\Python\\Python311\\python.exe"
if "%PYTHON%"=="" for /f "delims=" %%i in ('where python 2^>nul') do set "PYTHON=%%i"

if "%PYTHON%"=="" (
    echo [ERRO] Python nao encontrado!
    echo.
    echo Baixe e instale o Python:
    echo https://www.python.org/downloads/
    echo.
    echo IMPORTANTE: Marque a opcao "Add Python to PATH"
    echo.
    pause
    exit /b 1
)

echo [OK] Python encontrado: %PYTHON%
echo.
echo Instalando dependencias...
"%PYTHON%" -m pip install requests pywin32 -q
echo [OK] Dependencias instaladas!
echo.

REM Criar pasta de configuracao
set "CONFIG_DIR=%USERPROFILE%\\.pdv_print_service"
if not exist "%CONFIG_DIR%" mkdir "%CONFIG_DIR%"

REM Criar arquivo de configuracao com dados do sistema
echo Configurando PrintService...
>"%CONFIG_DIR%\\config.json" (
echo {
echo   "supabase_url": "${supabaseUrl}",
echo   "supabase_key": "${supabaseKey}",
echo   "empresa_id": "${empresaId}",
echo   "printer_name": "",
echo   "check_interval": 3
echo }
)
echo [OK] Configuracao criada!
echo.

REM Copiar script Python
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

REM Renomear arquivo se necessario
if exist "print_service.py.txt" ren "print_service.py.txt" "print_service.py" >nul 2>&1
if exist "print_service (1).py" ren "print_service (1).py" "print_service.py" >nul 2>&1
for %%f in (print_service*.py*) do if not "%%f"=="print_service.py" ren "%%f" "print_service.py" >nul 2>&1

if exist "print_service.py" (
    copy /Y "print_service.py" "%CONFIG_DIR%\\" >nul
    echo [OK] Script copiado!
) else (
    echo [ERRO] Arquivo print_service.py nao encontrado na pasta!
    echo Pasta atual: %SCRIPT_DIR%
    echo.
    echo Certifique-se de baixar AMBOS os arquivos:
    echo   1. instalar.bat
    echo   2. print_service.py
    echo.
    echo Coloque os dois na MESMA PASTA e execute novamente.
    echo.
    pause
    exit /b 1
)
echo.

REM Criar atalho na area de trabalho
echo Criando atalho na area de trabalho...
set "DESKTOP=%USERPROFILE%\\Desktop"
(
echo @echo off
echo title PrintService PDV
echo cd /d "%CONFIG_DIR%"
echo "%PYTHON%" print_service.py
echo pause
) > "%DESKTOP%\\PrintService PDV.bat"
echo [OK] Atalho criado!
echo.

echo ========================================
echo   INSTALACAO CONCLUIDA!
echo ========================================
echo.
echo Um atalho "PrintService PDV" foi criado na sua
echo area de trabalho.
echo.
echo Na primeira execucao, o sistema vai detectar sua
echo impressora termica automaticamente.
echo.
echo ========================================
echo.

set /p INICIAR="Deseja iniciar o PrintService agora? (S/N): "
if /i "%INICIAR%"=="S" (
    echo.
    echo Iniciando PrintService...
    "%PYTHON%" "%CONFIG_DIR%\\print_service.py"
)

pause
`
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const file = searchParams.get("file") || "python"
  // ID da Lojas Caraibeiras como padrão
  const empresaId = searchParams.get("empresa_id") || "77dcc711-f18b-49e6-a0f8-cd6a4b7875b3"
  
  // Dados do Supabase (fixos do projeto)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://pwksgdjjkryqryqrvyja.supabase.co"
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3a3NnZGpqa3J5cXJ5cXJ2eWphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzgxNTI4NTMsImV4cCI6MjA1MzcyODg1M30.VHK0dXHAVpDM4BgPiG1LTkZwBlxvu8EPFaUT2cxFXxI"
  
  if (file === "python") {
    return new NextResponse(PRINT_SERVICE_PY, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": "attachment; filename=print_service.py",
      },
    })
  }
  
  if (file === "installer") {
    const installerContent = gerarInstaladorBat(supabaseUrl, supabaseKey, empresaId)
    return new NextResponse(installerContent, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="instalar.bat"',
      },
    })
  }
  
  return NextResponse.json({ error: "Arquivo invalido" }, { status: 400 })
}
