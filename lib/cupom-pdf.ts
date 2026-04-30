import { jsPDF } from "jspdf"

// Funcao para gerar QR Code como Data URL usando canvas
async function gerarQRCodeDataURL(texto: string, tamanho: number = 150): Promise<string> {
  // Usar biblioteca qrcode dinamicamente (funciona no browser)
  const QRCodeLib = await import("qrcode")
  return QRCodeLib.toDataURL(texto, {
    width: tamanho,
    margin: 1,
    errorCorrectionLevel: "M"
  })
}

interface ItemCupom {
  descricao: string
  quantidade: number
  preco_unitario: number
  preco_total: number
}

interface DadosCupom {
  // Empresa
  empresa_nome: string
  empresa_cnpj: string
  empresa_endereco?: string
  empresa_telefone?: string
  empresa_logo_url?: string
  
  // Cupom
  numero_cupom: string | number
  data_venda: string
  operador: string
  caixa: string
  origem?: "DESKTOP" | "MOBILE" // Identificacao da origem
  
  // Itens
  itens: ItemCupom[]
  
  // Totais
  subtotal: number
  desconto: number
  acrescimo: number
  total: number
  
  // Pagamento
  forma_pagamento?: string
  valor_pago?: number
  troco?: number
  
  // Consumidor
  consumidor_cpf_cnpj?: string
  consumidor_nome?: string
  
  // NFCe (se emitida)
  nfce_numero?: string
  nfce_serie?: string
  nfce_chave?: string
  nfce_qrcode_url?: string
  
  // Configuracao
  emitiu_nfce: boolean
}

