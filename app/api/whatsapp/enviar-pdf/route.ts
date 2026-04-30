import { NextRequest, NextResponse } from "next/server"
import { put } from "@vercel/blob"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { telefone, pdf_base64, nome_arquivo, mensagem } = body

    if (!telefone || !pdf_base64) {
      return NextResponse.json({ error: "Telefone e PDF sao obrigatorios" }, { status: 400 })
    }

    // Formatar numero de telefone
    let numero = telefone.replace(/\D/g, "")
    if (numero.length === 11 || numero.length === 10) {
      numero = "55" + numero
    }

    // Converter base64 para buffer
    const base64Data = pdf_base64.replace(/^data:application\/pdf;base64,/, "")
    const pdfBuffer = Buffer.from(base64Data, "base64")

    // Fazer upload do PDF para o Vercel Blob para gerar URL publica
    // addRandomSuffix evita conflito de nomes duplicados
    const blob = await put(nome_arquivo, pdfBuffer, {
      access: "public",
      contentType: "application/pdf",
      addRandomSuffix: true,
    })

    // Criar mensagem com link do PDF
    const mensagemComLink = `${mensagem}\n\n📄 *Baixar Cupom em PDF:*\n${blob.url}`
    const mensagemEncoded = encodeURIComponent(mensagemComLink)
    
    // Gerar URL do WhatsApp
    const whatsappUrl = `https://wa.me/${numero}?text=${mensagemEncoded}`

    return NextResponse.json({ 
      success: true, 
      whatsapp_url: whatsappUrl,
      pdf_url: blob.url 
    })

  } catch (error: any) {
    console.error("Erro ao processar envio de PDF:", error)
    return NextResponse.json({ 
      error: "Erro ao processar envio", 
      details: error.message 
    }, { status: 500 })
  }
}
