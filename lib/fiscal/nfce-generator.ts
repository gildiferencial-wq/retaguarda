/**
 * Gerador de XML para NFC-e (Nota Fiscal de Consumidor Eletronica)
 * Versao: 4.00
 * 
 * Referencia: Manual de Orientacao do Contribuinte NF-e/NFC-e
 * https://www.nfe.fazenda.gov.br/portal/listaConteudo.aspx?tipoConteudo=/fwLvLUSmU8=
 */

// Codigos UF IBGE
const UF_IBGE: Record<string, string> = {
  AC: "12", AL: "27", AM: "13", AP: "16", BA: "29", CE: "23", DF: "53", ES: "32",
  GO: "52", MA: "21", MG: "31", MS: "50", MT: "51", PA: "15", PB: "25", PE: "26",
  PI: "22", PR: "41", RJ: "33", RN: "24", RO: "11", RR: "14", RS: "43", SC: "42",
  SE: "28", SP: "35", TO: "17"
}

// Mapear tipo de pagamento para codigo tPag (Tabela 4.3.1)
function getTipoPagamento(tipo: string): string {
  const tipoUpper = tipo.toUpperCase().replace(/[_-]/g, " ")
  if (tipoUpper.includes("DINHEIRO") || tipoUpper === "ESPECIE") return "01"
  if (tipoUpper.includes("CHEQUE")) return "02"
  if (tipoUpper.includes("CREDITO") || tipoUpper.includes("CARTAO CREDITO")) return "03"
  if (tipoUpper.includes("DEBITO") || tipoUpper.includes("CARTAO DEBITO")) return "04"
  if (tipoUpper.includes("LOJA") || tipoUpper.includes("CREDITO LOJA") || tipoUpper.includes("CREDIARIO")) return "05"
  if (tipoUpper.includes("ALIMENTACAO") || tipoUpper.includes("VALE ALIMENTACAO")) return "10"
  if (tipoUpper.includes("REFEICAO") || tipoUpper.includes("VALE REFEICAO")) return "11"
  if (tipoUpper.includes("PRESENTE") || tipoUpper.includes("VALE PRESENTE")) return "12"
  if (tipoUpper.includes("COMBUSTIVEL") || tipoUpper.includes("VALE COMBUSTIVEL")) return "13"
  if (tipoUpper.includes("DUPLICATA") || tipoUpper.includes("BOLETO")) return "14"
  if (tipoUpper.includes("BOLETO BANCARIO")) return "15"
  if (tipoUpper.includes("DEPOSITO")) return "16"
  if (tipoUpper.includes("PIX")) return "17"
  if (tipoUpper.includes("TRANSFERENCIA") || tipoUpper.includes("TED") || tipoUpper.includes("DOC")) return "18"
  if (tipoUpper.includes("CASHBACK")) return "19"
  if (tipoUpper.includes("SEM PAGAMENTO") || tipoUpper === "SEM") return "90"
  return "99" // Outros
}

// Formatar numero com zeros a esquerda
function pad(value: number | string, length: number): string {
  return String(value).padStart(length, "0")
}

// Formatar valor monetario para XML (2 casas, sem separador de milhar)
function formatMoney(value: number): string {
  return (value || 0).toFixed(2)
}

// Formatar quantidade para XML (ate 4 casas)
function formatQtd(value: number): string {
  // Remover casas decimais desnecessarias
  const formatted = (value || 0).toFixed(4)
  return formatted.replace(/\.?0+$/, "") || "0"
}

// Remover acentos e caracteres especiais
function removeAccents(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s.,;:()/-]/g, "")
    .substring(0, 60)
}

// Gerar codigo numerico aleatorio (8 digitos)
function gerarCodigoNumerico(): string {
  return String(Math.floor(10000000 + Math.random() * 90000000))
}

