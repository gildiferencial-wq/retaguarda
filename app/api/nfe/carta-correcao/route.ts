import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import * as crypto from "crypto"
import * as https from "https"
import forge from "node-forge"

const WS_NFE_EVENTO: Record<string, Record<string, string>> = {
  "1": {
    SP: "https://nfe.fazenda.sp.gov.br/ws/nferecepcaoevento4.asmx",
    RS: "https://nfe.sefazrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
    SVRS: "https://nfe.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
  },
  "2": {
    SP: "https://homologacao.nfe.fazenda.sp.gov.br/ws/nferecepcaoevento4.asmx",
    RS: "https://nfe-homologacao.sefazrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
    SVRS: "https://nfe-homologacao.svrs.rs.gov.br/ws/recepcaoevento/recepcaoevento4.asmx",
  },
}

const UF_SVRS = ["AC", "AL", "AP", "DF", "ES", "MA", "PA", "PB", "PI", "RJ", "RN", "RO", "RR", "SC", "SE", "TO"]
const UF_CODIGO: Record<string, string> = {
  AC: "12", AL: "27", AP: "16", AM: "13", BA: "29", CE: "23", DF: "53",
  ES: "32", GO: "52", MA: "21", MT: "51", MS: "50", MG: "31", PA: "15",
  PB: "25", PR: "41", PE: "26", PI: "22", RJ: "33", RN: "24", RS: "43",
  RO: "11", RR: "14", SC: "42", SP: "35", SE: "28", TO: "17"
}

