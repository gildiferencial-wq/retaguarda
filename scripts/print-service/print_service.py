#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
PrintService - Servico de Impressao para PDV
Lojas Caraibeiras

Este servico roda em segundo plano e monitora o banco de dados
buscando cupons pendentes de impressao. Quando encontra, imprime
automaticamente na impressora configurada.

Autor: Sistema PDV Caraibeiras
"""

import os
import sys
import json
import time
import tempfile
import threading
import webbrowser
from datetime import datetime
from pathlib import Path

# Bibliotecas externas (instalar via pip)
try:
    import win32print
    import win32ui
    from PIL import Image, ImageDraw, ImageFont, ImageWin
except ImportError:
    print("Instalando dependencias...")
    os.system("pip install pywin32 pillow")
    import win32print
    import win32ui
    from PIL import Image, ImageDraw, ImageFont, ImageWin

try:
    from supabase import create_client, Client
except ImportError:
    os.system("pip install supabase")
    from supabase import create_client, Client

try:
    import pystray
    from pystray import MenuItem as item
except ImportError:
    os.system("pip install pystray")
    import pystray
    from pystray import MenuItem as item

# Configuracoes
CONFIG_FILE = Path.home() / ".pdv_print_service" / "config.json"
LOG_FILE = Path.home() / ".pdv_print_service" / "log.txt"

class PrintService:
    def __init__(self):
        self.running = False
        self.config = self.load_config()
        self.supabase: Client = None
        self.icon = None
        self.last_check = None
        self.print_count = 0
        self.error_count = 0
        
    def load_config(self):
        """Carrega configuracoes do arquivo"""
        default_config = {
            "supabase_url": "",
            "supabase_key": "",
            "empresa_id": "",
            "printer_name": "",
            "check_interval": 3,  # segundos
            "auto_start": True,
            "paper_width": 58,  # mm (58 ou 80)
        }
        
        if CONFIG_FILE.exists():
            try:
                with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                    saved = json.load(f)
                    default_config.update(saved)
            except:
                pass
                
        return default_config
    
    def save_config(self):
        """Salva configuracoes no arquivo"""
        CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(self.config, f, indent=2)
    
    def log(self, message):
        """Registra log"""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_line = f"[{timestamp}] {message}"
        print(log_line)
        
        try:
            LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
            with open(LOG_FILE, "a", encoding="utf-8") as f:
                f.write(log_line + "\n")
        except:
            pass
    
    def get_printers(self):
        """Lista impressoras disponiveis no Windows"""
        printers = []
        for p in win32print.EnumPrinters(win32print.PRINTER_ENUM_LOCAL | win32print.PRINTER_ENUM_CONNECTIONS):
            printers.append(p[2])
        return printers
    
    def connect_supabase(self):
        """Conecta ao Supabase"""
        if not self.config["supabase_url"] or not self.config["supabase_key"]:
            self.log("ERRO: Supabase nao configurado")
            return False
            
        try:
            self.supabase = create_client(
                self.config["supabase_url"],
                self.config["supabase_key"]
            )
            self.log("Conectado ao Supabase")
            return True
        except Exception as e:
            self.log(f"ERRO ao conectar Supabase: {e}")
            return False
    
    def check_pending_prints(self):
        """Verifica cupons pendentes de impressao"""
        if not self.supabase:
            return []
            
        try:
            # Buscar cupons pendentes desta empresa
            response = self.supabase.table("fila_impressao") \
                .select("*") \
                .eq("empresa_id", self.config["empresa_id"]) \
                .eq("status", "pendente") \
                .order("created_at") \
                .limit(10) \
                .execute()
            
            return response.data or []
        except Exception as e:
            self.log(f"ERRO ao buscar pendentes: {e}")
            self.error_count += 1
            return []
    
    def mark_as_printed(self, cupom_id):
        """Marca cupom como impresso"""
        try:
            self.supabase.table("fila_impressao") \
                .update({
                    "status": "impresso",
                    "impresso_em": datetime.now().isoformat()
                }) \
                .eq("id", cupom_id) \
                .execute()
        except Exception as e:
            self.log(f"ERRO ao marcar como impresso: {e}")
    
    def mark_as_error(self, cupom_id, error_message):
        """Marca cupom com erro"""
        try:
            self.supabase.table("fila_impressao") \
                .update({
                    "status": "erro",
                    "erro_mensagem": error_message,
                    "tentativas": self.supabase.table("fila_impressao").select("tentativas").eq("id", cupom_id).execute().data[0]["tentativas"] + 1
                }) \
                .eq("id", cupom_id) \
                .execute()
        except:
            pass
    
    def print_text(self, text, printer_name=None):
        """Imprime texto na impressora termica"""
        printer = printer_name or self.config["printer_name"]
        if not printer:
            self.log("ERRO: Nenhuma impressora configurada")
            return False
            
        try:
            # Criar imagem do texto para impressao
            width = 384 if self.config["paper_width"] == 58 else 576  # pixels
            
            # Fonte monospacada para cupom
            try:
                font = ImageFont.truetype("consola.ttf", 16)
                font_bold = ImageFont.truetype("consolab.ttf", 18)
            except:
                font = ImageFont.load_default()
                font_bold = font
            
            # Calcular altura necessaria
            lines = text.split("\n")
            line_height = 20
            height = len(lines) * line_height + 40
            
            # Criar imagem
            img = Image.new("RGB", (width, height), "white")
            draw = ImageDraw.Draw(img)
            
            y = 10
            for line in lines:
                # Verificar se é linha de destaque (entre **) 
                if line.startswith("**") and line.endswith("**"):
                    line = line[2:-2]
                    draw.text((10, y), line, font=font_bold, fill="black")
                else:
                    draw.text((10, y), line, font=font, fill="black")
                y += line_height
            
            # Imprimir via Windows GDI
            hdc = win32ui.CreateDC()
            hdc.CreatePrinterDC(printer)
            
            hdc.StartDoc("Cupom PDV")
            hdc.StartPage()
            
            dib = ImageWin.Dib(img)
            dib.draw(hdc.GetHandleOutput(), (0, 0, width, height))
            
            hdc.EndPage()
            hdc.EndDoc()
            hdc.DeleteDC()
            
            self.log(f"Impresso com sucesso na {printer}")
            self.print_count += 1
            return True
            
        except Exception as e:
            self.log(f"ERRO ao imprimir: {e}")
            self.error_count += 1
            return False
    
    def print_cupom(self, cupom_data):
        """Imprime um cupom da fila"""
        try:
            conteudo = cupom_data.get("conteudo", "")
            tipo = cupom_data.get("tipo", "cupom")
            
            self.log(f"Imprimindo {tipo} #{cupom_data['id'][:8]}...")
            
            if self.print_text(conteudo):
                self.mark_as_printed(cupom_data["id"])
                return True
            else:
                self.mark_as_error(cupom_data["id"], "Falha na impressao")
                return False
                
        except Exception as e:
            self.log(f"ERRO ao processar cupom: {e}")
            self.mark_as_error(cupom_data["id"], str(e))
            return False
    
    def monitor_loop(self):
        """Loop principal de monitoramento"""
        self.log("Iniciando monitoramento...")
        
        while self.running:
            try:
                self.last_check = datetime.now()
                
                # Buscar pendentes
                pendentes = self.check_pending_prints()
                
                if pendentes:
                    self.log(f"Encontrados {len(pendentes)} cupons pendentes")
                    
                    for cupom in pendentes:
                        if not self.running:
                            break
                        self.print_cupom(cupom)
                        time.sleep(0.5)  # Pequena pausa entre impressoes
                
                # Aguardar intervalo
                time.sleep(self.config["check_interval"])
                
            except Exception as e:
                self.log(f"ERRO no loop: {e}")
                time.sleep(5)
    
    def start(self):
        """Inicia o servico"""
        if self.running:
            return
            
        self.log("=== PrintService Iniciado ===")
        
        if not self.connect_supabase():
            self.log("ERRO: Falha ao conectar. Verifique as configuracoes.")
            return
        
        self.running = True
        
        # Iniciar thread de monitoramento
        self.monitor_thread = threading.Thread(target=self.monitor_loop, daemon=True)
        self.monitor_thread.start()
    
    def stop(self):
        """Para o servico"""
        self.log("=== PrintService Parado ===")
        self.running = False
    
    def create_tray_icon(self):
        """Cria icone na bandeja do sistema"""
        # Criar imagem do icone (impressora simples)
        img = Image.new("RGB", (64, 64), "white")
        draw = ImageDraw.Draw(img)
        # Desenhar impressora simplificada
        draw.rectangle([10, 20, 54, 50], fill="gray", outline="black")
        draw.rectangle([15, 10, 49, 25], fill="white", outline="black")
        draw.rectangle([20, 40, 44, 48], fill="white", outline="black")
        # LED verde se rodando
        led_color = "green" if self.running else "red"
        draw.ellipse([48, 35, 52, 39], fill=led_color)
        
        def on_open_config(icon, item):
            self.open_config_window()
        
        def on_test_print(icon, item):
            self.test_print()
        
        def on_view_log(icon, item):
            if LOG_FILE.exists():
                os.startfile(LOG_FILE)
        
        def on_exit(icon, item):
            self.stop()
            icon.stop()
        
        menu = pystray.Menu(
            item("PrintService PDV", None, enabled=False),
            item("---", None),
            item("Configuracoes", on_open_config),
            item("Testar Impressao", on_test_print),
            item("Ver Log", on_view_log),
            item("---", None),
            item("Sair", on_exit)
        )
        
        self.icon = pystray.Icon("PrintService", img, "PrintService PDV", menu)
        return self.icon
    
    def test_print(self):
        """Imprime pagina de teste"""
        test_text = """
