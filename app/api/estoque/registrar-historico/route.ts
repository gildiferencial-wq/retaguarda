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
    const { itens, filial_id, empresa_id, tipo, origem, numero_lote } = body

    if (!itens || !Array.isArray(itens) || itens.length === 0) {
      return NextResponse.json({ error: "Nenhum item informado" }, { status: 400 })
    }

    if (!filial_id) {
      return NextResponse.json({ error: "filial_id obrigatorio para controle de estoque por filial" }, { status: 400 })
    }

    type ResultadoHistorico = {
      produto_id: string
      erro_update?: string
      erro_historico?: string
      historico_id?: string
      estoque_filial?: number
      estoque_global?: number
      ok?: boolean
    }

    const resultados: ResultadoHistorico[] = []
    const isEntrada = tipo === "ENTRADA"

    for (const item of itens) {
      // 1. PRIMEIRO: Atualizar estoque_filiais (fonte da verdade)
      const { data: estoqueFilial } = await supabaseAdmin
        .from("estoque_filiais")
        .select("id, quantidade")
        .eq("filial_id", filial_id)
        .eq("produto_id", item.produto_id)
        .maybeSingle()

      let novaQtdFilial = 0
      if (estoqueFilial) {
        // Registro existe - atualizar
        novaQtdFilial = isEntrada
          ? (estoqueFilial.quantidade || 0) + Math.abs(item.quantidade)
          : (estoqueFilial.quantidade || 0) - Math.abs(item.quantidade)
        
        await supabaseAdmin
          .from("estoque_filiais")
          .update({ quantidade: novaQtdFilial })
          .eq("id", estoqueFilial.id)
      } else {
        // Registro nao existe - criar (apenas para entradas)
        novaQtdFilial = isEntrada ? Math.abs(item.quantidade) : 0
        
        // Buscar preco_custo do produto
        const { data: prodCusto } = await supabaseAdmin
          .from("produtos")
          .select("preco_custo")
          .eq("id", item.produto_id)
          .single()

        await supabaseAdmin.from("estoque_filiais").insert({
          filial_id,
          produto_id: item.produto_id,
          quantidade: novaQtdFilial,
          custo_medio: prodCusto?.preco_custo || 0,
        })
      }

      // 2. SEGUNDO: Recalcular estoque_atual como SOMA de todas as filiais
      const { data: todosEstoques } = await supabaseAdmin
        .from("estoque_filiais")
        .select("quantidade")
        .eq("produto_id", item.produto_id)

      const novoEstoqueGlobal = (todosEstoques || []).reduce((sum, ef) => sum + Number(ef.quantidade || 0), 0)

      const { error: errUpd } = await supabaseAdmin
        .from("produtos")
        .update({ estoque_atual: novoEstoqueGlobal })
        .eq("id", item.produto_id)

      if (errUpd) {
        resultados.push({ produto_id: item.produto_id, erro_update: errUpd.message })
        continue
      }

      // 3. TERCEIRO: Inserir no estoque_historico
      const { data: hist, error: errHist } = await supabaseAdmin
        .from("estoque_historico")
        .insert({
          produto_id: item.produto_id,
          filial_id: filial_id,
          empresa_id: empresa_id,
          tipo: tipo || "ENTRADA",
          quantidade: isEntrada ? Math.abs(item.quantidade) : -Math.abs(item.quantidade),
          saldo_anterior: item.saldo_anterior,
          saldo_posterior: novoEstoqueGlobal,
          origem: origem || "ENTRADA_MANUAL",
          observacao: item.observacao || null,
          numero_lote: numero_lote || null,
        })
        .select("id")

      if (errHist) {
        resultados.push({ produto_id: item.produto_id, erro_historico: errHist.message })
      } else {
        resultados.push({ 
          produto_id: item.produto_id, 
          historico_id: hist?.[0]?.id, 
          estoque_filial: novaQtdFilial,
          estoque_global: novoEstoqueGlobal,
          ok: true 
        })
      }
    }

    const temErro = resultados.some(r => !r.ok)
    return NextResponse.json({ 
      success: !temErro, 
      resultados,
      message: temErro ? "Alguns itens tiveram erro" : "Todos os itens registrados com sucesso"
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
