import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import crypto from "crypto"
import https from "https"
import forge from "node-forge"

// Funcao para descriptografar a senha
function decryptPassword(encryptedPassword: string): string {
  if (!encryptedPassword.includes(":")) {
    return encryptedPassword
  }
  try {
    const algorithm = "aes-256-cbc"
    const key = crypto.scryptSync(process.env.SUPABASE_JWT_SECRET || "default-key", "salt", 32)
    const [ivHex, encrypted] = encryptedPassword.split(":")
    const iv = Buffer.from(ivHex, "hex")
    const decipher = crypto.createDecipheriv(algorithm, key, iv)
    let decrypted = decipher.update(encrypted, "hex", "utf8")
    decrypted += decipher.final("utf8")
    return decrypted
  } catch {
    return encryptedPassword
  }
}

// URLs do servico de Recepcao de Evento
const SEFAZ_EVENTO_URL_PRODUCAO = "https://www.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx"
const SEFAZ_EVENTO_URL_HOMOLOGACAO = "https://hom1.nfe.fazenda.gov.br/NFeRecepcaoEvento4/NFeRecepcaoEvento4.asmx"

function getCodigoUF(uf: string): string {
  const codigos: Record<string, string> = {
    AC: "12", AL: "27", AM: "13", AP: "16", BA: "29", CE: "23",
    DF: "53", ES: "32", GO: "52", MA: "21", MG: "31", MS: "50",
    MT: "51", PA: "15", PB: "25", PE: "26", PI: "22", PR: "41",
    RJ: "33", RN: "24", RO: "11", RR: "14", RS: "43", SC: "42",
    SE: "28", SP: "35", TO: "17",
  }
  return codigos[uf] || "35"
}

// Tipos de evento de manifestacao
const EVENTOS_MANIFESTACAO = {
  CIENCIA: "210210",      // Ciencia da Operacao
  CONFIRMACAO: "210200",  // Confirmacao da Operacao
  DESCONHECIMENTO: "210220", // Desconhecimento da Operacao
  NAO_REALIZADA: "210240",   // Operacao nao Realizada
}

const DESCRICAO_EVENTOS: Record<string, string> = {
  "210210": "Ciencia da Operacao",
  "210200": "Confirmacao da Operacao",
  "210220": "Desconhecimento da Operacao",
  "210240": "Operacao nao Realizada",
}

// Gerar ID unico para o evento
function gerarIdEvento(chNFe: string, tpEvento: string, nSeqEvento: number): string {
  return `ID${tpEvento}${chNFe}${nSeqEvento.toString().padStart(2, "0")}`
}

// Montar XML do evento de manifestacao
function montarXmlEvento(
  chNFe: string,
  cnpj: string,
  tpEvento: string,
  nSeqEvento: number,
  tpAmb: string,
  justificativa?: string
): string {
  const cOrgao = "91" // Ambiente Nacional para manifestacao
  const dhEvento = new Date().toISOString()
  const idEvento = gerarIdEvento(chNFe, tpEvento, nSeqEvento)
  const descEvento = DESCRICAO_EVENTOS[tpEvento] || "Ciencia da Operacao"
  
  let detEventoContent = `<descEvento>${descEvento}</descEvento>`
  if (tpEvento === "210240" && justificativa) {
    detEventoContent += `<xJust>${justificativa}</xJust>`
  }

  return `<evento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
  <infEvento Id="${idEvento}">
    <cOrgao>${cOrgao}</cOrgao>
    <tpAmb>${tpAmb}</tpAmb>
    <CNPJ>${cnpj.replace(/\D/g, "")}</CNPJ>
    <chNFe>${chNFe}</chNFe>
    <dhEvento>${dhEvento}</dhEvento>
    <tpEvento>${tpEvento}</tpEvento>
    <nSeqEvento>${nSeqEvento}</nSeqEvento>
    <verEvento>1.00</verEvento>
    <detEvento versao="1.00">
      ${detEventoContent}
    </detEvento>
  </infEvento>
</evento>`
}

