/**
 * IMPRESSAO SILENCIOSA VIA FILE SYSTEM ACCESS API
 * ================================================
 * 
 * Este modulo permite salvar arquivos de cupom diretamente em uma pasta local
 * SEM abrir dialogo de impressao ou download. Funciona assim:
 * 
 * 1. Usuario seleciona uma pasta UMA VEZ (ex: C:\Cupons)
 * 2. A permissao fica salva no navegador (IndexedDB)
 * 3. Nas proximas vezes, os cupons sao salvos automaticamente na pasta
 * 4. Um programa local (PrintService) monitora a pasta e imprime os arquivos
 * 
 * REQUISITOS:
 * - Navegador: Chrome 86+ ou Edge 86+ (Firefox NAO suporta)
 * - HTTPS ou localhost (por seguranca do navegador)
 * - PrintService rodando na maquina para imprimir os arquivos
 * 
 * COMO USAR:
 * 1. Na primeira vez, chame selecionarPastaImpressao() - abre dialogo para selecionar pasta
 * 2. Depois, chame salvarArquivoNaPasta("cupom_001.txt", conteudo) - salva silenciosamente
 * 3. O PrintService detecta o arquivo e envia para a impressora
 */

// Nome da chave no IndexedDB para armazenar a permissao da pasta
const DB_NAME = "pdv_filesystem_db"
const STORE_NAME = "directory_handles"
const HANDLE_KEY = "pasta_impressao"

// ===== INDEXEDDB PARA PERSISTIR A PERMISSAO =====

async function abrirBancoDados(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
    
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
  })
}

async function salvarHandleNoBanco(handle: FileSystemDirectoryHandle): Promise<void> {
  const db = await abrirBancoDados()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite")
    const store = transaction.objectStore(STORE_NAME)
    const request = store.put(handle, HANDLE_KEY)
    
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve()
  })
}

async function carregarHandleDoBanco(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const db = await abrirBancoDados()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly")
      const store = transaction.objectStore(STORE_NAME)
      const request = store.get(HANDLE_KEY)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result || null)
    })
  } catch {
    return null
  }
}

async function removerHandleDoBanco(): Promise<void> {
  try {
    const db = await abrirBancoDados()
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite")
      const store = transaction.objectStore(STORE_NAME)
      const request = store.delete(HANDLE_KEY)
      
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve()
    })
  } catch {
    // Ignorar erros ao remover
  }
}

// ===== VERIFICAR SUPORTE =====

export function suportaFileSystemAccess(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window
}

// ===== SELECIONAR PASTA (PRIMEIRA VEZ) =====

/**
 * Abre dialogo para usuario selecionar a pasta de impressao.
 * Deve ser chamado em resposta a um clique do usuario (exigencia do navegador).
 * A permissao fica salva para uso posterior.
 */
export async function selecionarPastaImpressao(): Promise<{ sucesso: boolean; nomePasta: string; erro?: string }> {
  if (!suportaFileSystemAccess()) {
    return {
      sucesso: false,
      nomePasta: "",
      erro: "Seu navegador nao suporta File System Access API. Use Chrome ou Edge versao 86 ou superior."
    }
  }
  
  try {
    // Abre dialogo para selecionar pasta
    const dirHandle = await (window as any).showDirectoryPicker({
      mode: "readwrite",
      startIn: "documents"
    })
    
    // Salva a referencia no IndexedDB
    await salvarHandleNoBanco(dirHandle)
    
    // Salva o nome da pasta no localStorage para exibicao
    localStorage.setItem("pdv_pasta_impressao_nome", dirHandle.name)
    
    return {
      sucesso: true,
      nomePasta: dirHandle.name
    }
  } catch (error: any) {
    if (error.name === "AbortError") {
      return {
        sucesso: false,
        nomePasta: "",
        erro: "Selecao cancelada pelo usuario"
      }
    }
    return {
      sucesso: false,
      nomePasta: "",
      erro: error.message || "Erro ao selecionar pasta"
    }
  }
}

// ===== VERIFICAR PERMISSAO =====

/**
 * Verifica se a pasta de impressao esta configurada e acessivel.
 * Retorna o nome da pasta se estiver OK, ou null se precisar reconfigurar.
 */
export async function verificarPastaConfigurada(): Promise<{ 
  configurada: boolean
  nomePasta: string
  precisaPermissao: boolean 
}> {
  const nomeSalvo = localStorage.getItem("pdv_pasta_impressao_nome")
  
  if (!nomeSalvo) {
    return { configurada: false, nomePasta: "", precisaPermissao: false }
  }
  
  try {
    const handle = await carregarHandleDoBanco()
    if (!handle) {
      return { configurada: false, nomePasta: nomeSalvo, precisaPermissao: false }
    }
    
    // Verificar se ainda temos permissao
    const permissao = await (handle as any).queryPermission({ mode: "readwrite" })
    
    if (permissao === "granted") {
      return { configurada: true, nomePasta: handle.name, precisaPermissao: false }
    } else {
      return { configurada: true, nomePasta: handle.name, precisaPermissao: true }
    }
  } catch {
    return { configurada: false, nomePasta: nomeSalvo, precisaPermissao: false }
  }
}

