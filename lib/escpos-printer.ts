/**
 * Modulo ESC/POS para impressao direta em impressoras termicas 80mm
 * Suporta: Web USB API (impressoras USB) e Web Serial API (serial/COM)
 * Inclui: QR Code nativo, texto formatado, corte de papel, abertura de gaveta
 */

// Constantes ESC/POS
const ESC = 0x1B
const GS = 0x1D
const LF = 0x0A
const CR = 0x0D

// Codificacao de texto para CP860 (Portugues)
// Mapeamento via switch/case em textToBytes (abaixo) para evitar chaves duplicadas

// Converter texto para bytes ESC/POS (CP860)
function textToBytes(text: string): number[] {
  const bytes: number[] = []
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    const code = char.charCodeAt(0)
    if (code < 128) {
      bytes.push(code)
    } else {
      // Mapeamento manual de acentos para CP860
      switch (char) {
        case "\u00E1": bytes.push(0xA0); break // a
        case "\u00E9": bytes.push(0x82); break // e
        case "\u00ED": bytes.push(0xA1); break // i
        case "\u00F3": bytes.push(0xA2); break // o
        case "\u00FA": bytes.push(0xA3); break // u
        case "\u00E3": bytes.push(0x83); break // a tilde
        case "\u00F5": bytes.push(0x93); break // o tilde
        case "\u00E7": bytes.push(0x87); break // c cedilha
        case "\u00C7": bytes.push(0x80); break // C cedilha
        case "\u00E2": bytes.push(0x83); break // a circunflexo
        case "\u00EA": bytes.push(0x88); break // e circunflexo
        case "\u00F4": bytes.push(0x93); break // o circunflexo
        case "\u00E0": bytes.push(0x85); break // a grave
        case "\u00FC": bytes.push(0x81); break // u trema
        case "\u00C1": bytes.push(0xA0); break // A
        case "\u00C9": bytes.push(0x90); break // E
        case "\u00CD": bytes.push(0xD7); break // I
        case "\u00D3": bytes.push(0xE0); break // O
        case "\u00DA": bytes.push(0xE9); break // U
        case "\u00C3": bytes.push(0xB5); break // A tilde
        case "\u00D5": bytes.push(0xE4); break // O tilde
        default: bytes.push(0x3F) // ? para caracteres desconhecidos
      }
    }
  }
  return bytes
}

// Classe principal do printer ESC/POS
export class EscPosPrinter {
  private buffer: number[] = []
  private usbDevice: any = null  // USBDevice (Web USB API)
  private serialPort: any = null  // SerialPort (Web Serial API)
  private connectionType: "usb" | "serial" | null = null

  constructor() {
    this.buffer = []
  }

  // ===== CONEXAO =====

