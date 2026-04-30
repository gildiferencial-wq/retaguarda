import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import * as crypto from "crypto"
import * as https from "https"
import forge from "node-forge"
import { gerarXMLNFe, EmpresaNFe, ClienteNFe, ItemNFe, DadosNFe, PagamentoNFe, ConfigNFe, TransportadoraNFe } from "@/lib/nfe-generator"

// URLs dos Webservices NF-e (Autorizacao) por UF
const WS_NFE_AUTORIZACAO: Record<string, Record<string, string>> = {
  "1": { // Producao
    AM: "https://nfe.sefaz.am.gov.br/services2/services/NfeAutorizacao4",
    BA: "https://nfe.sefaz.ba.gov.br/webservices/NFeAutorizacao4/NFeAutorizacao4.asmx",
    CE: "https://nfe.sefaz.ce.gov.br/nfe4/services/NFeAutorizacao4",
    GO: "https://nfe.sefaz.go.gov.br/nfe/services/NFeAutorizacao4",
    MG: "https://nfe.fazenda.mg.gov.br/nfe2/services/NFeAutorizacao4",
    MS: "https://nfe.sefaz.ms.gov.br/ws/NFeAutorizacao4",
    MT: "https://nfe.sefaz.mt.gov.br/nfews/v2/services/NfeAutorizacao4",
    PE: "https://nfe.sefaz.pe.gov.br/nfe-service/services/NFeAutorizacao4",
    PR: "https://nfe.sefa.pr.gov.br/nfe/NFeAutorizacao4",
    RS: "https://nfe.sefazrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
    SP: "https://nfe.fazenda.sp.gov.br/ws/nfeautorizacao4.asmx",
    // SVRS - demais estados
    SVRS: "https://nfe.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  },
  "2": { // Homologacao
    AM: "https://homnfe.sefaz.am.gov.br/services2/services/NfeAutorizacao4",
    BA: "https://hnfe.sefaz.ba.gov.br/webservices/NFeAutorizacao4/NFeAutorizacao4.asmx",
    CE: "https://nfeh.sefaz.ce.gov.br/nfe4/services/NFeAutorizacao4",
    GO: "https://homolog.sefaz.go.gov.br/nfe/services/NFeAutorizacao4",
    MG: "https://hnfe.fazenda.mg.gov.br/nfe2/services/NFeAutorizacao4",
    MS: "https://hom.nfe.sefaz.ms.gov.br/ws/NFeAutorizacao4",
    MT: "https://homologacao.sefaz.mt.gov.br/nfews/v2/services/NfeAutorizacao4",
    PE: "https://nfehomolog.sefaz.pe.gov.br/nfe-service/services/NFeAutorizacao4",
    PR: "https://homologacao.nfe.sefa.pr.gov.br/nfe/NFeAutorizacao4",
    RS: "https://nfe-homologacao.sefazrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
    SP: "https://homologacao.nfe.fazenda.sp.gov.br/ws/nfeautorizacao4.asmx",
    SVRS: "https://nfe-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  },
}

// Estados que usam SVRS
const UF_SVRS = ["AC", "AL", "AP", "DF", "ES", "MA", "PA", "PB", "PI", "RJ", "RN", "RO", "RR", "SC", "SE", "TO"]

function getUrlAutorizacao(uf: string, ambiente: string): string {
  const urls = WS_NFE_AUTORIZACAO[ambiente] || WS_NFE_AUTORIZACAO["2"]
  if (urls[uf]) return urls[uf]
  if (UF_SVRS.includes(uf)) return urls["SVRS"]
  return urls["SVRS"]
}

// Codigos UF IBGE
const UF_CODIGO: Record<string, string> = {
  AC: "12", AL: "27", AP: "16", AM: "13", BA: "29", CE: "23", DF: "53",
  ES: "32", GO: "52", MA: "21", MT: "51", MS: "50", MG: "31", PA: "15",
  PB: "25", PR: "41", PE: "26", PI: "22", RJ: "33", RN: "24", RS: "43",
  RO: "11", RR: "14", SC: "42", SP: "35", SE: "28", TO: "17"
}

function decryptPassword(encryptedPassword: string): string {
  try {
    const algorithm = "aes-256-cbc"
    const key = crypto.scryptSync(process.env.SUPABASE_JWT_SECRET || "default-key", "salt", 32)
    const [ivHex, encrypted] = encryptedPassword.split(":")
    if (!ivHex || !encrypted) return encryptedPassword
    const iv = Buffer.from(ivHex, "hex")
    const decipher = crypto.createDecipheriv(algorithm, key, iv)
    let decrypted = decipher.update(encrypted, "hex", "utf8")
    decrypted += decipher.final("utf8")
    return decrypted
  } catch {
    return encryptedPassword
  }
}

async function assinarXML(xml: string, pfxBase64: string, senha: string): Promise<string> {
  const { SignedXml } = await import("xml-crypto")
  
  const pfxDer = forge.util.decode64(pfxBase64)
  const pfxAsn1 = forge.asn1.fromDer(pfxDer)
  const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senha)

  let privateKeyObj: forge.pki.PrivateKey | null = null
  const certificados: forge.pki.Certificate[] = []

  for (const safeContent of p12.safeContents) {
    for (const safeBag of safeContent.safeBags) {
      if (safeBag.type === forge.pki.oids.pkcs8ShroudedKeyBag && safeBag.key) {
        privateKeyObj = safeBag.key as forge.pki.PrivateKey
      } else if (safeBag.type === forge.pki.oids.certBag && safeBag.cert) {
        certificados.push(safeBag.cert)
      }
    }
  }

  if (!privateKeyObj || certificados.length === 0) {
    throw new Error("Nao foi possivel extrair chave privada e certificado do PFX")
  }

  let certificateObj: forge.pki.Certificate | null = null
  for (const cert of certificados) {
    const basicConstraints = cert.getExtension("basicConstraints") as { cA?: boolean } | null
    const isCA = basicConstraints?.cA === true
    if (!isCA) {
      const certPublicKey = cert.publicKey as any
      const privateKey = privateKeyObj as any
      if (certPublicKey.n && privateKey.n && certPublicKey.n.equals(privateKey.n)) {
        certificateObj = cert
        break
      }
    }
  }
  
  if (!certificateObj) {
    for (const cert of certificados) {
      const basicConstraints = cert.getExtension("basicConstraints") as { cA?: boolean } | null
      if (!basicConstraints?.cA) {
        certificateObj = cert
        break
      }
    }
  }
  
  if (!certificateObj) certificateObj = certificados[0]

  const pemKey = forge.pki.privateKeyToPem(privateKeyObj)
  const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(certificateObj)).getBytes()
  const x509Base64 = forge.util.encode64(certDer)

  const idMatch = xml.match(/<infNFe[^>]*Id="([^"]+)"/)
  if (!idMatch) throw new Error("Tag <infNFe> com Id nao encontrada no XML")
  const infNFeId = idMatch[1]

  const sig = new SignedXml({
    privateKey: pemKey,
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    signatureAlgorithm: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
  })

  sig.addReference({
    xpath: `//*[@Id='${infNFeId}']`,
    digestAlgorithm: "http://www.w3.org/2000/09/xmldsig#sha1",
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
  })

  sig.computeSignature(xml, {
    prefix: "",
    location: { reference: `//*[local-name(.)='NFe']`, action: "append" },
  })

  let xmlAssinado = sig.getSignedXml()

  const keyInfoBlock = `<KeyInfo><X509Data><X509Certificate>${x509Base64}</X509Certificate></X509Data></KeyInfo>`
  
  if (xmlAssinado.includes("<KeyInfo")) {
    xmlAssinado = xmlAssinado.replace(/<KeyInfo[^>]*>[\s\S]*?<\/KeyInfo>/, keyInfoBlock)
  } else {
    xmlAssinado = xmlAssinado.replace(/<\/SignatureValue><\/Signature>/, `</SignatureValue>${keyInfoBlock}</Signature>`)
  }

  return xmlAssinado
}

