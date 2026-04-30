import { put } from "@vercel/blob"
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const produto_id = formData.get("produto_id") as string
    const empresa_id = formData.get("empresa_id") as string

    if (!file) {
      return NextResponse.json({ error: "Arquivo é obrigatório" }, { status: 400 })
    }

    if (!produto_id) {
      return NextResponse.json({ error: "produto_id é obrigatório" }, { status: 400 })
    }

    // Verificar tamanho (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Arquivo muito grande (max 5MB)" }, { status: 400 })
    }

    // Verificar tipo de arquivo
    const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"]
    if (!tiposPermitidos.includes(file.type)) {
      return NextResponse.json({ error: "Tipo de arquivo não permitido (apenas JPG, PNG, WEBP)" }, { status: 400 })
    }

    // Gerar nome único
    const timestamp = Date.now()
    const extensao = file.name.split('.').pop() || 'jpg'
    const nomeArquivo = `produtos/${empresa_id || 'geral'}/${produto_id}/${timestamp}.${extensao}`

    // Upload para Vercel Blob
    const blob = await put(nomeArquivo, file, {
      access: "public",
    })

    // Atualizar produto no banco com a nova imagem
    const supabase = await createClient()
    
    // Buscar imagens atuais do produto
    const { data: produto } = await supabase
      .from("produtos")
      .select("imagens")
      .eq("id", produto_id)
      .single()
    
    const imagensAtuais = produto?.imagens || []
    const novasImagens = [...imagensAtuais, blob.url]
    
    // Atualizar o produto com a nova imagem
    const { error: updateError } = await supabase
      .from("produtos")
      .update({ 
        imagens: novasImagens,
        updated_at: new Date().toISOString()
      })
      .eq("id", produto_id)
    
    if (updateError) {
      console.error("[produtos/upload-imagem] Erro ao atualizar produto:", updateError)
      return NextResponse.json({ error: "Erro ao salvar imagem no produto" }, { status: 500 })
    }

    return NextResponse.json({
      url: blob.url,
      nome: file.name,
      tipo: file.type,
      tamanho: file.size,
      imagens: novasImagens
    })
  } catch (error: any) {
    console.error("[produtos/upload-imagem] Erro:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
