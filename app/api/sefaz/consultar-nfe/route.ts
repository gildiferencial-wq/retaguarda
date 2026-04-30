import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import crypto from "crypto"
import https from "https"
import forge from "node-forge"
import { gunzipSync } from "zlib"

// Funcao para descriptografar a senha
function decryptPassword(encryptedPassword: string): string {
  // Se nao contem ":", e senha em texto puro (salva antes da criptografia ser implementada)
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
    // Se falhar a descriptografia, retorna como texto puro
    return encryptedPassword
  }
}

// URL do servico de Distribuicao de DF-e - Ambiente Nacional
const SEFAZ_DIST_URL_PRODUCAO = "https://www1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx"
const SEFAZ_DIST_URL_HOMOLOGACAO = "https://hom1.nfe.fazenda.gov.br/NFeDistribuicaoDFe/NFeDistribuicaoDFe.asmx"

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

// Montar envelope SOAP para consulta por NSU (distribuicao)
function montarEnvelopeDistNSU(cnpj: string, cUF: string, ultNSU: string, tpAmb: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap12:Body>
    <nfeDistDFeInteresse xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">
      <nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>${tpAmb}</tpAmb>
          <cUFAutor>${cUF}</cUFAutor>
          <CNPJ>${cnpj.replace(/\D/g, "")}</CNPJ>
          <distNSU>
            <ultNSU>${ultNSU.padStart(15, "0")}</ultNSU>
          </distNSU>
        </distDFeInt>
      </nfeDadosMsg>
    </nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`
}

// Montar envelope SOAP para consulta por chave NFe
function montarEnvelopeConsChNFe(cnpj: string, cUF: string, chNFe: string, tpAmb: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap12:Body>
    <nfeDistDFeInteresse xmlns="http://www.portalfiscal.inf.br/nfe/wsdl/NFeDistribuicaoDFe">
      <nfeDadosMsg>
        <distDFeInt xmlns="http://www.portalfiscal.inf.br/nfe" versao="1.01">
          <tpAmb>${tpAmb}</tpAmb>
          <cUFAutor>${cUF}</cUFAutor>
          <CNPJ>${cnpj.replace(/\D/g, "")}</CNPJ>
          <consChNFe>
            <chNFe>${chNFe}</chNFe>
          </consChNFe>
        </distDFeInt>
      </nfeDadosMsg>
    </nfeDistDFeInteresse>
  </soap12:Body>
</soap12:Envelope>`
}

// Enviar requisicao SOAP ao SEFAZ usando certificado digital
// Extrair chave privada e certificado PEM do PFX usando node-forge
function extrairPemDoPfx(pfxBuffer: Buffer, senha: string): { key: string; cert: string } {
  const pfxDer = forge.util.decode64(pfxBuffer.toString("base64"))
  const pfxAsn1 = forge.asn1.fromDer(pfxDer)
  const p12 = forge.pkcs12.pkcs12FromAsn1(pfxAsn1, false, senha)

  let privateKey: forge.pki.PrivateKey | null = null
  let certificate: forge.pki.Certificate | null = null

  for (const safeContent of p12.safeContents) {
    for (const safeBag of safeContent.safeBags) {
      if (safeBag.type === forge.pki.oids.pkcs8ShroudedKeyBag && safeBag.key) {
        privateKey = safeBag.key
      } else if (safeBag.type === forge.pki.oids.certBag && safeBag.cert) {
        certificate = safeBag.cert
      }
    }
  }

  if (!privateKey || !certificate) {
    throw new Error("Nao foi possivel extrair chave privada e certificado do arquivo PFX.")
  }

  return {
    key: forge.pki.privateKeyToPem(privateKey),
    cert: forge.pki.certificateToPem(certificate),
  }
}