export async function gerarCupomPDF(dados: DadosCupom): Promise<Blob> {
  // Largura de 80mm (cupom termico)
  const largura = 80
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [largura, 200], // Altura sera ajustada
  })
  
  let y = 10
  const marginLeft = 5
  const contentWidth = largura - 10
  
  // Configurar fonte
  doc.setFont("helvetica")
  
  // === CABECALHO ===
  doc.setFontSize(12)
  doc.setFont("helvetica", "bold")
  doc.text(dados.empresa_nome, largura / 2, y, { align: "center" })
  y += 5
  
  doc.setFontSize(8)
  doc.setFont("helvetica", "normal")
  doc.text(`CNPJ: ${dados.empresa_cnpj}`, largura / 2, y, { align: "center" })
  y += 4
  
  if (dados.empresa_endereco) {
    const endereco = doc.splitTextToSize(dados.empresa_endereco, contentWidth)
    doc.text(endereco, largura / 2, y, { align: "center" })
    y += endereco.length * 3
  }
  
  if (dados.empresa_telefone) {
    doc.text(`Tel: ${dados.empresa_telefone}`, largura / 2, y, { align: "center" })
    y += 4
  }
  
  // Linha divisoria
  y += 2
  doc.setLineWidth(0.3)
  doc.line(marginLeft, y, largura - marginLeft, y)
  y += 4
  
  // === DADOS DO CUPOM ===
  const origemTexto = dados.origem === "MOBILE" ? " (MOBILE)" : ""
  
  if (dados.emitiu_nfce && dados.nfce_numero) {
    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")
    doc.text("CUPOM FISCAL ELETRONICO - NFCe", largura / 2, y, { align: "center" })
    y += 5
    doc.setFontSize(8)
    doc.setFont("helvetica", "normal")
    doc.text(`NFCe: ${dados.nfce_numero} | Serie: ${dados.nfce_serie || "1"}${origemTexto}`, largura / 2, y, { align: "center" })
    y += 4
  } else {
    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")
    doc.text(`CUPOM NAO FISCAL${origemTexto}`, largura / 2, y, { align: "center" })
    y += 5
  }
  
  doc.setFontSize(8)
  doc.setFont("helvetica", "normal")
  doc.text(`Cupom: #${dados.numero_cupom}`, marginLeft, y)
  doc.text(dados.data_venda, largura - marginLeft, y, { align: "right" })
  y += 4
  doc.text(`Operador: ${dados.operador}`, marginLeft, y)
  doc.text(`Caixa: ${dados.caixa}`, largura - marginLeft, y, { align: "right" })
  y += 4
  
  // CPF/CNPJ do consumidor (se informado)
  if (dados.consumidor_cpf_cnpj) {
    const cpfCnpjLabel = dados.consumidor_cpf_cnpj.replace(/\D/g, "").length > 11 ? "CNPJ" : "CPF"
    doc.text(`${cpfCnpjLabel}: ${dados.consumidor_cpf_cnpj}`, marginLeft, y)
    y += 4
  }
  
  // Linha divisoria
  doc.line(marginLeft, y, largura - marginLeft, y)
  y += 4
  
  // === ITENS ===
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("ITEM", marginLeft, y)
  doc.text("QTD", marginLeft + 35, y)
  doc.text("UNIT", marginLeft + 45, y)
  doc.text("TOTAL", largura - marginLeft, y, { align: "right" })
  y += 3
  
  doc.setFont("helvetica", "normal")
  
  for (const item of dados.itens) {
    // Descricao do produto (pode quebrar linha)
    const descricao = doc.splitTextToSize(item.descricao, 32)
    doc.text(descricao, marginLeft, y)
    
    // Quantidades e valores na mesma linha da primeira linha da descricao
    doc.text(item.quantidade.toString(), marginLeft + 35, y)
    doc.text(item.preco_unitario.toFixed(2), marginLeft + 45, y)
    doc.text(item.preco_total.toFixed(2), largura - marginLeft, y, { align: "right" })
    
    y += descricao.length * 3 + 1
  }
  
  // Linha divisoria
  y += 2
  doc.line(marginLeft, y, largura - marginLeft, y)
  y += 4
  
  // === TOTAIS ===
  doc.setFontSize(8)
  
  doc.text("Subtotal:", marginLeft, y)
  doc.text(`R$ ${dados.subtotal.toFixed(2)}`, largura - marginLeft, y, { align: "right" })
  y += 4
  
  if (dados.desconto > 0) {
    doc.text("Desconto:", marginLeft, y)
    doc.text(`- R$ ${dados.desconto.toFixed(2)}`, largura - marginLeft, y, { align: "right" })
    y += 4
  }
  
  if (dados.acrescimo > 0) {
    doc.text("Acrescimo:", marginLeft, y)
    doc.text(`+ R$ ${dados.acrescimo.toFixed(2)}`, largura - marginLeft, y, { align: "right" })
    y += 4
  }
  
  doc.setFontSize(12)
  doc.setFont("helvetica", "bold")
  doc.text("TOTAL:", marginLeft, y)
  doc.text(`R$ ${dados.total.toFixed(2)}`, largura - marginLeft, y, { align: "right" })
  y += 6
  
  // === PAGAMENTO ===
  if (dados.forma_pagamento) {
    doc.setFontSize(8)
    doc.setFont("helvetica", "normal")
    doc.text(`Forma de Pagamento: ${dados.forma_pagamento}`, marginLeft, y)
    y += 4
    
    if (dados.valor_pago) {
      doc.text(`Valor Pago: R$ ${dados.valor_pago.toFixed(2)}`, marginLeft, y)
      y += 4
    }
    
    if (dados.troco && dados.troco > 0) {
      doc.text(`Troco: R$ ${dados.troco.toFixed(2)}`, marginLeft, y)
      y += 4
    }
  }
  
  // Linha divisoria
  y += 2
  doc.line(marginLeft, y, largura - marginLeft, y)
  y += 4
  
  // === QRCODE NFCe ===
  if (dados.emitiu_nfce && dados.nfce_chave) {
    // Gerar QR Code se tiver URL
    if (dados.nfce_qrcode_url) {
      try {
        const qrCodeDataUrl = await gerarQRCodeDataURL(dados.nfce_qrcode_url, 150)
        
        // Centralizar QR Code
        const qrSize = 35
        const qrX = (largura - qrSize) / 2
        doc.addImage(qrCodeDataUrl, "PNG", qrX, y, qrSize, qrSize)
        y += qrSize + 3
      } catch (err) {
        console.error("[v0] Erro ao gerar QR Code no PDF:", err)
        // Continuar mesmo sem QR Code
      }
    }
    
    doc.setFontSize(6)
    doc.text("Chave de Acesso NFCe:", largura / 2, y, { align: "center" })
    y += 3
    
    // Quebrar chave em grupos de 4 para facilitar leitura
    const chave = dados.nfce_chave.match(/.{1,4}/g)?.join(" ") || dados.nfce_chave
    const chaveLines = doc.splitTextToSize(chave, contentWidth)
    doc.text(chaveLines, largura / 2, y, { align: "center" })
    y += chaveLines.length * 2.5 + 2
    
    doc.setFontSize(7)
    doc.text("Consulte pela Chave de Acesso em:", largura / 2, y, { align: "center" })
    y += 3
    doc.text("www.nfce.fazenda.gov.br/portal", largura / 2, y, { align: "center" })
    y += 6
  }
  
  // === RODAPE ===
  doc.setFontSize(7)
  doc.setFont("helvetica", "italic")
  doc.text("Obrigado pela preferencia!", largura / 2, y, { align: "center" })
  y += 3
  doc.text("Volte sempre!", largura / 2, y, { align: "center" })
  y += 6
  
  doc.setFontSize(6)
  doc.setFont("helvetica", "normal")
  doc.text("Sistema desenvolvido por v0", largura / 2, y, { align: "center" })
  
  // Ajustar altura do documento
  const alturaFinal = y + 10
  
  // Gerar como Blob
  return doc.output("blob")
}