async function enviarSEFAZ(
  xmlAssinado: string,
  pemKey: string,
  pemCert: string,
  uf: string,
  ambiente: string,
): Promise<{ sucesso: boolean; protocolo?: string; xmlRetorno?: string; erro?: string; cStat?: string }> {
  const url = getUrlAutorizacao(uf, ambiente)

  const idLote = String(Date.now()).slice(-15)
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?><soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeAutorizacao4"><enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>${idLote}</idLote><indSinc>1</indSinc>${xmlAssinado}</enviNFe></nfeDadosMsg></soap12:Body></soap12:Envelope>`

  return new Promise((resolve) => {
    try {
      const urlObj = new URL(url)

      const options: https.RequestOptions = {
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/soap+xml; charset=utf-8",
          "Content-Length": Buffer.byteLength(soapEnvelope, "utf-8"),
        },
        key: pemKey,
        cert: pemCert,
        rejectUnauthorized: false,
        secureProtocol: "TLSv1_2_method",
        timeout: 60000,
      }

      const req = https.request(options, (res) => {
        let data = ""
        res.on("data", (chunk) => { data += chunk })
        res.on("end", () => {
          console.log("[v0] SEFAZ NFe response status:", res.statusCode)
          
          const allCStats = [...data.matchAll(/<cStat>(\d+)<\/cStat>/g)].map(m => m[1])
          const allMotivos = [...data.matchAll(/<xMotivo>([^<]+)<\/xMotivo>/g)].map(m => m[1])
          const nProtMatch = data.match(/<nProt>(\d+)<\/nProt>/)
          const dhRecbtoMatch = data.match(/<dhRecbto>([^<]+)<\/dhRecbto>/)
          
          const cStat = allCStats.length > 0 ? allCStats[allCStats.length - 1] : "999"
          const xMotivo = allMotivos.length > 0 ? allMotivos[allMotivos.length - 1] : "Resposta nao identificada"

          if (cStat === "100" || cStat === "150") {
            resolve({
              sucesso: true,
              protocolo: nProtMatch ? nProtMatch[1] : undefined,
              xmlRetorno: data,
              cStat,
            })
          } else if (cStat === "103" || cStat === "105") {
            resolve({
              sucesso: false,
              erro: `Lote em processamento (${cStat}): ${xMotivo}`,
              xmlRetorno: data,
              cStat,
            })
          } else {
            resolve({
              sucesso: false,
              erro: `Rejeicao ${cStat}: ${xMotivo}`,
              xmlRetorno: data,
              cStat,
            })
          }
        })
      })

      req.on("error", (err) => {
        resolve({ sucesso: false, erro: `Erro de conexao com SEFAZ: ${err.message}` })
      })

      req.on("timeout", () => {
        req.destroy()
        resolve({ sucesso: false, erro: "Timeout na comunicacao com SEFAZ (60s)" })
      })

      req.write(soapEnvelope)
      req.end()
    } catch (err: any) {
      resolve({ sucesso: false, erro: `Erro ao enviar para SEFAZ: ${err.message}` })
    }
  })
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { nota_fiscal_id, empresa_id, filial_id, validar_apenas } = body

    if (!nota_fiscal_id || !empresa_id) {
      return NextResponse.json({ erro: "nota_fiscal_id e empresa_id sao obrigatorios", sucesso: false }, { status: 400 })
    }

    const supabase = await createClient()

    // 1. Buscar empresa
    const { data: empresa, error: errEmpresa } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", empresa_id)
      .single()

    if (errEmpresa || !empresa) {
      return NextResponse.json({ erro: "Empresa nao encontrada", sucesso: false }, { status: 404 })
    }

    // 2. Buscar filial se informada
    let filial: any = null
    if (filial_id) {
      const { data: filialData } = await supabase
        .from("filiais")
        .select("*")
        .eq("id", filial_id)
        .single()
      filial = filialData
    }

    // 3. Buscar certificado digital
    const certQuery = supabase.from("certificado_digital").select("*").eq("ativo", true)
    if (filial_id) certQuery.eq("filial_id", filial_id)
    else certQuery.eq("empresa_id", empresa_id)
    const { data: certificado } = await certQuery.limit(1).single()

    if (!certificado) {
      return NextResponse.json({ erro: "Certificado digital nao configurado", sucesso: false }, { status: 400 })
    }

    const pfxBase64 = certificado.certificado_base64
    const senhaCert = certificado.senha_certificado || (certificado.senha_hash ? decryptPassword(certificado.senha_hash) : "")

    // 4. Buscar nota fiscal com cliente e itens
    const { data: notaFiscal, error: errNF } = await supabase
      .from("notas_fiscais")
      .select(`
        *,
        clientes (*),
        transportadoras (*)
      `)
      .eq("id", nota_fiscal_id)
      .single()

    if (errNF || !notaFiscal) {
      return NextResponse.json({ erro: "Nota fiscal nao encontrada", sucesso: false }, { status: 404 })
    }

    const { data: itensNF, error: errItens } = await supabase
      .from("notas_fiscais_itens")
      .select("*")
      .eq("nota_fiscal_id", nota_fiscal_id)
      .order("id")

    if (errItens || !itensNF || itensNF.length === 0) {
      return NextResponse.json({ erro: "Nota fiscal sem itens", sucesso: false }, { status: 400 })
    }

    // 5. Buscar parcelas/pagamentos
    const { data: parcelas } = await supabase
      .from("notas_fiscais_parcelas")
      .select("*")
      .eq("nota_fiscal_id", nota_fiscal_id)
      .order("numero_parcela")

    // 6. Buscar ou gerar configuracao NFe
    let configNFe: any = null
    if (filial_id) {
      const { data } = await supabase
        .from("nfe_config_filial")
        .select("*")
        .eq("filial_id", filial_id)
        .single()
      configNFe = data
    }

    // Determinar ambiente e serie
    const ambiente = configNFe?.ambiente_nfe || empresa.ambiente_nfce || "2"
    const serie = notaFiscal.serie || configNFe?.serie_nfe || 1
    
    // Determinar proximo numero (se ainda nao tem numero)
    let numeroNota = notaFiscal.numero_nota
    if (!numeroNota) {
      const numeroAtual = configNFe?.numero_nfe_atual || 0
      numeroNota = numeroAtual + 1
    }

    // 7. Montar dados para XML
    const ufEmpresa = filial?.uf || empresa.uf
    const codigoUF = UF_CODIGO[ufEmpresa] || "35"

    const empresaNFe: EmpresaNFe = {
      cnpj: filial?.cnpj || empresa.cnpj,
      ie: filial?.inscricao_estadual || empresa.inscricao_estadual,
      razao_social: empresa.razao_social,
      nome_fantasia: empresa.nome_fantasia || empresa.fantasia,
      crt: empresa.crt || "3",
      logradouro: filial?.logradouro || empresa.logradouro,
      numero: filial?.numero || empresa.numero || "S/N",
      complemento: filial?.complemento || empresa.complemento,
      bairro: filial?.bairro || empresa.bairro,
      cidade: filial?.cidade || empresa.cidade,
      codigo_municipio: filial?.codigo_ibge_municipio || empresa.codigo_municipio,
      uf: ufEmpresa,
      cep: filial?.cep || empresa.cep,
      telefone: filial?.telefone || empresa.telefone,
    }

    const cliente = notaFiscal.clientes
    const clienteNFe: ClienteNFe = {
      cpf_cnpj: cliente.cpf_cnpj,
      ie: cliente.ie_rg,
      razao_social: cliente.nome_razao_social,
      logradouro: cliente.logradouro || cliente.endereco,
      numero: cliente.numero || "S/N",
      complemento: cliente.complemento,
      bairro: cliente.bairro,
      cidade: cliente.cidade,
      codigo_municipio: cliente.codigo_municipio || "0000000",
      uf: cliente.uf,
      cep: cliente.cep,
      telefone: cliente.telefone || cliente.celular,
      email: cliente.email,
      indicador_ie: cliente.tipo_pessoa === "J" ? "1" : "9",
    }

    const itensXML: ItemNFe[] = itensNF.map((item: any, index: number) => ({
      numero_item: index + 1,
      codigo_produto: item.codigo_produto,
      descricao: item.descricao,
      ncm: item.ncm || "00000000",
      cest: item.cest,
      cfop: item.cfop || "5102",
      unidade: item.unidade || "UN",
      quantidade: Number(item.quantidade) || 1,
      valor_unitario: Number(item.valor_unitario) || 0,
      valor_total: Number(item.valor_total) || 0,
      valor_desconto: Number(item.valor_desconto) || 0,
      origem: item.origem || "0",
      cst_icms: item.cst || "00",
      aliquota_icms: Number(item.aliquota_icms) || 0,
      valor_icms: Number(item.valor_icms) || 0,
      base_icms: Number(item.base_icms) || Number(item.valor_total) || 0,
      cst_ipi: item.cst_ipi || "99",
      aliquota_ipi: Number(item.aliquota_ipi) || 0,
      valor_ipi: Number(item.valor_ipi) || 0,
      cst_pis: item.cst_pis || "01",
      aliquota_pis: Number(item.aliquota_pis) || 0,
      valor_pis: Number(item.valor_pis) || 0,
      cst_cofins: item.cst_cofins || "01",
      aliquota_cofins: Number(item.aliquota_cofins) || 0,
      valor_cofins: Number(item.valor_cofins) || 0,
    }))

    // Calcular totais
    const valorProdutos = itensXML.reduce((acc, i) => acc + i.valor_total, 0)
    const valorICMS = itensXML.reduce((acc, i) => acc + i.valor_icms, 0)
    const valorIPI = itensXML.reduce((acc, i) => acc + (i.valor_ipi || 0), 0)
    const valorPIS = itensXML.reduce((acc, i) => acc + (i.valor_pis || 0), 0)
    const valorCOFINS = itensXML.reduce((acc, i) => acc + (i.valor_cofins || 0), 0)
    const valorDesconto = itensXML.reduce((acc, i) => acc + (i.valor_desconto || 0), 0)

    const dadosNFe: DadosNFe = {
      numero: numeroNota,
      serie: Number(serie),
      natureza_operacao: notaFiscal.natureza_operacao || "VENDA DE MERCADORIAS",
      finalidade: notaFiscal.finalidade || 1,
      tipo_documento: notaFiscal.tipo_documento || 1,
      data_emissao: notaFiscal.data_emissao || new Date().toISOString().split("T")[0],
      modalidade_frete: notaFiscal.modalidade_frete || 9,
      volumes: notaFiscal.volumes,
      peso_bruto: notaFiscal.peso_bruto,
      peso_liquido: notaFiscal.peso_liquido,
      informacoes_fisco: notaFiscal.informacoes_adicionais_fisco,
      informacoes_contribuinte: notaFiscal.informacoes_adicionais_contribuinte,
      forma_pagamento: notaFiscal.forma_pagamento || "0",
      valor_produtos: valorProdutos,
      valor_frete: Number(notaFiscal.valor_frete) || 0,
      valor_seguro: Number(notaFiscal.valor_seguro) || 0,
      valor_desconto: valorDesconto,
      valor_outros: Number(notaFiscal.valor_outros) || 0,
      valor_icms: valorICMS,
      valor_icms_st: Number(notaFiscal.valor_icms_st) || 0,
      valor_ipi: valorIPI,
      valor_pis: valorPIS,
      valor_cofins: valorCOFINS,
      valor_total: Number(notaFiscal.valor_total) || valorProdutos + valorIPI - valorDesconto,
    }

    const pagamentosNFe: PagamentoNFe[] = (parcelas && parcelas.length > 0)
      ? parcelas.map((p: any) => ({
          forma: p.forma_pagamento || "15", // 15 = Boleto
          valor: Number(p.valor) || 0,
          data_vencimento: p.data_vencimento,
        }))
      : [{ forma: "90", valor: 0 }] // 90 = Sem pagamento

    const configXML: ConfigNFe = {
      ambiente,
      cUF: codigoUF,
      versao: "4.00",
    }

    let transportadoraNFe: TransportadoraNFe | undefined
    if (notaFiscal.transportadoras) {
      const t = notaFiscal.transportadoras
      transportadoraNFe = {
        cpf_cnpj: t.cpf_cnpj,
        ie: t.ie_rg,
        razao_social: t.nome_razao_social,
        logradouro: t.endereco,
        cidade: t.cidade,
        uf: t.uf,
        placa: t.placa_veiculo,
        uf_veiculo: t.uf,
      }
    }

    // 8. Gerar XML
    const { xml, chaveAcesso } = gerarXMLNFe(
      empresaNFe,
      clienteNFe,
      itensXML,
      dadosNFe,
      pagamentosNFe,
      configXML,
      transportadoraNFe
    )

    // Se apenas validando, retornar XML sem enviar
    if (validar_apenas) {
      // Atualizar nota com XML gerado
      await supabase
        .from("notas_fiscais")
        .update({
          numero_nota: numeroNota,
          serie: String(serie),
          chave_acesso: chaveAcesso,
          xml_nota: xml,
          status: "VALIDADA",
          updated_at: new Date().toISOString(),
        })
        .eq("id", nota_fiscal_id)

      // Atualizar numero da NFe na config
      if (configNFe) {
        await supabase
          .from("nfe_config_filial")
          .update({ numero_nfe_atual: numeroNota })
          .eq("id", configNFe.id)
      }

      return NextResponse.json({
        sucesso: true,
        mensagem: "NFe validada com sucesso",
        numero_nota: numeroNota,
        chave_acesso: chaveAcesso,
        xml: xml,
      })
    }

    // 9. Assinar XML
    const xmlAssinado = await assinarXML(xml, pfxBase64, senhaCert)

    // 10. Extrair PEM do certificado para mTLS
    const pfxDer = forge.util.decode64(pfxBase64)
    const pfxAsn1 = forge.asn1.fromDer(pfxDer)
    const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senhaCert)
    
    let pemKey = ""
    let pemCert = ""
    for (const safeContent of p12.safeContents) {
      for (const safeBag of safeContent.safeBags) {
        if (safeBag.type === forge.pki.oids.pkcs8ShroudedKeyBag && safeBag.key) {
          pemKey = forge.pki.privateKeyToPem(safeBag.key as forge.pki.PrivateKey)
        } else if (safeBag.type === forge.pki.oids.certBag && safeBag.cert) {
          const cert = safeBag.cert as forge.pki.Certificate
          const basicConstraints = cert.getExtension("basicConstraints") as { cA?: boolean } | null
          if (!basicConstraints?.cA) {
            pemCert = forge.pki.certificateToPem(cert)
          }
        }
      }
    }

    // 11. Enviar para SEFAZ
    const resultado = await enviarSEFAZ(xmlAssinado, pemKey, pemCert, ufEmpresa, ambiente)

    if (resultado.sucesso) {
      // Atualizar nota fiscal
      await supabase
        .from("notas_fiscais")
        .update({
          numero_nota: numeroNota,
          serie: String(serie),
          chave_acesso: chaveAcesso,
          protocolo_autorizacao: resultado.protocolo,
          data_autorizacao: new Date().toISOString(),
          xml_nota: xml,
          xml_assinado: xmlAssinado,
          xml_retorno: resultado.xmlRetorno,
          status: "AUTORIZADA",
          updated_at: new Date().toISOString(),
        })
        .eq("id", nota_fiscal_id)

      // Atualizar numero da NFe
      if (configNFe) {
        await supabase
          .from("nfe_config_filial")
          .update({ numero_nfe_atual: numeroNota })
          .eq("id", configNFe.id)
      }

      return NextResponse.json({
        sucesso: true,
        mensagem: "NFe autorizada com sucesso",
        numero_nota: numeroNota,
        chave_acesso: chaveAcesso,
        protocolo: resultado.protocolo,
      })
    } else {
      // Atualizar nota com erro
      await supabase
        .from("notas_fiscais")
        .update({
          numero_nota: numeroNota,
          serie: String(serie),
          chave_acesso: chaveAcesso,
          xml_nota: xml,
          xml_assinado: xmlAssinado,
          xml_retorno: resultado.xmlRetorno,
          status: "REJEITADA",
          motivo_rejeicao: resultado.erro,
          updated_at: new Date().toISOString(),
        })
        .eq("id", nota_fiscal_id)

      return NextResponse.json({
        sucesso: false,
        erro: resultado.erro,
        cStat: resultado.cStat,
        numero_nota: numeroNota,
        chave_acesso: chaveAcesso,
      })
    }

  } catch (error: any) {
    console.error("[v0] Erro na emissao NFe:", error)
    return NextResponse.json({ 
      sucesso: false, 
      erro: `Erro interno: ${error.message}` 
    }, { status: 500 })
  }
}