// Montar envelope SOAP para envio do evento
function montarEnvelopeEvento(eventoAssinado: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap12:Body>
    <nfeRecepcaoEvento xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeRecepcaoEvento4">
      <nfeDadosMsg>
        <envEvento xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.00">
          <idLote>1</idLote>
          ${eventoAssinado}
        </envEvento>
      </nfeDadosMsg>
    </nfeRecepcaoEvento>
  </soap12:Body>
</soap12:Envelope>`
}

// Assinar XML do evento
function assinarXmlEvento(xmlEvento: string, certPem: string, keyPem: string): string {
  try {
    const cert = forge.pki.certificateFromPem(certPem)
    const key = forge.pki.privateKeyFromPem(keyPem)
    
    // Extrair infEvento
    const infEventoMatch = xmlEvento.match(/<infEvento[^>]*Id="([^"]+)"[^>]*>([\s\S]*?)<\/infEvento>/)
    if (!infEventoMatch) {
      throw new Error("infEvento nao encontrado no XML")
    }
    
    const idEvento = infEventoMatch[1]
    const infEventoCompleto = `<infEvento xmlns="http://www.portalfiscal.inf.br/nfe" Id="${idEvento}">${infEventoMatch[2]}</infEvento>`
    
    // Canonicalizar
    const c14n = infEventoCompleto
      .replace(/>\s+</g, "><")
      .replace(/\s+/g, " ")
      .trim()
    
    // Calcular digest SHA-256
    const md = forge.md.sha256.create()
    md.update(c14n, "utf8")
    const digestValue = forge.util.encode64(md.digest().bytes())
    
    // Criar SignedInfo
    const signedInfo = `<SignedInfo xmlns="http://www.w3.org/2000/09/xmldsig#"><CanonicalizationMethod Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/><SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/><Reference URI="#${idEvento}"><Transforms><Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/><Transform Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315"/></Transforms><DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><DigestValue>${digestValue}</DigestValue></Reference></SignedInfo>`
    
    // Assinar
    const mdSign = forge.md.sha256.create()
    mdSign.update(signedInfo, "utf8")
    const signature = (key as any).sign(mdSign)
    const signatureValue = forge.util.encode64(signature as string)
    
    // Certificado em base64
    const certDer = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()
    const certBase64 = forge.util.encode64(certDer)
    
    // Montar Signature
    const signatureXml = `<Signature xmlns="http://www.w3.org/2000/09/xmldsig#">${signedInfo}<SignatureValue>${signatureValue}</SignatureValue><KeyInfo><X509Data><X509Certificate>${certBase64}</X509Certificate></X509Data></KeyInfo></Signature>`
    
    // Inserir assinatura no XML
    const xmlAssinado = xmlEvento.replace("</infEvento>", `</infEvento>${signatureXml}`)
    
    return xmlAssinado
  } catch (error: any) {
    console.error("Erro ao assinar evento:", error)
    throw new Error(`Erro ao assinar evento: ${error.message}`)
  }
}

