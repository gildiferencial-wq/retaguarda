import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

// POST - Confirmar recebimento (ESTOQUE_BAIXADO -> RECEBIDO) e atualizar estoque destino
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  
  // Converter ID para numero (tabela usa bigint)
  const idNumero = parseInt(id, 10)
  if (isNaN(idNumero)) {
    return NextResponse.json({ error: "ID invalido" }, { status: 400 })
  }

  // Buscar transferencia
  const { data: transf, error: errTransf } = await supabase
    .from("transferencias_filiais")
    .select("*")
    .eq("id", idNumero)
    .single()

  if (errTransf || !transf) {
    return NextResponse.json({ error: "Transferencia nao encontrada" }, { status: 404 })
  }

  if (transf.status !== "ESTOQUE_BAIXADO") {
    return NextResponse.json({ error: "Transferencia precisa ter estoque baixado para confirmar recebimento" }, { status: 400 })
  }

  // Buscar filial origem e destino para dados
  const { data: filialOrigem } = await supabase
    .from("filiais")
    .select("id, nome, empresa_id")
    .eq("id", transf.filial_origem_id)
    .single()

  // Buscar itens
  const { data: itens } = await supabase
    .from("transferencias_filiais_itens")
    .select("*")
    .eq("transferencia_id", idNumero)

  if (!itens?.length) {
    return NextResponse.json({ error: "Transferencia sem itens" }, { status: 400 })
  }

  // Dar entrada no estoque destino para cada item
  for (const item of itens) {
    // Buscar produto pelo codigo
    const { data: produto } = await supabase
      .from("produtos")
      .select("id, estoque_atual, preco_custo")
      .eq("empresa_id", filialOrigem?.empresa_id)
      .eq("codigo", item.produto_codigo)
      .single()

    if (!produto) continue

    // 1. PRIMEIRO: Atualizar estoque_filiais (fonte da verdade) - ENTRADA no destino
    const { data: estoqueFilial } = await supabase
      .from("estoque_filiais")
      .select("id, quantidade")
      .eq("filial_id", transf.filial_destino_id)
      .eq("produto_id", produto.id)
      .maybeSingle()

    let novaQtdFilial = 0
    if (estoqueFilial) {
      novaQtdFilial = (estoqueFilial.quantidade || 0) + item.quantidade
      await supabase
        .from("estoque_filiais")
        .update({ quantidade: novaQtdFilial })
        .eq("id", estoqueFilial.id)
    } else {
      // Criar registro para a filial destino
      novaQtdFilial = item.quantidade
      await supabase.from("estoque_filiais").insert({
        filial_id: transf.filial_destino_id,
        produto_id: produto.id,
        quantidade: novaQtdFilial,
        custo_medio: produto.preco_custo || 0,
      })
    }

    // 2. SEGUNDO: Recalcular estoque_atual como SOMA de todas as filiais
    const { data: todosEstoques } = await supabase
      .from("estoque_filiais")
      .select("quantidade")
      .eq("produto_id", produto.id)

    const novoEstoqueGlobal = (todosEstoques || []).reduce((sum: number, ef: any) => sum + Number(ef.quantidade || 0), 0)
    const estoqueAnterior = produto.estoque_atual || 0

    await supabase
      .from("produtos")
      .update({ estoque_atual: novoEstoqueGlobal })
      .eq("id", produto.id)

    // 3. TERCEIRO: Registrar movimentacao de estoque
    await supabase.from("estoque_historico").insert({
      produto_id: produto.id,
      filial_id: transf.filial_destino_id,
      empresa_id: filialOrigem?.empresa_id,
      tipo: "ENTRADA",
      quantidade: item.quantidade,
      saldo_anterior: estoqueAnterior,
      saldo_posterior: novoEstoqueGlobal,
      origem: "TRANSFERENCIA_ENTRADA",
      observacao: `Transferencia #${transf.numero_requisicao} - Recebido de ${filialOrigem?.nome || "filial origem"}`,
      numero_lote: transf.numero_lote || null,
    })
  }

  // Atualizar status para RECEBIDO
  const { error: errUpdate } = await supabase
    .from("transferencias_filiais")
    .update({
      status: "RECEBIDO",
      data_recebimento: new Date().toISOString(),
    })
    .eq("id", idNumero)

  if (errUpdate) {
    return NextResponse.json({ error: errUpdate.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, status: "RECEBIDO" })
}
