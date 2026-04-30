import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const {
      codigo,
      descricao,
      data_inicio,
      data_conclusao,
      responsavel_app,
      itens, // Array de { codigo_produto, quantidade_contada }
      observacoes,
    } = body

    // Validação básica
    if (!codigo || !itens || !Array.isArray(itens)) {
      return NextResponse.json({ error: "Dados inválidos. Código e itens são obrigatórios." }, { status: 400 })
    }

    // Criar cabeçalho do inventário
    const { data: inventario, error: inventarioError } = await supabase
      .from("inventarios")
      .insert({
        codigo,
        descricao,
        data_inicio,
        data_conclusao,
        status: "AGUARDANDO_APROVACAO",
        responsavel_app,
        total_itens: itens.reduce((sum: number, item: any) => sum + (item.quantidade_contada || 0), 0),
        total_produtos: itens.length,
        observacoes,
      })
      .select()
      .single()

    if (inventarioError) {
      console.error("[v0] Erro ao criar inventário:", inventarioError)
      return NextResponse.json({ error: "Erro ao criar inventário: " + inventarioError.message }, { status: 500 })
    }

    // Buscar produtos e inserir itens
    const codigosProdutos = itens.map((item: any) => item.codigo_produto)
    const { data: produtos, error: produtosError } = await supabase
      .from("produtos")
      .select("id, codigo")
      .in("codigo", codigosProdutos)

    if (produtosError) {
      console.error("[v0] Erro ao buscar produtos:", produtosError)
      return NextResponse.json({ error: "Erro ao buscar produtos: " + produtosError.message }, { status: 500 })
    }

    const produtosMap = new Map(produtos.map((p) => [p.codigo, p.id]))

    // Buscar quantidades atuais do estoque
    const produtoIds = Array.from(produtosMap.values())
    const { data: estoques } = await supabase
      .from("estoque_produtos")
      .select("produto_id, quantidade_disponivel")
      .in("produto_id", produtoIds)

    const estoquesMap = new Map(estoques?.map((e) => [e.produto_id, e.quantidade_disponivel]) || [])

    // Preparar itens do inventário
    const itensInventario = itens.map((item: any) => {
      const produto_id = produtosMap.get(item.codigo_produto)
      const quantidade_sistema = produto_id ? estoquesMap.get(produto_id) || 0 : 0
      const divergencia = item.quantidade_contada - quantidade_sistema

      return {
        inventario_id: inventario.id,
        produto_id,
        codigo_produto: item.codigo_produto,
        quantidade_contada: item.quantidade_contada,
        quantidade_sistema,
        divergencia,
        observacao: item.observacao || null,
      }
    })

    const { error: itensError } = await supabase.from("inventarios_itens").insert(itensInventario)

    if (itensError) {
      console.error("[v0] Erro ao inserir itens:", itensError)
      return NextResponse.json({ error: "Erro ao inserir itens: " + itensError.message }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      inventario_id: inventario.id,
      message: "Inventário recebido com sucesso e está aguardando aprovação.",
    })
  } catch (error: any) {
    console.error("[v0] Erro ao processar inventário:", error)
    return NextResponse.json({ error: "Erro interno do servidor: " + error.message }, { status: 500 })
  }
}
