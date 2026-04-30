import { createClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(req: NextRequest) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const body = await req.json()
    const { item_id, codigo_produto_nfe, fornecedor_id, nfe_entrada_id } = body
    
    console.log("[API] Desvinculando item:", { item_id, codigo_produto_nfe, fornecedor_id })
    
    if (!item_id) {
      return NextResponse.json({ error: "item_id é obrigatório" }, { status: 400 })
    }
    
    // 1. Atualizar item na tabela nfe_entrada_itens
    const { data, error } = await supabaseAdmin
      .from("nfe_entrada_itens")
      .update({
        produto_id: null,
        vinculado: false,
        fator_conversao: 1
      })
      .eq("id", item_id)
      .select()
    
    console.log("[API] Resultado update item:", { data, error })
    
    if (error) {
      return NextResponse.json({ error: error.message, details: error }, { status: 500 })
    }
    
    if (!data || data.length === 0) {
      return NextResponse.json({ error: "Nenhum item encontrado com este ID" }, { status: 404 })
    }
    
    // 2. Remover da tabela de vinculação permanente se existir
    // Buscar dados completos do item para garantir remoção
    const itemData = data[0]
    const codigoProdNfe = codigo_produto_nfe || itemData?.codigo_produto_nfe
    const produtoIdVinculado = itemData?.produto_id_anterior // Se tiver guardado
    
    // Buscar fornecedor_id da nota se não foi passado
    let fornecId = fornecedor_id
    if (!fornecId && nfe_entrada_id) {
      const { data: nota } = await supabaseAdmin
        .from("nfe_entrada")
        .select("fornecedor_id")
        .eq("id", nfe_entrada_id)
        .single()
      fornecId = nota?.fornecedor_id
    }
    
    // Tentar remover por código do produto NFe + fornecedor
    if (codigoProdNfe && fornecId) {
      console.log("[API] Removendo vinculação por codigo_produto_nfe:", { codigoProdNfe, fornecId })
      const { error: errorVinc, data: deletedVinc } = await supabaseAdmin
        .from("nfe_vinculacao_produtos")
        .delete()
        .eq("codigo_produto_nfe", codigoProdNfe)
        .eq("fornecedor_id", fornecId)
        .select()
      
      console.log("[API] Resultado remoção vinculação:", { deletedVinc, errorVinc })
    }
    
    // Também tentar remover por codigo NFe sem fornecedor (caso tenha sido salvo assim)
    if (codigoProdNfe) {
      // Buscar todas vinculações com esse código e desativar
      await supabaseAdmin
        .from("nfe_vinculacao_produtos")
        .update({ ativo: false })
        .eq("codigo_produto_nfe", codigoProdNfe)
    }
    
    // 3. Atualizar status de vinculação da nota
    if (nfe_entrada_id) {
      // Verificar quantos itens ainda estão vinculados
      const { data: itens } = await supabaseAdmin
        .from("nfe_entrada_itens")
        .select("vinculado")
        .eq("nfe_entrada_id", nfe_entrada_id)
      
      const todosVinculados = itens?.every(i => i.vinculado)
      const algumVinculado = itens?.some(i => i.vinculado)
      
      const statusVinculacao = todosVinculados ? "COMPLETA" : algumVinculado ? "PARCIAL" : "PENDENTE"
      
      await supabaseAdmin
        .from("nfe_entrada")
        .update({ status_vinculacao: statusVinculacao })
        .eq("id", nfe_entrada_id)
    }
    
    return NextResponse.json({ success: true, data: data[0] })
    
  } catch (err: any) {
    console.error("[API] Erro inesperado:", err)
    return NextResponse.json({ error: err?.message || "Erro interno" }, { status: 500 })
  }
}
