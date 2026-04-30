import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: Request) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const body = await request.json()
    const {
      empresa_id,
      filial_id,
      cliente_nome,
      cliente_telefone,
      observacoes,
      itens,
    } = body

    // Validar campos obrigatórios
    if (!empresa_id || !filial_id || !cliente_nome || !cliente_telefone) {
      return NextResponse.json(
        { success: false, error: "Campos obrigatórios não preenchidos" },
        { status: 400 }
      )
    }

    if (!itens || itens.length === 0) {
      return NextResponse.json(
        { success: false, error: "Carrinho vazio" },
        { status: 400 }
      )
    }

    // Calcular valor total
    const valorTotal = itens.reduce(
      (acc: number, item: { quantidade: number; preco_unitario: number }) =>
        acc + item.quantidade * item.preco_unitario,
      0
    )

    // Criar pedido
    const { data: pedido, error: pedidoError } = await supabaseAdmin
      .from("pedidos_online")
      .insert({
        empresa_id,
        filial_id,
        cliente_nome,
        cliente_telefone,
        observacoes,
        valor_total: valorTotal,
        status: "PENDENTE",
      })
      .select("id, numero_pedido")
      .single()

    if (pedidoError) {
      console.error("Erro ao criar pedido:", pedidoError)
      return NextResponse.json(
        { success: false, error: "Erro ao criar pedido" },
        { status: 500 }
      )
    }

    // Criar itens do pedido
    const itensParaInserir = itens.map(
      (item: { produto_id: string; quantidade: number; preco_unitario: number }) => ({
        pedido_online_id: pedido.id,
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        subtotal: item.quantidade * item.preco_unitario,
      })
    )

    const { error: itensError } = await supabaseAdmin
      .from("pedidos_online_itens")
      .insert(itensParaInserir)

    if (itensError) {
      console.error("Erro ao criar itens:", itensError)
      // Reverter pedido
      await supabaseAdmin.from("pedidos_online").delete().eq("id", pedido.id)
      return NextResponse.json(
        { success: false, error: "Erro ao criar itens do pedido" },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      pedido_id: pedido.id,
      numero_pedido: pedido.numero_pedido,
    })
  } catch (error) {
    console.error("Erro na API de pedido:", error)
    return NextResponse.json(
      { success: false, error: "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
