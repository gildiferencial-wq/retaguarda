/**
 * Geradores de arquivos TXT para impressão não fiscal
 * Seguindo o layout profissional do cupom NFC-e
 * 
 * Tipos de comprovantes:
 * - Cupom de venda não fiscal
 * - Comprovante de cancelamento
 * - Comprovante de abertura de caixa
 * - Comprovante de sangria/suprimento
 * - Relatório de fechamento de caixa
 */

// Largura padrao para impressora termica 80mm (~48 caracteres uteis)
const LARGURA_CUPOM = 48

// Funções auxiliares
function centralizarTexto(texto: string, largura: number = LARGURA_CUPOM): string {
  const espacos = Math.max(0, Math.floor((largura - texto.length) / 2))
  return " ".repeat(espacos) + texto
}

function alinharDireita(texto: string, largura: number = LARGURA_CUPOM): string {
  const espacos = Math.max(0, largura - texto.length)
  return " ".repeat(espacos) + texto
}

function alinharColunas(esquerda: string, direita: string, largura: number = LARGURA_CUPOM): string {
  const espacos = Math.max(1, largura - esquerda.length - direita.length)
  return esquerda + " ".repeat(espacos) + direita
}

function linhaTracejada(caractere: string = "-", largura: number = LARGURA_CUPOM): string {
  return caractere.repeat(largura)
}

function linhaPontilhada(largura: number = LARGURA_CUPOM): string {
  // Usar mais pontinhos pois o caractere "." e mais estreito que "=" ou "-"
  // Multiplicar por 1.5 para compensar a diferenca visual
  const larguraAjustada = Math.floor(largura * 1.5)
  return ".".repeat(larguraAjustada)
}

