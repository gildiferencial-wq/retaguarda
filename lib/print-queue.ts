import { createClient } from "@/lib/supabase/client"

interface FilaImpressaoParams {
  empresa_id: string
  filial_id?: string
  tipo: "cupom" | "relatorio" | "etiqueta"
  conteudo: string
  referencia_id?: string
  referencia_tipo?: string
}

export async function enviarParaFilaImpressao(params: FilaImpressaoParams) {
  const supabase = createClient()
  
  const { data, error } = await supabase
    .from("fila_impressao")
    .insert({
      empresa_id: params.empresa_id,
      filial_id: params.filial_id,
      tipo: params.tipo,
      conteudo_texto: params.conteudo,
      status: "pendente",
    })
    .select()
    .single()

  if (error) {
    console.error("[PrintQueue] Erro ao enviar para fila:", error)
    return { sucesso: false, erro: error.message }
  }

  return { sucesso: true, id: data.id }
}

interface DadosCupom {
  empresa: { 
    razao_social: string
    cnpj: string
    inscricao_estadual?: string
    endereco?: string
    bairro?: string
    cidade?: string
    uf?: string
  }
  filial?: { 
    nome_fantasia?: string
    endereco?: string
    bairro?: string
    cidade?: string
    uf?: string
  } | null
  venda: {
    numero: number
    data_venda: string
    valor_subtotal: number
    valor_desconto: number
    valor_total: number
    imposto_aproximado?: number
  }
  itens: Array<{
    produto?: { 
      descricao: string
      codigo_barras?: string
      descricao_abreviada?: string
    } | null
    descricao_produto?: string
    descricao?: string
    nome?: string
    codigo?: string
    status?: string
    cancelado?: boolean
    quantidade: number
    preco_unitario: number
    valor_total: number
  }>
  pagamentos: Array<{ forma: string; valor: number }>
  operador: { nome: string }
  caixa: { numero: number }
  troco: number
  valorRecebido?: number
  nfce?: {
    chave_acesso?: string
    protocolo?: string
    numero?: number
    qrcode_url?: string
  } | null
}