  // Conectar via Web USB API
  async connectUSB(): Promise<boolean> {
    try {
      const usbNavigator = navigator as Navigator & {
        usb?: {
          requestDevice(options: { filters: Array<{ vendorId: number }> }): Promise<any>
        }
      }

      if (!usbNavigator.usb) {
        throw new Error("Web USB API nao disponivel neste navegador. Use a opcao Serial.")
      }

      // Mostrar todos os dispositivos USB (sem filtro restritivo)
      const device = await usbNavigator.usb.requestDevice({
        filters: [
          { vendorId: 0x0416 }, // Winbond (Epson-compatible)
          { vendorId: 0x04B8 }, // Epson
          { vendorId: 0x0519 }, // Star Micronics
          { vendorId: 0x0DD4 }, // Custom
          { vendorId: 0x2730 }, // Citizen
          { vendorId: 0x0FE6 }, // ICS (Daruma, Bematech-compatible)
          { vendorId: 0x20D1 }, // Datecs
          { vendorId: 0x1FC9 }, // NXP (impressoras chinesas genericas)
          { vendorId: 0x0483 }, // STMicroelectronics (generica)
          { vendorId: 0x1A86 }, // QinHeng (CH340 USB-Serial)
          { vendorId: 0x067B }, // Prolific (PL2303 USB-Serial)
          { vendorId: 0x0403 }, // FTDI (USB-Serial)
          { vendorId: 0x28E9 }, // GD32 (genericas chinesas)
          { vendorId: 0x0525 }, // Netchip (Linux USB gadget)
          { vendorId: 0x154F }, // SNBC
        ]
      })

      await device.open()

      // Selecionar configuracao
      if (device.configuration === null) {
        await device.selectConfiguration(1)
      }

      // Percorrer todas as interfaces para encontrar a correta
      const interfaces = device.configuration?.interfaces || []
      let claimed = false
      for (const iface of interfaces) {
        try {
          await device.claimInterface(iface.interfaceNumber)
          claimed = true
          break
        } catch (claimErr) {
          // Interface pode estar em uso pelo driver do sistema
          console.warn("[v0] Interface", iface.interfaceNumber, "em uso, tentando proxima...")
          continue
        }
      }
      
      if (!claimed) {
        await device.close()
        throw new Error(
          "Nao foi possivel acessar a impressora. No Windows, o driver do sistema pode estar bloqueando o acesso USB.\n\n" +
          "Solucao recomendada: Use a opcao 'Impressao Direta - Serial (ESC/POS)' que funciona melhor com impressoras termicas no Windows."
        )
      }

      this.usbDevice = device
      this.connectionType = "usb"
      return true
    } catch (error: any) {
      console.error("[v0] Erro ao conectar USB:", error)
      if (error.name === "NotFoundError") {
        throw new Error("Nenhuma impressora USB selecionada")
      }
      if (error.message?.includes("Access denied") || error.message?.includes("access")) {
        throw new Error(
          "Acesso negado a impressora USB. O driver do Windows esta bloqueando.\n\n" +
          "Use a opcao 'Impressao Direta - Serial (ESC/POS)' nas configuracoes. " +
          "Impressoras termicas USB aparecem como porta COM no Windows e funcionam melhor via Serial."
        )
      }
      throw error
    }
  }

  // Conectar via Web Serial API (COM ports)
  async connectSerial(baudRate = 9600): Promise<boolean> {
    try {
      if (!("serial" in navigator)) {
        throw new Error("Web Serial API nao disponivel neste navegador")
      }

      const port = await (navigator as any).serial.requestPort()
      await port.open({ baudRate })

      this.serialPort = port
      this.connectionType = "serial"
      return true
    } catch (error: any) {
      console.error("[v0] Erro ao conectar Serial:", error)
      if (error.name === "NotFoundError") {
        throw new Error("Nenhuma porta serial selecionada")
      }
      throw error
    }
  }

  // Verificar se esta conectada
  isConnected(): boolean {
    return this.connectionType !== null && (this.usbDevice !== null || this.serialPort !== null)
  }

  // Desconectar
  async disconnect(): Promise<void> {
    try {
      if (this.usbDevice) {
        await this.usbDevice.close()
        this.usbDevice = null
      }
      if (this.serialPort) {
        await this.serialPort.close()
        this.serialPort = null
      }
      this.connectionType = null
    } catch (e) {
      console.error("[v0] Erro ao desconectar:", e)
    }
  }

  // ===== COMANDOS ESC/POS =====

  // Inicializar impressora
  init(): EscPosPrinter {
    this.buffer.push(ESC, 0x40) // ESC @ - Initialize printer
    // Selecionar tabela de caracteres CP860 (portugues)
    this.buffer.push(ESC, 0x74, 3) // ESC t 3 - Selecionar CP860
    return this
  }

  // Adicionar texto
  text(content: string): EscPosPrinter {
    this.buffer.push(...textToBytes(content))
    return this
  }

  // Nova linha
  newLine(count = 1): EscPosPrinter {
    for (let i = 0; i < count; i++) {
      this.buffer.push(LF)
    }
    return this
  }

  // Texto com nova linha
  textLine(content: string): EscPosPrinter {
    this.text(content)
    this.newLine()
    return this
  }