function linhaDupla(largura: number = LARGURA_CUPOM): string {
  return "=".repeat(largura)
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function formatarData(data: Date | string): string {
  const d = typeof data === "string" ? new Date(data) : data
  return d.toLocaleDateString("pt-BR")
}

function formatarHora(data: Date | string): string {
  const d = typeof data === "string" ? new Date(data) : data
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
}

function formatarDataHora(data: Date | string): string {
  return `${formatarData(data)} ${formatarHora(data)}`
}

function truncarTexto(texto: string, maxLength: number): string {
  if (texto.length <= maxLength) return texto
  return texto.substring(0, maxLength - 3) + "..."
}

// Interfaces
interface Empresa {
  razao_social: string
  nome_fantasia?: string
  cnpj: string
  inscricao_estadual?: string
  endereco?: string
  numero?: string
  bairro?: string
  cidade?: string
  uf?: string
  cep?: string
  telefone?: string
}

interface Filial {
  nome?: string
  codigo?: string
  cnpj?: string
  inscricao_estadual?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cidade?: string
  uf?: string
  cep?: string
  telefone?: string
}

interface ItemVenda {
  sequencia: number
  codigo_produto: string
  descricao: string
  quantidade: number
  unidade?: string
  preco_unitario: number
  valor_total: number
  desconto?: number
}

interface Pagamento {
  forma: string
  valor: number
}

interface Operador {
  nome: string
  codigo: string
}

interface Caixa {
  numero: number
  id?: string
}

interface DadosVenda {
  numero?: number
  data_venda: string
  valor_subtotal: number
  valor_desconto: number
  valor_acrescimo: number
  valor_total: number
}

/**
 * Gera cabeçalho padrão para todos os cupons
 */
function gerarCabecalho(empresa: Empresa, filial?: Filial | null): string[] {
  const linhas: string[] = []
  
  // Nome da empresa centralizado
  linhas.push(centralizarTexto((empresa.nome_fantasia || empresa.razao_social).toUpperCase()))
  
  // Nome fantasia se diferente
  if (empresa.nome_fantasia && empresa.razao_social !== empresa.nome_fantasia) {
    linhas.push(centralizarTexto(empresa.razao_social.substring(0, LARGURA_CUPOM)))
  }
  
  // Endereço
  if (filial?.logradouro) {
    linhas.push(centralizarTexto(`${filial.logradouro}, ${filial.numero || "S/N"}`))
    if (filial.bairro) {
      linhas.push(centralizarTexto(filial.bairro))
    }
    linhas.push(centralizarTexto(`${filial.cidade || ""}-${filial.uf || ""} ${filial.cep || ""}`))
  } else if (empresa.endereco) {
    linhas.push(centralizarTexto(`${empresa.endereco}, ${empresa.numero || "S/N"}`))
    if (empresa.bairro) {
      linhas.push(centralizarTexto(empresa.bairro))
    }
    linhas.push(centralizarTexto(`${empresa.cidade || ""}-${empresa.uf || ""} ${empresa.cep || ""}`))
  }
  
  // CNPJ e IE
  const cnpj = filial?.cnpj || empresa.cnpj
  const ie = filial?.inscricao_estadual || empresa.inscricao_estadual || "ISENTO"
  linhas.push(alinharColunas(`CNPJ: ${cnpj}`, `IE: ${ie}`))
  
  return linhas
}

/**
 * Gera rodapé padrão para todos os cupons
 */
function gerarRodape(operador: Operador, caixa?: Caixa | null, numeroControle?: string): string[] {
  const linhas: string[] = []
  const agora = new Date()
  
  linhas.push(linhaPontilhada())
  
  // Mensagem de agradecimento
  linhas.push("")
  linhas.push(centralizarTexto("OBRIGADO PELA PREFERENCIA!"))
  linhas.push(centralizarTexto("VOLTE SEMPRE"))
  linhas.push("")
  
  linhas.push(linhaPontilhada())
  
  // Data/hora, Loja, Operador, Caixa
  const info = `${formatarDataHora(agora)} OP:${operador.codigo.substring(0, 10)}`
  const caixaInfo = caixa ? ` CX:${caixa.numero.toString().padStart(3, "0")}` : ""
  linhas.push(centralizarTexto(info + caixaInfo))
  
  linhas.push(linhaPontilhada())
  
  if (numeroControle) {
    linhas.push(centralizarTexto(`Controle: ${numeroControle}`))
  }
  
  linhas.push("")
  
  return linhas
}

/**
 * Gera cupom de venda NÃO FISCAL (sem NFC-e)
 */
export function gerarCupomVendaNaoFiscal(
  empresa: Empresa,
  filial: Filial | null,
  venda: DadosVenda,
  itens: ItemVenda[],
  operador: Operador,
  pagamentos: Pagamento[],
  caixa?: Caixa | null,
  numeroControle?: string,
  valorPago?: number,
  troco?: number
): string {
  const linhas: string[] = []
  
  // Cabecalho da empresa
  linhas.push(...gerarCabecalho(empresa, filial))
  
  linhas.push(linhaPontilhada())
  linhas.push(centralizarTexto("*** CUPOM NAO FISCAL ***"))
  linhas.push(centralizarTexto("DOCUMENTO SEM VALOR FISCAL"))
  linhas.push(linhaPontilhada())
  
  // Data/hora e operador
  linhas.push(alinharColunas(
    formatarDataHora(venda.data_venda),
    `Seq:${(venda.numero || 0).toString().padStart(6, "0")}`
  ))
  linhas.push(alinharColunas(
    `Oper.:${operador.codigo}-${truncarTexto(operador.nome, 15)}`,
    caixa ? `Cx:${caixa.numero.toString().padStart(3, "0")}` : ""
  ))
  
  linhas.push(linhaPontilhada())
  
  // Cabecalho dos itens
  linhas.push(centralizarTexto("ITENS"))
  linhas.push("Item Codigo      Descricao")
  linhas.push("     Qtde    Un   Vl.Unit   Vl.Total")
  linhas.push(linhaPontilhada())
  
  // Itens
  for (const item of itens) {
    // Linha 1: Sequência, Código, Descrição
    const seq = item.sequencia.toString().padStart(3, "0")
    const cod = item.codigo_produto.substring(0, 13).padEnd(13, " ")
    const desc = truncarTexto(item.descricao, 22)
    linhas.push(`${seq} ${cod} ${desc}`)
    
    // Linha 2: Quantidade, Unidade, Valor Unit, Valor Total
    const qtde = item.quantidade.toString().padStart(5, " ")
    const un = (item.unidade || "UN").substring(0, 2).padEnd(4, " ")
    const vlUnit = `X ${formatarMoeda(item.preco_unitario).padStart(8, " ")}`
    const vlTotal = formatarMoeda(item.valor_total).padStart(10, " ")
    linhas.push(`     ${qtde}${un}${vlUnit}${vlTotal}`)
    
    // Se tem desconto no item
    if (item.desconto && item.desconto > 0) {
      linhas.push(`     Desconto: -${formatarMoeda(item.desconto)}`)
    }
  }
  
  // Totais
  linhas.push(alinharColunas("SUBTOTAL:", `R$ ${formatarMoeda(venda.valor_subtotal)}`))
  linhas.push(linhaPontilhada())
  
  if (venda.valor_desconto > 0) {
    linhas.push(alinharColunas("DESCONTO:", `-R$ ${formatarMoeda(venda.valor_desconto)}`))
  }
  if (venda.valor_acrescimo > 0) {
    linhas.push(alinharColunas("ACRESCIMO:", `+R$ ${formatarMoeda(venda.valor_acrescimo)}`))
  }
  
  linhas.push(linhaDupla())
  linhas.push(alinharColunas(">>> TOTAL", `R$ ${formatarMoeda(venda.valor_total)}`))
  linhas.push(linhaDupla())
  
  // Formas de pagamento
  linhas.push("")
  linhas.push(centralizarTexto("FORMAS DE PAGAMENTO"))
  linhas.push(linhaPontilhada())
  for (const pag of pagamentos) {
    linhas.push(alinharColunas(pag.forma + ":", `R$ ${formatarMoeda(pag.valor)}`))
  }
  linhas.push(linhaPontilhada())
  
  // Troco
  if (valorPago && troco && troco > 0) {
    linhas.push(alinharColunas("Valor Pago:", `R$ ${formatarMoeda(valorPago)}`))
    linhas.push(alinharColunas("TROCO:", `R$ ${formatarMoeda(troco)}`))
  }
  
  // Rodape
  linhas.push(...gerarRodape(operador, caixa, numeroControle))
  
  return linhas.join("\n")
}

/**
 * Gera comprovante de CANCELAMENTO de cupom
 */
export function gerarComprovanteCancelamento(
  empresa: Empresa,
  filial: Filial | null,
  operador: Operador,
  caixa: Caixa | null,
  dadosCancelamento: {
    numeroOriginal: number | string
    dataOriginal: string
    valorOriginal: number
    motivo: string
    supervisorAutorizou?: string
  }
): string {
  const linhas: string[] = []
  const agora = new Date()
  
  // Cabeçalho
  linhas.push(...gerarCabecalho(empresa, filial))
  
  linhas.push(linhaDupla())
  linhas.push(centralizarTexto("*** CANCELAMENTO DE CUPOM ***"))
  linhas.push(linhaDupla())
  
  linhas.push("")
  linhas.push(alinharColunas("Data Cancelamento:", formatarDataHora(agora)))
  linhas.push("")
  
  linhas.push(linhaTracejada())
  linhas.push(centralizarTexto("DADOS DO CUPOM CANCELADO"))
  linhas.push(linhaTracejada())
  
  linhas.push(alinharColunas("Numero:", dadosCancelamento.numeroOriginal.toString()))
  linhas.push(alinharColunas("Data Original:", formatarDataHora(dadosCancelamento.dataOriginal)))
  linhas.push(alinharColunas("Valor:", `R$ ${formatarMoeda(dadosCancelamento.valorOriginal)}`))
  
  linhas.push("")
  linhas.push("Motivo do Cancelamento:")
  // Quebrar motivo em múltiplas linhas se necessário
  const palavras = dadosCancelamento.motivo.split(" ")
  let linhaAtual = ""
  for (const palavra of palavras) {
    if ((linhaAtual + " " + palavra).length > LARGURA_CUPOM) {
      linhas.push(linhaAtual)
      linhaAtual = palavra
    } else {
      linhaAtual = linhaAtual ? linhaAtual + " " + palavra : palavra
    }
  }
  if (linhaAtual) linhas.push(linhaAtual)
  
  linhas.push("")
  linhas.push(linhaTracejada())
  
  // Autorização
  linhas.push(alinharColunas("Operador:", `${operador.codigo}-${truncarTexto(operador.nome, 20)}`))
  if (dadosCancelamento.supervisorAutorizou) {
    linhas.push(alinharColunas("Autorizado por:", dadosCancelamento.supervisorAutorizou))
  }
  
  linhas.push("")
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Fiscal"))
  linhas.push("")
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Responsavel"))
  
  linhas.push("")
  linhas.push(linhaTracejada())
  linhas.push(centralizarTexto(formatarDataHora(agora)))
  if (caixa) {
    linhas.push(centralizarTexto(`Caixa: ${caixa.numero.toString().padStart(3, "0")}`))
  }
  linhas.push("")
  
  return linhas.join("\n")
}

/**
 * Gera comprovante de ABERTURA DE CAIXA
 */
export function gerarComprovanteAberturaCaixa(
  empresa: Empresa,
  filial: Filial | null,
  operador: Operador,
  caixa: Caixa,
  dadosAbertura: {
    dataAbertura: string
    valorAbertura: number
    observacao?: string
  }
): string {
  const linhas: string[] = []
  
  // Cabeçalho
  linhas.push(...gerarCabecalho(empresa, filial))
  
  linhas.push(linhaDupla())
  linhas.push(centralizarTexto("*** ABERTURA DE CAIXA ***"))
  linhas.push(linhaDupla())
  
  linhas.push("")
  linhas.push(alinharColunas("Caixa:", caixa.numero.toString().padStart(3, "0")))
  linhas.push(alinharColunas("Data/Hora:", formatarDataHora(dadosAbertura.dataAbertura)))
  linhas.push("")
  
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("Operador:", `${operador.codigo}`))
  linhas.push(operador.nome)
  linhas.push(linhaTracejada())
  
  linhas.push("")
  linhas.push(alinharColunas("VALOR INICIAL:", `R$ ${formatarMoeda(dadosAbertura.valorAbertura)}`))
  linhas.push("")
  
  if (dadosAbertura.observacao) {
    linhas.push(linhaTracejada())
    linhas.push("Observacao:")
    linhas.push(dadosAbertura.observacao.substring(0, LARGURA_CUPOM * 3))
    linhas.push("")
  }
  
  linhas.push(linhaTracejada())
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Operador"))
  linhas.push("")
  linhas.push("")
  
  return linhas.join("\n")
}

