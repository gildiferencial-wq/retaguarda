import { put } from "@vercel/blob"
import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const empresa_id = formData.get("empresa_id") as string

    if (!file) {
      return NextResponse.json({ error: "Arquivo é obrigatório" }, { status: 400 })
    }

    if (!empresa_id) {
      return NextResponse.json({ error: "empresa_id é obrigatório" }, { status: 400 })
    }

    // Verificar tamanho (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Arquivo muito grande (max 10MB)" }, { status: 400 })
    }

    // Gerar nome único
    const timestamp = Date.now()
    const nomeArquivo = `correio/${empresa_id}/${timestamp}-${file.name}`

    // Upload para Vercel Blob
    const blob = await put(nomeArquivo, file, {
      access: "public",
    })

    return NextResponse.json({
      url: blob.url,
      nome: file.name,
      tipo: file.type,
      tamanho: file.size
    })
  } catch (error: any) {
    console.error("[correio/upload] Erro:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