// Fazer requisicao HTTPS com certificado
async function fazerRequisicaoSefaz(
  url: string,
  envelope: string,
  pfxBuffer: Buffer,
  senha: string
): Promise<string> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url)
    
    const options: https.RequestOptions = {
      hostname: urlObj.hostname,
      port: 443,
      path: urlObj.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/soap+xml; charset=utf-8",
        "Content-Length": Buffer.byteLength(envelope, "utf-8"),
      },
      pfx: pfxBuffer,
      passphrase: senha,
      rejectUnauthorized: false,
      timeout: 60000,
    }

    const req = https.request(options, (res) => {
      let data = ""
      res.on("data", (chunk) => { data += chunk })
      res.on("end", () => resolve(data))
    })

    req.on("error", reject)
    req.on("timeout", () => {
      req.destroy()
      reject(new Error("Timeout na requisicao"))
    })
    
    req.write(envelope)
    req.end()
  })
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Nao autenticado" }, { status: 401 })
    }

    const body = await request.json()
    const { filial_id, chave_nfe, tipo_evento = "210210", justificativa } = body

    if (!filial_id || !chave_nfe) {
      return NextResponse.json({ error: "Filial e chave da NFe sao obrigatorios" }, { status: 400 })
    }

    if (chave_nfe.length !== 44) {
      return NextResponse.json({ error: "Chave da NFe deve ter 44 digitos" }, { status: 400 })
    }

    // Buscar filial e certificado
    const { data: filial, error: erroFilial } = await supabase
      .from("filiais")
      .select("*, empresa:empresa_id(razao_social)")
      .eq("id", filial_id)
      .single()

    if (erroFilial || !filial) {
      return NextResponse.json({ error: "Filial nao encontrada" }, { status: 404 })
    }

    // Buscar certificado da filial
    const { data: certificados, error: erroCert } = await supabase
      .from("certificado_digital")
      .select("*")
      .eq("filial_id", filial_id)
      .eq("ativo", true)
      .limit(1)
    
    const certificado = certificados?.[0]

    if (erroCert || !certificado) {
      return NextResponse.json({ 
        error: "Certificado digital nao encontrado para esta filial. Configure um certificado A1 valido." 
      }, { status: 400 })
    }

    // Verificar validade do certificado
    if (new Date(certificado.data_validade) < new Date()) {
      return NextResponse.json({ error: "Certificado digital expirado" }, { status: 400 })
    }

    // Descriptografar senha
    const senhaCertificado = decryptPassword(certificado.senha)

    // Carregar certificado PFX
    let pfxBuffer: Buffer
    if (certificado.arquivo_base64) {
      pfxBuffer = Buffer.from(certificado.arquivo_base64, "base64")
    } else if (certificado.arquivo_url) {
      const response = await fetch(certificado.arquivo_url)
      if (!response.ok) {
        return NextResponse.json({ error: "Erro ao baixar arquivo do certificado" }, { status: 500 })
      }
      pfxBuffer = Buffer.from(await response.arrayBuffer())
    } else {
      return NextResponse.json({ error: "Arquivo do certificado nao encontrado" }, { status: 400 })
    }

    // Extrair chave e certificado do PFX
    let certPem: string
    let keyPem: string
    try {
      const p12Asn1 = forge.asn1.fromDer(forge.util.createBuffer(pfxBuffer.toString("binary")))
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, senhaCertificado)
      
      const certBags = p12.getBags({ bagType: forge.pki.oids.certBag })
      const keyBags = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })
      
      const certBag = certBags[forge.pki.oids.certBag]?.[0]
      const keyBag = keyBags[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0]
      
      if (!certBag?.cert || !keyBag?.key) {
        return NextResponse.json({ error: "Certificado ou chave privada nao encontrados no PFX" }, { status: 400 })
      }
      
      certPem = forge.pki.certificateToPem(certBag.cert)
      keyPem = forge.pki.privateKeyToPem(keyBag.key)
    } catch (err: any) {
      return NextResponse.json({ error: `Erro ao processar certificado: ${err.message}` }, { status: 400 })
    }

    // Determinar ambiente
    const tpAmb = certificado.ambiente === "homologacao" ? "2" : "1"
    const urlEvento = tpAmb === "2" ? SEFAZ_EVENTO_URL_HOMOLOGACAO : SEFAZ_EVENTO_URL_PRODUCAO

    // Montar XML do evento
    const xmlEvento = montarXmlEvento(
      chave_nfe,
      filial.cnpj,
      tipo_evento,
      1, // nSeqEvento
      tpAmb,
      justificativa
    )

    // Assinar XML
    const xmlAssinado = assinarXmlEvento(xmlEvento, certPem, keyPem)

    // Montar envelope SOAP
    const envelope = montarEnvelopeEvento(xmlAssinado)

    // Enviar para o SEFAZ
    const resposta = await fazerRequisicaoSefaz(urlEvento, envelope, pfxBuffer, senhaCertificado)

    // Parsear resposta
    const cStatMatch = resposta.match(/<cStat>(\d+)<\/cStat>/)
    const xMotivoMatch = resposta.match(/<xMotivo>([^<]+)<\/xMotivo>/)
    const nProtMatch = resposta.match(/<nProt>(\d+)<\/nProt>/)
    
    const cStat = cStatMatch?.[1] || ""
    const xMotivo = xMotivoMatch?.[1] || ""
    const nProt = nProtMatch?.[1] || ""

    // Codigos de sucesso para manifestacao: 135 (evento registrado), 573 (duplicidade)
    const sucesso = cStat === "135" || cStat === "573"

    if (sucesso) {
      // Atualizar nota no banco com status de manifestacao
      await supabase
        .from("nfe_entrada")
        .update({ 
          status_manifestacao: tipo_evento,
          protocolo_manifestacao: nProt,
          data_manifestacao: new Date().toISOString()
        })
        .eq("chave_nfe", chave_nfe)

      return NextResponse.json({
        success: true,
        message: `${DESCRICAO_EVENTOS[tipo_evento]} registrada com sucesso! Agora voce pode baixar o XML completo.`,
        codigo: cStat,
        motivo: xMotivo,
        protocolo: nProt,
      })
    } else {
      return NextResponse.json({
        success: false,
        error: `Erro ao manifestar: ${xMotivo} (Codigo: ${cStat})`,
        codigo: cStat,
        motivo: xMotivo,
      })
    }

  } catch (error: any) {
    console.error("Erro na manifestacao:", error)
    return NextResponse.json({ 
      error: error.message || "Erro interno ao processar manifestacao" 
    }, { status: 500 })
  }
}
