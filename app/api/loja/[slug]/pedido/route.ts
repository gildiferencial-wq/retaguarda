import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const body = await request.json()
    
    // Aceita tanto camelCase (Store Pop) quanto snake_case
    const filial_id = body.filialId || body.filial_id
    const cliente_nome = body.clienteNome || body.cliente_nome
    const cliente_telefone = body.clienteTelefone || body.cliente_telefone
    const cliente_email = body.clienteEmail || body.cliente_email
    const observacoes = body.observacao || body.observacoes
    const formaPagamento = body.formaPagamento || body.forma_pagamento || "dinheiro"
    const itens = Array.isArray(body.itens) ? body.itens : []
    
    if (!filial_id) {
      return NextResponse.json({ error: "Filial e obrigatoria" }, { status: 400, headers: corsHeaders })
    }
    if (!cliente_nome) {
      return NextResponse.json({ error: "Nome do cliente e obrigatorio" }, { status: 400, headers: corsHeaders })
    }
    if (!cliente_telefone) {
      return NextResponse.json({ error: "Telefone e obrigatorio" }, { status: 400, headers: corsHeaders })
    }
    if (!itens || itens.length === 0) {
      return NextResponse.json({ error: "Carrinho vazio" }, { status: 400, headers: corsHeaders })
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    
    const { data: empresa, error: empresaError } = await supabase
      .from("empresas")
      .select("id, nome_fantasia")
      .eq("slug_online", slug)
      .single()
    
    if (empresaError || !empresa) {
      return NextResponse.json(
        { error: "Loja nao encontrada" },
        { status: 404, headers: corsHeaders }
      )
    }
    
    const { data: filial, error: filialError } = await supabase
      .from("filiais")
      .select("id, nome")
      .eq("id", filial_id)
      .eq("empresa_id", empresa.id)
      .single()
    
    if (filialError || !filial) {
      return NextResponse.json(
        { error: "Filial invalida" },
        { status: 400, headers: corsHeaders }
      )
    }
    
    let valorTotal = 0
    type ItemValidado = {
      produto_id: string
      codigo: string
      descricao: string
      quantidade: number
      preco_unitario: number
      subtotal: number
    }

    const itensValidados: ItemValidado[] = []
    
    for (const item of itens) {
      const produtoId = item.produtoId || item.produto_id
      const quantidade = item.quantidade || 1
      const precoInformado = item.precoUnitario || item.preco_unitario
      
      const { data: produto } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda, preco_promocional")
        .eq("id", produtoId)
        .eq("empresa_id", empresa.id)
        .eq("disponivel_app_online", true)
        .single()
      
      if (!produto) {
        return NextResponse.json(
          { error: `Produto ${produtoId} nao encontrado ou indisponivel` },
          { status: 400, headers: corsHeaders }
        )
      }
      
      const precoUnitario = precoInformado || (
        produto.preco_promocional && produto.preco_promocional > 0 
          ? produto.preco_promocional 
          : produto.preco_venda
      )
      
      const subtotal = precoUnitario * quantidade
      valorTotal += subtotal
      
      itensValidados.push({
        produto_id: produto.id,
        codigo: produto.codigo,
        descricao: produto.descricao,
        quantidade,
        preco_unitario: precoUnitario,
        subtotal
      })
    }
    
    const { data: pedido, error: pedidoError } = await supabase
      .from("pedidos_online")
      .insert({
        empresa_id: empresa.id,
        filial_id: filial_id,
        cliente_nome,
        cliente_telefone,
        cliente_email: cliente_email || null,
        observacoes: observacoes || null,
        valor_total: valorTotal,
        status: "PENDENTE"
      })
      .select("id, numero_pedido, created_at")
      .single()
    
    if (pedidoError) {
      console.error("Erro ao criar pedido:", pedidoError)
      return NextResponse.json(
        { error: "Erro ao criar pedido" },
        { status: 500, headers: corsHeaders }
      )
    }
    
    const itensParaInserir = itensValidados.map(item => ({
      pedido_online_id: pedido.id,
      produto_id: item.produto_id,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario,
      subtotal: item.subtotal
    }))
    
    const { error: itensError } = await supabase
      .from("pedidos_online_itens")
      .insert(itensParaInserir)
    
    if (itensError) {
      console.error("Erro ao inserir itens:", itensError)
      await supabase.from("pedidos_online").delete().eq("id", pedido.id)
      return NextResponse.json(
        { error: "Erro ao registrar itens do pedido" },
        { status: 500, headers: corsHeaders }
      )
    }
    
    return NextResponse.json({
      id: pedido.id,
      numero: String(pedido.numero_pedido || ""),
      status: "pendente",
      total: valorTotal,
      createdAt: pedido.created_at,
      filial: filial.nome,
      itensQtd: itensValidados.length,
      mensagem: `Pedido #${pedido.numero_pedido} realizado com sucesso! Aguarde a confirmacao para retirada na ${filial.nome}.`
    }, { headers: corsHeaders })
    
  } catch (error) {
    console.error("Erro ao processar pedido:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500, headers: corsHeaders }
    )
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const { searchParams } = new URL(request.url)
    const pedidoId = searchParams.get("pedido_id")
    const telefone = searchParams.get("telefone")
    
    if (!pedidoId && !telefone) {
      return NextResponse.json(
        { error: "Informe o ID do pedido ou telefone" },
        { status: 400, headers: corsHeaders }
      )
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    
    const { data: empresa } = await supabase
      .from("empresas")
      .select("id")
      .eq("slug_online", slug)
      .single()
    
    if (!empresa) {
      return NextResponse.json({ error: "Loja nao encontrada" }, { status: 404, headers: corsHeaders })
    }
    
    let query = supabase
      .from("pedidos_online")
      .select(`
        id, numero_pedido, cliente_nome, cliente_telefone, 
        valor_total, status, created_at, observacoes,
        filiais(nome),
        pedidos_online_itens(quantidade, preco_unitario, subtotal, produtos(descricao))
      `)
      .eq("empresa_id", empresa.id)
    
    if (pedidoId) {
      query = query.eq("id", pedidoId)
    } else if (telefone) {
      query = query.eq("cliente_telefone", telefone)
    }
    
    query = query.order("created_at", { ascending: false }).limit(10)
    
    const { data: pedidos, error } = await query
    
    if (error) {
      return NextResponse.json({ error: "Erro ao buscar pedidos" }, { status: 500, headers: corsHeaders })
    }
    
    return NextResponse.json({ pedidos: pedidos || [] }, { headers: corsHeaders })
    
  } catch (error) {
    console.error("Erro ao consultar pedido:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500, headers: corsHeaders }
    )
  }
}
