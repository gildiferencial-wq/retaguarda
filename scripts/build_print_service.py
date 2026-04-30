"""
Script para compilar o PrintService em executável
"""
import subprocess
import sys
import os

# Instalar PyInstaller se não tiver
subprocess.run([sys.executable, "-m", "pip", "install", "pyinstaller", "requests", "supabase"], check=True)

# Código do PrintService
PRINT_SERVICE_CODE = '''
import os
import sys
import json
import time
import threading
import subprocess
from pathlib import Path

# Tentar importar bibliotecas necessárias
try:
    import requests
    from supabase import create_client
except ImportError:
    print("Instalando dependencias...")
    subprocess.run([sys.executable, "-m", "pip", "install", "requests", "supabase"], check=True)
    import requests
    from supabase import create_client

CONFIG_DIR = Path.home() / ".pdv_print_service"
CONFIG_FILE = CONFIG_DIR / "config.json"

class PrintService:
    def __init__(self):
        self.config = None
        self.supabase = None
        self.running = False
        self.load_config()
    
    def load_config(self):
        if CONFIG_FILE.exists():
            with open(CONFIG_FILE, "r") as f:
                self.config = json.load(f)
            if self.config.get("supabase_url") and self.config.get("supabase_key"):
                self.supabase = create_client(self.config["supabase_url"], self.config["supabase_key"])
    
    def save_config(self):
        CONFIG_DIR.mkdir(exist_ok=True)
        with open(CONFIG_FILE, "w") as f:
            json.dump(self.config, f, indent=2)
    
    def get_printers(self):
        try:
            if sys.platform == "win32":
                result = subprocess.run(
                    ["wmic", "printer", "get", "name"],
                    capture_output=True, text=True
                )
                printers = [p.strip() for p in result.stdout.split("\\n")[1:] if p.strip()]
                return printers
        except:
            pass
        return []
    
    def print_text(self, text):
        if not self.config or not self.config.get("printer_name"):
            print("Impressora nao configurada")
            return False
        
        try:
            temp_file = CONFIG_DIR / "temp_cupom.txt"
            with open(temp_file, "w", encoding="utf-8") as f:
                f.write(text)
            
            if sys.platform == "win32":
                printer = self.config["printer_name"]
                # Usar notepad para imprimir silenciosamente
                subprocess.run([
                    "cmd", "/c", 
                    f"print /D:\\"{printer}\\" \\"{temp_file}\\""
                ], shell=True, capture_output=True)
            
            temp_file.unlink(missing_ok=True)
            return True
        except Exception as e:
            print(f"Erro ao imprimir: {e}")
            return False
    
    def check_print_queue(self):
        if not self.supabase or not self.config:
            return
        
        try:
            empresa_id = self.config.get("empresa_id")
            if not empresa_id:
                return
            
            # Buscar cupons pendentes
            result = self.supabase.table("fila_impressao").select("*").eq(
                "empresa_id", empresa_id
            ).eq("status", "pendente").order("created_at").limit(10).execute()
            
            for cupom in result.data or []:
                print(f"Imprimindo cupom {cupom['id']}...")
                if self.print_text(cupom["conteudo"]):
                    # Marcar como impresso
                    self.supabase.table("fila_impressao").update({
                        "status": "impresso",
                        "impresso_em": "now()"
                    }).eq("id", cupom["id"]).execute()
                    print(f"Cupom {cupom['id']} impresso!")
                else:
                    # Marcar como erro
                    self.supabase.table("fila_impressao").update({
                        "status": "erro",
                        "tentativas": cupom.get("tentativas", 0) + 1
                    }).eq("id", cupom["id"]).execute()
        except Exception as e:
            print(f"Erro ao verificar fila: {e}")
    
    def run_loop(self):
        self.running = True
        interval = self.config.get("check_interval", 3) if self.config else 3
        print(f"Monitorando fila de impressao a cada {interval} segundos...")
        while self.running:
            self.check_print_queue()
            time.sleep(interval)
    
    def stop(self):
        self.running = False


def show_config_gui(service):
    """Interface grafica simples para configuracao"""
    try:
        import tkinter as tk
        from tkinter import ttk, messagebox
    except ImportError:
        print("tkinter nao disponivel, usando modo texto")
        return show_config_text(service)
    
    root = tk.Tk()
    root.title("PrintService PDV - Configuracao")
    root.geometry("500x400")
    root.resizable(False, False)
    
    # Centralizar
    root.eval("tk::PlaceWindow . center")
    
    # Variaveis
    url_var = tk.StringVar(value=service.config.get("supabase_url", "") if service.config else "")
    key_var = tk.StringVar(value=service.config.get("supabase_key", "") if service.config else "")
    empresa_var = tk.StringVar(value=service.config.get("empresa_id", "") if service.config else "")
    printer_var = tk.StringVar(value=service.config.get("printer_name", "") if service.config else "")
    
    # Frame principal
    frame = ttk.Frame(root, padding=20)
    frame.pack(fill="both", expand=True)
    
    ttk.Label(frame, text="PrintService PDV", font=("Helvetica", 16, "bold")).pack(pady=(0, 20))
    
    # URL Supabase
    ttk.Label(frame, text="URL do Supabase:").pack(anchor="w")
    ttk.Entry(frame, textvariable=url_var, width=60).pack(fill="x", pady=(0, 10))
    
    # Key Supabase
    ttk.Label(frame, text="Chave Anon do Supabase:").pack(anchor="w")
    ttk.Entry(frame, textvariable=key_var, width=60, show="*").pack(fill="x", pady=(0, 10))
    
    # ID Empresa
    ttk.Label(frame, text="ID da Empresa:").pack(anchor="w")
    ttk.Entry(frame, textvariable=empresa_var, width=60).pack(fill="x", pady=(0, 10))
    
    # Impressora
    ttk.Label(frame, text="Impressora:").pack(anchor="w")
    printer_combo = ttk.Combobox(frame, textvariable=printer_var, width=57)
    printer_combo["values"] = service.get_printers()
    printer_combo.pack(fill="x", pady=(0, 10))
    
    def save_and_start():
        service.config = {
            "supabase_url": url_var.get().strip(),
            "supabase_key": key_var.get().strip(),
            "empresa_id": empresa_var.get().strip(),
            "printer_name": printer_var.get().strip(),
            "check_interval": 3
        }
        service.save_config()
        service.load_config()
        
        if not service.supabase:
            messagebox.showerror("Erro", "Nao foi possivel conectar ao Supabase")
            return
        
        root.withdraw()
        messagebox.showinfo("PrintService", "Configuracao salva!\\nO servico esta rodando em segundo plano.")
        
        # Iniciar loop em thread separada
        thread = threading.Thread(target=service.run_loop, daemon=True)
        thread.start()
        
        # Manter janela minimizada
        root.iconify()
    
    ttk.Button(frame, text="Salvar e Iniciar", command=save_and_start).pack(pady=20)
    
    root.protocol("WM_DELETE_WINDOW", lambda: (service.stop(), root.destroy()))
    root.mainloop()


def show_config_text(service):
    """Configuracao via texto"""
    print("\\n=== PrintService PDV - Configuracao ===\\n")
    
    url = input("URL do Supabase: ").strip()
    key = input("Chave Anon do Supabase: ").strip()
    empresa = input("ID da Empresa: ").strip()
    
    printers = service.get_printers()
    print("\\nImpressoras disponiveis:")
    for i, p in enumerate(printers):
        print(f"  {i+1}. {p}")
    
    printer_idx = int(input("\\nNumero da impressora: ")) - 1
    printer = printers[printer_idx] if 0 <= printer_idx < len(printers) else ""
    
    service.config = {
        "supabase_url": url,
        "supabase_key": key,
        "empresa_id": empresa,
        "printer_name": printer,
        "check_interval": 3
    }
    service.save_config()
    service.load_config()
    
    print("\\nConfiguracao salva! Iniciando servico...\\n")
    service.run_loop()


def main():
    print("PrintService PDV v1.0")
    print("=" * 40)
    
    service = PrintService()
    
    if not service.config or not service.config.get("supabase_url"):
        show_config_gui(service)
    else:
        print(f"Configuracao carregada: {service.config.get('printer_name', 'N/A')}")
        service.run_loop()


if __name__ == "__main__":
    main()
'''

# Criar arquivo temporário
temp_file = "temp_print_service.py"
with open(temp_file, "w", encoding="utf-8") as f:
    f.write(PRINT_SERVICE_CODE)

# Compilar com PyInstaller
print("Compilando PrintService.exe...")
subprocess.run([
    sys.executable, "-m", "PyInstaller",
    "--onefile",
    "--windowed",
    "--name", "PrintService_PDV",
    temp_file
], check=True)

print("\n" + "=" * 50)
print("COMPILACAO CONCLUIDA!")
print("=" * 50)
print("O executavel foi criado em: dist/PrintService_PDV.exe")

# Limpar
os.remove(temp_file)
