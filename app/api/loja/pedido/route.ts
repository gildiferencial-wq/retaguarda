import { adminClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

function getSupabaseAdmin() {
  return adminClient
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get("slug")
    const pedidoId = searchParams.get("pedido_id")
    const telefone = searchParams.get("telefone")

    if (!slug) {
      return NextResponse.json({ error: "Parametro slug obrigatorio" }, { status: 400, headers: corsHeaders })
    }

    const supabase = getSupabaseAdmin()

    const { data: empresaData } = await supabase
      .from("empresas")
      .select("id")
      .eq("slug", slug)
      .single()

    if (!empresaData) {
      return NextResponse.json({ error: "Loja nao encontrada" }, { status: 404, headers: corsHeaders })
    }
    
    const empresa = empresaData as { id: string }

    if (pedidoId) {
      const { data: pedido } = await (supabase as any)
        .from("pedidos_online")
        .select("*, pedidos_online_itens(*)")
        .eq("id", pedidoId)
        .eq("empresa_id", empresa.id)
        .single()

      if (!pedido) {
        return NextResponse.json({ error: "Pedido nao encontrado" }, { status: 404, headers: corsHeaders })
      }
      return NextResponse.json(pedido, { headers: corsHeaders })
    }

    if (telefone) {
      const { data: pedidos } = await (supabase as any)
        .from("pedidos_online")
        .select("id, numero_pedido, status, valor_total, created_at")
        .eq("empresa_id", empresa.id)
        .eq("cliente_telefone", telefone)
        .order("created_at", { ascending: false })
        .limit(20)

      return NextResponse.json({ pedidos: pedidos || [] }, { headers: corsHeaders })
    }

    return NextResponse.json({ error: "Informe pedido_id ou telefone" }, { status: 400, headers: corsHeaders })
  } catch (error) {
    console.error("Erro ao consultar pedido:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500, headers: corsHeaders })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const slug = body.slug

    if (!slug) {
      return NextResponse.json({ error: "Campo slug obrigatorio" }, { status: 400, headers: corsHeaders })
    }

    const supabase = getSupabaseAdmin()

    const { data: empresaData2 } = await supabase
      .from("empresas")
      .select("id")
      .eq("slug", slug)
      .single()

    if (!empresaData2) {
      return NextResponse.json({ error: "Loja nao encontrada" }, { status: 404, headers: corsHeaders })
    }
    
    const empresa = empresaData2 as { id: string }

    const filialId = body.filialId || body.filial_id
    const clienteNome = body.clienteNome || body.cliente_nome
    const clienteTelefone = body.clienteTelefone || body.cliente_telefone
    const clienteEmail = body.clienteEmail || body.cliente_email
    const observacoes = body.observacao || body.observacoes || ""
    const formaPagamento = body.formaPagamento || body.forma_pagamento || "dinheiro"
    const itens = body.itens

    if (!filialId) return NextResponse.json({ error: "Filial obrigatoria" }, { status: 400, headers: corsHeaders })
    if (!clienteNome) return NextResponse.json({ error: "Nome obrigatorio" }, { status: 400, headers: corsHeaders })
    if (!clienteTelefone) return NextResponse.json({ error: "Telefone obrigatorio" }, { status: 400, headers: corsHeaders })
    if (!itens || itens.length === 0) return NextResponse.json({ error: "Carrinho vazio" }, { status: 400, headers: corsHeaders })

    const { data: filial } = await supabase
      .from("filiais")
      .select("id, nome")
      .eq("id", filialId)
      .eq("empresa_id", empresa.id)
      .single()

    if (!filial) return NextResponse.json({ error: "Filial invalida" }, { status: 400, headers: corsHeaders })

    let valorTotal = 0
    const itensValidados: { produto_id: string; codigo: string; descricao: string; quantidade: number; preco_unitario: number; subtotal: number }[] = []

    for (const item of itens) {
      const produtoId = item.produtoId || item.produto_id
      const quantidade = item.quantidade || 1
      const precoInformado = item.precoUnitario || item.preco_unitario

      const { data: produtoData } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda")
        .eq("id", produtoId)
        .single()

      if (!produtoData) {
        return NextResponse.json(
          { error: `Produto ${produtoId} nao encontrado` },
          { status: 400, headers: corsHeaders }
        )
      }
      
      const produto = produtoData as { id: string; codigo: string; descricao: string; preco_venda: number }

      const precoUnitario = precoInformado || produto.preco_venda
      const subtotal = precoUnitario * quantidade
      valorTotal += subtotal

      itensValidados.push({
        produto_id: produto.id,
        codigo: produto.codigo,
        descricao: produto.descricao,
        quantidade,
        preco_unitario: precoUnitario,
        subtotal,
      })
    }

    const { count } = await (supabase as any)
      .from("pedidos_online")
      .select("*", { count: "exact", head: true })
      .eq("empresa_id", empresa.id)

    const numeroPedido = (count || 0) + 1

    const { data: pedido, error: erroPedido } = await (supabase as any)
      .from("pedidos_online")
      .insert({
        empresa_id: empresa.id,
        filial_id: filialId,
        numero_pedido: numeroPedido,
        cliente_nome: clienteNome,
        cliente_telefone: clienteTelefone,
        cliente_email: clienteEmail,
        observacoes,
        forma_pagamento: formaPagamento,
        valor_total: valorTotal,
        status: "PENDENTE",
        created_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (erroPedido || !pedido) {
      console.error("Erro ao criar pedido:", erroPedido)
      return NextResponse.json({ error: `Erro ao criar pedido: ${erroPedido?.message}` }, { status: 500, headers: corsHeaders })
    }

    const itensParaInserir = itensValidados.map((item) => ({
      pedido_online_id: pedido.id,
      produto_id: item.produto_id,
      codigo: item.codigo,
      descricao: item.descricao,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario,
      subtotal: item.subtotal,
    }))

    const { error: erroItens } = await (supabase as any).from("pedidos_online_itens").insert(itensParaInserir)
    if (erroItens) {
      console.error("Erro ao inserir itens:", erroItens)
    }

    return NextResponse.json({
      success: true,
      pedido_id: pedido.id,
      pedido_numero: String(numeroPedido),
      status: "pendente",
      total: valorTotal,
      filial: (filial as any).nome,
      itensQtd: itensValidados.length,
      mensagem: `Pedido #${numeroPedido} realizado com sucesso!`,
    }, { headers: corsHeaders })
  } catch (error) {
    console.error("Erro ao criar pedido:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500, headers: corsHeaders })
  }
}
