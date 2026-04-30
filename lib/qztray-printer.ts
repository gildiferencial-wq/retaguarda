/**
 * Modulo QZ Tray para impressao silenciosa em impressoras termicas
 * QZ Tray e um software gratuito que roda localmente e permite impressao direta
 * Site: https://qz.io
 * 
 * Requisitos:
 * 1. Instalar o QZ Tray na maquina: https://qz.io/download/
 * 2. Configurar a impressora no QZ Tray
 * 3. O QZ Tray deve estar rodando quando usar o PDV
 */

// Declaracao global do qz (carregado via CDN)
declare global {
  interface Window {
    qz: any
  }
}

// Status da conexao
let qzConectado = false
let impressoraPadrao: string | null = null

/**
 * Carrega o script do QZ Tray via CDN (se ainda nao carregado)
 */
export async function carregarQzTray(): Promise<boolean> {
  return new Promise((resolve) => {
    // Ja carregado?
    if (typeof window !== "undefined" && window.qz) {
      resolve(true)
      return
    }

    // Criar script tag
    const script = document.createElement("script")
    script.src = "https://cdn.jsdelivr.net/npm/qz-tray@2.2.4/qz-tray.min.js"
    script.async = true
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.head.appendChild(script)
  })
}

/**
 * Conecta ao QZ Tray local
 */
export async function conectarQzTray(): Promise<boolean> {
  try {
    console.log("[v0] QZ Tray: Iniciando conexao...")
    
    const carregou = await carregarQzTray()
    console.log("[v0] QZ Tray: Script carregado?", carregou, "window.qz existe?", !!window.qz)
    
    if (!carregou || !window.qz) {
      console.error("[QZ Tray] Falha ao carregar script")
      return false
    }

    // Ja conectado?
    if (window.qz.websocket.isActive()) {
      console.log("[v0] QZ Tray: Ja estava conectado")
      qzConectado = true
      return true
    }

    // Configurar para ignorar certificados em desenvolvimento (IMPORTANTE!)
    window.qz.security.setCertificatePromise(function(resolve: any) {
      // Para desenvolvimento, aceita qualquer certificado
      resolve()
    })
    
    // Configurar assinatura (vazia para desenvolvimento)
    window.qz.security.setSignatureAlgorithm("SHA512")
    window.qz.security.setSignaturePromise(function(toSign: string) {
      return function(resolve: any) {
        // Para desenvolvimento, retorna assinatura vazia
        resolve()
      }
    })

    console.log("[v0] QZ Tray: Tentando conectar via websocket...")
    
    // Conectar ao QZ Tray
    await window.qz.websocket.connect()
    qzConectado = true
    console.log("[QZ Tray] Conectado com sucesso!")
    return true
  } catch (error: any) {
    console.error("[QZ Tray] Erro ao conectar:", error?.message || error)
    console.error("[QZ Tray] Erro completo:", error)
    qzConectado = false
    return false
  }
}

/**
 * Desconecta do QZ Tray
 */
export async function desconectarQzTray(): Promise<void> {
  try {
    if (window.qz?.websocket?.isActive()) {
      await window.qz.websocket.disconnect()
    }
    qzConectado = false
  } catch (error) {
    console.error("[QZ Tray] Erro ao desconectar:", error)
  }
}

/**
 * Verifica se o QZ Tray esta conectado
 */
export function isQzTrayConectado(): boolean {
  return qzConectado && window.qz?.websocket?.isActive()
}

/**
 * Lista todas as impressoras disponiveis
 */
export async function listarImpressoras(): Promise<string[]> {
  try {
    if (!isQzTrayConectado()) {
      const conectou = await conectarQzTray()
      if (!conectou) return []
    }
    const impressoras = await window.qz.printers.find()
    return Array.isArray(impressoras) ? impressoras : [impressoras]
  } catch (error) {
    console.error("[QZ Tray] Erro ao listar impressoras:", error)
    return []
  }
}

/**
 * Define a impressora padrao para uso
 */
export function setImpressoraPadrao(nome: string): void {
  impressoraPadrao = nome
  if (typeof window !== "undefined") {
    localStorage.setItem("qztray_impressora", nome)
  }
}

/**
 * Obtem a impressora padrao configurada
 */
export function getImpressoraPadrao(): string | null {
  if (impressoraPadrao) return impressoraPadrao
  if (typeof window !== "undefined") {
    return localStorage.getItem("qztray_impressora")
  }
  return null
}

/**
 * Imprime texto puro (cupom nao fiscal)
 */
