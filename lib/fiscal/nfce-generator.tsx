/**
 * Gerador de XML NFC-e conforme layout 4.00
 * Gera o XML da NFC-e com base nos dados da venda, empresa e itens.
 */
import * as crypto from "crypto"

// URLs de consulta NFC-e por UF
const URL_CONSULTA_NFCE: Record<string, Record<string, string>> = {
  "1": { // Producao
    SP: "https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx",
    SVRS: "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx",
  },
  "2": { // Homologacao
    SP: "https://www.homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx",
    SVRS: "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx",
  },
}

function getUrlConsulta(uf: string, ambiente: string): string {
  const urls = URL_CONSULTA_NFCE[ambiente] || URL_CONSULTA_NFCE["2"]
  return urls[uf] || urls["SVRS"] || urls["SP"]
}

function getUrlChave(uf: string, ambiente: string): string {
  if (ambiente === "1") {
    if (uf === "SP") return "https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica"
    return "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"
  }
  if (uf === "SP") return "https://www.homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica"
  return "https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx"
}

interface EmpresaNFCe {
  cnpj: string
  razao_social: string
  nome_fantasia?: string
  inscricao_estadual?: string
  logradouro?: string
  numero?: string
  bairro?: string
  cidade?: string
  uf?: string
  cep?: string
  codigo_municipio?: string
  codigo_ibge_municipio?: string
  regime_tributario?: string
  crt?: string
  ambiente_nfce?: string
  serie_nfce?: number
  numero_nfce_atual?: number
  csc_nfce?: string
  id_csc_nfce?: string
}

interface VendaNFCe {
  id: string
  data_venda: string
  valor_subtotal: number
  valor_desconto: number
  valor_total: number
  troco: number
  cpf_cnpj_consumidor?: string | null
  }

interface ItemNFCe {
  sequencia: number
  codigo_produto: string
  descricao_produto: string
  ncm?: string | null
  cean?: string | null
  quantidade: number
  unidade?: string
  preco_unitario: number
  preco_total: number
  preco_final?: number
  desconto?: number
  cfop?: string
  cst_icms?: string
  aliquota_icms?: number
  cst_pis?: string
  aliquota_pis?: number
  cst_cofins?: string
  aliquota_cofins?: number
  origem?: string
  cest?: string | null
  origem_mercadoria?: string | null
}

interface PagamentoNFCe {
  tipo: string
  valor: number
  // Dados do cartao (obrigatorios para cartao credito/debito)
  cnpj_credenciadora?: string
  bandeira?: string // 01=Visa, 02=Master, 03=Amex, 04=Sorocred, 05=Diners, 06=Elo, 07=Hipercard, 08=Aura, 09=Cabal, 99=Outros
  numero_autorizacao?: string
}

// Mapa de formas de pagamento para codigo NFC-e
const MAPA_FORMA_PGTO: Record<string, string> = {
  DINHEIRO: "01",
  CHEQUE: "02",
  CARTAO_CREDITO: "03",
  CARTAO_DEBITO: "04",
  CREDITO_LOJA: "05",
  VALE_ALIMENTACAO: "10",
  VALE_REFEICAO: "11",
  VALE_PRESENTE: "12",
  VALE_COMBUSTIVEL: "13",
  PIX: "17",
  TRANSFERENCIA: "18",
  OUTROS: "99",
}

function getCodigoPagamento(tipo: string): string {
  const tipoUpper = tipo.toUpperCase().replace(/\s+/g, "_").replace(/-/g, "_")
  return MAPA_FORMA_PGTO[tipoUpper] || "99"
}

/**
 * Limpa caracteres invalidos para XML da SEFAZ
 * Remove acentos, caracteres especiais e trunca no tamanho maximo
 */