  // Alinhamento: 0=esquerda, 1=centro, 2=direita
  align(alignment: "left" | "center" | "right"): EscPosPrinter {
    const code = alignment === "left" ? 0 : alignment === "center" ? 1 : 2
    this.buffer.push(ESC, 0x61, code) // ESC a n
    return this
  }

  // Negrito ON/OFF
  bold(on = true): EscPosPrinter {
    this.buffer.push(ESC, 0x45, on ? 1 : 0) // ESC E n
    return this
  }

  // Tamanho do texto: 0=normal, 1=largura dupla, 16=altura dupla, 17=duplo
  setTextSize(width: 1 | 2, height: 1 | 2): EscPosPrinter {
    const n = ((width - 1) << 4) | (height - 1)
    this.buffer.push(GS, 0x21, n) // GS ! n
    return this
  }

  // Texto sublinhado ON/OFF
  underline(on = true): EscPosPrinter {
    this.buffer.push(ESC, 0x2D, on ? 1 : 0) // ESC - n
    return this
  }

  // Linha tracejada (separador) para 48 colunas (80mm)
  separator(char = "-"): EscPosPrinter {
    this.textLine(char.repeat(48))
    return this
  }

  // Linha dupla
  doubleSeparator(): EscPosPrinter {
    this.textLine("=".repeat(48))
    return this
  }

  // Texto alinhado esquerda e direita na mesma linha (48 colunas)
  leftRight(left: string, right: string, totalCols = 48): EscPosPrinter {
    const spaces = totalCols - left.length - right.length
    if (spaces > 0) {
      this.textLine(left + " ".repeat(spaces) + right)
    } else {
      this.textLine(left.substring(0, totalCols - right.length - 1) + " " + right)
    }
    return this
  }

  // Texto centralizado com padding
  centerText(content: string, totalCols = 48): EscPosPrinter {
    const padding = Math.max(0, Math.floor((totalCols - content.length) / 2))
    this.textLine(" ".repeat(padding) + content)
    return this
  }

  // ===== QR CODE NATIVO (ESC/POS Model 2) =====
  qrCode(data: string, size = 6): EscPosPrinter {
    // Funcao 165 - Selecionar modelo QR Code (modelo 2)
    this.buffer.push(GS, 0x28, 0x6B, 4, 0, 0x31, 0x41, 0x32, 0x00)

    // Funcao 167 - Definir tamanho do modulo (1-16)
    this.buffer.push(GS, 0x28, 0x6B, 3, 0, 0x31, 0x43, size)

    // Funcao 169 - Definir nivel de correcao de erro (48=L, 49=M, 50=Q, 51=H)
    this.buffer.push(GS, 0x28, 0x6B, 3, 0, 0x31, 0x45, 0x31) // M (Medium)

    // Funcao 180 - Armazenar dados no buffer do QR Code
    const dataBytes = textToBytes(data)
    const storeLen = dataBytes.length + 3
    const pL = storeLen & 0xFF
    const pH = (storeLen >> 8) & 0xFF
    this.buffer.push(GS, 0x28, 0x6B, pL, pH, 0x31, 0x50, 0x30)
    this.buffer.push(...dataBytes)

    // Funcao 181 - Imprimir o QR Code armazenado
    this.buffer.push(GS, 0x28, 0x6B, 3, 0, 0x31, 0x51, 0x30)

    return this
  }

  // ===== CORTE DE PAPEL =====
  cut(partial = true): EscPosPrinter {
    this.newLine(3)
    if (partial) {
      this.buffer.push(GS, 0x56, 0x42, 0x03) // GS V B 3 - Corte parcial com feed
    } else {
      this.buffer.push(GS, 0x56, 0x00) // GS V 0 - Corte total
    }
    return this
  }

  // ===== ABERTURA DE GAVETA =====
  openDrawer(pin = 0): EscPosPrinter {
    // ESC p m t1 t2 - pin 0 ou 1
    this.buffer.push(ESC, 0x70, pin, 50, 50)
    return this
  }