// Calcular digito verificador da chave NFC-e (modulo 11)
function calcularDV(chave43: string): string {
  const pesos = [2, 3, 4, 5, 6, 7, 8, 9]
  let soma = 0
  let pesoIndex = 0
  
  for (let i = chave43.length - 1; i >= 0; i--) {
    soma += parseInt(chave43[i]) * pesos[pesoIndex]
    pesoIndex = (pesoIndex + 1) % pesos.length
  }
  
  const resto = soma % 11
  const dv = 11 - resto
  
  if (dv === 0 || dv === 1 || dv >= 11) return "0"
  return String(dv)
}

// Gerar QR Code da NFC-e
function gerarQRCode(
  chave: string,
  ambiente: string,
  csc: string,
  idCsc: string,
  urlQrCode: string
): string {
  const crypto = require("crypto")
  
  // Parametros para hash
  const params = `chNFe=${chave}&nVersao=2&tpAmb=${ambiente}&cDest=&dhEmi=&vNF=&vICMS=&digVal=&cIdToken=${idCsc}`
  const hashContent = params + csc
  const hash = crypto.createHash("sha1").update(hashContent).digest("hex").toUpperCase()
  
  // URL completa do QR Code
  const qrCodeContent = `${urlQrCode}?${params}&cHashQRCode=${hash}`
  
  return qrCodeContent
}

interface ItemNFCe {
  sequencia: number
  codigo_produto: string
  descricao_produto: string
  ncm: string | null
  cean: string | null
  cest: string | null
  origem_mercadoria: string
  quantidade: number
  unidade: string
  preco_unitario: number
  preco_total: number
  preco_final: number
  desconto: number
  cfop: string
  cst_icms: string
  aliquota_icms: number
  cst_pis: string
  aliquota_pis: number
  cst_cofins: string
  aliquota_cofins: number
  origem: string
}

interface PagamentoNFCe {
  tipo: string
  valor: number
  cnpj_credenciadora?: string
  bandeira?: string
  numero_autorizacao?: string
}

interface VendaNFCe {
  id: string
  data_venda: string
  valor_subtotal: number
  valor_desconto: number
  valor_total: number
  troco: number
}

interface EmpresaNFCe {
  cnpj: string
  inscricao_estadual: string
  razao_social: string
  nome_fantasia: string
  uf: string
  codigo_municipio: string
  municipio: string
  logradouro: string
  numero: string
  bairro: string
  cep: string
  telefone?: string
  ambiente_nfce: string
  serie_nfce: string
  csc_nfce: string
  id_csc_nfce: string
}

interface FilialNFCe {
  cnpj?: string
  inscricao_estadual?: string
  razao_social?: string
  nome_fantasia?: string
  uf?: string
  codigo_municipio?: string
  municipio?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cep?: string
  telefone?: string
  ambiente_nfce?: string
  serie_nfce?: string
  csc_nfce?: string
  id_csc_nfce?: string
}

// URLs QR Code por UF (producao)
const URL_QRCODE_PROD: Record<string, string> = {
  AM: "https://sistemas.sefaz.am.gov.br/nfceweb-hom/consultarNFCe.jsp",
  GO: "http://nfe.sefaz.go.gov.br/nfeweb/sites/nfce/danfeNFCe",
  MG: "https://nfce.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml",
  MS: "http://www.dfe.ms.gov.br/nfce/qrcode",
  MT: "http://www.sefaz.mt.gov.br/nfce/consultanfce",
  PR: "http://www.nfce.pr.gov.br/nfce/qrcode",
  RS: "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx",
  SP: "https://www.nfce.fazenda.sp.gov.br/qrcode",
  // SVRS (demais estados)
  SVRS: "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"
}

// URLs QR Code por UF (homologacao)
const URL_QRCODE_HOM: Record<string, string> = {
  AM: "https://sistemas.sefaz.am.gov.br/nfceweb-hom/consultarNFCe.jsp",
  GO: "http://homolog.sefaz.go.gov.br/nfeweb/sites/nfce/danfeNFCe",
  MG: "https://nfce.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml",
  MS: "http://www.dfe.ms.gov.br/nfce/qrcode",
  MT: "http://homologacao.sefaz.mt.gov.br/nfce/consultanfce",
  PR: "http://www.nfce.pr.gov.br/nfce/qrcode",
  RS: "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx",
  SP: "https://homologacao.nfce.fazenda.sp.gov.br/qrcode",
  SVRS: "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"
}