function sanitizeXml(text: string, maxLen: number = 60): string {
  return text
    .replace(/&/g, "E")
    .replace(/</g, "")
    .replace(/>/g, "")
    .replace(/"/g, "")
    .replace(/'/g, "")
    .replace(/[\x00-\x1F\x7F]/g, "") // caracteres de controle
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove acentos
    .substring(0, maxLen)
    .trim()
}

/**
 * Gera a chave de acesso de 44 digitos da NFC-e
 */
function gerarChaveAcesso(
  cUF: string,
  aamm: string,
  cnpj: string,
  mod: string,
  serie: string,
  nNF: string,
  tpEmis: string,
  cNF: string,
): string {
  const chave = `${cUF}${aamm}${cnpj}${mod}${serie}${nNF}${tpEmis}${cNF}`

  // Calcular digito verificador (modulo 11)
  let soma = 0
  let peso = 2
  for (let i = chave.length - 1; i >= 0; i--) {
    soma += Number.parseInt(chave[i]) * peso
    peso = peso >= 9 ? 2 : peso + 1
  }
  const resto = soma % 11
  const dv = resto < 2 ? 0 : 11 - resto

  return chave + dv
}

// Codigos UF IBGE
const UF_CODIGO: Record<string, string> = {
  AC: "12", AL: "27", AP: "16", AM: "13", BA: "29", CE: "23", DF: "53",
  ES: "32", GO: "52", MA: "21", MT: "51", MS: "50", MG: "31", PA: "15",
  PB: "25", PR: "41", PE: "26", PI: "22", RJ: "33", RN: "24", RS: "43",
  RO: "11", RR: "14", SC: "42", SP: "35", SE: "28", TO: "17",
}

/**
 * Gera o XML da NFC-e (modelo 65) conforme layout 4.00
 * Retorna o XML sem assinatura e a chave de acesso
 */
export function gerarXMLNFCe(
  empresa: EmpresaNFCe,
  venda: VendaNFCe,
  itens: ItemNFCe[],
  pagamentos: PagamentoNFCe[],
  numeroNFCe: number,
): { xml: string; chaveAcesso: string } {
  const dataEmissao = new Date(venda.data_venda || new Date())
  const aamm = dataEmissao.toISOString().slice(2, 4) + dataEmissao.toISOString().slice(5, 7)
  const dhEmi = dataEmissao.toISOString().replace(/\.\d{3}Z/, "-03:00")

  const uf = empresa.uf || "SP"
  const cUF = UF_CODIGO[uf] || "35"
  const ambiente = empresa.ambiente_nfce || "2" // 1=Producao, 2=Homologacao
  const serie = String(empresa.serie_nfce || 1).padStart(3, "0")
  const nNF = String(numeroNFCe).padStart(9, "0")
  const cnpjLimpo = (empresa.cnpj || "").replace(/\D/g, "").padStart(14, "0")
  const cNF = String(Math.floor(Math.random() * 99999999)).padStart(8, "0")
  const tpEmis = "1" // Normal
  const crt = empresa.crt || empresa.regime_tributario || "1" // 1=Simples Nacional

  const chaveAcesso = gerarChaveAcesso(cUF, aamm, cnpjLimpo, "65", serie, nNF, tpEmis, cNF)

  // codigo municipio - usar do cadastro (codigo_ibge_municipio tem prioridade)
  const cMunFG = empresa.codigo_ibge_municipio || empresa.codigo_municipio || "3550308"

  const cepLimpo = (empresa.cep || "").replace(/\D/g, "")
  const ieLimpa = (empresa.inscricao_estadual || "").replace(/\D/g, "")

  // Determinar CSOSN ou CST baseado no CRT
  const isSimples = crt === "1" || crt === "2" // 1=Simples, 2=Simples Excesso
  
  // XML dos itens
  const xmlItens = itens.map((item, idx) => {
    const nItem = idx + 1
    const ncm = (item.ncm || "00000000").replace(/\D/g, "").padStart(8, "0").substring(0, 8)
    const ceanRaw = (item.cean || "").replace(/\D/g, "")
    const cean = ceanRaw.length >= 8 ? ceanRaw : "SEM GTIN"
    const cfop = item.cfop || "5102"
    const unidade = (item.unidade || "UN").toUpperCase()
    const vProd = (item.quantidade * item.preco_unitario).toFixed(2)
    const vDesc = item.desconto && item.desconto > 0 ? `<vDesc>${item.desconto.toFixed(2)}</vDesc>` : ""
    const vItem = (item.preco_final || item.preco_total || Number(vProd)).toFixed(2)
    const origem = item.origem_mercadoria || item.origem || "0"
    const cestTag = item.cest ? `<CEST>${String(item.cest).replace(/\D/g, "").padStart(7, "0").substring(0, 7)}</CEST>` : ""

    let impostoXml = ""
    if (isSimples) {
      // Simples Nacional - usar CSOSN com tag correta para cada faixa
      const csosn = item.cst_icms || "102"
      if (csosn === "101") {
        // ICMSSN101 - Tributada com permissao de credito
        const aliq = (item.aliquota_icms || 0).toFixed(2)
        const vCredICMS = ((Number(vItem) * (item.aliquota_icms || 0)) / 100).toFixed(2)
        impostoXml = `<ICMS><ICMSSN101><orig>${origem}</orig><CSOSN>101</CSOSN><pCredSN>${aliq}</pCredSN><vCredICMSSN>${vCredICMS}</vCredICMSSN></ICMSSN101></ICMS>`
      } else if (csosn === "102" || csosn === "103" || csosn === "300" || csosn === "400") {
        impostoXml = `<ICMS><ICMSSN102><orig>${origem}</orig><CSOSN>${csosn}</CSOSN></ICMSSN102></ICMS>`
      } else if (csosn === "500") {
        // ICMSSN500 - ICMS cobrado anteriormente por ST
        impostoXml = `<ICMS><ICMSSN500><orig>${origem}</orig><CSOSN>500</CSOSN></ICMSSN500></ICMS>`
      } else if (csosn === "900") {
        // ICMSSN900 - Outros
        impostoXml = `<ICMS><ICMSSN900><orig>${origem}</orig><CSOSN>900</CSOSN><modBC>3</modBC><vBC>0.00</vBC><pICMS>0.00</pICMS><vICMS>0.00</vICMS></ICMSSN900></ICMS>`
      } else {
        // Fallback para 102
        impostoXml = `<ICMS><ICMSSN102><orig>${origem}</orig><CSOSN>102</CSOSN></ICMSSN102></ICMS>`
      }
    } else {
      // Regime Normal - usar CST
      const cst = item.cst_icms || "00"
      if (cst === "00") {
        const aliqICMS = (item.aliquota_icms || 0).toFixed(2)
        const vBC = vItem
        const vICMS = ((Number(vItem) * (item.aliquota_icms || 0)) / 100).toFixed(2)
        impostoXml = `<ICMS><ICMS00><orig>${origem}</orig><CST>${cst}</CST><modBC>3</modBC><vBC>${vBC}</vBC><pICMS>${aliqICMS}</pICMS><vICMS>${vICMS}</vICMS></ICMS00></ICMS>`
      } else if (cst === "40" || cst === "41" || cst === "50") {
        impostoXml = `<ICMS><ICMS40><orig>${origem}</orig><CST>${cst}</CST></ICMS40></ICMS>`
      } else if (cst === "60") {
        impostoXml = `<ICMS><ICMS60><orig>${origem}</orig><CST>60</CST><vBCSTRet>0.00</vBCSTRet><pST>0.00</pST><vICMSSubstituto>0.00</vICMSSubstituto><vICMSSTRet>0.00</vICMSSTRet></ICMS60></ICMS>`
      } else {
        impostoXml = `<ICMS><ICMS40><orig>${origem}</orig><CST>${cst}</CST></ICMS40></ICMS>`
      }
    }

    // PIS - para Simples Nacional, usar CST 49 (Outras Operacoes)
    const cstPis = isSimples ? "49" : (item.cst_pis || "01")
    let pisXml = ""
    if (cstPis === "01" || cstPis === "02") {
      const aliqPis = (item.aliquota_pis || 0.65).toFixed(4)
      const vPis = ((Number(vItem) * (item.aliquota_pis || 0.65)) / 100).toFixed(2)
      pisXml = `<PIS><PISAliq><CST>${cstPis}</CST><vBC>${vItem}</vBC><pPIS>${aliqPis}</pPIS><vPIS>${vPis}</vPIS></PISAliq></PIS>`
    } else if (cstPis === "04" || cstPis === "05" || cstPis === "06" || cstPis === "07" || cstPis === "08" || cstPis === "09") {
      pisXml = `<PIS><PISNT><CST>${cstPis}</CST></PISNT></PIS>`
    } else if (cstPis === "49" || cstPis === "99") {
      pisXml = `<PIS><PISOutr><CST>${cstPis}</CST><vBC>0.00</vBC><pPIS>0.00</pPIS><vPIS>0.00</vPIS></PISOutr></PIS>`
    } else {
      pisXml = `<PIS><PISNT><CST>${cstPis}</CST></PISNT></PIS>`
    }

    // COFINS - para Simples Nacional, usar CST 49 (Outras Operacoes)
    const cstCofins = isSimples ? "49" : (item.cst_cofins || "01")
    let cofinsXml = ""
    if (cstCofins === "01" || cstCofins === "02") {
      const aliqCofins = (item.aliquota_cofins || 3.0).toFixed(4)
      const vCofins = ((Number(vItem) * (item.aliquota_cofins || 3.0)) / 100).toFixed(2)
      cofinsXml = `<COFINS><COFINSAliq><CST>${cstCofins}</CST><vBC>${vItem}</vBC><pCOFINS>${aliqCofins}</pCOFINS><vCOFINS>${vCofins}</vCOFINS></COFINSAliq></COFINS>`
    } else if (cstCofins === "04" || cstCofins === "05" || cstCofins === "06" || cstCofins === "07" || cstCofins === "08" || cstCofins === "09") {
      cofinsXml = `<COFINS><COFINSNT><CST>${cstCofins}</CST></COFINSNT></COFINS>`
    } else if (cstCofins === "49" || cstCofins === "99") {
      cofinsXml = `<COFINS><COFINSOutr><CST>${cstCofins}</CST><vBC>0.00</vBC><pCOFINS>0.00</pCOFINS><vCOFINS>0.00</vCOFINS></COFINSOutr></COFINS>`
    } else {
      cofinsXml = `<COFINS><COFINSNT><CST>${cstCofins}</CST></COFINSNT></COFINS>`
    }

    // Em homologacao, o 1o item DEVE ter descricao padrao (regra 373 SEFAZ)
    const xProdOriginal = sanitizeXml(item.descricao_produto || "PRODUTO", 120)
    const xProd = (ambiente === "2" && nItem === 1)
      ? "NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL"
      : xProdOriginal
    const cProd = sanitizeXml(item.codigo_produto || String(nItem), 60)
    return `<det nItem="${nItem}"><prod><cProd>${cProd}</cProd><cEAN>${cean}</cEAN><xProd>${xProd}</xProd><NCM>${ncm}</NCM>${cestTag}<CFOP>${cfop}</CFOP><uCom>${unidade}</uCom><qCom>${item.quantidade.toFixed(4)}</qCom><vUnCom>${item.preco_unitario.toFixed(4)}</vUnCom><vProd>${vProd}</vProd>${vDesc}<cEANTrib>${cean}</cEANTrib><uTrib>${unidade}</uTrib><qTrib>${item.quantidade.toFixed(4)}</qTrib><vUnTrib>${item.preco_unitario.toFixed(4)}</vUnTrib><indTot>1</indTot></prod><imposto>${impostoXml}${pisXml}${cofinsXml}</imposto></det>`
  }).join("")

  // Totais
  const vProd = itens.reduce((s, i) => s + i.quantidade * i.preco_unitario, 0).toFixed(2)
  const vDesc = venda.valor_desconto > 0 ? venda.valor_desconto.toFixed(2) : "0.00"
  const vNF = venda.valor_total.toFixed(2)

  // Pagamentos (NFC-e 4.00 - indPag foi removido do schema)
  const xmlPagamentos = pagamentos.map((p) => {
    const tPag = getCodigoPagamento(p.tipo)
    
    // Para cartao credito (03) ou debito (04), incluir dados do cartao
    // Campos obrigatorios: tpIntegra, CNPJ, tBand, cAut
    let cardXml = ""
    if (tPag === "03" || tPag === "04") {
      // tpIntegra: 1=integrado, 2=nao integrado
      const tpIntegra = "2" // Nao integrado (TEF nao usado)
      // CNPJ da credenciadora (usar CIELO como padrao se nao informado)
      const cnpjCred = (p.cnpj_credenciadora || "01027058000191").replace(/\D/g, "")
      // Bandeira: 01=Visa, 02=Master, 03=Amex, 99=Outros
      const tBand = p.bandeira || "99"
      // Numero autorizacao (usar valor fixo se nao informado)
      const cAut = p.numero_autorizacao || "000000"
      
      cardXml = `<card><tpIntegra>${tpIntegra}</tpIntegra><CNPJ>${cnpjCred}</CNPJ><tBand>${tBand}</tBand><cAut>${cAut}</cAut></card>`
    }
    
    return `<detPag><tPag>${tPag}</tPag><vPag>${p.valor.toFixed(2)}</vPag>${cardXml}</detPag>`
  }).join("")

  // Tratar troco para evitar NaN
  const trocoValido = Number(venda.troco) || 0
  const vTroco = !isNaN(trocoValido) && trocoValido > 0 ? `<vTroco>${trocoValido.toFixed(2)}</vTroco>` : ""

  // Montar tag <dest> - NFC-e: so incluir se CPF/CNPJ informado
  const cpfCnpjOriginal = venda.cpf_cnpj_consumidor || ""
  const cpfCnpj = cpfCnpjOriginal.replace(/\D/g, "")
  
  let destXml = ""
  if (cpfCnpj.length === 11) {
    destXml = `<dest><CPF>${cpfCnpj}</CPF><xNome>CONSUMIDOR</xNome><indIEDest>9</indIEDest></dest>`
  } else if (cpfCnpj.length === 14) {
    destXml = `<dest><CNPJ>${cpfCnpj}</CNPJ><xNome>CONSUMIDOR</xNome><indIEDest>9</indIEDest></dest>`
  }

  // Gerar QR Code NFC-e - Formato v2 conforme NT 2015/002
  // idCSC deve ser numerico sem zeros a esquerda
  const cscIdRaw = String(empresa.id_csc_nfce || "1").replace(/\D/g, "")
  const cscId = String(Number(cscIdRaw) || 1)
  const csc = empresa.csc_nfce || ""
  const urlQRCode = getUrlConsulta(uf, ambiente)
  // Concatenar: chaveAcesso|2|tpAmb|idCSC (sem CSC no final da URL, CSC so no hash)
  const qrCodeConcat = `${chaveAcesso}|2|${ambiente}|${cscId}`
  const qrCodeHash = crypto.createHash("sha1").update(qrCodeConcat + csc).digest("hex").toUpperCase()
  const qrCodeUrl = `${urlQRCode}?p=${chaveAcesso}|2|${ambiente}|${cscId}|${qrCodeHash}`
  const urlChave = getUrlChave(uf, ambiente)

  // Montar XML completo - ordem: NFe > infNFe > infNFeSupl (QR Code sera adicionado apos assinatura)
  // Sanitizar campos de texto
  const xNome = sanitizeXml(empresa.razao_social, 60)
  const xFant = empresa.nome_fantasia ? `<xFant>${sanitizeXml(empresa.nome_fantasia, 60)}</xFant>` : ""
  const xLgr = sanitizeXml(empresa.logradouro || "RUA NAO INFORMADA", 60)
  const nro = sanitizeXml(empresa.numero || "SN", 10)
  const xBairro = sanitizeXml(empresa.bairro || "CENTRO", 60)
  const xMun = sanitizeXml((empresa.cidade || "SAO PAULO").toUpperCase(), 60)

  // infAdic (opcional, mas recomendado para Simples)
  const infAdic = isSimples
    ? `<infAdic><infCpl>Documento emitido por ME ou EPP optante pelo Simples Nacional</infCpl></infAdic>`
    : ""

  // Montar XML completo conforme schema NFC-e 4.00
  // Ordem: ide > emit > dest? > det > total > transp > pag > infAdic?
  const xml = `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe versao="4.00" Id="NFe${chaveAcesso}"><ide><cUF>${cUF}</cUF><cNF>${cNF}</cNF><natOp>VENDA</natOp><mod>65</mod><serie>${Number(serie)}</serie><nNF>${numeroNFCe}</nNF><dhEmi>${dhEmi}</dhEmi><tpNF>1</tpNF><idDest>1</idDest><cMunFG>${cMunFG}</cMunFG><tpImp>4</tpImp><tpEmis>${tpEmis}</tpEmis><cDV>${chaveAcesso.slice(-1)}</cDV><tpAmb>${ambiente}</tpAmb><finNFe>1</finNFe><indFinal>1</indFinal><indPres>1</indPres><procEmi>0</procEmi><verProc>1.0.0</verProc></ide><emit><CNPJ>${cnpjLimpo}</CNPJ><xNome>${xNome}</xNome>${xFant}<enderEmit><xLgr>${xLgr}</xLgr><nro>${nro}</nro><xBairro>${xBairro}</xBairro><cMun>${cMunFG}</cMun><xMun>${xMun}</xMun><UF>${uf}</UF><CEP>${cepLimpo || "00000000"}</CEP><cPais>1058</cPais><xPais>BRASIL</xPais></enderEmit><IE>${ieLimpa || "ISENTO"}</IE><CRT>${crt}</CRT></emit>${destXml}${xmlItens}<total><ICMSTot><vBC>0.00</vBC><vICMS>0.00</vICMS><vICMSDeson>0.00</vICMSDeson><vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>${vProd}</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>${vDesc}</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol><vPIS>0.00</vPIS><vCOFINS>0.00</vCOFINS><vOutro>0.00</vOutro><vNF>${vNF}</vNF></ICMSTot></total><transp><modFrete>9</modFrete></transp><pag>${xmlPagamentos}${vTroco}</pag>${infAdic}</infNFe><infNFeSupl><qrCode><![CDATA[${qrCodeUrl}]]></qrCode><urlChave>${urlChave}</urlChave></infNFeSupl></NFe>`

  return { xml, chaveAcesso, qrCodeUrl, urlChave }
}
