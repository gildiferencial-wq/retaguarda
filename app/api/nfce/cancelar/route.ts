import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import * as crypto from "crypto"
import * as https from "https"
import forge from "node-forge"

// URLs dos Webservices NFC-e (Evento - Cancelamento) por UF
const WS_NFCE_EVENTO: Record<string, Record<string, string>> = {
  "1": { // Producao
    AM: "https://nfce.sefaz.am.gov.br/nfce-services/services/RecepcaoEvento4",
    GO: "https://nfe.sefaz.go.gov.br/nfe/services/NFeRecepcaoEvento4",
    MG: "https://nfce.fazenda.mg.gov.br/nfce/services/NFeRecepcaoEvento4",
    MS: "https://nfce.sefaz.ms.gov.br/ws/NFeRecepcaoEvento4",
    MT: "https://nfce.sefaz.mt.gov.br/nfcews/services/RecepcaoEvento4",
    PR: "https://nfce.sefa.pr.gov.br/nfce/NFeRecepcaoEvento4",
    RS: "https://nfce.sefazrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
    SP: "https://nfce.fazenda.sp.gov.br/ws/NFeRecepcaoEvento4.asmx",
    SVRS: "https://nfce.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
  },
  "2": { // Homologacao
    AM: "https://homnfce.sefaz.am.gov.br/nfce-services/services/RecepcaoEvento4",
    GO: "https://homolog.sefaz.go.gov.br/nfe/services/NFeRecepcaoEvento4",
    MG: "https://hnfce.fazenda.mg.gov.br/nfce/services/NFeRecepcaoEvento4",
    MS: "https://hom.nfce.sefaz.ms.gov.br/ws/NFeRecepcaoEvento4",
    MT: "https://homologacao.sefaz.mt.gov.br/nfcews/services/RecepcaoEvento4",
    PR: "https://homologacao.nfce.sefa.pr.gov.br/nfce/NFeRecepcaoEvento4",
    RS: "https://nfce-homologacao.sefazrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
    SP: "https://homologacao.nfce.fazenda.sp.gov.br/ws/NFeRecepcaoEvento4.asmx",
    SVRS: "https://nfce-homologacao.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
  },
}

const UF_SVRS = ["AC", "AL", "AP", "BA", "CE", "DF", "ES", "MA", "PA", "PB", "PE", "PI", "RJ", "RN", "RO", "RR", "SC", "SE", "TO"]

function getUrlEvento(uf: string, ambiente: string): string {
  const urls = WS_NFCE_EVENTO[ambiente] || WS_NFCE_EVENTO["2"]
  if (urls[uf]) return urls[uf]
  if (UF_SVRS.includes(uf)) return urls["SVRS"]
  return urls["SVRS"]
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

/**
 * Assina o XML do evento de cancelamento
 */
async function assinarEvento(xml: string, pfxBase64: string, senha: string): Promise<string> {
  const { SignedXml } = await import("xml-crypto")

  const pfxDer = forge.util.decode64(pfxBase64)
  const pfxAsn1 = forge.asn1.fromDer(pfxDer)
  const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senha)

  let privateKeyObj: any = null
  let certificateObj: any = null

  for (const safeContent of p12.safeContents) {
    for (const safeBag of safeContent.safeBags) {
      if (safeBag.type === forge.pki.oids.pkcs8ShroudedKeyBag && safeBag.key) {
        privateKeyObj = safeBag.key
      } else if (safeBag.type === forge.pki.oids.certBag && safeBag.cert) {
        certificateObj = safeBag.cert
      }
    }
  }

  if (!privateKeyObj || !certificateObj) {
    throw new Error("Nao foi possivel extrair chave privada e certificado do PFX")
  }

  const pemKey = forge.pki.privateKeyToPem(privateKeyObj)
  const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(certificateObj)).getBytes()
  const x509Base64 = forge.util.encode64(certDer)

  const sig = new SignedXml({
    privateKey: pemKey,
    publicCert: `-----BEGIN CERTIFICATE-----\n${x509Base64}\n-----END CERTIFICATE-----`,
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    signatureAlgorithm: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
    implicitTransforms: ["http://www.w3.org/TR/2001/REC-xml-c14n-20010315"],
  })

  sig.addReference({
    xpath: `//*[local-name(.)='infEvento']`,
    digestAlgorithm: "http://www.w3.org/2000/09/xmldsig#sha1",
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
  })

  sig.computeSignature(xml, {
    prefix: "",
    location: { reference: `//*[local-name(.)='evento']`, action: "append" },
  })

  let xmlAssinado = sig.getSignedXml()

  // Garantir X509Data
  if (!xmlAssinado.includes("X509Certificate")) {
    xmlAssinado = xmlAssinado.replace(
      /<KeyInfo>[\s\S]*?<\/KeyInfo>/,
      `<KeyInfo><X509Data><X509Certificate>${x509Base64}</X509Certificate></X509Data></KeyInfo>`
    )
  }

  xmlAssinado = xmlAssinado.replace(/<ds:/g, "<").replace(/<\/ds:/g, "</")
  xmlAssinado = xmlAssinado.replace(/ xmlns=""/g, "")

  return xmlAssinado
}

