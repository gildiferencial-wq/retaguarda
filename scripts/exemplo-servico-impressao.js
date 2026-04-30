/**
 * EXEMPLO DE SERVICO DE IMPRESSAO LOCAL
 * 
 * Este script mostra como seu servico de impressao pode:
 * 1. Buscar XMLs pendentes da API
 * 2. Salvar em uma pasta local
 * 3. Marcar como processado apos salvar
 * 
 * Execute com: node exemplo-servico-impressao.js
 * 
 * Configure as variaveis abaixo:
 */

const CONFIG = {
  // URL base da sua aplicacao
  API_URL: "https://v0-supermarket-pos-system-snowy.vercel.app",
  
  // ID da sua empresa (obtenha do sistema)
  EMPRESA_ID: "SUA_EMPRESA_ID_AQUI",
  
  // Pasta onde os XMLs serao salvos
  PASTA_DESTINO: "C:\\Cupons", // Windows
  // PASTA_DESTINO: "/home/usuario/cupons", // Linux/Mac
  
  // Intervalo de verificacao em milissegundos (5 segundos)
  INTERVALO: 5000
}

const fs = require('fs')
const path = require('path')

// Criar pasta se nao existir
if (!fs.existsSync(CONFIG.PASTA_DESTINO)) {
  fs.mkdirSync(CONFIG.PASTA_DESTINO, { recursive: true })
  console.log(`Pasta criada: ${CONFIG.PASTA_DESTINO}`)
}

async function buscarXmlsPendentes() {
  try {
    const url = `${CONFIG.API_URL}/api/cupom-xml?empresa_id=${CONFIG.EMPRESA_ID}`
    const response = await fetch(url)
    
    if (!response.ok) {
      console.error("Erro ao buscar XMLs:", response.statusText)
      return []
    }
    
    const data = await response.json()
    return data.xmls || []
    
  } catch (error) {
    console.error("Erro ao conectar com API:", error.message)
    return []
  }
}

async function marcarComoProcessado(id) {
  try {
    const url = `${CONFIG.API_URL}/api/cupom-xml`
    const response = await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id })
    })
    
    return response.ok
    
  } catch (error) {
    console.error("Erro ao marcar como processado:", error.message)
    return false
  }
}

async function processarXmls() {
  console.log(`[${new Date().toLocaleTimeString()}] Verificando XMLs pendentes...`)
  
  const xmls = await buscarXmlsPendentes()
  
  if (xmls.length === 0) {
    console.log("Nenhum XML pendente.")
    return
  }
  
  console.log(`Encontrados ${xmls.length} XML(s) pendente(s).`)
  
  for (const xml of xmls) {
    try {
      // Nome do arquivo
      const nomeArquivo = xml.nome_arquivo || `cupom_${xml.cupom_numero}_${Date.now()}.xml`
      const caminhoCompleto = path.join(CONFIG.PASTA_DESTINO, nomeArquivo)
      
      // Salvar arquivo na pasta
      fs.writeFileSync(caminhoCompleto, xml.conteudo_xml, 'utf8')
      console.log(`XML salvo: ${caminhoCompleto}`)
      
      // Marcar como processado na API
      const sucesso = await marcarComoProcessado(xml.id)
      if (sucesso) {
        console.log(`XML ${xml.id} marcado como processado.`)
      }
      
    } catch (error) {
      console.error(`Erro ao processar XML ${xml.id}:`, error.message)
    }
  }
}

// Executar verificacao periodica
console.log("=================================")
console.log("SERVICO DE IMPRESSAO XML INICIADO")
console.log("=================================")
console.log(`API: ${CONFIG.API_URL}`)
console.log(`Empresa: ${CONFIG.EMPRESA_ID}`)
console.log(`Pasta: ${CONFIG.PASTA_DESTINO}`)
console.log(`Intervalo: ${CONFIG.INTERVALO / 1000} segundos`)
console.log("=================================")
console.log("Pressione Ctrl+C para parar.")
console.log("")

// Executar imediatamente e depois a cada intervalo
processarXmls()
setInterval(processarXmls, CONFIG.INTERVALO)
