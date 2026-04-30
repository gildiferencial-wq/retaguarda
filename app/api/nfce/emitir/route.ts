import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import * as crypto from "crypto"
import * as https from "https"
import forge from "node-forge"

/**
 * Converte PFX (PKCS12) para PEM (key + cert) usando node-forge
 * Resolve o erro "Unsupported PKCS12 PFX data" do Node.js 20+
 */
function pfxToPem(pfxBuffer: Buffer, senha: string): { key: string; cert: string } {
  const pfxAsn1 = forge.asn1.fromDer(pfxBuffer.toString("binary"))
  const pfxObj = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senha)

  // Extrair chave privada
  let privateKey = ""
  const keyBags = pfxObj.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })
  const keyBag = keyBags[forge.pki.oids.pkcs8ShroudedKeyBag]
  if (keyBag && keyBag.length > 0 && keyBag[0].key) {
    privateKey = forge.pki.privateKeyToPem(keyBag[0].key)
  } else {
    // Tentar bag alternativo
    const keyBags2 = pfxObj.getBags({ bagType: forge.pki.oids.keyBag })
    const keyBag2 = keyBags2[forge.pki.oids.keyBag]
    if (keyBag2 && keyBag2.length > 0 && keyBag2[0].key) {
      privateKey = forge.pki.privateKeyToPem(keyBag2[0].key)
    }
  }

  // Extrair certificado
  let certificate = ""
  const certBags = pfxObj.getBags({ bagType: forge.pki.oids.certBag })
  const certBag = certBags[forge.pki.oids.certBag]
  if (certBag && certBag.length > 0 && certBag[0].cert) {
    certificate = forge.pki.certificateToPem(certBag[0].cert)
  }

  if (!privateKey || !certificate) {
    throw new Error("Nao foi possivel extrair chave privada e/ou certificado do arquivo PFX.")
  }

  return { key: privateKey, cert: certificate }
}