export async function imprimirTexto(texto: string, nomeImpressora?: string): Promise<boolean> {
  try {
    if (!isQzTrayConectado()) {
      const conectou = await conectarQzTray()
      if (!conectou) {
        throw new Error("QZ Tray nao esta conectado. Verifique se o software esta rodando.")
      }
    }

    const impressora = nomeImpressora || getImpressoraPadrao()
    if (!impressora) {
      throw new Error("Nenhuma impressora configurada")
    }

    const config = window.qz.configs.create(impressora)
    const data = [texto]
    
    await window.qz.print(config, data)
    console.log("[QZ Tray] Impressao enviada com sucesso")
    return true
  } catch (error: any) {
    console.error("[QZ Tray] Erro ao imprimir:", error?.message || error)
    return false
  }
}

/**
 * Imprime comandos ESC/POS (raw bytes) - para impressoras termicas
 */
export async function imprimirEscPos(bytes: number[], nomeImpressora?: string): Promise<boolean> {
  try {
    if (!isQzTrayConectado()) {
      const conectou = await conectarQzTray()
      if (!conectou) {
        throw new Error("QZ Tray nao esta conectado. Verifique se o software esta rodando.")
      }
    }

    const impressora = nomeImpressora || getImpressoraPadrao()
    if (!impressora) {
      throw new Error("Nenhuma impressora configurada")
    }

    // Configurar para modo raw (ESC/POS)
    const config = window.qz.configs.create(impressora, { 
      encoding: 'Cp860',  // Codepage Portugues
    })
    
    // Converter bytes para base64 (formato aceito pelo QZ Tray)
    const uint8Array = new Uint8Array(bytes)
    const base64 = btoa(String.fromCharCode(...uint8Array))
    
    const data = [{
      type: 'raw',
      format: 'base64',
      data: base64
    }]
    
    await window.qz.print(config, data)
    console.log("[QZ Tray] Impressao ESC/POS enviada com sucesso")
    return true
  } catch (error: any) {
    console.error("[QZ Tray] Erro ao imprimir ESC/POS:", error?.message || error)
    return false
  }
}

/**
 * Imprime HTML renderizado (para cupons formatados)
 */
export async function imprimirHtml(html: string, nomeImpressora?: string): Promise<boolean> {
  try {
    if (!isQzTrayConectado()) {
      const conectou = await conectarQzTray()
      if (!conectou) {
        throw new Error("QZ Tray nao esta conectado. Verifique se o software esta rodando.")
      }
    }

    const impressora = nomeImpressora || getImpressoraPadrao()
    if (!impressora) {
      throw new Error("Nenhuma impressora configurada")
    }

    const config = window.qz.configs.create(impressora, {
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
      units: 'mm',
      size: { width: 80 },  // 80mm para impressora termica
      colorType: 'grayscale',
      interpolation: 'nearest-neighbor',
    })
    
    const data = [{
      type: 'html',
      format: 'plain',
      data: html
    }]
    
    await window.qz.print(config, data)
    console.log("[QZ Tray] Impressao HTML enviada com sucesso")
    return true
  } catch (error: any) {
    console.error("[QZ Tray] Erro ao imprimir HTML:", error?.message || error)
    return false
  }
}

/**
 * Testa a impressao com o QZ Tray
 */
export async function testarImpressao(nomeImpressora?: string): Promise<{ sucesso: boolean; mensagem: string }> {
  try {
    if (!isQzTrayConectado()) {
      const conectou = await conectarQzTray()
      if (!conectou) {
        return { 
          sucesso: false, 
          mensagem: "QZ Tray nao esta conectado. Verifique se o software esta instalado e rodando." 
        }
      }
    }

    const impressora = nomeImpressora || getImpressoraPadrao()
    if (!impressora) {
      return { 
        sucesso: false, 
        mensagem: "Nenhuma impressora selecionada" 
      }
    }

    // Texto de teste
    const textoTeste = `
================================
     TESTE DE IMPRESSAO
================================
QZ Tray: Conectado
Impressora: ${impressora}
Data/Hora: ${new Date().toLocaleString('pt-BR')}
--------------------------------
Se voce esta vendo esta mensagem,
a impressao silenciosa esta
funcionando corretamente!
================================



`
    
    const sucesso = await imprimirTexto(textoTeste, impressora)
    
    return {
      sucesso,
      mensagem: sucesso 
        ? "Teste enviado com sucesso!" 
        : "Falha ao enviar teste de impressao"
    }
  } catch (error: any) {
    return {
      sucesso: false,
      mensagem: error?.message || "Erro desconhecido"
    }
  }
}
