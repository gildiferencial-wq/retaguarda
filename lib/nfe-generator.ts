/**
 * Gerador de XML para NF-e (Nota Fiscal Eletronica) modelo 55
 * Segue layout 4.00 do MOC
 */

import * as crypto from "crypto"

// Tipos e Interfaces
export interface EmpresaNFe {
  cnpj: string
  ie: string
  razao_social: string
  nome_fantasia?: string
  crt: string // Codigo Regime Tributario: 1=Simples, 2=Simples Excesso, 3=Normal
  logradouro: string
  numero: string
  complemento?: string
  bairro: string
  cidade: string
  codigo_municipio: string
  uf: string
  cep: string
  telefone?: string
  email?: string
}

export interface ClienteNFe {
  cpf_cnpj: string
  ie?: string
  razao_social: string
  logradouro: string
  numero: string
  complemento?: string
  bairro: string
  cidade: string
  codigo_municipio: string
  uf: string
  cep: string
  telefone?: string
  email?: string
  indicador_ie?: string // 1=Contribuinte, 2=Isento, 9=Nao contribuinte
}

export interface TransportadoraNFe {
  cpf_cnpj?: string
  ie?: string
  razao_social?: string
  logradouro?: string
  cidade?: string
  uf?: string
  placa?: string
  uf_veiculo?: string
}

export interface ItemNFe {
  numero_item: number
  codigo_produto: string
  descricao: string
  ncm: string
  cest?: string
  cfop: string
  unidade: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  valor_desconto?: number
  valor_frete?: number
  valor_seguro?: number
  valor_outros?: number
  
  // ICMS
  origem: string // 0=Nacional, 1=Importacao direta, 2=Adquirida mercado interno, etc
  cst_icms: string
  aliquota_icms: number
  valor_icms: number
  base_icms: number
  
  // IPI
  cst_ipi?: string
  aliquota_ipi?: number
  valor_ipi?: number
  
  // PIS
  cst_pis?: string
  aliquota_pis?: number
  valor_pis?: number
  
  // COFINS
  cst_cofins?: string
  aliquota_cofins?: number
  valor_cofins?: number
  
  // ST
  aliquota_icms_st?: number
  valor_icms_st?: number
  base_icms_st?: number
  mva_st?: number
  
  informacoes_adicionais?: string
}

export interface DadosNFe {
  numero: number
  serie: number
  natureza_operacao: string
  finalidade: number // 1=Normal, 2=Complementar, 3=Ajuste, 4=Devolucao
  tipo_documento: number // 0=Entrada, 1=Saida
  data_emissao: string
  data_saida?: string
  
  // Modalidade de frete
  modalidade_frete: number // 0=Emitente, 1=Destinatario, 2=Terceiros, 9=Sem frete
  
  // Volumes
  volumes?: number
  peso_bruto?: number
  peso_liquido?: number
  
  // Informacoes adicionais
  informacoes_fisco?: string
  informacoes_contribuinte?: string
  
  // Forma de pagamento
  forma_pagamento: string // 0=A vista, 1=A prazo, 2=Outros
  
  // Totais
  valor_produtos: number
  valor_frete: number
  valor_seguro: number
  valor_desconto: number
  valor_outros: number
  valor_icms: number
  valor_icms_st: number
  valor_ipi: number
  valor_pis: number
  valor_cofins: number
  valor_total: number
}

export interface PagamentoNFe {
  forma: string // 01=Dinheiro, 02=Cheque, 03=Cartao Credito, 04=Cartao Debito, 05=Credito Loja, 15=Boleto, 90=Sem pagamento, 99=Outros
  valor: number
  data_vencimento?: string
}

export interface ConfigNFe {
  ambiente: string // 1=Producao, 2=Homologacao
  cUF: string // Codigo UF IBGE
  versao: string // 4.00
}

/**
 * Gera a chave de acesso da NF-e (44 digitos)
 */
function gerarChaveAcesso(
  cUF: string,
  dataEmissao: string,
  cnpj: string,
  modelo: string,
  serie: number,
  numero: number,
  tipoEmissao: number = 1,
  codigoNumerico?: string
): { chave: string; codigoNumerico: string; digito: string } {
  const aamm = dataEmissao.substring(2, 4) + dataEmissao.substring(5, 7)
  const cod = codigoNumerico || String(Math.floor(Math.random() * 100000000)).padStart(8, "0")
  
  // Chave sem digito: cUF + AAMM + CNPJ + mod + serie + nNF + tpEmis + cNF
  const chave = 
    cUF.padStart(2, "0") +
    aamm +
    cnpj.replace(/\D/g, "").padStart(14, "0") +
    modelo.padStart(2, "0") +
    String(serie).padStart(3, "0") +
    String(numero).padStart(9, "0") +
    String(tipoEmissao) +
    cod
  
  // Calcular digito verificador (modulo 11)
  const pesos = [2, 3, 4, 5, 6, 7, 8, 9]
  let soma = 0
  let peso = 0
  for (let i = chave.length - 1; i >= 0; i--) {
    soma += parseInt(chave[i]) * pesos[peso]
    peso = (peso + 1) % 8
  }
  const resto = soma % 11
  const digito = resto < 2 ? "0" : String(11 - resto)
  
  return {
    chave: chave + digito,
    codigoNumerico: cod,
    digito
  }
}