export function formatarCupomTexto(dados: DadosCupom): string {
  const linhas: string[] = []
  // L = 38 para tudo (separadores e conteudo) - nao quebra linha
  const L = 38
  
  const centro = (t: string) => {
    const texto = t.substring(0, L)
    const s = Math.max(0, Math.floor((L - texto.length) / 2))
    return " ".repeat(s) + texto
  }
  
  // Para CNPJ e IE nos extremos
  const extremos = (esq: string, dir: string) => {
    const espacos = L - esq.length - dir.length
    return esq + " ".repeat(Math.max(1, espacos)) + dir
  }
  
  const moeda = (v: number) => "R$ " + v.toFixed(2).replace(".", ",")
  
  const linhaDupla = () => "=".repeat(L)
  const linhaSimples = () => "-".repeat(L)
  const linhaPontos = () => ".".repeat(L)

  // ========== CABECALHO ==========
  linhas.push(linhaDupla())
  linhas.push(centro(dados.empresa.razao_social.substring(0, L).toUpperCase()))
  if (dados.filial?.nome_fantasia) {
    linhas.push(centro(dados.filial.nome_fantasia.substring(0, L)))
  }
  
  // Endereco (filial ou empresa)
  const endereco = dados.filial?.endereco || dados.empresa.endereco
  const bairro = dados.filial?.bairro || dados.empresa.bairro
  const cidade = dados.filial?.cidade || dados.empresa.cidade
  const uf = dados.filial?.uf || dados.empresa.uf
  if (endereco) {
    linhas.push(centro(endereco.substring(0, L)))
  }
  if (bairro) {
    linhas.push(centro(bairro.substring(0, L)))
  }
  if (cidade && uf) {
    linhas.push(centro(cidade + " - " + uf))
  }
  
  // Formata CNPJ e IE na mesma linha nos EXTREMOS
  let cnpj = (dados.empresa.cnpj || "").replace(/\D/g, "")
  if (cnpj.length === 14) {
    cnpj = cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
  }
  
  // CNPJ e IE nos extremos da linha (formato profissional)
  const ie = dados.empresa.inscricao_estadual || ""
  const cnpjTexto = "CNPJ " + cnpj
  const ieTexto = ie ? "IE " + ie : ""
  linhas.push(extremos(cnpjTexto, ieTexto))
  linhas.push(linhaDupla())
  
  // ========== TIPO DE DOCUMENTO ==========
  if (dados.nfce?.chave_acesso) {
    linhas.push(centro("DANFE NFC-e - Documento Auxiliar"))
    linhas.push(centro("Nota Fiscal de Consumidor Eletronica"))
  } else {
    linhas.push("")
    linhas.push(centro("*** CUPOM NAO FISCAL ***"))
    linhas.push("")
  }
  linhas.push(linhaSimples())
  
  const dataVenda = new Date(dados.venda.data_venda)
  const numVenda = dados.venda.numero.toString().padStart(6, "0")
  
  // Dados da venda - SEM pontilhado, apenas espacos
  linhas.push("VENDA: " + numVenda)
  linhas.push("DATA: " + dataVenda.toLocaleDateString("pt-BR"))
  linhas.push("HORA: " + dataVenda.toLocaleTimeString("pt-BR"))
  linhas.push("OPERADOR: " + dados.operador.nome.substring(0, 25))
  linhas.push("CAIXA: " + dados.caixa.numero.toString())
  
  // ========== ITENS com pontilhado antes e depois ==========
  // Formato: ..............ITENS..............
  const tituloItens = "ITENS"
  const pontosAntes = Math.floor((L - tituloItens.length) / 2)
  const pontosDepois = L - tituloItens.length - pontosAntes
  linhas.push(".".repeat(pontosAntes) + tituloItens + ".".repeat(pontosDepois))
  
  // IMPORTANTE: Filtrar itens cancelados - NUNCA devem aparecer no cupom
  const itensAtivos = dados.itens.filter((item: any) => 
    item.status !== "CANCELADO" && !item.cancelado
  )
  
  itensAtivos.forEach((item, idx) => {
    const num = (idx + 1).toString().padStart(3, "0")
    // Busca descricao: primeiro descricao_produto, depois produto.descricao, depois descricao
    const desc = (
      item.descricao_produto ||
      item.descricao ||
      item.produto?.descricao || 
      item.nome ||
      "SEM DESCRICAO"
    ).substring(0, 32).toUpperCase()
    
    // Linha 1: Numero + Descricao
    linhas.push(num + " " + desc)
    
    // Linha 2: Qtd x Preco = Total (alinhado a direita)
    const qtd = (item.quantidade || 1).toFixed(3).replace(".", ",")
    const unit = moeda(item.preco_unitario || 0)
    const total = moeda(item.valor_total || 0)
    const detalhe = qtd + " x " + unit + " = " + total
    linhas.push(" ".repeat(Math.max(0, L - detalhe.length)) + detalhe)
  })
  
  // Linha pontilhada apos itens
  linhas.push(linhaPontos())
  
  // ========== TOTAIS - sem pontilhado ==========
  linhas.push("SUBTOTAL: " + moeda(dados.venda.valor_subtotal))
  
  if (dados.venda.valor_desconto > 0) {
    linhas.push("DESCONTO: -" + moeda(dados.venda.valor_desconto))
  }
  
  linhas.push(linhaDupla())
  linhas.push(">>> TOTAL: " + moeda(dados.venda.valor_total))
  linhas.push(linhaDupla())
  
  // ========== PAGAMENTOS ==========
  linhas.push("")
  linhas.push(centro("FORMAS DE PAGAMENTO"))
  linhas.push(linhaSimples())
  
  dados.pagamentos.forEach(pag => {
    linhas.push(pag.forma.toUpperCase() + ": " + moeda(pag.valor))
  })
  
  if (dados.valorRecebido && dados.valorRecebido > dados.venda.valor_total) {
    linhas.push("VALOR RECEBIDO: " + moeda(dados.valorRecebido))
  }
  
  if (dados.troco > 0) {
    linhas.push("TROCO: " + moeda(dados.troco))
  }
  
  linhas.push(linhaSimples())
  
  // ========== IMPOSTO APROXIMADO (IBPT) ==========
  if (dados.venda.imposto_aproximado && dados.venda.imposto_aproximado > 0) {
    linhas.push("")
    linhas.push(centro("Val.Aprox.Tributos (Lei 12.741/2012)"))
    linhas.push("Tributos: " + moeda(dados.venda.imposto_aproximado))
    linhas.push(linhaSimples())
  }
  
  // ========== NFC-e INFO (se emitida) ==========
  if (dados.nfce?.chave_acesso) {
    linhas.push("")
    linhas.push(linhaDupla())
    linhas.push(centro("NFC-e"))
    linhas.push(linhaSimples())
    
    // Numero da NFC-e
    if (dados.nfce.numero) {
      linhas.push("Numero: " + dados.nfce.numero.toString())
    }
    
    // Protocolo de autorizacao
    if (dados.nfce.protocolo) {
      linhas.push("Protocolo: " + dados.nfce.protocolo)
    }
    
    // Chave de acesso (44 digitos)
    linhas.push("")
    linhas.push(centro("CHAVE DE ACESSO"))
    const chave = dados.nfce.chave_acesso
    // Chave em uma linha so (48 chars cabe a chave de 44)
    linhas.push(centro(chave))
    
    // QR Code URL (para consulta)
    if (dados.nfce.qrcode_url) {
      linhas.push("")
      linhas.push(centro("Consulte pela chave de acesso em"))
      linhas.push(centro("www.nfce.fazenda.gov.br"))
      linhas.push("")
      // Nota: QR Code grafico requer comando ESC/POS especial
      linhas.push("[QRCODE:" + dados.nfce.qrcode_url + "]")
    }
    
    linhas.push(linhaDupla())
  }
  
  // ========== RODAPE ==========
  linhas.push("")
  linhas.push(centro("OBRIGADO PELA PREFERENCIA!"))
  linhas.push(centro("VOLTE SEMPRE"))
  linhas.push("")
  linhas.push(linhaSimples())
  linhas.push(centro(new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR")))
  linhas.push(linhaSimples())
  linhas.push("")
  linhas.push("")
  linhas.push("")
  
  // Junta as linhas
  let cupom = linhas.join("\n")
  
  // NOTA: Comandos ESC/POS (corte, gaveta) sao adicionados pelo PrintService Python
  // pois caracteres binarios nao podem ser salvos no banco de dados
  
  return cupom
}

interface DadosCancelamento {
  empresa: { 
    razao_social: string
    cnpj: string
    inscricao_estadual?: string
    endereco?: string
    bairro?: string
    cidade?: string
    uf?: string
  }
  filial?: { 
    nome_fantasia?: string
    endereco?: string
    bairro?: string
    cidade?: string
    uf?: string
  } | null
  vendaOriginal: {
    numero: number
    data_venda: string
    valor_total: number
  }
  operador: { nome: string; codigo?: string }
  caixa: { numero: number }
  motivo: string
  supervisorAutorizou?: string
}

/**
 * Formata comprovante de cancelamento de cupom em TXT
 */
export function formatarComprovanteCancelamento(dados: DadosCancelamento): string {
  const linhas: string[] = []
  const L = 42
  
  const centro = (t: string) => {
    const s = Math.max(0, Math.floor((L - t.length) / 2))
    return " ".repeat(s) + t
  }
  
  const direita = (esq: string, dir: string) => {
    const espacos = L - esq.length - dir.length
    return esq + " ".repeat(Math.max(1, espacos)) + dir
  }
  
  const moeda = (v: number) => "R$ " + v.toFixed(2).replace(".", ",")
  const linha = (c: string) => c.repeat(L)
  
  // Cabecalho
  linhas.push(linha("="))
  linhas.push(centro(dados.empresa.razao_social.substring(0, L).toUpperCase()))
  if (dados.filial?.nome_fantasia) {
    linhas.push(centro(dados.filial.nome_fantasia.substring(0, L)))
  }
  
  const endereco = dados.filial?.endereco || dados.empresa.endereco
  const bairro = dados.filial?.bairro || dados.empresa.bairro
  const cidade = dados.filial?.cidade || dados.empresa.cidade
  const uf = dados.filial?.uf || dados.empresa.uf
  if (endereco) linhas.push(centro(endereco.substring(0, L)))
  if (bairro) linhas.push(centro(bairro.substring(0, L)))
  if (cidade && uf) linhas.push(centro(cidade + " - " + uf))
  
  let cnpj = (dados.empresa.cnpj || "").replace(/\D/g, "")
  if (cnpj.length === 14) {
    cnpj = cnpj.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
  }
  linhas.push(centro("CNPJ: " + cnpj))
  linhas.push(linha("="))
  
  // Titulo
  linhas.push("")
  linhas.push(centro("*** CANCELAMENTO DE CUPOM ***"))
  linhas.push("")
  linhas.push(linha("-"))
  
  // Dados da venda cancelada
  const dataVenda = new Date(dados.vendaOriginal.data_venda)
  linhas.push(direita("Data Cancelamento:", new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR")))
  linhas.push("")
  linhas.push(centro("DADOS DO CUPOM CANCELADO"))
  linhas.push(linha("-"))
  linhas.push(direita("Numero:", dados.vendaOriginal.numero.toString().padStart(6, "0")))
  linhas.push(direita("Data Original:", dataVenda.toLocaleDateString("pt-BR") + " " + dataVenda.toLocaleTimeString("pt-BR")))
  linhas.push(direita("Valor:", moeda(dados.vendaOriginal.valor_total)))
  
  linhas.push("")
  linhas.push("Motivo do Cancelamento:")
  // Quebrar motivo em linhas se necessário
  const palavras = dados.motivo.split(" ")
  let linhaAtual = ""
  for (const palavra of palavras) {
    if ((linhaAtual + " " + palavra).length > L) {
      linhas.push(linhaAtual)
      linhaAtual = palavra
    } else {
      linhaAtual = linhaAtual ? linhaAtual + " " + palavra : palavra
    }
  }
  if (linhaAtual) linhas.push(linhaAtual)
  
  linhas.push("")
  linhas.push(linha("-"))
  linhas.push(direita("Operador:", dados.operador.codigo ? `${dados.operador.codigo}-${dados.operador.nome.substring(0, 15)}` : dados.operador.nome.substring(0, 20)))
  linhas.push(direita("Caixa:", dados.caixa.numero.toString().padStart(3, "0")))
  
  if (dados.supervisorAutorizou) {
    linhas.push(direita("Autorizado por:", dados.supervisorAutorizou.substring(0, 20)))
  }
  
  linhas.push("")
  linhas.push(linha("-"))
  linhas.push("")
  linhas.push(centro("_".repeat(30)))
  linhas.push(centro("Assinatura do Fiscal"))
  linhas.push("")
  linhas.push("")
  linhas.push(centro("_".repeat(30)))
  linhas.push(centro("Assinatura do Responsavel"))
  linhas.push("")
  linhas.push(linha("-"))
  linhas.push(centro(new Date().toLocaleDateString("pt-BR") + " " + new Date().toLocaleTimeString("pt-BR")))
  linhas.push("")
  linhas.push("")
  
  return linhas.join("\n")
}

/**
 * Formata os dados do cupom em XML estruturado
 * Usado para salvar cupons em formato XML em vez de TXT
 */
export function formatarCupomXml(dados: DadosCupom): string {
  const escapeXml = (str: string | undefined | null): string => {
    if (!str) return ""
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;")
  }

  const formatarValor = (valor: number | undefined | null): string => {
    const v = Number(valor) || 0
    return v.toFixed(2)
  }

  const formatarQtd = (valor: number | undefined | null): string => {
    const v = Number(valor) || 0
    return v.toFixed(3)
  }

  const dataVenda = new Date(dados.venda.data_venda)
  
  // Filtrar itens cancelados
  const itensAtivos = dados.itens.filter((item: any) => 
    item.status !== "CANCELADO" && !item.cancelado
  )

  // Gerar itens XML
  const itensXml = itensAtivos.map((item: any, index: number) => {
    const desc = item.descricao_produto || item.descricao || item.produto?.descricao || item.nome || "SEM DESCRICAO"
    const codigo = item.codigo || item.produto?.codigo_barras || ""
    return `
    <item sequencia="${index + 1}">
      <codigo>${escapeXml(codigo)}</codigo>
      <descricao>${escapeXml(desc)}</descricao>
      <unidade>UN</unidade>
      <quantidade>${formatarQtd(item.quantidade)}</quantidade>
      <preco_unitario>${formatarValor(item.preco_unitario)}</preco_unitario>
      <valor_total>${formatarValor(item.valor_total)}</valor_total>
    </item>`
  }).join("")

  // Gerar pagamentos XML
  const pagamentosXml = dados.pagamentos.map((pag: any, index: number) => `
    <pagamento sequencia="${index + 1}">
      <forma>${escapeXml(pag.forma)}</forma>
      <valor>${formatarValor(pag.valor)}</valor>
    </pagamento>`).join("")

  // Endereco completo
  const endereco = dados.filial?.endereco || dados.empresa.endereco || ""
  const bairro = dados.filial?.bairro || dados.empresa.bairro || ""
  const cidade = dados.filial?.cidade || dados.empresa.cidade || ""
  const uf = dados.filial?.uf || dados.empresa.uf || ""

  // Montar XML completo
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<cupom>
  <cabecalho>
    <numero>${dados.venda.numero || 0}</numero>
    <caixa>${dados.caixa?.numero || 0}</caixa>
    <operador>${escapeXml(dados.operador?.nome || "")}</operador>
    <data>${dataVenda.toLocaleDateString("pt-BR")}</data>
    <hora>${dataVenda.toLocaleTimeString("pt-BR")}</hora>
    <data_hora_iso>${dataVenda.toISOString()}</data_hora_iso>
  </cabecalho>
  
  <empresa>
    <razao_social>${escapeXml(dados.empresa.razao_social)}</razao_social>
    <cnpj>${escapeXml(dados.empresa.cnpj)}</cnpj>
    <inscricao_estadual>${escapeXml(dados.empresa.inscricao_estadual || "")}</inscricao_estadual>
    <endereco>${escapeXml(endereco)}</endereco>
    <bairro>${escapeXml(bairro)}</bairro>
    <cidade>${escapeXml(cidade)}</cidade>
    <uf>${escapeXml(uf)}</uf>
  </empresa>
  
  ${dados.filial?.nome_fantasia ? `<filial>
    <nome>${escapeXml(dados.filial.nome_fantasia)}</nome>
    <endereco>${escapeXml(dados.filial.endereco || "")}</endereco>
    <bairro>${escapeXml(dados.filial.bairro || "")}</bairro>
    <cidade>${escapeXml(dados.filial.cidade || "")}</cidade>
    <uf>${escapeXml(dados.filial.uf || "")}</uf>
  </filial>` : ""}
  
  <itens>${itensXml}
  </itens>
  
  <totais>
    <subtotal>${formatarValor(dados.venda.valor_subtotal)}</subtotal>
    <desconto>${formatarValor(dados.venda.valor_desconto)}</desconto>
    <total>${formatarValor(dados.venda.valor_total)}</total>
    ${dados.venda.imposto_aproximado ? `<imposto_aproximado>${formatarValor(dados.venda.imposto_aproximado)}</imposto_aproximado>` : ""}
    ${dados.troco > 0 ? `<troco>${formatarValor(dados.troco)}</troco>` : ""}
    ${dados.valorRecebido ? `<valor_recebido>${formatarValor(dados.valorRecebido)}</valor_recebido>` : ""}
  </totais>
  
  <pagamentos>${pagamentosXml}
  </pagamentos>
  
  ${dados.nfce?.chave_acesso ? `<nfce>
    <chave_acesso>${escapeXml(dados.nfce.chave_acesso)}</chave_acesso>
    <protocolo>${escapeXml(dados.nfce.protocolo || "")}</protocolo>
    <numero>${dados.nfce.numero || 0}</numero>
    ${dados.nfce.qrcode_url ? `<qrcode_url>${escapeXml(dados.nfce.qrcode_url)}</qrcode_url>` : ""}
  </nfce>` : `<tipo_documento>NAO_FISCAL</tipo_documento>`}
</cupom>`

  return xml
}