async function enviarSOAP(
  url: string,
  envelope: string,
  pfxBuffer: Buffer,
  senha: string
): Promise<string> {
  // Extrair key/cert PEM do PFX usando forge (compativel com todos os formatos PKCS12)
  const { key, cert } = extrairPemDoPfx(pfxBuffer, senha)

  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url)

    const options: https.RequestOptions = {
      hostname: parsedUrl.hostname,
      port: 443,
      path: parsedUrl.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/soap+xml;charset=utf-8",
        "Content-Length": Buffer.byteLength(envelope, "utf-8"),
      },
      key,
      cert,
      rejectUnauthorized: true,
      secureProtocol: "TLS_method",
    }

    const req = https.request(options, (res) => {
      let data = ""
      res.on("data", (chunk) => (data += chunk))
      res.on("end", () => {
        console.log("[v0] SEFAZ HTTP Status:", res.statusCode, "Body length:", data.length)
        // Aceitar tanto 200 quanto 500 (SEFAZ retorna SOAP fault em 500 mas com dados uteis)
        if (res.statusCode && (res.statusCode >= 200 && res.statusCode < 300 || res.statusCode === 500)) {
          resolve(data)
        } else {
          reject(new Error(`SEFAZ retornou status ${res.statusCode}: ${data.substring(0, 500)}`))
        }
      })
    })

    req.on("error", (e) => {
      if (e.message?.includes("mac verify failure")) {
        reject(new Error("Senha do certificado digital incorreta. Faca upload novamente do certificado com a senha correta."))
      } else {
        reject(new Error(`Erro na comunicacao com SEFAZ: ${e.message}`))
      }
    })

    req.setTimeout(30000, () => {
      req.destroy()
      reject(new Error("Timeout na conexao com SEFAZ (30s)"))
    })

    req.write(envelope)
    req.end()
  })
}

// Extrair tag XML de forma simples (suporta namespaces como nfe:tag, ns1:tag etc)
function extrairTag(xml: string, tag: string): string {
  // Tenta sem namespace primeiro, depois com namespace
  const regexSemNs = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)
  const matchSemNs = xml.match(regexSemNs)
  if (matchSemNs) return matchSemNs[1].trim()

  const regexComNs = new RegExp(`<[\\w]+:${tag}[^>]*>([\\s\\S]*?)</[\\w]+:${tag}>`)
  const matchComNs = xml.match(regexComNs)
  return matchComNs ? matchComNs[1].trim() : ""
}

// Extrair atributo de uma tag
function extrairAtributo(xml: string, tag: string, attr: string): string {
  const regex = new RegExp(`<${tag}[^>]*${attr}="([^"]*)"`)
  const match = xml.match(regex)
  return match ? match[1] : ""
}

// Extrair todos os docZip da resposta SEFAZ (suporta namespaces)
function extrairDocZips(xml: string): Array<{ nsu: string; schema: string; conteudo: string }> {
  const docs: Array<{ nsu: string; schema: string; conteudo: string }> = []
  // Suporta <docZip>, <nfe:docZip>, <ns1:docZip> etc, e atributos em qualquer ordem
  const regex = /<(?:[\w]+:)?docZip\s+([^>]*)>([\s\S]*?)<\/(?:[\w]+:)?docZip>/g
  let match
  while ((match = regex.exec(xml)) !== null) {
    const attrs = match[1]
    const nsu = (attrs.match(/NSU="([^"]*)"/) || [])[1] || ""
    const schema = (attrs.match(/schema="([^"]*)"/) || [])[1] || ""
    docs.push({ nsu, schema, conteudo: match[2].trim() })
  }
  return docs
}

// Descompactar conteudo GZip base64
function descompactarDocZip(base64Content: string): string {
  try {
    const buffer = Buffer.from(base64Content, "base64")
    const descompactado = gunzipSync(buffer)
    return descompactado.toString("utf-8")
  } catch {
    // Pode nao estar compactado, tentar decodificar direto
    try {
      return Buffer.from(base64Content, "base64").toString("utf-8")
    } catch {
      return ""
    }
  }
}