/**
 * Escapa caracteres especiais para XML
 */
function escapeXML(str: string | null | undefined): string {
  if (!str) return ""
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

/**
 * Formata numero com casas decimais para XML
 */
function formatDecimal(value: number | null | undefined, decimals: number = 2): string {
  if (value === null || value === undefined || isNaN(value)) return "0.00"
  return Number(value).toFixed(decimals)
}

/**
 * Gera o XML da NF-e completo
 */
export function gerarXMLNFe(
  empresa: EmpresaNFe,
  cliente: ClienteNFe,
  itens: ItemNFe[],
  dados: DadosNFe,
  pagamentos: PagamentoNFe[],
  config: ConfigNFe,
  transportadora?: TransportadoraNFe
): { xml: string; chaveAcesso: string } {
  
  const { chave, codigoNumerico, digito } = gerarChaveAcesso(
    config.cUF,
    dados.data_emissao,
    empresa.cnpj,
    "55", // NF-e modelo 55
    dados.serie,
    dados.numero
  )
  
  const dataHoraEmissao = dados.data_emissao.includes("T") 
    ? dados.data_emissao 
    : `${dados.data_emissao}T${new Date().toTimeString().substring(0, 8)}-03:00`
  
  // Gerar itens
  let xmlItens = ""
  for (const item of itens) {
    xmlItens += `<det nItem="${item.numero_item}">
<prod>
<cProd>${escapeXML(item.codigo_produto)}</cProd>
<cEAN></cEAN>
<xProd>${escapeXML(item.descricao)}</xProd>
<NCM>${item.ncm.replace(/\D/g, "")}</NCM>
${item.cest ? `<CEST>${item.cest.replace(/\D/g, "")}</CEST>` : ""}
<CFOP>${item.cfop}</CFOP>
<uCom>${item.unidade}</uCom>
<qCom>${formatDecimal(item.quantidade, 4)}</qCom>
<vUnCom>${formatDecimal(item.valor_unitario, 10)}</vUnCom>
<vProd>${formatDecimal(item.valor_total)}</vProd>
<cEANTrib></cEANTrib>
<uTrib>${item.unidade}</uTrib>
<qTrib>${formatDecimal(item.quantidade, 4)}</qTrib>
<vUnTrib>${formatDecimal(item.valor_unitario, 10)}</vUnTrib>
${item.valor_frete ? `<vFrete>${formatDecimal(item.valor_frete)}</vFrete>` : ""}
${item.valor_seguro ? `<vSeg>${formatDecimal(item.valor_seguro)}</vSeg>` : ""}
${item.valor_desconto ? `<vDesc>${formatDecimal(item.valor_desconto)}</vDesc>` : ""}
${item.valor_outros ? `<vOutro>${formatDecimal(item.valor_outros)}</vOutro>` : ""}
<indTot>1</indTot>
</prod>
<imposto>
${gerarICMS(item, empresa.crt)}
${gerarIPI(item)}
${gerarPIS(item)}
${gerarCOFINS(item)}
</imposto>
${item.informacoes_adicionais ? `<infAdProd>${escapeXML(item.informacoes_adicionais)}</infAdProd>` : ""}
</det>`
  }
  
  // Gerar pagamentos
  let xmlPagamentos = "<pag>"
  for (const pag of pagamentos) {
    xmlPagamentos += `<detPag>
<tPag>${pag.forma.padStart(2, "0")}</tPag>
<vPag>${formatDecimal(pag.valor)}</vPag>
</detPag>`
  }
  xmlPagamentos += "</pag>"
  
  // Transporte
  let xmlTransporte = `<transp>
<modFrete>${dados.modalidade_frete}</modFrete>`
  
  if (transportadora && transportadora.cpf_cnpj) {
    const cpfCnpj = transportadora.cpf_cnpj.replace(/\D/g, "")
    xmlTransporte += `<transporta>
${cpfCnpj.length === 11 ? `<CPF>${cpfCnpj}</CPF>` : `<CNPJ>${cpfCnpj}</CNPJ>`}
${transportadora.razao_social ? `<xNome>${escapeXML(transportadora.razao_social)}</xNome>` : ""}
${transportadora.ie ? `<IE>${transportadora.ie}</IE>` : ""}
${transportadora.logradouro ? `<xEnder>${escapeXML(transportadora.logradouro)}</xEnder>` : ""}
${transportadora.cidade ? `<xMun>${escapeXML(transportadora.cidade)}</xMun>` : ""}
${transportadora.uf ? `<UF>${transportadora.uf}</UF>` : ""}
</transporta>`
    
    if (transportadora.placa) {
      xmlTransporte += `<veicTransp>
<placa>${transportadora.placa}</placa>
<UF>${transportadora.uf_veiculo || transportadora.uf || empresa.uf}</UF>
</veicTransp>`
    }
  }
  
  if (dados.volumes) {
    xmlTransporte += `<vol>
<qVol>${dados.volumes}</qVol>
${dados.peso_liquido ? `<pesoL>${formatDecimal(dados.peso_liquido, 3)}</pesoL>` : ""}
${dados.peso_bruto ? `<pesoB>${formatDecimal(dados.peso_bruto, 3)}</pesoB>` : ""}
</vol>`
  }
  
  xmlTransporte += "</transp>"
  
  // Informacoes adicionais
  let xmlInfAdic = ""
  if (dados.informacoes_fisco || dados.informacoes_contribuinte) {
    xmlInfAdic = "<infAdic>"
    if (dados.informacoes_fisco) {
      xmlInfAdic += `<infAdFisco>${escapeXML(dados.informacoes_fisco)}</infAdFisco>`
    }
    if (dados.informacoes_contribuinte) {
      xmlInfAdic += `<infCpl>${escapeXML(dados.informacoes_contribuinte)}</infCpl>`
    }
    xmlInfAdic += "</infAdic>"
  }
  
  // Montar XML completo
  const cnpjEmitente = empresa.cnpj.replace(/\D/g, "")
  const cpfCnpjDest = cliente.cpf_cnpj.replace(/\D/g, "")
  const indicadorIE = cliente.indicador_ie || (cpfCnpjDest.length === 11 ? "9" : "1")
  
  const xml = `<NFe xmlns="http://www.portalfiscal.inf.br/nfe">
<infNFe versao="${config.versao}" Id="NFe${chave}">
<ide>
<cUF>${config.cUF}</cUF>
<cNF>${codigoNumerico}</cNF>
<natOp>${escapeXML(dados.natureza_operacao)}</natOp>
<mod>55</mod>
<serie>${dados.serie}</serie>
<nNF>${dados.numero}</nNF>
<dhEmi>${dataHoraEmissao}</dhEmi>
${dados.data_saida ? `<dhSaiEnt>${dados.data_saida.includes("T") ? dados.data_saida : dados.data_saida + "T00:00:00-03:00"}</dhSaiEnt>` : ""}
<tpNF>${dados.tipo_documento}</tpNF>
<idDest>${cliente.uf === empresa.uf ? "1" : "2"}</idDest>
<cMunFG>${empresa.codigo_municipio}</cMunFG>
<tpImp>1</tpImp>
<tpEmis>1</tpEmis>
<cDV>${digito}</cDV>
<tpAmb>${config.ambiente}</tpAmb>
<finNFe>${dados.finalidade}</finNFe>
<indFinal>1</indFinal>
<indPres>9</indPres>
<procEmi>0</procEmi>
<verProc>GESTAO_ERP_1.0</verProc>
</ide>
<emit>
<CNPJ>${cnpjEmitente}</CNPJ>
<xNome>${escapeXML(empresa.razao_social)}</xNome>
${empresa.nome_fantasia ? `<xFant>${escapeXML(empresa.nome_fantasia)}</xFant>` : ""}
<enderEmit>
<xLgr>${escapeXML(empresa.logradouro)}</xLgr>
<nro>${escapeXML(empresa.numero)}</nro>
${empresa.complemento ? `<xCpl>${escapeXML(empresa.complemento)}</xCpl>` : ""}
<xBairro>${escapeXML(empresa.bairro)}</xBairro>
<cMun>${empresa.codigo_municipio}</cMun>
<xMun>${escapeXML(empresa.cidade)}</xMun>
<UF>${empresa.uf}</UF>
<CEP>${empresa.cep.replace(/\D/g, "")}</CEP>
<cPais>1058</cPais>
<xPais>BRASIL</xPais>
${empresa.telefone ? `<fone>${empresa.telefone.replace(/\D/g, "")}</fone>` : ""}
</enderEmit>
<IE>${empresa.ie.replace(/\D/g, "")}</IE>
<CRT>${empresa.crt}</CRT>
</emit>
<dest>
${cpfCnpjDest.length === 11 ? `<CPF>${cpfCnpjDest}</CPF>` : `<CNPJ>${cpfCnpjDest}</CNPJ>`}
<xNome>${escapeXML(cliente.razao_social)}</xNome>
<enderDest>
<xLgr>${escapeXML(cliente.logradouro)}</xLgr>
<nro>${escapeXML(cliente.numero)}</nro>
${cliente.complemento ? `<xCpl>${escapeXML(cliente.complemento)}</xCpl>` : ""}
<xBairro>${escapeXML(cliente.bairro)}</xBairro>
<cMun>${cliente.codigo_municipio}</cMun>
<xMun>${escapeXML(cliente.cidade)}</xMun>
<UF>${cliente.uf}</UF>
<CEP>${cliente.cep.replace(/\D/g, "")}</CEP>
<cPais>1058</cPais>
<xPais>BRASIL</xPais>
${cliente.telefone ? `<fone>${cliente.telefone.replace(/\D/g, "")}</fone>` : ""}
</enderDest>
<indIEDest>${indicadorIE}</indIEDest>
${indicadorIE === "1" && cliente.ie ? `<IE>${cliente.ie.replace(/\D/g, "")}</IE>` : ""}
${cliente.email ? `<email>${cliente.email}</email>` : ""}
</dest>
${xmlItens}
<total>
<ICMSTot>
<vBC>${formatDecimal(dados.valor_produtos)}</vBC>
<vICMS>${formatDecimal(dados.valor_icms)}</vICMS>
<vICMSDeson>0.00</vICMSDeson>
<vFCP>0.00</vFCP>
<vBCST>0.00</vBCST>
<vST>${formatDecimal(dados.valor_icms_st)}</vST>
<vFCPST>0.00</vFCPST>
<vFCPSTRet>0.00</vFCPSTRet>
<vProd>${formatDecimal(dados.valor_produtos)}</vProd>
<vFrete>${formatDecimal(dados.valor_frete)}</vFrete>
<vSeg>${formatDecimal(dados.valor_seguro)}</vSeg>
<vDesc>${formatDecimal(dados.valor_desconto)}</vDesc>
<vII>0.00</vII>
<vIPI>${formatDecimal(dados.valor_ipi)}</vIPI>
<vIPIDevol>0.00</vIPIDevol>
<vPIS>${formatDecimal(dados.valor_pis)}</vPIS>
<vCOFINS>${formatDecimal(dados.valor_cofins)}</vCOFINS>
<vOutro>${formatDecimal(dados.valor_outros)}</vOutro>
<vNF>${formatDecimal(dados.valor_total)}</vNF>
</ICMSTot>
</total>
${xmlTransporte}
${xmlPagamentos}
${xmlInfAdic}
</infNFe>
</NFe>`

  return { xml, chaveAcesso: chave }
}

/**
 * Gera bloco ICMS baseado no CST e CRT
 */
function gerarICMS(item: ItemNFe, crt: string): string {
  const cstIcms = item.cst_icms || "00"
  
  // Simples Nacional (CRT 1 ou 2) usa CSOSN
  if (crt === "1" || crt === "2") {
    return `<ICMS>
<ICMSSN102>
<orig>${item.origem}</orig>
<CSOSN>102</CSOSN>
</ICMSSN102>
</ICMS>`
  }
  
  // Regime Normal
  switch (cstIcms) {
    case "00": // Tributada integralmente
      return `<ICMS>
<ICMS00>
<orig>${item.origem}</orig>
<CST>00</CST>
<modBC>3</modBC>
<vBC>${formatDecimal(item.base_icms)}</vBC>
<pICMS>${formatDecimal(item.aliquota_icms)}</pICMS>
<vICMS>${formatDecimal(item.valor_icms)}</vICMS>
</ICMS00>
</ICMS>`
      
    case "10": // Tributada com ST
      return `<ICMS>
<ICMS10>
<orig>${item.origem}</orig>
<CST>10</CST>
<modBC>3</modBC>
<vBC>${formatDecimal(item.base_icms)}</vBC>
<pICMS>${formatDecimal(item.aliquota_icms)}</pICMS>
<vICMS>${formatDecimal(item.valor_icms)}</vICMS>
<modBCST>4</modBCST>
<pMVAST>${formatDecimal(item.mva_st || 0)}</pMVAST>
<vBCST>${formatDecimal(item.base_icms_st || 0)}</vBCST>
<pICMSST>${formatDecimal(item.aliquota_icms_st || 0)}</pICMSST>
<vICMSST>${formatDecimal(item.valor_icms_st || 0)}</vICMSST>
</ICMS10>
</ICMS>`
      
    case "20": // Com reducao de base
      return `<ICMS>
<ICMS20>
<orig>${item.origem}</orig>
<CST>20</CST>
<modBC>3</modBC>
<pRedBC>0.00</pRedBC>
<vBC>${formatDecimal(item.base_icms)}</vBC>
<pICMS>${formatDecimal(item.aliquota_icms)}</pICMS>
<vICMS>${formatDecimal(item.valor_icms)}</vICMS>
</ICMS20>
</ICMS>`
      
    case "40": // Isenta
    case "41": // Nao tributada
    case "50": // Suspensao
      return `<ICMS>
<ICMS40>
<orig>${item.origem}</orig>
<CST>${cstIcms}</CST>
</ICMS40>
</ICMS>`
      
    case "60": // ICMS cobrado anteriormente por ST
      return `<ICMS>
<ICMS60>
<orig>${item.origem}</orig>
<CST>60</CST>
<vBCSTRet>0.00</vBCSTRet>
<pST>0.00</pST>
<vICMSSubstituto>0.00</vICMSSubstituto>
<vICMSSTRet>0.00</vICMSSTRet>
</ICMS60>
</ICMS>`
      
    default: // Outros
      return `<ICMS>
<ICMS00>
<orig>${item.origem}</orig>
<CST>00</CST>
<modBC>3</modBC>
<vBC>${formatDecimal(item.base_icms)}</vBC>
<pICMS>${formatDecimal(item.aliquota_icms)}</pICMS>
<vICMS>${formatDecimal(item.valor_icms)}</vICMS>
</ICMS00>
</ICMS>`
  }
}

/**
 * Gera bloco IPI
 */
function gerarIPI(item: ItemNFe): string {
  const cstIpi = item.cst_ipi || "99"
  
  if (cstIpi === "00" || cstIpi === "49" || cstIpi === "50" || cstIpi === "99") {
    if ((item.aliquota_ipi || 0) > 0) {
      return `<IPI>
<cEnq>999</cEnq>
<IPITrib>
<CST>${cstIpi}</CST>
<vBC>${formatDecimal(item.valor_total)}</vBC>
<pIPI>${formatDecimal(item.aliquota_ipi)}</pIPI>
<vIPI>${formatDecimal(item.valor_ipi)}</vIPI>
</IPITrib>
</IPI>`
    }
  }
  
  return `<IPI>
<cEnq>999</cEnq>
<IPINT>
<CST>${cstIpi}</CST>
</IPINT>
</IPI>`
}

/**
 * Gera bloco PIS
 */
function gerarPIS(item: ItemNFe): string {
  const cstPis = item.cst_pis || "01"
  
  if (["01", "02"].includes(cstPis) && (item.aliquota_pis || 0) > 0) {
    return `<PIS>
<PISAliq>
<CST>${cstPis}</CST>
<vBC>${formatDecimal(item.valor_total)}</vBC>
<pPIS>${formatDecimal(item.aliquota_pis, 4)}</pPIS>
<vPIS>${formatDecimal(item.valor_pis)}</vPIS>
</PISAliq>
</PIS>`
  }
  
  return `<PIS>
<PISOutr>
<CST>${cstPis}</CST>
<vBC>0.00</vBC>
<pPIS>0.0000</pPIS>
<vPIS>0.00</vPIS>
</PISOutr>
</PIS>`
}

/**
 * Gera bloco COFINS
 */
function gerarCOFINS(item: ItemNFe): string {
  const cstCofins = item.cst_cofins || "01"
  
  if (["01", "02"].includes(cstCofins) && (item.aliquota_cofins || 0) > 0) {
    return `<COFINS>
<COFINSAliq>
<CST>${cstCofins}</CST>
<vBC>${formatDecimal(item.valor_total)}</vBC>
<pCOFINS>${formatDecimal(item.aliquota_cofins, 4)}</pCOFINS>
<vCOFINS>${formatDecimal(item.valor_cofins)}</vCOFINS>
</COFINSAliq>
</COFINS>`
  }
  
  return `<COFINS>
<COFINSOutr>
<CST>${cstCofins}</CST>
<vBC>0.00</vBC>
<pCOFINS>0.0000</pCOFINS>
<vCOFINS>0.00</vCOFINS>
</COFINSOutr>
</COFINS>`
}
