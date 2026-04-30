import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

// GET - Buscar transferencia por ID com itens
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  
  // Converter ID para numero (tabela usa bigint)
  const idNumero = parseInt(id, 10)
  if (isNaN(idNumero)) {
    return NextResponse.json({ error: "ID invalido" }, { status: 400 })
  }

  const { data: transf, error } = await supabase
    .from("transferencias_filiais")
    .select(`
      *,
      filial_origem:filial_origem_id(id, codigo, nome),
      filial_destino:filial_destino_id(id, codigo, nome)
    `)
    .eq("id", idNumero)
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 })
  }

  // Buscar itens
  const { data: itensRaw } = await supabase
    .from("transferencias_filiais_itens")
    .select("*")
    .eq("transferencia_id", idNumero)
    .order("created_at", { ascending: true })

  // Enriquecer com dados do produto (buscar codigo_barras, unidade e preco_custo atualizado)
  // Nota: produto_id na tabela transferencias_filiais_itens é bigint, mas produtos.id é uuid
  // Então buscamos pelo codigo do produto ao invés do id
  type ItemTransferenciaEnriquecido = {
    produto_codigo: string
    produto_descricao: string
    produto_codigo_barras: string
    produto_unidade: string
    preco_custo: number
    valor_total: number
    [key: string]: any
  }

  const itens: ItemTransferenciaEnriquecido[] = []
  for (const item of (itensRaw || [])) {
    let produto: {
      id: string
      codigo: string
      codigo_barras: string | null
      descricao: string
      unidade: string | null
      preco_custo: number | null
    } | null = null
    if (item.produto_codigo) {
      const { data } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, unidade, preco_custo")
        .eq("codigo", item.produto_codigo)
        .single()
      produto = data
    }
    // Usar preco_custo do item salvo, ou do produto se nao existir
    const precoCusto = item.preco_custo || produto?.preco_custo || 0
    itens.push({
      ...item,
      produto_codigo: item.produto_codigo || produto?.codigo || "",
      produto_descricao: item.produto_descricao || produto?.descricao || "",
      produto_codigo_barras: produto?.codigo_barras || "",
      produto_unidade: item.unidade || produto?.unidade || "UN",
      preco_custo: precoCusto,
      valor_total: item.valor_item || item.custo_item || (item.quantidade || 0) * precoCusto,
    })
  }

  // Calcular valor total se não existir ou estiver zerado
  const valorTotalCalculado = itens.reduce((sum, item) => sum + (item.valor_total || 0), 0)
  const valorTotal = transf.custo_total_produtos || valorTotalCalculado
  
  return NextResponse.json({ ...transf, valor_total: valorTotal, itens })
}

// PUT - Atualizar transferencia (somente INCLUIDO)
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  
  // Converter ID para numero (tabela usa bigint)
  const idNumero = parseInt(id, 10)
  if (isNaN(idNumero)) {
    return NextResponse.json({ error: "ID invalido" }, { status: 400 })
  }

  const { data: transf, error: errBusca } = await supabase
    .from("transferencias_filiais")
    .select("status")
    .eq("id", idNumero)
    .single()

  if (errBusca || !transf) {
    console.log("[v0] Erro busca transferencia:", errBusca, "ID:", idNumero)
    return NextResponse.json({ error: "Transferencia nao encontrada" }, { status: 404 })
  }

  if (transf.status !== "INCLUIDO") {
    return NextResponse.json({ error: "So pode editar transferencias com status INCLUIDO" }, { status: 400 })
  }

  const body = await request.json()
  const { filial_origem_id, filial_destino_id, observacoes, itens } = body

  if (!itens || itens.length === 0) {
    return NextResponse.json({ error: "Adicione pelo menos um item" }, { status: 400 })
  }

  // Calcular valor total
  let valorTotal = 0
  for (const item of itens) {
    valorTotal += (item.quantidade || 0) * (item.preco_custo || 0)
  }

  // Atualizar cabecalho da transferencia
  const { error: errUpdate } = await supabase
    .from("transferencias_filiais")
    .update({
      filial_origem_id,
      filial_destino_id,
      observacoes: observacoes || null,
      custo_total_produtos: valorTotal,
      updated_at: new Date().toISOString(),
    })
    .eq("id", idNumero)

  if (errUpdate) {
    return NextResponse.json({ error: errUpdate.message }, { status: 500 })
  }

  // Preparar novos itens ANTES de deletar os antigos
  const itensParaInserir = itens.map((item: any) => ({
    transferencia_id: idNumero,
    produto_id: item.produto_id ? parseInt(item.produto_id, 10) || null : null,
    produto_codigo: item.produto_codigo,
    produto_descricao: item.produto_descricao,
    quantidade: item.quantidade,
    unidade: item.unidade || item.produto_unidade || "UN",
    preco_custo: item.preco_custo || 0,
    custo_item: (item.quantidade || 0) * (item.preco_custo || 0),
    valor_item: (item.quantidade || 0) * (item.preco_custo || 0),
  }))

  // Validar que temos itens para inserir
  if (itensParaInserir.length === 0) {
    return NextResponse.json({ error: "Nenhum item valido para inserir" }, { status: 400 })
  }

  // Remover itens antigos
  const { error: errDelete } = await supabase.from("transferencias_filiais_itens").delete().eq("transferencia_id", idNumero)
  if (errDelete) {
    return NextResponse.json({ error: `Erro ao remover itens antigos: ${errDelete.message}` }, { status: 500 })
  }

  // Inserir novos itens
  const { error: errItens } = await supabase
    .from("transferencias_filiais_itens")
    .insert(itensParaInserir)

  if (errItens) {
    // Logar erro para debug
    console.error("[v0] Erro ao inserir itens da transferencia:", errItens)
    return NextResponse.json({ error: `Erro ao inserir itens: ${errItens.message}` }, { status: 500 })
  }

  return NextResponse.json({ id: idNumero, success: true })
}

// DELETE - Excluir transferencia (somente EM_OPERACAO ou INCLUIDO)
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  
  // Converter ID para numero
  const idNumero = parseInt(id, 10)
  if (isNaN(idNumero)) {
    return NextResponse.json({ error: "ID invalido" }, { status: 400 })
  }

  const { data: transf } = await supabase
    .from("transferencias_filiais")
    .select("status")
    .eq("id", idNumero)
    .single()

  if (transf?.status !== "EM_OPERACAO" && transf?.status !== "INCLUIDO") {
    return NextResponse.json({ error: "So pode excluir transferencias em operacao ou incluidas" }, { status: 400 })
  }

  await supabase.from("transferencias_filiais_itens").delete().eq("transferencia_id", idNumero)
  await supabase.from("transferencias_filiais").delete().eq("id", idNumero)

  return NextResponse.json({ success: true })
}