/**
 * Envia evento de cancelamento para a SEFAZ
 */
async function enviarEventoSEFAZ(
  xmlEvento: string,
  pfxBase64: string,
  senha: string,
  uf: string,
  ambiente: string,
): Promise<{ sucesso: boolean; protocolo?: string; erro?: string; cStat?: string; xmlRetorno?: string }> {
  const url = getUrlEvento(uf, ambiente)

  // Extrair PEM para mTLS
  const pfxDer = forge.util.decode64(pfxBase64)
  const pfxAsn1 = forge.asn1.fromDer(pfxDer)
  const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senha)
  let pemKey = ""
  let pemCert = ""
  for (const sc of p12.safeContents) {
    for (const sb of sc.safeBags) {
      if (sb.type === forge.pki.oids.pkcs8ShroudedKeyBag && sb.key) pemKey = forge.pki.privateKeyToPem(sb.key)
      if (sb.type === forge.pki.oids.certBag && sb.cert) pemCert = forge.pki.certificateToPem(sb.cert)
    }
  }

  const idLote = String(Date.now()).slice(-15)
  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?><soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4"><envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><idLote>${idLote}</idLote>${xmlEvento}</envEvento></nfeDadosMsg></soap12:Body></soap12:Envelope>`

  const parsedUrl = new URL(url)

  return new Promise((resolve) => {
    const options: https.RequestOptions = {
      hostname: parsedUrl.hostname,
      port: 443,
      path: parsedUrl.pathname,
      method: "POST",
      key: pemKey,
      cert: pemCert,
      rejectUnauthorized: false,
      headers: {
        "Content-Type": "application/soap+xml; charset=utf-8",
        "Content-Length": Buffer.byteLength(soapEnvelope, "utf-8"),
      },
    }

    const req = https.request(options, (res) => {
      let data = ""
      res.on("data", (chunk) => { data += chunk })
      res.on("end", () => {
        try {
          // Extrair cStat e xMotivo do retorno
          const cStatMatch = data.match(/<cStat>(\d+)<\/cStat>/)
          const xMotivoMatch = data.match(/<xMotivo>([^<]*)<\/xMotivo>/)
          const nProtMatch = data.match(/<nProt>(\d+)<\/nProt>/)
          const cStat = cStatMatch ? cStatMatch[1] : "999"
          const xMotivo = xMotivoMatch ? xMotivoMatch[1] : "Resposta nao identificada"

          // cStat 135 = Evento registrado e vinculado (cancelamento aceito)
          // cStat 155 = Cancelamento homologado fora de prazo
          if (cStat === "135" || cStat === "155") {
            resolve({
              sucesso: true,
              protocolo: nProtMatch ? nProtMatch[1] : undefined,
              cStat,
              xmlRetorno: data,
            })
          } else {
            resolve({
              sucesso: false,
              erro: `Rejeicao ${cStat}: ${xMotivo}`,
              cStat,
              xmlRetorno: data,
            })
          }
        } catch (e: any) {
          resolve({ sucesso: false, erro: `Erro ao processar resposta: ${e.message}` })
        }
      })
    })

    req.on("error", (e) => {
      resolve({ sucesso: false, erro: `Erro de comunicacao: ${e.message}` })
    })

    req.setTimeout(30000, () => {
      req.destroy()
      resolve({ sucesso: false, erro: "Timeout na comunicacao com a SEFAZ (30s)" })
    })

    req.write(soapEnvelope)
    req.end()
  })
}

const UF_CODIGO: Record<string, string> = {
  AC: "12", AL: "27", AP: "16", AM: "13", BA: "29", CE: "23", DF: "53",
  ES: "32", GO: "52", MA: "21", MT: "51", MS: "50", MG: "31", PA: "15",
  PB: "25", PR: "41", PE: "26", PI: "22", RJ: "33", RN: "24", RS: "43",
  RO: "11", RR: "14", SC: "42", SP: "35", SE: "28", TO: "17",
}

