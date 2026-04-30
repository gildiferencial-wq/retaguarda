import { NextRequest, NextResponse } from "next/server"

// Função para extrair texto de PDF sem bibliotecas externas
function extrairTextoPDF(buffer: Buffer): string {
  const content = buffer.toString("binary")
  let texto = ""
  
  // Método 1: Extrair strings entre parênteses (texto literal em PDF)
  const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g
  let match
  while ((match = parenRegex.exec(content)) !== null) {
    let str = match[1]
    // Decodificar escapes comuns
    str = str
      .replace(/\\n/g, "\n")
      .replace(/\\r/g, "\r")
      .replace(/\\t/g, "\t")
      .replace(/\\\(/g, "(")
      .replace(/\\\)/g, ")")
      .replace(/\\\\/g, "\\")
    // Filtrar strings que parecem ser texto real
    if (str.length >= 1 && /[a-zA-Z0-9áàâãéèêíìîóòôõúùûçÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ]/.test(str)) {
      texto += str + " "
    }
  }
  
  // Método 2: Procurar por texto hexadecimal <XXXX>
  const hexRegex = /<([0-9A-Fa-f]+)>/g
  while ((match = hexRegex.exec(content)) !== null) {
    const hex = match[1]
    if (hex.length >= 4 && hex.length % 2 === 0) {
      let decoded = ""
      for (let i = 0; i < hex.length; i += 2) {
        const charCode = parseInt(hex.substr(i, 2), 16)
        if (charCode >= 32 && charCode <= 126) {
          decoded += String.fromCharCode(charCode)
        } else if (charCode >= 192 && charCode <= 255) {
          decoded += String.fromCharCode(charCode)
        }
      }
      if (decoded.length >= 2 && /[a-zA-Z]/.test(decoded)) {
        texto += decoded + " "
      }
    }
  }
  
  // Limpar texto extraído
  texto = texto
    .replace(/\s+/g, " ")
    .replace(/[^\w\s.,;:!?()$%&*#@áàâãéèêíìîóòôõúùûçÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ\/-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  
  return texto
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    
    if (!file) {
      return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    
    const textoExtraido = extrairTextoPDF(buffer)

    return NextResponse.json({ 
      texto: textoExtraido,
      tamanho: textoExtraido.length
    })
    
  } catch (error: any) {
    console.error("[v0] Erro ao processar PDF:", error)
    return NextResponse.json({ error: error.message || "Erro ao processar PDF" }, { status: 500 })
  }
}