  // ===== ENVIAR PARA IMPRESSORA =====
  async print(): Promise<void> {
    const data = new Uint8Array(this.buffer)

    try {
      if (this.connectionType === "usb" && this.usbDevice) {
        // Encontrar endpoint OUT
        const iface = this.usbDevice.configuration?.interfaces[0]
        const alt = iface?.alternates[0]
        const endpoint = alt?.endpoints.find((e: { direction?: string; endpointNumber: number }) => e.direction === "out")

        if (endpoint) {
          await this.usbDevice.transferOut(endpoint.endpointNumber, data)
        } else {
          // Fallback: tentar endpoint 1
          await this.usbDevice.transferOut(1, data)
        }
      } else if (this.connectionType === "serial" && this.serialPort) {
        const writer = this.serialPort.writable?.getWriter()
        if (writer) {
          await writer.write(data)
          writer.releaseLock()
        }
      } else {
        throw new Error("Impressora nao conectada")
      }
    } finally {
      // Limpar buffer apos enviar
      this.buffer = []
    }
  }

  // Limpar buffer sem enviar
  clear(): EscPosPrinter {
    this.buffer = []
    return this
  }

  // Obter buffer como Uint8Array (para debug ou transferencia)
  getBuffer(): Uint8Array {
  return new Uint8Array(this.buffer)
  }

  // Enviar bytes raw diretamente pela conexao ativa (sem usar buffer interno)
  async sendRaw(data: Uint8Array): Promise<void> {
  try {
    if (this.connectionType === "usb" && this.usbDevice) {
      const iface = this.usbDevice.configuration?.interfaces[0]
      const alt = iface?.alternates[0]
      const endpoint = alt?.endpoints.find((e: any) => e.direction === "out")
      if (endpoint) {
        await this.usbDevice.transferOut(endpoint.endpointNumber, data)
      } else {
        await this.usbDevice.transferOut(1, data)
      }
    } else if (this.connectionType === "serial" && this.serialPort) {
      const writer = this.serialPort.writable.getWriter()
      await writer.write(data)
      writer.releaseLock()
    } else {
      throw new Error("Impressora nao conectada")
    }
  } catch (err) {
    console.error("[v0] Erro ao enviar dados raw:", err)
    throw err
  }
  }
}

// ===== FUNCAO PARA GERAR CUPOM ESC/POS COMPLETO =====

interface DadosCupom {
  empresa: {
    razao_social: string
    nome_fantasia?: string
    cnpj: string
    inscricao_estadual?: string
    telefone?: string
  }
  filial?: {
    nome?: string
    logradouro?: string
    numero?: string
    bairro?: string
    cidade?: string
    uf?: string
    cep?: string
    telefone?: string
    cnpj?: string
    inscricao_estadual?: string
  }
  venda: {
    numero?: number
    data_venda: string
    valor_subtotal: number
    valor_desconto: number
    valor_total: number
  }
  itens: {
    sequencia?: number
    codigo_produto?: string
    descricao_produto?: string
    descricao?: string
    quantidade: number
    preco_unitario: number
    valor_total: number
    cancelado?: boolean
    status?: string
  }[]
  operador: { nome: string; codigo?: string }
  caixa?: { numero: number }
  pagamentos?: { forma: string; valor: number }[]
  pagamento?: { forma: string; valor_pago: number; troco: number }
  nfce?: {
    chave_acesso?: string
    protocolo?: string
    numero?: number
    qrcode_url?: string
  } | null
}

