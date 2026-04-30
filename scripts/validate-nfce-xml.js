/**
 * Script para gerar e analisar o XML NFC-e produzido
 * Simula a geracao com dados de teste e valida contra regras do schema 4.00
 */

// Simular sanitizeXml
function sanitizeXml(text, maxLen = 60) {
  return text
    .replace(/&/g, "E")
    .replace(/</g, "")
    .replace(/>/g, "")
    .replace(/"/g, "")
    .replace(/'/g, "")
    .replace(/[\x00-\x1F\x7F]/g, "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .substring(0, maxLen)
    .trim()
}

// Simular dados reais baseados no que vemos no PDV
const empresa = {
  cnpj: "12345678000195",
  razao_social: "LOJAS CARAIBEIRAS LTDA",
  nome_fantasia: "Lojas Caraibeiras",
  inscricao_estadual: "123456789",
  logradouro: "RUA TESTE",
  numero: "100",
  bairro: "CENTRO",
  cidade: "OSASCO",
  uf: "SP",
  cep: "06010000",
  codigo_municipio: "3534401",
  codigo_ibge_municipio: "3534401",
  crt: "1",
  ambiente_nfce: "2",
  serie_nfce: 1,
  csc_nfce: "ABC123",
  id_csc_nfce: "000001",
}

const venda = {
  id: "test-venda-id",
  data_venda: new Date().toISOString(),
  valor_subtotal: 249.00,
  valor_desconto: 0,
  valor_total: 249.00,
  troco: 0,
  cpf_cnpj_consumidor: "09019611836",
}

const itens = [{
  sequencia: 1,
  codigo_produto: "12345",
  descricao_produto: "TAPETE DE SALA ANKARA ASTORIA CHUMBO TAM 140X200CM 100% PES PESO",
  ncm: "57024200",
  cean: "",
  quantidade: 1,
  unidade: "UN",
  preco_unitario: 249.00,
  preco_total: 249.00,
  preco_final: 249.00,
  desconto: 0,
  cfop: "5102",
  cst_icms: "102",
  aliquota_icms: 0,
  cst_pis: "49",
  aliquota_pis: 0,
  cst_cofins: "49",
  aliquota_cofins: 0,
  origem: "0",
}]

const pagamentos = [{
  tipo: "DINHEIRO",
  valor: 249.00,
}]

// Simular geracao do XML
const cUF = "35"
const aamm = "2602"
const cnpjLimpo = "12345678000195"
const serie = "001"
const nNF = "000000001"
const cNF = "12345678"
const tpEmis = "1"
const chaveAcesso = "35260212345678000195650010000000011234567890" // simulado 43 digitos + DV
const cMunFG = "3534401"
const dhEmi = new Date().toISOString().replace(/\.\d{3}Z/, "-03:00")
const ambiente = "2"
const crt = "1"
const isSimples = true

// === Gerar item ===
const item = itens[0]
const ncm = (item.ncm || "00000000").replace(/\D/g, "").padStart(8, "0").substring(0, 8)
const ceanRaw = (item.cean || "").replace(/\D/g, "")
const cean = ceanRaw.length >= 8 ? ceanRaw : "SEM GTIN"
const vProd = (item.quantidade * item.preco_unitario).toFixed(2)
const vItem = (item.preco_final || item.preco_total || Number(vProd)).toFixed(2)

console.log("=== ANALISE DO XML NFC-e ===\n")

// Verificar campos individuais
console.log("NCM:", ncm, "- Tamanho:", ncm.length, ncm.length === 8 ? "OK" : "ERRO (deve ser 8)")
console.log("cEAN:", cean)
console.log("vProd:", vProd)
console.log("vItem:", vItem)
console.log("cNF:", cNF, "- Tamanho:", cNF.length, cNF.length === 8 ? "OK" : "ERRO (deve ser 8)")

// Gerar tag do item
const xProd = sanitizeXml(item.descricao_produto || "PRODUTO", 120)
console.log("xProd:", xProd, "- Tamanho:", xProd.length)

const itemXml = `<det nItem="1"><prod><cProd>${item.codigo_produto}</cProd><cEAN>${cean}</cEAN><xProd>${xProd}</xProd><NCM>${ncm}</NCM><CFOP>5102</CFOP><uCom>UN</uCom><qCom>1.0000</qCom><vUnCom>249.0000</vUnCom><vProd>${vProd}</vProd><cEANTrib>${cean}</cEANTrib><uTrib>UN</uTrib><qTrib>1.0000</qTrib><vUnTrib>249.0000</vUnTrib><indTot>1</indTot></prod><imposto><ICMS><ICMSSN102><orig>0</orig><CSOSN>102</CSOSN></ICMSSN102></ICMS><PIS><PISOutr><CST>49</CST><vBC>0.00</vBC><pPIS>0.00</pPIS><vPIS>0.00</vPIS></PISOutr></PIS><COFINS><COFINSOutr><CST>49</CST><vBC>0.00</vBC><pCOFINS>0.00</pCOFINS><vCOFINS>0.00</vCOFINS></COFINSOutr></COFINS></imposto></det>`

console.log("\n=== ITEM XML ===")
console.log(itemXml)

// Gerar dest com CPF
const cpfCnpj = (venda.cpf_cnpj_consumidor || "").replace(/\D/g, "")
let destXml = ""
if (cpfCnpj.length === 11) {
  destXml = `<dest><CPF>${cpfCnpj}</CPF><xNome>CONSUMIDOR</xNome><indIEDest>9</indIEDest></dest>`
}
console.log("\n=== DEST XML ===")
console.log(destXml)

// Gerar XML completo (sem assinatura)
const xNome = sanitizeXml(empresa.razao_social, 60)
const xFant = empresa.nome_fantasia ? `<xFant>${sanitizeXml(empresa.nome_fantasia, 60)}</xFant>` : ""

const xml = `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe versao="4.00" Id="NFe${chaveAcesso}"><ide><cUF>${cUF}</cUF><cNF>${cNF}</cNF><natOp>VENDA</natOp><mod>65</mod><serie>${Number(serie)}</serie><nNF>1</nNF><dhEmi>${dhEmi}</dhEmi><tpNF>1</tpNF><idDest>1</idDest><cMunFG>${cMunFG}</cMunFG><tpImp>4</tpImp><tpEmis>${tpEmis}</tpEmis><cDV>${chaveAcesso.slice(-1)}</cDV><tpAmb>${ambiente}</tpAmb><finNFe>1</finNFe><indFinal>1</indFinal><indPres>1</indPres><procEmi>0</procEmi><verProc>1.0.0</verProc></ide><emit><CNPJ>${cnpjLimpo}</CNPJ><xNome>${xNome}</xNome>${xFant}<enderEmit><xLgr>RUA TESTE</xLgr><nro>100</nro><xBairro>CENTRO</xBairro><cMun>${cMunFG}</cMun><xMun>OSASCO</xMun><UF>SP</UF><CEP>06010000</CEP><cPais>1058</cPais><xPais>BRASIL</xPais></enderEmit><IE>123456789</IE><CRT>${crt}</CRT></emit>${destXml}${itemXml}<total><ICMSTot><vBC>0.00</vBC><vICMS>0.00</vICMS><vICMSDeson>0.00</vICMSDeson><vFCP>0.00</vFCP><vBCST>0.00</vBCST><vST>0.00</vST><vFCPST>0.00</vFCPST><vFCPSTRet>0.00</vFCPSTRet><vProd>${vProd}</vProd><vFrete>0.00</vFrete><vSeg>0.00</vSeg><vDesc>0.00</vDesc><vII>0.00</vII><vIPI>0.00</vIPI><vIPIDevol>0.00</vIPIDevol><vPIS>0.00</vPIS><vCOFINS>0.00</vCOFINS><vOutro>0.00</vOutro><vNF>249.00</vNF></ICMSTot></total><transp><modFrete>9</modFrete></transp><pag><detPag><tPag>01</tPag><vPag>249.00</vPag></detPag></pag><infAdic><infCpl>Documento emitido por ME ou EPP optante pelo Simples Nacional</infCpl></infAdic></infNFe><infNFeSupl><qrCode><![CDATA[https://www.homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=test]]></qrCode><urlChave>https://www.homologacao.nfce.fazenda.sp.gov.br/NFCeConsultaPublica</urlChave></infNFeSupl></NFe>`

console.log("\n=== XML COMPLETO (sem assinatura) ===")
console.log(xml)

// Validacoes
console.log("\n=== VALIDACOES ===")
const checks = [
  ["Tem xmlns NFe", xml.includes('xmlns="http://www.portalfiscal.inf.br/nfe"')],
  ["Tem versao 4.00", xml.includes('versao="4.00"')],
  ["Tem Id NFe", xml.includes('Id="NFe')],
  ["mod=65 (NFC-e)", xml.includes("<mod>65</mod>")],
  ["tpImp=4 (DANFE NFC-e)", xml.includes("<tpImp>4</tpImp>")],
  ["indFinal=1", xml.includes("<indFinal>1</indFinal>")],
  ["indPres=1", xml.includes("<indPres>1</indPres>")],
  ["Nao tem indIntermed", !xml.includes("<indIntermed>")],
  ["Tem infNFeSupl", xml.includes("<infNFeSupl>")],
  ["infNFeSupl FORA de infNFe", xml.includes("</infNFe><infNFeSupl>")],
  ["qrCode usa CDATA", xml.includes("<![CDATA[")],
  ["Tem dest com CPF", xml.includes("<dest><CPF>")],
  ["ICMSSN102 para Simples", xml.includes("<ICMSSN102>")],
  ["PISOutr CST 49", xml.includes("<PISOutr><CST>49</CST>")],
  ["COFINSOutr CST 49", xml.includes("<COFINSOutr><CST>49</CST>")],
  ["Nao tem 'undefined'", !xml.includes("undefined")],
  ["Nao tem 'null'", !xml.includes("null")],
  ["Nao tem 'NaN'", !xml.includes("NaN")],
  ["cEAN SEM GTIN", xml.includes("<cEAN>SEM GTIN</cEAN>")],
  ["NCM 8 digitos", xml.includes("<NCM>57024200</NCM>")],
  ["Tem infAdic", xml.includes("<infAdic>")],
  ["infAdic DENTRO de infNFe", xml.includes("<infAdic>") && xml.indexOf("<infAdic>") < xml.indexOf("</infNFe>")],
]

let allOk = true
for (const [desc, ok] of checks) {
  console.log(`  ${ok ? "OK" : "FALHA"}: ${desc}`)
  if (!ok) allOk = false
}

console.log("\n" + (allOk ? "=== TODAS AS VALIDACOES PASSARAM ===" : "=== EXISTEM FALHAS ==="))

// Verificar se o SOAP tambem esta correto
const idLote = "123456789012345"
const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?><soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeAutorizacao4"><enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>${idLote}</idLote><indSinc>1</indSinc>${xml}</enviNFe></nfeDadosMsg></soap12:Body></soap12:Envelope>`

console.log("\n=== SOAP ENVELOPE (inicio) ===")
console.log(soapEnvelope.substring(0, 500))

// Verificar namespace duplicado
const nfeNsCount = (soapEnvelope.match(/xmlns="http:\/\/www\.portalfiscal\.inf\.br\/nfe"/g) || []).length
console.log(`\nNamespace NFe aparece ${nfeNsCount} vezes (enviNFe + NFe) - ${nfeNsCount === 2 ? "OK" : "VERIFICAR"}`)

// Verificar se o XML tem algum valor "undefined" ou "null"
const undefinedCount = (xml.match(/undefined/g) || []).length
const nullCount = (xml.match(/>null</g) || []).length
console.log(`Valores 'undefined': ${undefinedCount}`)
console.log(`Valores 'null': ${nullCount}`)

// Problema potencial: o namespace no NFe e o namespace no enviNFe sao o MESMO
// Isso pode fazer o parser da SEFAZ reclamar porque o NFe herdaria o namespace do enviNFe
// e teria uma redeclaracao redundante.
console.log("\n=== PROBLEMA POTENCIAL ===")
console.log("O <NFe xmlns='...'> dentro do <enviNFe xmlns='...'> redeclara o MESMO namespace.")
console.log("Isso pode ser o problema! O xml-crypto pode estar manipulando os namespaces.")
