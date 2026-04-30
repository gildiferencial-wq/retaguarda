import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

// Atualizar quantidade conferida de um item
export async function PUT(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await request.json()
    const { item_id, quantidade_conferida } = body

    if (!item_id || quantidade_conferida === undefined) {
      return NextResponse.json({ error: "Dados obrigatórios não informados" }, { status: 400 })
    }

    // Buscar item atual
    const { data: item, error: erroItem } = await supabase
      .from("conferencias_estoque_itens")
      .select("*, conferencias_estoque(status)")
      .eq("id", item_id)
      .single()

    if (erroItem || !item) {
      return NextResponse.json({ error: "Item não encontrado" }, { status: 404 })
    }

    // Verificar se conferência ainda está em andamento
    if (item.conferencias_estoque?.status !== "em_andamento") {
      return NextResponse.json({ error: "Conferência já foi finalizada" }, { status: 400 })
    }

    // Calcular diferença
    const diferenca = quantidade_conferida - item.estoque_sistema

    // Atualizar item
    const { error: erroUpdate } = await supabase
      .from("conferencias_estoque_itens")
      .update({
        quantidade_conferida,
        diferenca
      })
      .eq("id", item_id)

    if (erroUpdate) {
      return NextResponse.json({ error: "Erro ao atualizar item" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      diferenca,
      message: diferenca === 0 ? "Sem divergência" : `Divergência: ${diferenca > 0 ? "+" : ""}${diferenca}`
    })

  } catch (error) {
    console.error("Erro:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}

// Finalizar conferência e atualizar estoque real
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await request.json()
    const { conferencia_id, aplicar_contagem } = body

    if (!conferencia_id) {
      return NextResponse.json({ error: "conferencia_id obrigatório" }, { status: 400 })
    }

    // Buscar conferência
    const { data: conferencia, error: erroConf } = await supabase
      .from("conferencias_estoque")
      .select("*")
      .eq("id", conferencia_id)
      .single()

    if (erroConf || !conferencia) {
      return NextResponse.json({ error: "Conferência não encontrada" }, { status: 404 })
    }

    if (conferencia.status !== "em_andamento") {
      return NextResponse.json({ error: "Conferência já foi finalizada" }, { status: 400 })
    }

    // Buscar todos os itens da conferência
    const { data: itens, error: erroItens } = await supabase
      .from("conferencias_estoque_itens")
      .select("*")
      .eq("conferencia_id", conferencia_id)

    if (erroItens) {
      return NextResponse.json({ error: "Erro ao buscar itens" }, { status: 500 })
    }

    // Calcular totais
    const totalItens = itens?.length || 0
    const totalDivergencias = itens?.filter(i => i.diferenca !== 0).length || 0

    // Se aplicar_contagem = true, atualizar estoque dos produtos
    if (aplicar_contagem && itens) {
      for (const item of itens) {
        // Atualizar estoque do produto com a quantidade conferida
        await supabase
          .from("produtos")
          .update({ 
            estoque_atual: item.quantidade_conferida,
            updated_at: new Date().toISOString()
          })
          .eq("id", item.produto_id)

        // Registrar no histórico se houve diferença
        if (item.diferenca !== 0) {
          await supabase.from("estoque_historico").insert({
            empresa_id: conferencia.empresa_id,
            filial_id: conferencia.filial_id,
            produto_id: item.produto_id,
            tipo: item.diferenca > 0 ? "entrada" : "saida",
            origem: "conferencia",
            quantidade: Math.abs(item.diferenca),
            saldo_anterior: 0, // Foi zerado antes
            saldo_posterior: item.quantidade_conferida,
            observacao: `Ajuste de inventário - Conferência: ${conferencia.nome_conferencia}`,
            nome_balanco: conferencia.nome_conferencia,
            tipo_movimento_id: conferencia.tipo_movimentacao_id,
            usuario_id: user.id,
            created_at: new Date().toISOString()
          })
        }
      }
    }

    // Atualizar conferência como finalizada
    await supabase
      .from("conferencias_estoque")
      .update({
        status: "finalizada",
        data_fim: new Date().toISOString(),
        total_itens_conferidos: totalItens,
        total_divergencias: totalDivergencias,
        updated_at: new Date().toISOString()
      })
      .eq("id", conferencia_id)

    return NextResponse.json({
      success: true,
      total_itens: totalItens,
      total_divergencias: totalDivergencias,
      estoque_aplicado: aplicar_contagem,
      message: aplicar_contagem 
        ? `Conferência finalizada. Estoque atualizado com ${totalDivergencias} ajustes.`
        : `Conferência finalizada. ${totalDivergencias} divergências registradas (estoque não alterado).`
    })

  } catch (error) {
    console.error("Erro:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}

// GET para buscar itens de uma conferência
export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const conferencia_id = searchParams.get("conferencia_id")

    if (!conferencia_id) {
      return NextResponse.json({ error: "conferencia_id obrigatório" }, { status: 400 })
    }

    const { data: itens, error } = await supabase
      .from("conferencias_estoque_itens")
      .select("*")
      .eq("conferencia_id", conferencia_id)
      .order("produto_descricao")

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(itens)

  } catch (error) {
    console.error("Erro:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