export function gerarCupomEscPos(dados: DadosCupom): EscPosPrinter {
  const p = new EscPosPrinter()
  const fmt = (v: number) => v.toFixed(2).replace(".", ",")
  const fmtPad = (v: number, len: number) => fmt(v).padStart(len)

  p.init()

  // === CABECALHO ===
  p.align("center")
  p.bold(true)
  p.setTextSize(1, 2) // Altura dupla para o nome
  p.textLine(dados.empresa.nome_fantasia || dados.empresa.razao_social)
  p.setTextSize(1, 1) // Voltar ao normal
  p.bold(false)

  if (dados.filial?.nome) {
    p.textLine(dados.filial.nome.toUpperCase())
  }
  if (dados.filial?.logradouro) {
    p.textLine(`${dados.filial.logradouro}, ${dados.filial.numero || "S/N"} - ${dados.filial.bairro || ""}`)
  }
  if (dados.filial?.cidade || dados.filial?.uf) {
    p.textLine(`${dados.filial?.cidade || ""}/${dados.filial?.uf || ""} - ${dados.filial?.cep || ""}`)
  }
  if (dados.filial?.telefone || dados.empresa.telefone) {
    p.textLine(`Fone: ${dados.filial?.telefone || dados.empresa.telefone}`)
  }

  p.align("left")
  p.leftRight(
    `CNPJ: ${dados.filial?.cnpj || dados.empresa.cnpj}`,
    `IE: ${dados.filial?.inscricao_estadual || dados.empresa.inscricao_estadual || "ISENTO"}`
  )

  // === NUMERO DO CUPOM ===
  if (dados.venda.numero) {
    p.doubleSeparator()
    p.align("center")
    p.bold(true)
    p.setTextSize(2, 1) // Largura dupla
    p.textLine(`CUPOM N. ${String(dados.venda.numero).padStart(6, "0")}`)
    p.setTextSize(1, 1)
    p.bold(false)
    p.align("left")
  }

  // === ITENS ===
  p.separator()
  p.textLine("# |COD   |DESC           |QTD|VLR   |TOTAL")
  p.separator()

  const itensAtivos = dados.itens.filter(i => i.status !== "CANCELADO" && !i.cancelado)
  for (let idx = 0; idx < itensAtivos.length; idx++) {
    const item = itensAtivos[idx]
    const seq = String(item.sequencia ?? idx + 1).padStart(2, "0")
    const cod = (item.codigo_produto || "").substring(0, 5).padEnd(5)
    const desc = (item.descricao_produto || item.descricao || "").toUpperCase().substring(0, 14).padEnd(14)
    const qtd = String(Number(item.quantidade).toFixed(0)).padStart(3)
    const vlr = fmtPad(item.preco_unitario, 6)
    const total = fmtPad(item.valor_total, 7)
    p.textLine(`${seq} ${cod} ${desc} ${qtd} ${vlr} ${total}`)
  }

  // === TOTAIS ===
  p.separator()
  p.leftRight("SUBTOTAL", `R$ ${fmt(dados.venda.valor_subtotal)}`)

  if (dados.venda.valor_desconto > 0) {
    p.leftRight("DESCONTO", `-R$ ${fmt(dados.venda.valor_desconto)}`)
  }

  p.bold(true)
  p.setTextSize(2, 1) // Largura dupla para TOTAL
  p.align("center")
  p.textLine(`TOTAL  R$ ${fmt(dados.venda.valor_total)}`)
  p.setTextSize(1, 1)
  p.bold(false)
  p.align("left")

  // === PAGAMENTOS ===
  p.separator()
  p.bold(true)
  p.textLine("FORMA DE PAGAMENTO")
  p.bold(false)

  if (dados.pagamentos && dados.pagamentos.length > 0) {
    for (const pag of dados.pagamentos) {
      p.leftRight(pag.forma.toUpperCase(), `R$ ${fmt(pag.valor)}`)
    }
  } else if (dados.pagamento) {
    p.leftRight(dados.pagamento.forma.toUpperCase(), `R$ ${fmt(dados.pagamento.valor_pago)}`)
  }

  // Troco
  if (dados.pagamento && dados.pagamento.troco > 0) {
    p.separator("-")
    p.leftRight("VALOR RECEBIDO", `R$ ${fmt(dados.pagamento.valor_pago)}`)
    p.bold(true)
    p.setTextSize(2, 1)
    p.align("center")
    p.textLine(`TROCO R$ ${fmt(dados.pagamento.troco)}`)
    p.setTextSize(1, 1)
    p.bold(false)
    p.align("left")
  }

  // === TRIBUTOS E AGRADECIMENTO ===
  p.separator()
  const valorTributos = dados.venda.valor_total * 0.45
  p.align("center")
  p.textLine(`Tributos aprox: R$ ${fmt(valorTributos)}`)
  p.bold(true)
  p.textLine("OBRIGADO E VOLTE SEMPRE")
  p.bold(false)
  p.separator()

  // === NFC-e (QR Code + Chave de Acesso) ===
  if (dados.nfce && dados.nfce.chave_acesso) {
    p.align("center")
    p.bold(true)
    p.textLine("DANFE NFC-e")
    p.textLine("Doc Aux da NFe do Consumidor Eletron.")
    p.bold(false)
    p.newLine()

    // QR Code nativo da impressora - alta qualidade!
    if (dados.nfce.qrcode_url) {
      p.align("center")
      p.qrCode(dados.nfce.qrcode_url, 6) // Tamanho 6 para boa leitura
      p.newLine()
    }

    // Chave de acesso formatada
    const chave = dados.nfce.chave_acesso
    p.textLine("Chave de Acesso:")
    // Quebrar em linhas de 4 blocos (16 digitos por linha)
    for (let i = 0; i < chave.length; i += 22) {
      const bloco = chave.substring(i, i + 22).replace(/(.{4})/g, "$1 ").trim()
      p.textLine(bloco)
    }

    p.newLine()
    p.textLine(`NFC-e n. ${dados.nfce.numero} | Prot. ${dados.nfce.protocolo}`)
    p.separator()
  }

  // === RODAPE ===
  p.align("left")
  const numCupom = String(dados.venda.numero || 0).padStart(6, "0")
  const opNome = dados.operador.nome.substring(0, 10).toUpperCase()
  const pdvNum = String(dados.caixa?.numero || 1).padStart(2, "0")
  const dataVenda = new Date(dados.venda.data_venda)
  const dataStr = dataVenda.toLocaleDateString("pt-BR")
  const horaStr = dataVenda.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })

  p.leftRight(`CTRL:${numCupom}`, `Op:${opNome}`)
  p.leftRight(`PDV:${pdvNum}`, `${dataStr} ${horaStr}`)

  // Corte de papel + abertura de gaveta
  p.openDrawer()
  p.cut()

  return p
}