========================================
       TESTE DE IMPRESSAO
       PrintService PDV
========================================

Data: {date}
Hora: {time}

Impressora: {printer}
Largura: {width}mm

Se voce esta vendo esta mensagem,
a impressao esta funcionando
corretamente!

========================================
      Lojas Caraibeiras
========================================
""".format(
            date=datetime.now().strftime("%d/%m/%Y"),
            time=datetime.now().strftime("%H:%M:%S"),
            printer=self.config["printer_name"],
            width=self.config["paper_width"]
        )
        
        self.print_text(test_text)
    
    def open_config_window(self):
        """Abre janela de configuracao"""
        # Criar janela de configuracao simples com tkinter
        try:
            import tkinter as tk
            from tkinter import ttk, messagebox
        except ImportError:
            self.log("ERRO: tkinter nao disponivel")
            return
        
        root = tk.Tk()
        root.title("PrintService - Configuracoes")
        root.geometry("500x450")
        root.resizable(False, False)
        
        # Frame principal
        frame = ttk.Frame(root, padding=20)
        frame.pack(fill="both", expand=True)
        
        # Supabase URL
        ttk.Label(frame, text="Supabase URL:").pack(anchor="w")
        url_var = tk.StringVar(value=self.config["supabase_url"])
        ttk.Entry(frame, textvariable=url_var, width=60).pack(fill="x", pady=(0, 10))
        
        # Supabase Key
        ttk.Label(frame, text="Supabase Key (anon):").pack(anchor="w")
        key_var = tk.StringVar(value=self.config["supabase_key"])
        ttk.Entry(frame, textvariable=key_var, width=60, show="*").pack(fill="x", pady=(0, 10))
        
        # Empresa ID
        ttk.Label(frame, text="Empresa ID:").pack(anchor="w")
        empresa_var = tk.StringVar(value=self.config["empresa_id"])
        ttk.Entry(frame, textvariable=empresa_var, width=60).pack(fill="x", pady=(0, 10))
        
        # Impressora
        ttk.Label(frame, text="Impressora:").pack(anchor="w")
        printer_var = tk.StringVar(value=self.config["printer_name"])
        printer_combo = ttk.Combobox(frame, textvariable=printer_var, width=57)
        printer_combo["values"] = self.get_printers()
        printer_combo.pack(fill="x", pady=(0, 10))
        
        # Largura do papel
        ttk.Label(frame, text="Largura do Papel:").pack(anchor="w")
        width_var = tk.StringVar(value=str(self.config["paper_width"]))
        width_frame = ttk.Frame(frame)
        width_frame.pack(fill="x", pady=(0, 10))
        ttk.Radiobutton(width_frame, text="58mm", variable=width_var, value="58").pack(side="left")
        ttk.Radiobutton(width_frame, text="80mm", variable=width_var, value="80").pack(side="left", padx=20)
        
        # Intervalo
        ttk.Label(frame, text="Intervalo de Verificacao (segundos):").pack(anchor="w")
        interval_var = tk.StringVar(value=str(self.config["check_interval"]))
        ttk.Spinbox(frame, textvariable=interval_var, from_=1, to=30, width=10).pack(anchor="w", pady=(0, 10))
        
        # Status
        status_text = f"Status: {'Rodando' if self.running else 'Parado'} | Impressos: {self.print_count} | Erros: {self.error_count}"
        ttk.Label(frame, text=status_text, foreground="green" if self.running else "red").pack(pady=10)
        
        def save():
            self.config["supabase_url"] = url_var.get()
            self.config["supabase_key"] = key_var.get()
            self.config["empresa_id"] = empresa_var.get()
            self.config["printer_name"] = printer_var.get()
            self.config["paper_width"] = int(width_var.get())
            self.config["check_interval"] = int(interval_var.get())
            self.save_config()
            
            # Reconectar se necessario
            if self.running:
                self.connect_supabase()
            
            messagebox.showinfo("Sucesso", "Configuracoes salvas!")
            root.destroy()
        
        def test():
            self.config["printer_name"] = printer_var.get()
            self.config["paper_width"] = int(width_var.get())
            self.test_print()
        
        # Botoes
        btn_frame = ttk.Frame(frame)
        btn_frame.pack(fill="x", pady=20)
        ttk.Button(btn_frame, text="Testar Impressao", command=test).pack(side="left")
        ttk.Button(btn_frame, text="Salvar", command=save).pack(side="right")
        ttk.Button(btn_frame, text="Cancelar", command=root.destroy).pack(side="right", padx=10)
        
        root.mainloop()


def main():
    """Funcao principal"""
    service = PrintService()
    
    # Verificar se é primeira execucao
    if not service.config["supabase_url"]:
        print("===========================================")
        print("  PrintService PDV - Primeira Configuracao")
        print("===========================================")
        print()
        print("Abrindo janela de configuracao...")
        service.open_config_window()
        
        # Recarregar config
        service.config = service.load_config()
        
        if not service.config["supabase_url"]:
            print("Configuracao cancelada. Saindo...")
            return
    
    # Iniciar servico
    service.start()
    
    # Criar e rodar icone na bandeja
    icon = service.create_tray_icon()
    
    print("PrintService rodando na bandeja do sistema...")
    print("Clique com botao direito no icone para opcoes.")
    
    icon.run()


if __name__ == "__main__":
    main()