// Parsear XML da NFe para extrair dados importantes
function parsearNFe(xmlNFe: string) {
  const chave = extrairTag(xmlNFe, "chNFe") || extrairAtributo(xmlNFe, "infNFe", "Id")?.replace("NFe", "")
  const nNF = extrairTag(xmlNFe, "nNF")
  const serie = extrairTag(xmlNFe, "serie")
  const dhEmi = extrairTag(xmlNFe, "dhEmi") || extrairTag(xmlNFe, "dEmi")
  const tpNF = extrairTag(xmlNFe, "tpNF")
  const natOp = extrairTag(xmlNFe, "natOp")

  // Emitente (fornecedor)
  const emitXml = extrairTag(xmlNFe, "emit")
  const cnpjEmit = extrairTag(emitXml, "CNPJ")
  const xNome = extrairTag(emitXml, "xNome")
  const xFant = extrairTag(emitXml, "xFant")
  const ufEmit = extrairTag(emitXml, "UF")

  // Totais
  const totalXml = extrairTag(xmlNFe, "ICMSTot")
  const vNF = extrairTag(totalXml, "vNF")
  const vProd = extrairTag(totalXml, "vProd")
  const vFrete = extrairTag(totalXml, "vFrete")
  const vDesc = extrairTag(totalXml, "vDesc")
  const vICMS = extrairTag(totalXml, "vICMS")
  const vIPI = extrairTag(totalXml, "vIPI")
  const vPIS = extrairTag(totalXml, "vPIS")
  const vCOFINS = extrairTag(totalXml, "vCOFINS")
  const vBC = extrairTag(totalXml, "vBC")

  // Protocolo
  const nProt = extrairTag(xmlNFe, "nProt")

  // Itens
  const itens: Array<any> = []
  const detRegex = /<det\s+nItem="(\d+)">([\s\S]*?)<\/det>/g
  let detMatch
  while ((detMatch = detRegex.exec(xmlNFe)) !== null) {
    const nItem = detMatch[1]
    const detXml = detMatch[2]
    const prod = extrairTag(detXml, "prod")
    itens.push({
      numero_item: parseInt(nItem),
      codigo_produto: extrairTag(prod, "cProd"),
      descricao: extrairTag(prod, "xProd"),
      ncm: extrairTag(prod, "NCM"),
      cfop: extrairTag(prod, "CFOP"),
      unidade: extrairTag(prod, "uCom"),
      quantidade: parseFloat(extrairTag(prod, "qCom")) || 0,
      valor_unitario: parseFloat(extrairTag(prod, "vUnCom")) || 0,
      valor_total: parseFloat(extrairTag(prod, "vProd")) || 0,
      ean: extrairTag(prod, "cEAN"),
    })
  }

  // CFOP principal (do primeiro item)
  const cfopPrincipal = itens.length > 0 ? itens[0].cfop : ""

  return {
    chave: chave?.replace(/\D/g, ""),
    numero_nfe: nNF,
    serie,
    data_emissao: dhEmi,
    natureza_operacao: natOp,
    tipo_nf: tpNF,
    fornecedor_cnpj: cnpjEmit,
    fornecedor_nome: xNome,
    fornecedor_fantasia: xFant,
    fornecedor_uf: ufEmit,
    valor_total: parseFloat(vNF) || 0,
    valor_produtos: parseFloat(vProd) || 0,
    valor_frete: parseFloat(vFrete) || 0,
    valor_desconto: parseFloat(vDesc) || 0,
    valor_icms: parseFloat(vICMS) || 0,
    valor_ipi: parseFloat(vIPI) || 0,
    valor_pis: parseFloat(vPIS) || 0,
    valor_cofins: parseFloat(vCOFINS) || 0,
    base_calculo_icms: parseFloat(vBC) || 0,
    protocolo: nProt,
    cfop: cfopPrincipal,
    itens,
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { filial_id, chave_nfe } = await request.json()

    if (!filial_id) {
      return NextResponse.json({ error: "Selecione uma filial para consultar o SEFAZ." }, { status: 400 })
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
      return NextResponse.json(
        {
          error: `Certificado digital nao encontrado para esta filial. Configure em Configuracoes > Certificado Digital.`,
        },
        { status: 400 }
      )
    }

    // Buscar dados da filial
    const { data: filial } = await supabase
      .from("filiais")
      .select("cnpj, uf, empresa_id, ambiente_nfce")
      .eq("id", filial_id)
      .single()

    // Para a consulta SEFAZ, usar CNPJ do certificado (que e quem autentica via mTLS)
    // O CNPJ da filial pode ser diferente do certificado (filial vs matriz)
    const cnpjCertificado = (certificado.cnpj_certificado || "").replace(/\D/g, "")
    const cnpjFilial = (filial?.cnpj || "").replace(/\D/g, "")
    // Usar CNPJ da filial (destinatario), pois e quem recebeu a nota
    const cnpj = cnpjFilial || cnpjCertificado
    const ufConsulta = filial?.uf || "SP"
    const cUF = getCodigoUF(ufConsulta)
    // Para download de NFe de entrada (notas de fornecedores), SEMPRE usar Producao
    // O ambiente_nfce e apenas para EMISSAO de NFCe, nao para consulta de notas recebidas
    const tpAmb = "1" // Producao - notas reais so existem em producao

    if (!cnpj) {
      return NextResponse.json({ error: "CNPJ da filial nao configurado" }, { status: 400 })
    }

    // Decodificar certificado PFX
    if (!certificado.certificado_base64) {
      return NextResponse.json({ error: "Certificado digital sem arquivo PFX. Faca upload novamente." }, { status: 400 })
    }
    if (!certificado.senha_certificado) {
      return NextResponse.json({ error: "Senha do certificado nao encontrada. Faca upload novamente com a senha." }, { status: 400 })
    }

    const pfxBuffer = Buffer.from(certificado.certificado_base64, "base64")
    const senhaCert = decryptPassword(certificado.senha_certificado)

    const sefazUrl = tpAmb === "1" ? SEFAZ_DIST_URL_PRODUCAO : SEFAZ_DIST_URL_HOMOLOGACAO

    // ===== CONSULTA POR CHAVE =====
    if (chave_nfe) {
      const chave = chave_nfe.replace(/\D/g, "")
      if (chave.length !== 44) {
        return NextResponse.json(
          { error: `Chave NFe invalida. Deve ter 44 digitos. Informada: ${chave.length} digitos.` },
          { status: 400 }
        )
      }

      // Verificar se ja existe no banco - mas se estiver incompleta (valor_total = 0), tentar baixar novamente
      const { data: existente } = await supabase
        .from("nfe_entrada")
        .select("id, numero_nfe, fornecedor_nome, valor_total")
        .eq("chave_nfe", chave)
        .maybeSingle()

      // So retorna se a nota ja estiver COMPLETA (com valor > 0 e fornecedor)
      if (existente && existente.valor_total > 0 && existente.fornecedor_nome) {
        return NextResponse.json({
          success: true,
          message: `Nota NFe ${existente.numero_nfe} (${existente.fornecedor_nome || "Fornecedor"}) ja esta registrada no sistema.`,
          notas_encontradas: 1,
          notas_novas: 0,
        })
      }
      
      // Se existe mas esta incompleta, vamos tentar baixar o XML completo
      const notaIncompleta = existente && (existente.valor_total === 0 || !existente.fornecedor_nome)

      // Montar envelope e enviar ao SEFAZ
      const cnpjLimpo = cnpj.replace(/\D/g, "")
      const envelope = montarEnvelopeConsChNFe(cnpjLimpo, cUF, chave, tpAmb)
      console.log("[v0] Consultando SEFAZ - CNPJ:", cnpjLimpo, "UF:", ufConsulta, "cUF:", cUF, "tpAmb:", tpAmb, "Chave:", chave)
      console.log("[v0] CNPJ certificado:", certificado.cnpj_certificado)
      console.log("[v0] Envelope:", envelope.substring(0, 500))

      let respostaXml = ""
      try {
        respostaXml = await enviarSOAP(sefazUrl, envelope, pfxBuffer, senhaCert)
  } catch (e: any) {
    const msg = e.message || String(e)
    if (msg.includes("PKCS#12 MAC") || msg.includes("mac verify") || msg.includes("Invalid password")) {
      return NextResponse.json({ error: "Senha do certificado digital incorreta. Va em Certificado Digital e faca upload novamente com a senha correta." }, { status: 400 })
    }
    return NextResponse.json({ error: msg }, { status: 502 })
  }

      // Debug: ver resposta crua do SEFAZ
      console.log("[v0] SEFAZ resposta (primeiros 2000 chars):", respostaXml.substring(0, 2000))

      // Parsear resposta - remover prefixos de namespace para facilitar parsing
      const xmlLimpo = respostaXml.replace(/<\/?[\w]+:/g, (match) => {
        return match.startsWith("</") ? "</" : "<"
      })
      console.log("[v0] XML limpo (primeiros 1000 chars):", xmlLimpo.substring(0, 1000))

      const cStat = extrairTag(xmlLimpo, "cStat")
      const xMotivo = extrairTag(xmlLimpo, "xMotivo")
      console.log("[v0] cStat:", cStat, "xMotivo:", xMotivo)

      if (cStat !== "138" && cStat !== "137") {
        // 138 = Documentos localizados, 137 = Nenhum doc localizado
        return NextResponse.json({
          success: false,
          error: `SEFAZ retornou: [${cStat}] ${xMotivo}`,
          codigo_sefaz: cStat,
        }, { status: 400 })
      }

      if (cStat === "137") {
        return NextResponse.json({
          success: true,
          message: `SEFAZ nao retornou o documento para esta chave. Isso pode ocorrer se: (1) a nota ainda nao foi distribuida para seu CNPJ, (2) o CNPJ consultante (${cnpj.substring(0,8)}...) nao e o destinatario. CNPJ usado: ${cnpj} | UF: ${ufConsulta}`,
          notas_encontradas: 0,
          notas_novas: 0,
          debug_xMotivo: xMotivo,
          debug_cnpj: cnpj,
          debug_cnpj_certificado: cnpjCertificado,
          debug_cnpj_filial: cnpjFilial,
          debug_resposta_parcial: respostaXml.substring(0, 800),
        })
      }

      // Extrair e processar documentos (usar XML limpo sem namespaces)
      const docs = extrairDocZips(xmlLimpo)
      console.log("[v0] Documentos encontrados:", docs.length, docs.map(d => d.schema))
      let notasNovas = 0

      for (const doc of docs) {
        const xmlDoc = descompactarDocZip(doc.conteudo)
        if (!xmlDoc) continue

        // Verificar se e uma NFe (pode ser resumo ou evento)
        if (doc.schema.includes("procNFe") || doc.schema.includes("resNFe") || xmlDoc.includes("<nfeProc") || xmlDoc.includes("<NFe")) {
          const dados = parsearNFe(xmlDoc)

          if (dados.chave) {
            const { error: erroInsert } = await supabase
              .from("nfe_entrada")
              .upsert({
                chave_nfe: dados.chave,
                numero_nfe: dados.numero_nfe,
                serie: dados.serie,
                data_emissao: dados.data_emissao || new Date().toISOString(),
                data_entrada: new Date().toISOString(),
                fornecedor_cnpj: dados.fornecedor_cnpj,
                fornecedor_nome: dados.fornecedor_nome || dados.fornecedor_fantasia,
                fornecedor_uf: dados.fornecedor_uf,
                valor_total: dados.valor_total,
                valor_produtos: dados.valor_produtos,
                valor_frete: dados.valor_frete,
                valor_desconto: dados.valor_desconto,
                valor_icms: dados.valor_icms,
                valor_ipi: dados.valor_ipi,
                valor_pis: dados.valor_pis,
                valor_cofins: dados.valor_cofins,
                base_calculo_icms: dados.base_calculo_icms,
                protocolo: dados.protocolo,
                cfop: dados.cfop,
                natureza_operacao: dados.natureza_operacao,
                status: "PENDENTE",
                status_vinculacao: "PENDENTE",
                tipo_documento: "NFE",
                filial_id: filial_id,
                empresa_id: filial?.empresa_id || null,
                xml_completo: xmlDoc,
              }, { onConflict: "chave_nfe" })

            if (!erroInsert) {
              // So conta como nota nova/atualizada se tiver dados reais (valor > 0 ou fornecedor)
              const temDadosReais = dados.valor_total > 0 || dados.fornecedor_nome || dados.itens.length > 0
              
              // Inserir itens se existirem
              if (dados.itens.length > 0) {
                // Buscar id da nota inserida
                const { data: notaInserida } = await supabase
                  .from("nfe_entrada")
                  .select("id")
                  .eq("chave_nfe", dados.chave)
                  .single()

                if (notaInserida) {
                  // Limpar itens anteriores
                  await supabase.from("nfe_entrada_itens").delete().eq("nfe_entrada_id", notaInserida.id)

                  const itensInsert = dados.itens.map((item: any) => ({
                    nfe_entrada_id: notaInserida.id,
                    numero_item: item.numero_item,
                    codigo_produto_nfe: item.codigo_produto,
                    descricao_nfe: item.descricao,
                    ncm: item.ncm,
                    cfop: item.cfop,
                    unidade_nfe: item.unidade,
                    quantidade: item.quantidade,
                    valor_unitario: item.valor_unitario,
                    valor_total: item.valor_total,
                    vinculado: false,
                  }))

                  await supabase.from("nfe_entrada_itens").insert(itensInsert)
                }
              }
              
              // So incrementa contador se tiver dados reais
              if (temDadosReais) {
                notasNovas++
              }
            }
          }
        }
      }

      // Atualizar ultima consulta no certificado
      await supabase
        .from("certificado_digital")
        .update({ ultima_consulta_sefaz: new Date().toISOString() })
        .eq("id", certificado.id)

      return NextResponse.json({
        success: true,
        message: notasNovas > 0
          ? `XML baixado com sucesso! ${notasNovas} nota(s) ${notaIncompleta ? "atualizada(s)" : "importada(s)"} do SEFAZ com todos os dados.`
          : notaIncompleta 
            ? "O SEFAZ ainda nao disponibilizou o XML completo desta nota. Tente novamente mais tarde ou importe manualmente o arquivo XML."
            : "Consulta realizada mas nenhuma nota nova foi encontrada.",
        notas_encontradas: docs.length,
        notas_novas: notasNovas,
      })
    }

    // ===== CONSULTA POR NSU (todas as notas pendentes) =====

    // Buscar ultimo NSU consultado
    const { data: ultimaConsulta } = await supabase
      .from("sefaz_consulta_log")
      .select("nsu_final")
      .eq("filial_id", filial_id)
      .eq("status", "SUCESSO")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    let ultNSU = ultimaConsulta?.nsu_final?.toString() || "0"
    let totalNotas = 0
    let totalNovas = 0
    let maxNSU = ultNSU
    let rodadas = 0
    const maxRodadas = 5 // Limitar a 5 rodadas para nao exceder timeout

    while (rodadas < maxRodadas) {
      rodadas++
      const envelope = montarEnvelopeDistNSU(cnpj, cUF, ultNSU, tpAmb)

      let respostaXml: string
      try {
        respostaXml = await enviarSOAP(sefazUrl, envelope, pfxBuffer, senhaCert)
      } catch (e: any) {
        break
      }

      const cStat = extrairTag(respostaXml, "cStat")
      const xMotivo = extrairTag(respostaXml, "xMotivo")
      maxNSU = extrairTag(respostaXml, "maxNSU") || maxNSU
      const ultNSUResposta = extrairTag(respostaXml, "ultNSU") || ultNSU

      if (cStat !== "138") {
        // 137 = Nenhum doc, outro = erro
        break
      }

      const docs = extrairDocZips(respostaXml)
      totalNotas += docs.length

      for (const doc of docs) {
        const xmlDoc = descompactarDocZip(doc.conteudo)
        if (!xmlDoc) continue

        if (doc.schema.includes("procNFe") || xmlDoc.includes("<nfeProc") || xmlDoc.includes("<NFe")) {
          const dados = parsearNFe(xmlDoc)
          if (dados.chave && dados.numero_nfe) {
            // Verificar se ja existe
            const { data: existente } = await supabase
              .from("nfe_entrada")
              .select("id")
              .eq("chave_nfe", dados.chave)
              .maybeSingle()

            if (!existente) {
              const { error: erroInsert } = await supabase
                .from("nfe_entrada")
                .insert({
                  chave_nfe: dados.chave,
                  numero_nfe: dados.numero_nfe,
                  serie: dados.serie,
                  data_emissao: dados.data_emissao || new Date().toISOString(),
                  data_entrada: new Date().toISOString(),
                  fornecedor_cnpj: dados.fornecedor_cnpj,
                  fornecedor_nome: dados.fornecedor_nome || dados.fornecedor_fantasia,
                  fornecedor_uf: dados.fornecedor_uf,
                  valor_total: dados.valor_total,
                  valor_produtos: dados.valor_produtos,
                  valor_frete: dados.valor_frete,
                  valor_desconto: dados.valor_desconto,
                  valor_icms: dados.valor_icms,
                  valor_ipi: dados.valor_ipi,
                  valor_pis: dados.valor_pis,
                  valor_cofins: dados.valor_cofins,
                  base_calculo_icms: dados.base_calculo_icms,
                  protocolo: dados.protocolo,
                  cfop: dados.cfop,
                  natureza_operacao: dados.natureza_operacao,
                  status: "PENDENTE",
                  status_vinculacao: "PENDENTE",
                  tipo_documento: "NFE",
                  filial_id: filial_id,
                  empresa_id: filial?.empresa_id || null,
                  xml_completo: xmlDoc,
                })

              if (!erroInsert) {
                totalNovas++

                // Inserir itens
                if (dados.itens.length > 0) {
                  const { data: notaInserida } = await supabase
                    .from("nfe_entrada")
                    .select("id")
                    .eq("chave_nfe", dados.chave)
                    .single()

                  if (notaInserida) {
                    const itensInsert = dados.itens.map((item: any) => ({
                      nfe_entrada_id: notaInserida.id,
                      numero_item: item.numero_item,
                      codigo_produto_fornecedor: item.codigo_produto,
                      descricao: item.descricao,
                      ncm: item.ncm,
                      cfop: item.cfop,
                      unidade: item.unidade,
                      quantidade: item.quantidade,
                      valor_unitario: item.valor_unitario,
                      valor_total: item.valor_total,
                      ean: item.ean,
                    }))
                    await supabase.from("nfe_entrada_itens").insert(itensInsert)
                  }
                }
              }
            }
          }
        }
      }

      ultNSU = ultNSUResposta

      // Se ultNSU >= maxNSU, nao ha mais documentos
      if (parseInt(ultNSUResposta) >= parseInt(maxNSU)) break
    }

    // Registrar consulta no log
    await supabase.from("sefaz_consulta_log").insert({
      tipo_consulta: "DISTRIBUICAO_DFE",
      filial_id: filial_id,
      status: "SUCESSO",
      mensagem: `${totalNotas} documento(s) recebido(s), ${totalNovas} nota(s) nova(s) importada(s)`,
      nsu_final: parseInt(ultNSU) || 0,
    })

    // Atualizar ultima consulta no certificado
    await supabase
      .from("certificado_digital")
      .update({ ultima_consulta_sefaz: new Date().toISOString() })
      .eq("id", certificado.id)

    return NextResponse.json({
      success: true,
      message: totalNovas > 0
        ? `Consulta SEFAZ realizada! ${totalNovas} nota(s) nova(s) baixada(s) com XML completo.`
        : totalNotas > 0
          ? `Consulta realizada. ${totalNotas} documento(s) processado(s), nenhuma nota nova.`
          : "Nenhum documento novo encontrado no SEFAZ.",
      notas_encontradas: totalNotas,
      notas_novas: totalNovas,
      nsu_final: ultNSU,
    })
  } catch (error: any) {
    console.error("Erro na consulta SEFAZ:", error)

    try {
      const supabase = await createClient()
      await supabase.from("sefaz_consulta_log").insert({
        tipo_consulta: "DISTRIBUICAO_DFE",
        status: "ERRO",
        mensagem: error.message,
      })
    } catch {}

    return NextResponse.json({ error: error.message || "Erro ao consultar SEFAZ" }, { status: 500 })
  }
}