// ===== GERENCIAMENTO DE CONEXAO PERSISTENTE =====

// Armazenar a impressora conectada globalmente no browser
let impressoraConectada: EscPosPrinter | null = null
let tipoConexao: "usb" | "serial" | null = null

export async function conectarImpressoraUSB(): Promise<EscPosPrinter> {
  if (impressoraConectada?.isConnected()) {
    return impressoraConectada
  }
  impressoraConectada = new EscPosPrinter()
  await impressoraConectada.connectUSB()
  tipoConexao = "usb"
  // Salvar preferencia
  if (typeof window !== "undefined") localStorage.setItem("pdv_impressora_tipo", "usb")
  return impressoraConectada
}

export async function conectarImpressoraSerial(baudRate = 9600): Promise<EscPosPrinter> {
  if (impressoraConectada?.isConnected()) {
    return impressoraConectada
  }
  impressoraConectada = new EscPosPrinter()
  await impressoraConectada.connectSerial(baudRate)
  tipoConexao = "serial"
  if (typeof window !== "undefined") localStorage.setItem("pdv_impressora_tipo", "serial")
  return impressoraConectada
}

export function getImpressoraConectada(): EscPosPrinter | null {
  if (impressoraConectada?.isConnected()) {
    return impressoraConectada
  }
  return null
}

export async function desconectarImpressora(): Promise<void> {
  if (impressoraConectada) {
    await impressoraConectada.disconnect()
    impressoraConectada = null
    tipoConexao = null
    if (typeof window !== "undefined") localStorage.removeItem("pdv_impressora_tipo")
  }
}

export function getTipoConexao(): "usb" | "serial" | null {
  return tipoConexao
}
