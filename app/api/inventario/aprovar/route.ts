import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { inventarioId } = await request.json()
    const supabase = await createClient()

    // Buscar inventário
    const { data: inventario } = await supabase.from("inventarios").select("*").eq("id", inventarioId).single()

    if (!inventario) {
      return NextResponse.json({ error: "Inventário não encontrado" }, { status: 404 })
    }

    // Buscar itens do inventário
    const { data: itens } = await supabase.from("inventarios_itens").select("*").eq("inventario_id", inventarioId)

    if (!itens || itens.length === 0) {
      return NextResponse.json({ error: "Nenhum item encontrado" }, { status: 400 })
    }

    // Processar cada item do inventário
    for (const item of itens) {
      if (item.produto_id) {
        // Buscar produto para obter estoque atual e empresa_id
        const { data: produto } = await supabase
          .from("produtos")
          .select("id, estoque_atual, empresa_id, filial_id")
          .eq("id", item.produto_id)
          .single()

        const estoqueAnterior = Number(produto?.estoque_atual) || 0
        const estoqueNovo = Number(item.quantidade_contada) || 0
        const diferenca = estoqueNovo - estoqueAnterior

        // Atualizar estoque do produto
        await supabase
          .from("produtos")
          .update({ estoque_atual: estoqueNovo })
          .eq("id", item.produto_id)

        // Registrar no historico de estoque
        await supabase.from("estoque_historico").insert({
          empresa_id: produto?.empresa_id || inventario.empresa_id,
          filial_id: produto?.filial_id || inventario.filial_id,
          produto_id: item.produto_id,
          tipo: "ENTRADA_INVENTARIO",
          quantidade: diferenca,
          saldo_anterior: estoqueAnterior,
          saldo_posterior: estoqueNovo,
          origem: "INVENTARIO",
          origem_id: inventarioId,
          observacao: `Inventario #${inventario.numero || inventarioId.substring(0,8)} - Ajuste de estoque`,
        })

        // Salvar backup também (para compatibilidade)
        try {
          await supabase.from("estoque_backup").insert({
            inventario_id: inventarioId,
            produto_id: item.produto_id,
            quantidade_anterior: estoqueAnterior,
          })
        } catch {
          // Ignora erro se tabela não existir
        }
      }
    }

    // Marcar inventário como aprovado
    await supabase
      .from("inventarios")
      .update({
        status: "APROVADO",
        data_aprovacao: new Date().toISOString(),
      })
      .eq("id", inventarioId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Erro ao aprovar inventário:", error)
    return NextResponse.json({ error: "Erro ao aprovar inventário" }, { status: 500 })
  }
}