// URLs dos Webservices NFC-e (Autorizacao) por UF
// Agrupador SEFAZ: SVRS = Sefaz Virtual RS, SVC-AN = Sefaz Virtual AN
const WS_NFCE_AUTORIZACAO: Record<string, Record<string, string>> = {
  "1": { // Producao
    AM: "https://nfce.sefaz.am.gov.br/nfce-services/services/NfeAutorizacao4",
    GO: "https://nfe.sefaz.go.gov.br/nfe/services/NFeAutorizacao4",
    MG: "https://nfce.fazenda.mg.gov.br/nfce/services/NFeAutorizacao4",
    MS: "https://nfce.sefaz.ms.gov.br/ws/NFeAutorizacao4",
    MT: "https://nfce.sefaz.mt.gov.br/nfcews/services/NfeAutorizacao4",
    PR: "https://nfce.sefa.pr.gov.br/nfce/NFeAutorizacao4",
    RS: "https://nfce.sefazrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
    SP: "https://nfce.fazenda.sp.gov.br/ws/NFeAutorizacao4.asmx",
    // SVRS - demais estados (AL, BA, CE, DF, ES, MA, PA, PB, PE, PI, RJ, RN, RO, RR, SC, SE, TO)
    SVRS: "https://nfce.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  },
  "2": { // Homologacao
    AM: "https://homnfce.sefaz.am.gov.br/nfce-services/services/NfeAutorizacao4",
    GO: "https://homolog.sefaz.go.gov.br/nfe/services/NFeAutorizacao4",
    MG: "https://hnfce.fazenda.mg.gov.br/nfce/services/NFeAutorizacao4",
    MS: "https://hom.nfce.sefaz.ms.gov.br/ws/NFeAutorizacao4",
    MT: "https://homologacao.sefaz.mt.gov.br/nfcews/services/NfeAutorizacao4",
    PR: "https://homologacao.nfce.sefa.pr.gov.br/nfce/NFeAutorizacao4",
    RS: "https://nfce-homologacao.sefazrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
    SP: "https://homologacao.nfce.fazenda.sp.gov.br/ws/NFeAutorizacao4.asmx",
    SVRS: "https://nfce-homologacao.svrs.rs.gov.br/ws/NfeAutorizacao/NFeAutorizacao4.asmx",
  },
}

// Estados que usam SVRS
const UF_SVRS = ["AC", "AL", "AP", "BA", "CE", "DF", "ES", "MA", "PA", "PB", "PE", "PI", "RJ", "RN", "RO", "RR", "SC", "SE", "TO"]

function getUrlAutorizacao(uf: string, ambiente: string): string {
  const urls = WS_NFCE_AUTORIZACAO[ambiente] || WS_NFCE_AUTORIZACAO["2"]
  if (urls[uf]) return urls[uf]
  if (UF_SVRS.includes(uf)) return urls["SVRS"]
  return urls["SVRS"] // fallback
}

// Funcao para descriptografar senha
function decryptPassword(encryptedPassword: string): string {
  try {
    const algorithm = "aes-256-cbc"
    const key = crypto.scryptSync(process.env.SUPABASE_JWT_SECRET || "default-key", "salt", 32)
    const [ivHex, encrypted] = encryptedPassword.split(":")
    if (!ivHex || !encrypted) return encryptedPassword // senha nao criptografada
    const iv = Buffer.from(ivHex, "hex")
    const decipher = crypto.createDecipheriv(algorithm, key, iv)
    let decrypted = decipher.update(encrypted, "hex", "utf8")
    decrypted += decipher.final("utf8")
    return decrypted
  } catch {
    return encryptedPassword // retorna como esta se falhar
  }
}

/**
 * Assina o XML da NFC-e usando xml-crypto com C14N correto
 * O xml-crypto faz a canonicalizacao W3C automaticamente
 */
async function assinarXML(xml: string, pfxBase64: string, senha: string): Promise<string> {
  const { SignedXml } = await import("xml-crypto")
  
  // Extrair chave privada e certificado do PFX usando node-forge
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

  // Encontrar o certificado do CONTRIBUINTE (end-entity)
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
  
  if (!certificateObj) {
    certificateObj = certificados[0]
  }

  // Converter para PEM (chave privada) e Base64 DER (certificado)
  const pemKey = forge.pki.privateKeyToPem(privateKeyObj)
  const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(certificateObj)).getBytes()
  const x509Base64 = forge.util.encode64(certDer)

  // Extrair o Id do infNFe
  const idMatch = xml.match(/<infNFe[^>]*Id="([^"]+)"/)
  if (!idMatch) throw new Error("Tag <infNFe> com Id nao encontrada no XML")
  const infNFeId = idMatch[1]

  // Configurar xml-crypto
  const sig = new SignedXml({
    privateKey: pemKey,
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    signatureAlgorithm: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
  })

  // Adicionar referencia ao infNFe usando o ID
  sig.addReference({
    xpath: `//*[@Id='${infNFeId}']`,
    digestAlgorithm: "http://www.w3.org/2000/09/xmldsig#sha1",
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
  })

  // Computar assinatura - append ao NFe
  sig.computeSignature(xml, {
    prefix: "",
    location: { 
      reference: `//*[local-name(.)='NFe']`, 
      action: "append" 
    },
  })

  let xmlAssinado = sig.getSignedXml()

  // Inserir KeyInfo com X509Certificate (exigido pela SEFAZ)
  // O xml-crypto pode nao gerar KeyInfo, entao precisamos inserir
  const keyInfoBlock = `<KeyInfo><X509Data><X509Certificate>${x509Base64}</X509Certificate></X509Data></KeyInfo>`
  
  if (xmlAssinado.includes("<KeyInfo")) {
    // Se ja tem KeyInfo, substituir
    xmlAssinado = xmlAssinado.replace(
      /<KeyInfo[^>]*>[\s\S]*?<\/KeyInfo>/,
      keyInfoBlock
    )
  } else {
    // Se nao tem KeyInfo, inserir antes de </Signature>
    xmlAssinado = xmlAssinado.replace(
      /<\/SignatureValue><\/Signature>/,
      `</SignatureValue>${keyInfoBlock}</Signature>`
    )
  }

  // Restaurar CDATA no qrCode se foi removido pelo parser
  if (xmlAssinado.includes("<qrCode>") && !xmlAssinado.includes("<qrCode><![CDATA[")) {
    xmlAssinado = xmlAssinado.replace(
      /<qrCode>([^<]*)<\/qrCode>/,
      "<qrCode><![CDATA[$1]]></qrCode>"
    )
  }

  return xmlAssinado
}

/**
 * Envia XML assinado para a SEFAZ via SOAP com mutual TLS
 */