/**
 * Gera comprovante de SANGRIA (retirada de dinheiro do caixa)
 */
export function gerarComprovanteSangria(
  empresa: Empresa,
  filial: Filial | null,
  operador: Operador,
  caixa: Caixa,
  dadosSangria: {
    dataSangria: string
    valor: number
    motivo?: string
    supervisorAutorizou?: string
    sequencial?: number
  }
): string {
  const linhas: string[] = []
  
  // Cabeçalho
  linhas.push(...gerarCabecalho(empresa, filial))
  
  linhas.push(linhaDupla())
  linhas.push(centralizarTexto("*** SANGRIA DE CAIXA ***"))
  linhas.push(centralizarTexto("RETIRADA DE NUMERARIO"))
  linhas.push(linhaDupla())
  
  linhas.push("")
  linhas.push(alinharColunas("Caixa:", caixa.numero.toString().padStart(3, "0")))
  linhas.push(alinharColunas("Data/Hora:", formatarDataHora(dadosSangria.dataSangria)))
  if (dadosSangria.sequencial) {
    linhas.push(alinharColunas("Sequencial:", dadosSangria.sequencial.toString().padStart(6, "0")))
  }
  linhas.push("")
  
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("Operador:", operador.codigo))
  linhas.push(operador.nome)
  linhas.push(linhaTracejada())
  
  linhas.push("")
  linhas.push(alinharColunas("VALOR RETIRADO:", `R$ ${formatarMoeda(dadosSangria.valor)}`))
  linhas.push("")
  
  if (dadosSangria.motivo) {
    linhas.push("Motivo:")
    linhas.push(dadosSangria.motivo.substring(0, LARGURA_CUPOM * 2))
    linhas.push("")
  }
  
  if (dadosSangria.supervisorAutorizou) {
    linhas.push(alinharColunas("Autorizado por:", dadosSangria.supervisorAutorizou))
    linhas.push("")
  }
  
  linhas.push(linhaTracejada())
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Operador"))
  linhas.push("")
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Supervisor"))
  linhas.push("")
  linhas.push("")
  
  return linhas.join("\n")
}