function getUrlEvento(uf: string, ambiente: string): string {
  const urls = WS_NFE_EVENTO[ambiente] || WS_NFE_EVENTO["2"]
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

async function assinarEvento(xml: string, pfxBase64: string, senha: string): Promise<string> {
  const { SignedXml } = await import("xml-crypto")
  
  const pfxDer = forge.util.decode64(pfxBase64)
  const pfxAsn1 = forge.asn1.fromDer(pfxDer)
  const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senha)

  let privateKeyObj: forge.pki.PrivateKey | null = null
  let certificateObj: forge.pki.Certificate | null = null

  for (const sc of p12.safeContents) {
    for (const sb of sc.safeBags) {
      if (sb.type === forge.pki.oids.pkcs8ShroudedKeyBag && sb.key) {
        privateKeyObj = sb.key as forge.pki.PrivateKey
      } else if (sb.type === forge.pki.oids.certBag && sb.cert) {
        const cert = sb.cert as forge.pki.Certificate
        const bc = cert.getExtension("basicConstraints") as { cA?: boolean } | null
        if (!bc?.cA) certificateObj = cert
      }
    }
  }

  if (!privateKeyObj || !certificateObj) throw new Error("Erro ao extrair certificado")

  const pemKey = forge.pki.privateKeyToPem(privateKeyObj)
  const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(certificateObj)).getBytes()
  const x509Base64 = forge.util.encode64(certDer)

  const idMatch = xml.match(/<infEvento[^>]*Id="([^"]+)"/)
  if (!idMatch) throw new Error("Id do evento nao encontrado")

  const sig = new SignedXml({
    privateKey: pemKey,
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    signatureAlgorithm: "http://www.w3.org/2000/09/xmldsig#rsa-sha1",
  })

  sig.addReference({
    xpath: `//*[@Id='${idMatch[1]}']`,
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
  const keyInfoBlock = `<KeyInfo><X509Data><X509Certificate>${x509Base64}</X509Certificate></X509Data></KeyInfo>`
  if (!xmlAssinado.includes("<KeyInfo")) {
    xmlAssinado = xmlAssinado.replace(/<\/SignatureValue><\/Signature>/, `</SignatureValue>${keyInfoBlock}</Signature>`)
  }

  return xmlAssinado
}

export async function POST(request: Request) {
  try {
    const { nota_fiscal_id, correcao, empresa_id, filial_id } = await request.json()

    if (!nota_fiscal_id || !correcao) {
      return NextResponse.json({ erro: "nota_fiscal_id e correcao sao obrigatorios", sucesso: false }, { status: 400 })
    }

    if (correcao.length < 15 || correcao.length > 1000) {
      return NextResponse.json({ erro: "Correcao deve ter entre 15 e 1000 caracteres", sucesso: false }, { status: 400 })
    }

    const supabase = await createClient()

    // Buscar nota e eventos existentes
    const { data: nota, error: errNota } = await supabase
      .from("notas_fiscais")
      .select("*, empresas(*)")
      .eq("id", nota_fiscal_id)
      .single()

    if (errNota || !nota) {
      return NextResponse.json({ erro: "Nota fiscal nao encontrada", sucesso: false }, { status: 404 })
    }

    if (nota.status !== "AUTORIZADA") {
      return NextResponse.json({ erro: "Carta de correcao so pode ser enviada para notas autorizadas", sucesso: false }, { status: 400 })
    }

    // Buscar sequencia do evento (pode ter ate 20 cartas de correcao)
    const { data: eventosCC } = await supabase
      .from("notas_fiscais_eventos")
      .select("sequencia")
      .eq("nota_fiscal_id", nota_fiscal_id)
      .eq("tipo_evento", "CARTA_CORRECAO")
      .order("sequencia", { ascending: false })
      .limit(1)

    const sequencia = eventosCC && eventosCC.length > 0 ? eventosCC[0].sequencia + 1 : 1

    if (sequencia > 20) {
      return NextResponse.json({ erro: "Limite de 20 cartas de correcao atingido", sucesso: false }, { status: 400 })
    }

    // Buscar certificado
    const certQuery = supabase.from("certificado_digital").select("*").eq("ativo", true)
    if (filial_id) certQuery.eq("filial_id", filial_id)
    const { data: certificado } = await certQuery.limit(1).single()

    if (!certificado) {
      return NextResponse.json({ erro: "Certificado digital nao configurado", sucesso: false }, { status: 400 })
    }

    const pfxBase64 = certificado.certificado_base64
    const senhaCert = certificado.senha_certificado || (certificado.senha_hash ? decryptPassword(certificado.senha_hash) : "")

    const empresa = nota.empresas
    const cnpj = empresa.cnpj.replace(/\D/g, "")
    const chave = nota.chave_acesso
    const ufEmpresa = empresa.uf
    const codigoUF = UF_CODIGO[ufEmpresa] || "35"
    const ambiente = empresa.ambiente_nfce || "2"
    const dataHora = new Date().toISOString().replace("Z", "-03:00")
    const seqStr = String(sequencia).padStart(2, "0")
    const idEvento = `ID110110${chave}${seqStr}`

    // Texto padrao da CC-e
    const textoCondicao = "A Carta de Correcao e disciplinada pelo paragrafo 1o-A do art. 7o do Convenio S/N, de 15 de dezembro de 1970 e pode ser utilizada para regularizacao de erro ocorrido na emissao de documento fiscal, desde que o erro nao esteja relacionado com: I - as variaveis que determinam o valor do imposto tais como: base de calculo, aliquota, diferenca de preco, quantidade, valor da operacao ou da prestacao; II - a correcao de dados cadastrais que implique mudanca do remetente ou do destinatario; III - a data de emissao ou de saida."

    const xmlEvento = `<evento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
<infEvento Id="${idEvento}">
<cOrgao>${codigoUF}</cOrgao>
<tpAmb>${ambiente}</tpAmb>
<CNPJ>${cnpj}</CNPJ>
<chNFe>${chave}</chNFe>
<dhEvento>${dataHora}</dhEvento>
<tpEvento>110110</tpEvento>
<nSeqEvento>${sequencia}</nSeqEvento>
<verEvento>1.00</verEvento>
<detEvento versao="1.00">
<descEvento>Carta de Correcao</descEvento>
<xCorrecao>${correcao}</xCorrecao>
<xCondUso>${textoCondicao}</xCondUso>
</detEvento>
</infEvento>
</evento>`

    const xmlAssinado = await assinarEvento(xmlEvento, pfxBase64, senhaCert)

    // Extrair PEM
    const pfxDer = forge.util.decode64(pfxBase64)
    const pfxAsn1 = forge.asn1.fromDer(pfxDer)
    const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senhaCert)
    
    let pemKey = "", pemCert = ""
    for (const sc of p12.safeContents) {
      for (const sb of sc.safeBags) {
        if (sb.type === forge.pki.oids.pkcs8ShroudedKeyBag && sb.key) {
          pemKey = forge.pki.privateKeyToPem(sb.key as forge.pki.PrivateKey)
        } else if (sb.type === forge.pki.oids.certBag && sb.cert) {
          const cert = sb.cert as forge.pki.Certificate
          const bc = cert.getExtension("basicConstraints") as { cA?: boolean } | null
          if (!bc?.cA) pemCert = forge.pki.certificateToPem(cert)
        }
      }
    }

    // Enviar
    const url = getUrlEvento(ufEmpresa, ambiente)
    const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?><soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope"><soap12:Body><nfeDadosMsg xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4"><envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00"><idLote>${Date.now()}</idLote>${xmlAssinado}</envEvento></nfeDadosMsg></soap12:Body></soap12:Envelope>`

    const resultado = await new Promise<{ sucesso: boolean; protocolo?: string; xmlRetorno?: string; erro?: string }>((resolve) => {
      const urlObj = new URL(url)
      const options: https.RequestOptions = {
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/soap+xml; charset=utf-8",
          "Content-Length": Buffer.byteLength(soapEnvelope),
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
          const cStatMatch = data.match(/<cStat>(\d+)<\/cStat>/)
          const xMotivoMatch = data.match(/<xMotivo>([^<]+)<\/xMotivo>/)
          const nProtMatch = data.match(/<nProt>(\d+)<\/nProt>/)
          
          const cStat = cStatMatch ? cStatMatch[1] : "999"
          const xMotivo = xMotivoMatch ? xMotivoMatch[1] : "Erro"

          if (["135", "136"].includes(cStat)) {
            resolve({ sucesso: true, protocolo: nProtMatch?.[1], xmlRetorno: data })
          } else {
            resolve({ sucesso: false, erro: `${cStat}: ${xMotivo}`, xmlRetorno: data })
          }
        })
      })

      req.on("error", (err) => resolve({ sucesso: false, erro: err.message }))
      req.on("timeout", () => { req.destroy(); resolve({ sucesso: false, erro: "Timeout" }) })
      req.write(soapEnvelope)
      req.end()
    })

    if (resultado.sucesso) {
      // Registrar evento
      await supabase.from("notas_fiscais_eventos").insert({
        nota_fiscal_id,
        tipo_evento: "CARTA_CORRECAO",
        sequencia,
        protocolo: resultado.protocolo,
        correcao,
        xml_evento: xmlAssinado,
        xml_retorno: resultado.xmlRetorno,
        status: "AUTORIZADO",
      })

      // Atualizar nota
      await supabase.from("notas_fiscais").update({
        tem_carta_correcao: true,
        ultima_carta_correcao: correcao,
        updated_at: new Date().toISOString(),
      }).eq("id", nota_fiscal_id)

      return NextResponse.json({
        sucesso: true,
        mensagem: `Carta de Correcao #${sequencia} enviada com sucesso`,
        protocolo: resultado.protocolo,
        sequencia,
      })
    } else {
      return NextResponse.json({ sucesso: false, erro: resultado.erro })
    }

  } catch (error: any) {
    console.error("[v0] Erro na CC-e:", error)
    return NextResponse.json({ sucesso: false, erro: error.message }, { status: 500 })
  }
}