// ===== SOLICITAR PERMISSAO NOVAMENTE =====

/**
 * Solicita permissao novamente para a pasta ja configurada.
 * Necessario quando o navegador "esquece" a permissao (ex: apos reiniciar).
 * Deve ser chamado em resposta a um clique do usuario.
 */
export async function solicitarPermissaoNovamente(): Promise<boolean> {
  try {
    const handle = await carregarHandleDoBanco()
    if (!handle) return false
    
    const permissao = await (handle as any).requestPermission({ mode: "readwrite" })
    return permissao === "granted"
  } catch {
    return false
  }
}

// ===== SALVAR ARQUIVO NA PASTA (SILENCIOSO) =====

/**
 * Salva um arquivo de cupom na pasta configurada.
 * NAO abre nenhum dialogo - totalmente silencioso!
 * 
 * @param nomeArquivo Nome do arquivo (ex: "cupom_001.txt" ou "cupom_001.esc")
 * @param conteudo Conteudo do arquivo (texto ou bytes ESC/POS)
 */
export async function salvarArquivoNaPasta(
  nomeArquivo: string, 
  conteudo: string | Uint8Array
): Promise<{ sucesso: boolean; erro?: string }> {
  try {
    const handle = await carregarHandleDoBanco()
    if (!handle) {
      return { sucesso: false, erro: "Pasta de impressao nao configurada. Va em Configuracoes > Impressao para selecionar a pasta." }
    }
    
    // Verificar permissao
    const permissao = await (handle as any).queryPermission({ mode: "readwrite" })
    if (permissao !== "granted") {
      // Tentar solicitar permissao automaticamente (pode falhar se nao for clique do usuario)
      const novaPermissao = await (handle as any).requestPermission({ mode: "readwrite" })
      if (novaPermissao !== "granted") {
        return { 
          sucesso: false, 
          erro: "Permissao negada. Clique em 'Reconectar Pasta' nas configuracoes de impressao." 
        }
      }
    }
    
    // Criar arquivo na pasta
    const fileHandle = await handle.getFileHandle(nomeArquivo, { create: true })
    const writable = await (fileHandle as any).createWritable()
    
    // Escrever conteudo
    if (typeof conteudo === "string") {
      await writable.write(conteudo)
    } else {
      await writable.write(conteudo)
    }
    
    // Fechar e liberar o arquivo para que o executavel possa acessar/deletar
    await writable.close()
    
    // Pequeno delay para garantir que o SO libere o arquivo completamente
    await new Promise(resolve => setTimeout(resolve, 100))
    
    return { sucesso: true }
  } catch (error: any) {
    console.error("[FilesystemPrinter] Erro ao salvar arquivo:", error)
    return { sucesso: false, erro: error.message || "Erro ao salvar arquivo na pasta" }
  }
}

// ===== REMOVER CONFIGURACAO =====

export async function removerConfiguracao(): Promise<void> {
  await removerHandleDoBanco()
  localStorage.removeItem("pdv_pasta_impressao_nome")
}

// ===== GERAR NOME DE ARQUIVO UNICO =====

export function gerarNomeArquivoCupom(numeroCupom: number | string, tipo: "txt" | "esc" | "xml" = "txt"): string {
  const timestamp = Date.now()
  const numero = String(numeroCupom).padStart(10, "0")
  return `cupom_${numero}_${timestamp}.${tipo}`
}

// ===== FUNCAO PRINCIPAL: IMPRIMIR CUPOM VIA PASTA =====

/**
 * Salva o cupom na pasta de impressao para o PrintService processar.
 * Esta e a funcao principal a ser usada no PDV.
 */
export async function imprimirCupomViaPasta(
  numeroCupom: number | string,
  conteudo: string | Uint8Array,
  extensao: "txt" | "esc" | "xml" = "txt"
): Promise<{ sucesso: boolean; nomeArquivo?: string; erro?: string }> {
  const nomeArquivo = gerarNomeArquivoCupom(numeroCupom, extensao)
  const resultado = await salvarArquivoNaPasta(nomeArquivo, conteudo)
  
  if (resultado.sucesso) {
    return { sucesso: true, nomeArquivo }
  } else {
    return { sucesso: false, erro: resultado.erro }
  }
}