// Funcao para enviar cupom pelo WhatsApp
export function enviarCupomWhatsApp(telefone: string, mensagem: string, cupomBlob?: Blob) {
  // Formatar numero de telefone (remover caracteres especiais)
  let numero = telefone.replace(/\D/g, "")
  
  // Adicionar codigo do pais se nao tiver
  if (numero.length === 11) {
    numero = "55" + numero
  } else if (numero.length === 10) {
    numero = "55" + numero
  }
  
  // Criar link do WhatsApp
  const mensagemEncoded = encodeURIComponent(mensagem)
  const whatsappUrl = `https://wa.me/${numero}?text=${mensagemEncoded}`
  
  // Abrir em nova aba
  window.open(whatsappUrl, "_blank")
}

// Gerar mensagem padrao do cupom
export function gerarMensagemCupom(dados: DadosCupom): string {
  let msg = `*${dados.empresa_nome}*\n`
  msg += `CNPJ: ${dados.empresa_cnpj}\n`
  msg += `----------------------------\n`
  msg += `*Cupom #${dados.numero_cupom}*\n`
  msg += `Data: ${dados.data_venda}\n`
  msg += `----------------------------\n`
  msg += `*ITENS:*\n`
  
  for (const item of dados.itens) {
    msg += `${item.quantidade}x ${item.descricao}\n`
    msg += `   R$ ${item.preco_unitario.toFixed(2)} = R$ ${item.preco_total.toFixed(2)}\n`
  }
  
  msg += `----------------------------\n`
  msg += `*TOTAL: R$ ${dados.total.toFixed(2)}*\n`
  
  if (dados.forma_pagamento) {
    msg += `Pagamento: ${dados.forma_pagamento}\n`
  }
  
  msg += `----------------------------\n`
  msg += `Obrigado pela preferencia!\n`
  
  if (dados.emitiu_nfce && dados.nfce_numero) {
    msg += `\n*CUPOM FISCAL ELETRONICO*\n`
    msg += `NFCe: ${dados.nfce_numero} | Serie: ${dados.nfce_serie || "1"}\n`
    if (dados.nfce_chave) {
      msg += `Chave: ${dados.nfce_chave}\n`
    }
    if (dados.nfce_qrcode_url) {
      msg += `Consulte: ${dados.nfce_qrcode_url}\n`
    }
  }
  
  if (dados.origem === "MOBILE") {
    msg += `\n_Emitido via PDV Mobile_\n`
  }
  
  return msg
}