async function enviarSEFAZ(
  xmlAssinado: string,
  pemKey: string,
  pemCert: string,
  uf: string,
  ambiente: string,
): Promise<{ sucesso: boolean; protocolo?: string; xmlRetorno?: string; erro?: string; cStat?: string }> {
  const url = getUrlAutorizacao(uf, ambiente)

  // Montar envelope SOAP
  const idLote = String(Date.now()).slice(-15)
  // O NFe assinado ja tem xmlns - o enviNFe tambem precisa ter o mesmo xmlns
  // A redeclaracao no NFe e normal e aceita pela SEFAZ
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
        timeout: 30000,
      }

      const req = https.request(options, (res) => {
        let data = ""
        res.on("data", (chunk) => { data += chunk })
        res.on("end", () => {
          console.log("[v0] SEFAZ response status:", res.statusCode)
          console.log("[v0] SEFAZ response body (inicio):", data.substring(0, 1500))
          
          // Parsear resposta XML - capturar TODOS os cStat e xMotivo (pode haver mais de um)
          const allCStats = [...data.matchAll(/<cStat>(\d+)<\/cStat>/g)].map(m => m[1])
          const allMotivos = [...data.matchAll(/<xMotivo>([^<]+)<\/xMotivo>/g)].map(m => m[1])
          const nProtMatch = data.match(/<nProt>(\d+)<\/nProt>/)
          
          // Pegar o ultimo cStat (mais especifico - do protNFe/infProt, nao do retEnviNFe)
          const cStat = allCStats.length > 0 ? allCStats[allCStats.length - 1] : "999"
          const xMotivo = allMotivos.length > 0 ? allMotivos[allMotivos.length - 1] : "Resposta nao identificada"
          
          console.log("[v0] SEFAZ cStats:", allCStats.join(", "), "| xMotivos:", allMotivos.join(" | "))

          if (cStat === "100" || cStat === "150") {
            // Autorizada
            resolve({
              sucesso: true,
              protocolo: nProtMatch ? nProtMatch[1] : undefined,
              xmlRetorno: data,
              cStat,
            })
          } else if (cStat === "103" || cStat === "105") {
            // Lote em processamento - precisaria consultar depois
            resolve({
              sucesso: false,
              erro: `Lote em processamento (${cStat}): ${xMotivo}`,
              xmlRetorno: data,
              cStat,
            })
          } else {
            const detalheMotivos = allMotivos.length > 1 ? ` | Detalhes: ${allMotivos.join(" / ")}` : ""
            resolve({
              sucesso: false,
              erro: `Rejeicao ${cStat}: ${xMotivo}${detalheMotivos}`,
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
        resolve({ sucesso: false, erro: "Timeout na comunicacao com SEFAZ (30s)" })
      })

      req.write(soapEnvelope)
      req.end()
    } catch (err: any) {
      const msg = err.message || ""
      if (msg.includes("PKCS12") || msg.includes("PFX") || msg.includes("Unsupported")) {
        resolve({ sucesso: false, erro: `Certificado digital invalido ou incompativel. Verifique: 1) Se o certificado e do tipo A1 (arquivo .pfx); 2) Se a senha esta correta; 3) Se o certificado nao esta vencido. Detalhe tecnico: ${msg}` })
      } else {
        resolve({ sucesso: false, erro: `Erro ao enviar para SEFAZ: ${msg}` })
      }
    }
  })
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { venda_id, empresa_id, filial_id, cpf_cnpj_consumidor } = body

    if (!venda_id || !empresa_id) {
      return NextResponse.json({ erro: "venda_id e empresa_id sao obrigatorios", sucesso: false }, { status: 400 })
    }

    const supabase = await createClient()

    // 1. Buscar empresa com config fiscal
    const { data: empresa, error: errEmpresa } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", empresa_id)
      .single()

    if (errEmpresa || !empresa) {
      return NextResponse.json({ erro: "Empresa nao encontrada", sucesso: false }, { status: 404 })
    }

    if (!empresa.usar_nfce) {
      return NextResponse.json({ erro: "NFC-e nao esta habilitada para esta empresa. Ative em Configuracoes > Dados Fiscais.", sucesso: false }, { status: 400 })
    }

    // 1.5 Buscar filial com configs fiscais
    let filial: any = null
    if (filial_id) {
      const { data: filialData } = await supabase
        .from("filiais")
        .select("*")
        .eq("id", filial_id)
        .single()
      filial = filialData
    }

    // 2. Buscar certificado digital ativo
    const certQuery = supabase.from("certificado_digital").select("*").eq("ativo", true)
    if (filial_id) certQuery.eq("filial_id", filial_id)
    const { data: certificado } = await certQuery.limit(1).single()

    if (!certificado) {
      return NextResponse.json({ erro: "Certificado digital nao configurado. Va em Configuracoes > Certificado Digital.", sucesso: false }, { status: 400 })
    }

    const pfxBase64 = certificado.certificado_base64
    const senhaCert = certificado.senha_certificado || (certificado.senha_hash ? decryptPassword(certificado.senha_hash) : "")

    if (!pfxBase64 || !senhaCert) {
      return NextResponse.json({ erro: "Certificado ou senha invalidos. Recadastre o certificado digital.", sucesso: false }, { status: 400 })
    }

    // 3. Buscar venda com itens e pagamentos
    const { data: venda, error: errVenda } = await supabase
      .from("vendas")
      .select("*")
      .eq("id", venda_id)
      .single()

    if (errVenda || !venda) {
      return NextResponse.json({ erro: "Venda nao encontrada", sucesso: false }, { status: 404 })
    }

    const { data: itensVenda, error: errItens } = await supabase
      .from("vendas_itens")
      .select("*, produtos(ncm_id, codigo_barras, unidade, origem_mercadoria, cest, ncm_ref:ncm_id(codigo))")
      .eq("venda_id", venda_id)
      .or("cancelado.is.null,cancelado.eq.false")
      .order("sequencia")

    if (errItens) {
      return NextResponse.json({ erro: `Erro ao buscar itens: ${errItens.message}`, sucesso: false }, { status: 400 })
    }

    if (!itensVenda || itensVenda.length === 0) {
      return NextResponse.json({ erro: `Venda sem itens (venda_id: ${venda_id}). Verifique se os itens foram gravados corretamente.`, sucesso: false }, { status: 400 })
    }

    // Buscar pagamentos - primeiro sem join para garantir que encontre
    const { data: pagamentos, error: errPag } = await supabase
      .from("vendas_pagamentos")
      .select("*")
      .eq("venda_id", venda_id)

    if (errPag) {
      return NextResponse.json({ erro: `Erro ao buscar pagamentos: ${errPag.message}`, sucesso: false }, { status: 400 })
    }

    if (!pagamentos || pagamentos.length === 0) {
      return NextResponse.json({ erro: `Venda sem pagamentos (venda_id: ${venda_id}). Verifique se o pagamento foi registrado.`, sucesso: false }, { status: 400 })
    }

    // Buscar formas de pagamento separadamente para evitar falha no join
    for (const pag of pagamentos) {
      if (pag.forma_pagamento_id) {
        const { data: forma } = await supabase
          .from("formas_pagamento")
          .select("*")
          .eq("id", pag.forma_pagamento_id)
          .maybeSingle()
        pag.forma_pagamento = forma
      }
    }

    // 4. Incrementar numero NFC-e (usar numero da filial se existir, senão da empresa)
    const numeroAtual = filial_id && filial ? (filial.numero_nfce_atual || 0) : (empresa.numero_nfce_atual || 0)
    const proximoNumero = numeroAtual + 1

    // 5. Importar e gerar XML
    const { gerarXMLNFCe } = await import("@/lib/fiscal/nfce-generator")

    const itensNFCe = itensVenda.map((item: any) => ({
      sequencia: item.sequencia,
      codigo_produto: item.codigo_produto,
      descricao_produto: item.descricao_produto,
      ncm: item.produtos?.ncm_ref?.codigo || null,
      cean: item.produtos?.codigo_barras || null,
      cest: item.produtos?.cest || null,
      origem_mercadoria: item.produtos?.origem_mercadoria || "0",
      quantidade: item.quantidade,
      unidade: item.produtos?.unidade || "UN",
      preco_unitario: item.preco_unitario,
      preco_total: item.preco_total,
      preco_final: item.preco_final || item.preco_total,
      desconto: item.desconto || 0,
      cfop: item.cfop || "5102",
      cst_icms: item.cst_icms || "00",
      aliquota_icms: item.aliquota_icms || 0,
      cst_pis: item.cst_pis || "01",
      aliquota_pis: item.aliquota_pis || 0,
      cst_cofins: item.cst_cofins || "01",
      aliquota_cofins: item.aliquota_cofins || 0,
      origem: item.produtos?.origem_mercadoria || "0",
    }))

    const pagamentosNFCe = pagamentos.map((pag: any) => {
      const tipo = pag.forma_pagamento?.tipo || pag.forma_pagamento?.descricao || "DINHEIRO"
      const tipoUpper = tipo.toUpperCase().replace(/\s+/g, "_").replace(/-/g, "_")
      
      // Verificar se é cartão de crédito ou débito
      const ehCartao = tipoUpper.includes("CREDITO") || tipoUpper.includes("DEBITO") || 
                       tipoUpper === "CARTAO_CREDITO" || tipoUpper === "CARTAO_DEBITO" ||
                       tipoUpper === "CARTAO" || tipoUpper.includes("CARTAO")
      
      return {
        tipo,
        valor: pag.valor,
        // Dados obrigatórios para cartão (CIELO como padrão - CNPJ: 01.027.058/0001-91)
        cnpj_credenciadora: ehCartao ? (pag.cnpj_credenciadora || "01027058000191") : undefined,
        bandeira: ehCartao ? (pag.bandeira || "99") : undefined, // 99 = Outros
        numero_autorizacao: ehCartao ? (pag.numero_autorizacao || "000000") : undefined,
      }
    })

    // Calcular troco corretamente (evitar NaN)
    const trocoCalculado = Number(venda.troco) || 0
    const trocoFinal = isNaN(trocoCalculado) ? 0 : trocoCalculado
    
    const vendaNFCe = {
      id: venda.id,
      data_venda: venda.data_venda || new Date().toISOString(),
      valor_subtotal: Number(venda.valor_subtotal) || 0,
      valor_desconto: Number(venda.valor_desconto) || 0,
      valor_total: Number(venda.valor_total) || 0,
      troco: trocoFinal,
      cpf_cnpj_consumidor: cpf_cnpj_consumidor || venda.cpf_cnpj_consumidor || null,
    }

    // Usar configs da filial (prioridade) ou empresa (fallback)
    const empresaNFCe = {
      ...empresa,
      // Dados fiscais da filial tem prioridade sobre a empresa
      cnpj: filial?.cnpj || empresa.cnpj,
      inscricao_estadual: filial?.inscricao_estadual || empresa.inscricao_estadual,
      nome: filial?.nome || empresa.razao_social,
      uf: filial?.uf || empresa.uf,
      cidade: filial?.cidade || empresa.cidade,
      municipio: filial?.cidade || empresa.cidade || empresa.municipio,
      codigo_ibge_municipio: filial?.codigo_ibge_municipio || empresa.codigo_ibge_municipio,
      logradouro: filial?.logradouro || empresa.logradouro,
      numero: filial?.numero || empresa.numero,
      bairro: filial?.bairro || empresa.bairro,
      cep: filial?.cep || empresa.cep,
      ambiente_nfce: filial?.ambiente_nfce || empresa.ambiente_nfce || "2",
      serie_nfce: filial?.serie_nfce || empresa.serie_nfce || 1,
      numero_nfce_atual: filial?.numero_nfce_atual || empresa.numero_nfce_atual || 0,
      crt: empresa.crt || "1",
      csc_nfce: filial?.csc_nfce || empresa.csc_nfce,
      id_csc_nfce: filial?.csc_id_nfce || empresa.id_csc_nfce,
    } as any

    const { xml, chaveAcesso, qrCodeUrl, urlChave } = gerarXMLNFCe(empresaNFCe, vendaNFCe, itensNFCe, pagamentosNFCe, proximoNumero)

    // 6. Assinar XML
    let xmlAssinado: string
    try {
      xmlAssinado = await assinarXML(xml, pfxBase64, senhaCert)
    } catch (err: any) {
      return NextResponse.json({
        erro: `Erro ao assinar XML: ${err.message}. Verifique se o certificado e a senha estao corretos.`,
        sucesso: false,
      }, { status: 500 })
    }

    // 7. QR Code ja incluido no XML pelo gerador (infNFeSupl)
    const ambiente = empresaNFCe.ambiente_nfce === "1" ? "1" : "2"
    const uf = empresaNFCe.uf || "SP"

  // 8. Converter PFX para PEM e enviar para SEFAZ
  const pfxBuffer = Buffer.from(pfxBase64, "base64")
  let pemData: { key: string; cert: string }
  try {
    pemData = pfxToPem(pfxBuffer, senhaCert)
  } catch (pfxErr: any) {
    return NextResponse.json({ 
      erro: `Erro ao processar certificado digital: ${pfxErr.message}. Verifique se a senha esta correta e o certificado e valido (tipo A1, formato .pfx).`,
      sucesso: false 
    }, { status: 400 })
  }
  const resultado = await enviarSEFAZ(xmlAssinado, pemData.key, pemData.cert, uf, ambiente)

    // 9. Salvar resultado no banco
    const notaFiscalData: any = {
      empresa_id,
      venda_id,
      tipo: "NFCE",
      numero: proximoNumero,
      serie: empresaNFCe.serie_nfce || 1,
      chave_acesso: chaveAcesso,
      xml_assinado: xmlAssinado,
      xml_retorno: resultado.xmlRetorno || null,
      status: resultado.sucesso ? "AUTORIZADA" : "REJEITADA",
      protocolo_autorizacao: resultado.protocolo || null,
      data_autorizacao: resultado.sucesso ? new Date().toISOString() : null,
      motivo_rejeicao: resultado.sucesso ? null : resultado.erro,
      qrcode_url: qrCodeUrl || null,
      url_consulta: urlChave || null,
      valor_total: venda.valor_total,
      data_emissao: new Date().toISOString(),
      ambiente: ambiente === "1" ? "PRODUCAO" : "HOMOLOGACAO",
    }

    if (filial_id) notaFiscalData.filial_id = filial_id

    const { data: notaFiscal, error: errNota } = await supabase
      .from("notas_fiscais")
      .insert(notaFiscalData)
      .select()
      .single()

    if (errNota) {
      console.error("[NFC-e] Erro ao salvar nota:", errNota)
    }

  // 10. Atualizar numero NFC-e na filial OU empresa (não ambos) e vincular na venda
  if (resultado.sucesso) {
    if (filial_id && filial) {
      // Atualizar apenas na filial
      await supabase
        .from("filiais")
        .update({ numero_nfce_atual: proximoNumero })
        .eq("id", filial_id)
    } else {
      // Atualizar apenas na empresa se não houver filial
      await supabase
        .from("empresas")
        .update({ numero_nfce_atual: proximoNumero })
        .eq("id", empresa_id)
    }

      await supabase
        .from("vendas")
        .update({
          nfce_numero: proximoNumero,
          nfce_serie: empresaNFCe.serie_nfce || 1,
          nfce_chave: chaveAcesso,
          nfce_protocolo: resultado.protocolo,
          nfce_status: "AUTORIZADA",
        })
        .eq("id", venda_id)
    } else {
      await supabase
        .from("vendas")
        .update({
          nfce_status: "REJEITADA",
          nfce_chave: chaveAcesso,
        })
        .eq("id", venda_id)
    }

    // Preparar resposta com diagnostico quando houver erro
    const response: any = {
      sucesso: resultado.sucesso,
      chave_acesso: chaveAcesso,
      numero: proximoNumero,
      serie: empresaNFCe.serie_nfce || 1,
      protocolo: resultado.protocolo || null,
      erro: resultado.erro || null,
      cStat: resultado.cStat || null,
      nota_fiscal_id: notaFiscal?.id || null,
      qrcode_url: notaFiscalData.qrcode_url,
      ambiente: ambiente === "1" ? "PRODUCAO" : "HOMOLOGACAO",
      xml: xmlAssinado, // SEMPRE retornar o XML para impressao
    }

    // Quando erro, retornar XML completo para validacao manual
    if (!resultado.sucesso) {
      const xmlEnviNFe = `<?xml version="1.0" encoding="utf-8"?><enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>1</idLote><indSinc>1</indSinc>${xmlAssinado}</enviNFe>`
      response.xmlCompleto = xmlEnviNFe
      response.xmlNFe = xmlAssinado
    }

    return NextResponse.json(response)
  } catch (error: any) {
    console.error("[NFC-e] Erro geral:", error)
    return NextResponse.json(
      { erro: error.message || "Erro interno ao emitir NFC-e", error: error.message || "Erro interno ao emitir NFC-e", sucesso: false },
      { status: 500 },
    )
  }
}