export async function POST(req: Request) {
  try {
    const { vendaId, motivo } = await req.json()

    if (!vendaId || !motivo) {
      return NextResponse.json({ error: "vendaId e motivo sao obrigatorios" }, { status: 400 })
    }

    if (motivo.length < 15) {
      return NextResponse.json({ error: "Motivo deve ter no minimo 15 caracteres" }, { status: 400 })
    }

    const supabase = await createClient()

    // Buscar venda com dados da NFC-e
    const { data: venda, error: vendaErr } = await supabase
      .from("vendas")
      .select("id, empresa_id, nfce_chave_acesso, nfce_protocolo, nfce_status, nfce_numero, nfce_serie, filial_id, caixa_id")
      .eq("id", vendaId)
      .single()

    if (!venda || vendaErr) {
      return NextResponse.json({ error: "Venda nao encontrada" }, { status: 404 })
    }

    if (!venda.nfce_chave_acesso || !venda.nfce_protocolo) {
      return NextResponse.json({
        error: "Esta venda nao possui NFC-e autorizada. Cancelamento fiscal nao necessario.",
        nfce_cancelada: false,
      })
    }

    if (venda.nfce_status === "CANCELADA") {
      return NextResponse.json({
        error: "Esta NFC-e ja foi cancelada anteriormente.",
        nfce_cancelada: true,
      })
    }

    // Buscar dados da empresa para certificado e UF
    const { data: empresa } = await supabase
      .from("empresas")
      .select("id, cnpj, uf, ambiente_nfce, certificado_digital, senha_certificado")
      .eq("id", venda.empresa_id)
      .single()

    if (!empresa) {
      return NextResponse.json({ error: "Empresa nao encontrada" }, { status: 404 })
    }

    // Verificar se tem certificado na filial
    let pfxBase64 = empresa.certificado_digital
    let senhaCert = empresa.senha_certificado

    if (venda.filial_id) {
      const { data: filial } = await supabase
        .from("filiais")
        .select("id, cnpj, uf, ambiente_nfce")
        .eq("id", venda.filial_id)
        .single()

      // Buscar certificado digital da filial/empresa
      const { data: cert } = await supabase
        .from("certificado_digital")
        .select("certificado_base64, senha_certificado, senha_hash")
        .or(`filial_id.eq.${venda.filial_id},empresa_id.eq.${venda.empresa_id}`)
        .eq("ativo", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .single()

      if (cert) {
        pfxBase64 = cert.certificado_base64
        senhaCert = cert.senha_hash || cert.senha_certificado
      }
    }

    if (!pfxBase64 || !senhaCert) {
      return NextResponse.json({ error: "Certificado digital nao encontrado" }, { status: 400 })
    }

    const senha = decryptPassword(senhaCert)
    const uf = empresa.uf || "SP"
    const ambiente = empresa.ambiente_nfce || "2"
    const cnpjLimpo = (empresa.cnpj || "").replace(/\D/g, "")
    const cOrgao = UF_CODIGO[uf] || "35"
    const chNFe = venda.nfce_chave_acesso
    const nProt = venda.nfce_protocolo
    const dhEvento = new Date().toISOString().replace(/\.\d{3}Z/, "-03:00")
    const nSeqEvento = "1"

    // Montar XML do evento de cancelamento
    // tpEvento 110111 = Cancelamento
    const idEvento = `ID110111${chNFe}${nSeqEvento.padStart(2, "0")}`
    const motivoSanitizado = motivo
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[<>&"']/g, "")
      .substring(0, 255)

    const xmlEvento = `<evento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><infEvento Id="${idEvento}"><cOrgao>${cOrgao}</cOrgao><tpAmb>${ambiente}</tpAmb><CNPJ>${cnpjLimpo}</CNPJ><chNFe>${chNFe}</chNFe><dhEvento>${dhEvento}</dhEvento><tpEvento>110111</tpEvento><nSeqEvento>${nSeqEvento}</nSeqEvento><verEvento>1.00</verEvento><detEvento versao="1.00"><descEvento>Cancelamento</descEvento><nProt>${nProt}</nProt><xJust>${motivoSanitizado}</xJust></detEvento></infEvento></evento>`

    // Assinar evento
    const xmlAssinado = await assinarEvento(xmlEvento, pfxBase64, senha)

    // Enviar para SEFAZ
    const resultado = await enviarEventoSEFAZ(xmlAssinado, pfxBase64, senha, uf, ambiente)

    if (resultado.sucesso) {
      // Atualizar venda com status cancelada
      await supabase
        .from("vendas")
        .update({
          nfce_status: "CANCELADA",
          data_cancelamento: new Date().toISOString(),
          motivo_cancelamento: motivo,
        })
        .eq("id", vendaId)

      // Atualizar nota fiscal se existir
      await supabase
        .from("notas_fiscais")
        .update({
          status: "CANCELADA",
          data_cancelamento: new Date().toISOString(),
          motivo_cancelamento: motivo,
        })
        .eq("chave_acesso", chNFe)

      return NextResponse.json({
        sucesso: true,
        protocolo_cancelamento: resultado.protocolo,
        mensagem: "NFC-e cancelada com sucesso na SEFAZ",
      })
    } else {
      return NextResponse.json({
        sucesso: false,
        erro: resultado.erro,
        cStat: resultado.cStat,
        mensagem: "Falha ao cancelar NFC-e na SEFAZ",
      })
    }
  } catch (err: any) {
    console.error("[API] Erro ao cancelar NFC-e:", err)
    return NextResponse.json({ error: err.message || "Erro interno" }, { status: 500 })
  }
}