// Estados que usam SVRS
const UF_SVRS = ["AC", "AL", "AP", "BA", "CE", "DF", "ES", "MA", "PA", "PB", "PE", "PI", "RJ", "RN", "RO", "RR", "SC", "SE", "TO"]

function getUrlQRCode(uf: string, ambiente: string): string {
  const urls = ambiente === "1" ? URL_QRCODE_PROD : URL_QRCODE_HOM
  if (urls[uf]) return urls[uf]
  if (UF_SVRS.includes(uf)) return urls["SVRS"]
  return urls["SVRS"]
}

export function gerarXMLNFCe(
  empresa: EmpresaNFCe,
  venda: VendaNFCe,
  itens: ItemNFCe[],
  pagamentos: PagamentoNFCe[],
  numeroNFCe: number,
  cpfCnpjConsumidor?: string,
  filial?: FilialNFCe | null
): { xml: string; chaveAcesso: string; qrCodeUrl: string; urlChave: string } {
  // Usar dados da filial se disponivel, senao da empresa
  const emitente = {
    cnpj: filial?.cnpj || empresa.cnpj,
    ie: filial?.inscricao_estadual || empresa.inscricao_estadual,
    razaoSocial: filial?.razao_social || empresa.razao_social,
    fantasia: filial?.nome_fantasia || empresa.nome_fantasia,
    uf: filial?.uf || empresa.uf,
    cMun: filial?.codigo_municipio || empresa.codigo_municipio,
    xMun: filial?.municipio || empresa.municipio,
    logradouro: filial?.logradouro || empresa.logradouro,
    numero: filial?.numero || empresa.numero,
    bairro: filial?.bairro || empresa.bairro,
    cep: filial?.cep || empresa.cep,
    fone: filial?.telefone || empresa.telefone,
    ambiente: filial?.ambiente_nfce || empresa.ambiente_nfce || "2",
    serie: filial?.serie_nfce || empresa.serie_nfce || "1",
    csc: filial?.csc_nfce || empresa.csc_nfce || "",
    idCsc: filial?.id_csc_nfce || empresa.id_csc_nfce || "1"
  }
  
  const cUF = UF_IBGE[emitente.uf] || "35"
  const ambiente = emitente.ambiente
  const serie = emitente.serie
  const dataEmissao = new Date()
  const anoMes = `${dataEmissao.getFullYear().toString().substring(2)}${pad(dataEmissao.getMonth() + 1, 2)}`
  const cNF = gerarCodigoNumerico()
  const tpEmis = "1" // Normal
  const mod = "65" // NFC-e
  
  // Formatar CNPJ (remover pontuacao)
  const cnpjLimpo = emitente.cnpj.replace(/\D/g, "")
  
  // Montar chave de 43 digitos
  const chave43 = `${cUF}${anoMes}${cnpjLimpo}${mod}${pad(serie, 3)}${pad(numeroNFCe, 9)}${tpEmis}${cNF}`
  const dv = calcularDV(chave43)
  const chaveCompleta = chave43 + dv
  const idNFe = `NFe${chaveCompleta}`
  
  // Data/hora emissao no formato ISO
  const dhEmi = dataEmissao.toISOString().replace(/\.\d{3}Z$/, "-03:00")
  
  // Calcular totais
  let vProd = 0
  let vDesc = 0
  let vBC = 0
  let vICMS = 0
  let vPIS = 0
  let vCOFINS = 0
  
  // Gerar XML dos itens (det)
  let xmlItens = ""
  itens.forEach((item, index) => {
    const nItem = index + 1
    const vProdItem = item.preco_final || item.preco_total
    const vDescItem = item.desconto || 0
    
    vProd += vProdItem
    vDesc += vDescItem
    
    // NCM obrigatorio - usar 00000000 se nao informado
    const ncm = item.ncm?.replace(/\D/g, "") || "00000000"
    
    // CEAN (codigo de barras) - usar SEM GTIN se nao informado
    const cEAN = item.cean?.replace(/\D/g, "") || "SEM GTIN"
    const cEANTrib = cEAN
    
    // CFOP para NFC-e (venda interna)
    const cfop = item.cfop || "5102"
    
    // Unidade
    const uCom = (item.unidade || "UN").toUpperCase().substring(0, 6)
    
    // CST ICMS para Simples Nacional = CSOSN
    // Para regime normal usar CST
    // Vamos usar ICMS00 com CST 00 (tributacao normal) como padrao
    const cstIcms = item.cst_icms || "00"
    const pICMS = item.aliquota_icms || 0
    const vBCItem = vProdItem - vDescItem
    const vICMSItem = vBCItem * (pICMS / 100)
    
    vBC += vBCItem
    vICMS += vICMSItem
    
    // PIS e COFINS
    const cstPis = item.cst_pis || "01"
    const cstCofins = item.cst_cofins || "01"
    
    xmlItens += `<det nItem="${nItem}"><prod><cProd>${item.codigo_produto}</cProd><cEAN>${cEAN}</cEAN><xProd>${removeAccents(item.descricao_produto)}</xProd><NCM>${ncm}</NCM>${item.cest ? `<CEST>${item.cest}</CEST>` : ""}<CFOP>${cfop}</CFOP><uCom>${uCom}</uCom><qCom>${formatQtd(item.quantidade)}</qCom><vUnCom>${formatMoney(item.preco_unitario)}</vUnCom><vProd>${formatMoney(vProdItem)}</vProd><cEANTrib>${cEANTrib}</cEANTrib><uTrib>${uCom}</uTrib><qTrib>${formatQtd(item.quantidade)}</qTrib><vUnTrib>${formatMoney(item.preco_unitario)}</vUnTrib>${vDescItem > 0 ? `<vDesc>${formatMoney(vDescItem)}</vDesc>` : ""}<indTot>1</indTot></prod><imposto><ICMS><ICMS00><orig>${item.origem || "0"}</orig><CST>${cstIcms}</CST><modBC>3</modBC><vBC>${formatMoney(vBCItem)}</vBC><pICMS>${formatMoney(pICMS)}</pICMS><vICMS>${formatMoney(vICMSItem)}</vICMS></ICMS00></ICMS><PIS><PISAliq><CST>${cstPis}</CST><vBC>${formatMoney(vBCItem)}</vBC><pPIS>0.00</pPIS><vPIS>0.00</vPIS></PISAliq></PIS><COFINS><COFINSAliq><CST>${cstCofins}</CST><vBC>${formatMoney(vBCItem)}</vBC><pCOFINS>0.00</pCOFINS><vCOFINS>0.00</vCOFINS></COFINSAliq></COFINS></imposto></det>`
  })
  
  // Total da NFC-e
  const vNF = vProd - vDesc
  
  // Gerar XML dos pagamentos
  let xmlDetPag = ""
  let vTotalPag = 0
  
  pagamentos.forEach(pag => {
    const tPag = getTipoPagamento(pag.tipo)
    vTotalPag += pag.valor
    
    // Se for cartao (03 ou 04), incluir dados da credenciadora
    if ((tPag === "03" || tPag === "04") && pag.cnpj_credenciadora) {
      xmlDetPag += `<detPag><tPag>${tPag}</tPag><vPag>${formatMoney(pag.valor)}</vPag><card><tpIntegra>2</tpIntegra><CNPJ>${pag.cnpj_credenciadora.replace(/\D/g, "")}</CNPJ><tBand>${pag.bandeira || "99"}</tBand><cAut>${pag.numero_autorizacao || "000000"}</cAut></card></detPag>`
    } else {
      xmlDetPag += `<detPag><tPag>${tPag}</tPag><vPag>${formatMoney(pag.valor)}</vPag></detPag>`
    }
  })
  
  // Troco - calcular corretamente
  const vTroco = vTotalPag > vNF ? (vTotalPag - vNF) : 0
  
  // QR Code
  const urlQrCode = getUrlQRCode(emitente.uf, ambiente)
  const qrCodeContent = gerarQRCode(chaveCompleta, ambiente, emitente.csc, emitente.idCsc, urlQrCode)
  
  // URL de consulta
  const urlChave = ambiente === "1" 
    ? "https://www.nfce.fazenda.sp.gov.br/consulta" 
    : "https://homologacao.nfce.fazenda.sp.gov.br/consulta"
  
  // Destinatario (opcional para NFC-e)
  let xmlDest = ""
  if (cpfCnpjConsumidor && cpfCnpjConsumidor.replace(/\D/g, "").length > 0) {
    const docLimpo = cpfCnpjConsumidor.replace(/\D/g, "")
    if (docLimpo.length === 11) {
      xmlDest = `<dest><CPF>${docLimpo}</CPF><xNome>CONSUMIDOR</xNome><indIEDest>9</indIEDest></dest>`
    } else if (docLimpo.length === 14) {
      xmlDest = `<dest><CNPJ>${docLimpo}</CNPJ><xNome>CONSUMIDOR</xNome><indIEDest>9</indIEDest></dest>`
    }
  }
  
  // Montar XML completo - seguindo estritamente o schema da NFC-e 4.00
  const xml = `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe versao="4.00" Id="${idNFe}"><ide><cUF>${cUF}</cUF><cNF>${cNF}</cNF><natOp>VENDA</natOp><mod>${mod}</mod><serie>${serie}</serie><nNF>${numeroNFCe}</nNF><dhEmi>${dhEmi}</dhEmi><tpNF>1</tpNF><idDest>1</idDest><cMunFG>${emitente.cMun}</cMunFG><tpImp>4</tpImp><tpEmis>${tpEmis}</tpEmis><cDV>${dv}</cDV><tpAmb>${ambiente}</tpAmb><finNFe>1</finNFe><indFinal>1</indFinal><indPres>1</indPres><procEmi>0</procEmi><verProc>1.0</verProc></ide><emit><CNPJ>${cnpjLimpo}</CNPJ><xNome>${removeAccents(emitente.razaoSocial)}</xNome>${emitente.fantasia ? `<xFant>${removeAccents(emitente.fantasia)}</xFant>` : ""}<enderEmit><xLgr>${removeAccents(emitente.logradouro)}</xLgr><nro>${emitente.numero}</nro><xBairro>${removeAccents(emitente.bairro)}</xBairro><cMun>${emitente.cMun}</cMun><xMun>${removeAccents(emitente.xMun)}</xMun><UF>${emitente.uf}</UF><CEP>${emitente.cep.replace(/\D/g, "")}</CEP><cPais>1058</cPais><xPais>BRASIL</xPais>${emitente.fone ? `<fone>${emitente.fone.replace(/\D/g, "")}</fone>` : ""}</enderEmit><IE>${emitente.ie.replace(/\D/g, "")}</IE><CRT>3</CRT></emit>${xmlDest}${xmlItens}<total><ICMSTot><vBC>${formatMoney(vBC)}</vBC><vICMS>${formatMoney(vICMS)}</vICMS><vICMSDeson>0.00</vICMSDeson><vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>${formatMoney(vProd)}</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>${formatMoney(vDesc)}</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol><vPIS>${formatMoney(vPIS)}</vPIS><vCOFINS>${formatMoney(vCOFINS)}</vCOFINS><vOutro>0.00</vOutro><vNF>${formatMoney(vNF)}</vNF></ICMSTot></total><transp><modFrete>9</modFrete></transp><pag>${xmlDetPag}${vTroco > 0 ? `<vTroco>${formatMoney(vTroco)}</vTroco>` : ""}</pag><infAdic><infCpl>Documento emitido por ME ou EPP optante pelo Simples Nacional</infCpl></infAdic></infNFe><infNFeSupl><qrCode><![CDATA[${qrCodeContent}]]></qrCode><urlChave>${urlChave}</urlChave></infNFeSupl></NFe>`
  
  return { xml, chaveAcesso: chaveCompleta, qrCodeUrl: qrCodeContent, urlChave }
}