/**
 * Gera comprovante de SUPRIMENTO (entrada de dinheiro no caixa)
 */
export function gerarComprovanteSuprimento(
  empresa: Empresa,
  filial: Filial | null,
  operador: Operador,
  caixa: Caixa,
  dadosSuprimento: {
    dataSuprimento: string
    valor: number
    motivo?: string
    supervisorAutorizou?: string
    sequencial?: number
  }
): string {
  const linhas: string[] = []
  
  // Cabeçalho
  linhas.push(...gerarCabecalho(empresa, filial))
  
  linhas.push(linhaDupla())
  linhas.push(centralizarTexto("*** SUPRIMENTO DE CAIXA ***"))
  linhas.push(centralizarTexto("ENTRADA DE NUMERARIO"))
  linhas.push(linhaDupla())
  
  linhas.push("")
  linhas.push(alinharColunas("Caixa:", caixa.numero.toString().padStart(3, "0")))
  linhas.push(alinharColunas("Data/Hora:", formatarDataHora(dadosSuprimento.dataSuprimento)))
  if (dadosSuprimento.sequencial) {
    linhas.push(alinharColunas("Sequencial:", dadosSuprimento.sequencial.toString().padStart(6, "0")))
  }
  linhas.push("")
  
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("Operador:", operador.codigo))
  linhas.push(operador.nome)
  linhas.push(linhaTracejada())
  
  linhas.push("")
  linhas.push(alinharColunas("VALOR SUPRIDO:", `R$ ${formatarMoeda(dadosSuprimento.valor)}`))
  linhas.push("")
  
  if (dadosSuprimento.motivo) {
    linhas.push("Motivo:")
    linhas.push(dadosSuprimento.motivo.substring(0, LARGURA_CUPOM * 2))
    linhas.push("")
  }
  
  if (dadosSuprimento.supervisorAutorizou) {
    linhas.push(alinharColunas("Autorizado por:", dadosSuprimento.supervisorAutorizou))
    linhas.push("")
  }
  
  linhas.push(linhaTracejada())
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Operador"))
  linhas.push("")
  linhas.push("")
  
  return linhas.join("\n")
}

/**
 * Gera RELATÓRIO DE FECHAMENTO DE CAIXA
 */
export function gerarRelatorioFechamentoCaixa(
  empresa: Empresa,
  filial: Filial | null,
  operador: Operador,
  caixa: Caixa,
  dadosFechamento: {
    dataAbertura: string
    dataFechamento: string
    valorAbertura: number
    valorFechamento: number
    totalVendas: number
    totalCancelamentos: number
    totalSangrias: number
    totalSuprimentos: number
    totalDinheiro: number
    totalCartaoCredito: number
    totalCartaoDebito: number
    totalPix: number
    totalConvenio: number
    totalOutros: number
    qtdVendas: number
    qtdCancelamentos: number
    diferenca: number
    movimentacoes?: Array<{
      tipo: string
      valor: number
      hora: string
      descricao?: string
    }>
  }
): string {
  const linhas: string[] = []
  
  // Cabeçalho
  linhas.push(...gerarCabecalho(empresa, filial))
  
  linhas.push(linhaDupla())
  linhas.push(centralizarTexto("*** FECHAMENTO DE CAIXA ***"))
  linhas.push(linhaDupla())
  
  linhas.push("")
  linhas.push(alinharColunas("Caixa:", caixa.numero.toString().padStart(3, "0")))
  linhas.push(alinharColunas("Operador:", `${operador.codigo}-${truncarTexto(operador.nome, 20)}`))
  linhas.push("")
  
  linhas.push(linhaTracejada())
  linhas.push("PERIODO")
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("Abertura:", formatarDataHora(dadosFechamento.dataAbertura)))
  linhas.push(alinharColunas("Fechamento:", formatarDataHora(dadosFechamento.dataFechamento)))
  
  linhas.push("")
  linhas.push(linhaTracejada())
  linhas.push("RESUMO DE VENDAS")
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("Qtde Vendas:", dadosFechamento.qtdVendas.toString()))
  linhas.push(alinharColunas("Total Vendas:", `R$ ${formatarMoeda(dadosFechamento.totalVendas)}`))
  if (dadosFechamento.qtdCancelamentos > 0) {
    linhas.push(alinharColunas("Qtde Cancelamentos:", dadosFechamento.qtdCancelamentos.toString()))
    linhas.push(alinharColunas("Total Cancelamentos:", `R$ ${formatarMoeda(dadosFechamento.totalCancelamentos)}`))
  }
  
  linhas.push("")
  linhas.push(linhaTracejada())
  linhas.push("FORMAS DE PAGAMENTO")
  linhas.push(linhaTracejada())
  if (dadosFechamento.totalDinheiro > 0) {
    linhas.push(alinharColunas("Dinheiro:", `R$ ${formatarMoeda(dadosFechamento.totalDinheiro)}`))
  }
  if (dadosFechamento.totalCartaoCredito > 0) {
    linhas.push(alinharColunas("Cartao Credito:", `R$ ${formatarMoeda(dadosFechamento.totalCartaoCredito)}`))
  }
  if (dadosFechamento.totalCartaoDebito > 0) {
    linhas.push(alinharColunas("Cartao Debito:", `R$ ${formatarMoeda(dadosFechamento.totalCartaoDebito)}`))
  }
  if (dadosFechamento.totalPix > 0) {
    linhas.push(alinharColunas("PIX:", `R$ ${formatarMoeda(dadosFechamento.totalPix)}`))
  }
  if (dadosFechamento.totalConvenio > 0) {
    linhas.push(alinharColunas("Convenio:", `R$ ${formatarMoeda(dadosFechamento.totalConvenio)}`))
  }
  if (dadosFechamento.totalOutros > 0) {
    linhas.push(alinharColunas("Outros:", `R$ ${formatarMoeda(dadosFechamento.totalOutros)}`))
  }
  
  linhas.push("")
  linhas.push(linhaTracejada())
  linhas.push("MOVIMENTACAO DE CAIXA")
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("Valor Abertura:", `R$ ${formatarMoeda(dadosFechamento.valorAbertura)}`))
  linhas.push(alinharColunas("(+) Entradas:", `R$ ${formatarMoeda(dadosFechamento.totalDinheiro + dadosFechamento.totalSuprimentos)}`))
  linhas.push(alinharColunas("(-) Sangrias:", `R$ ${formatarMoeda(dadosFechamento.totalSangrias)}`))
  linhas.push(linhaTracejada())
  linhas.push(alinharColunas("SALDO ESPERADO:", `R$ ${formatarMoeda(
    dadosFechamento.valorAbertura + dadosFechamento.totalDinheiro + dadosFechamento.totalSuprimentos - dadosFechamento.totalSangrias
  )}`))
  linhas.push(alinharColunas("SALDO INFORMADO:", `R$ ${formatarMoeda(dadosFechamento.valorFechamento)}`))
  
  // Diferença
  const diferenca = dadosFechamento.diferenca
  if (diferenca !== 0) {
    const sinal = diferenca > 0 ? "+" : ""
    linhas.push(alinharColunas("DIFERENCA:", `${sinal}R$ ${formatarMoeda(Math.abs(diferenca))}`))
    if (diferenca < 0) {
      linhas.push(centralizarTexto("*** FALTA DE CAIXA ***"))
    } else {
      linhas.push(centralizarTexto("*** SOBRA DE CAIXA ***"))
    }
  } else {
    linhas.push(alinharColunas("DIFERENCA:", "R$ 0,00"))
    linhas.push(centralizarTexto("*** CAIXA CONFERIDO ***"))
  }
  
  // Movimentações detalhadas (se fornecidas)
  if (dadosFechamento.movimentacoes && dadosFechamento.movimentacoes.length > 0) {
    linhas.push("")
    linhas.push(linhaTracejada())
    linhas.push("MOVIMENTACOES DETALHADAS")
    linhas.push(linhaTracejada())
    for (const mov of dadosFechamento.movimentacoes) {
      const hora = mov.hora.substring(11, 16) // HH:MM
      const tipo = mov.tipo.substring(0, 10).padEnd(10, " ")
      const valor = formatarMoeda(mov.valor).padStart(12, " ")
      linhas.push(`${hora} ${tipo} R$${valor}`)
      if (mov.descricao) {
        linhas.push(`      ${mov.descricao.substring(0, 36)}`)
      }
    }
  }
  
  linhas.push("")
  linhas.push(linhaDupla())
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Operador"))
  linhas.push("")
  linhas.push("")
  linhas.push(centralizarTexto("_".repeat(30)))
  linhas.push(centralizarTexto("Assinatura do Supervisor"))
  linhas.push("")
  linhas.push(centralizarTexto(formatarDataHora(new Date())))
  linhas.push("")
  
  return linhas.join("\n")
}

/**
 * Salva arquivo TXT na pasta configurada via File System API
 */
export async function salvarArquivoTXT(
  conteudo: string,
  nomeArquivo: string,
  directoryHandle: FileSystemDirectoryHandle
): Promise<boolean> {
  try {
    // Criar arquivo com nome único
    const fileHandle = await directoryHandle.getFileHandle(nomeArquivo, { create: true })
    const writable = await fileHandle.createWritable()
    await writable.write(conteudo)
    await writable.close()
    return true
  } catch (error) {
    console.error("Erro ao salvar arquivo TXT:", error)
    return false
  }
}

/**
 * Gera nome de arquivo único para o cupom
 */
export function gerarNomeArquivo(tipo: string, numero?: number | string): string {
  const agora = new Date()
  const timestamp = agora.toISOString().replace(/[-:T]/g, "").substring(0, 14)
  const numeroStr = numero ? `_${numero}` : ""
  return `${tipo}${numeroStr}_${timestamp}.txt`
}
