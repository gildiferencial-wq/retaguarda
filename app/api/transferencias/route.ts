import { createClient } from "@/lib/supabase/server"
import { createClient as createAdminClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

// Funcao para criar cliente admin (lazy loading para evitar erro no build)
function getSupabaseAdmin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// GET - Listar transferencias com filtros
export async function GET(request: Request) {
  const supabase = await createClient()
  const { searchParams } = new URL(request.url)

  // Obter empresa_id do usuario logado
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Nao autenticado" }, { status: 401 })
  }

  // Buscar empresa_id via operadores ou company_users
  const { data: operador } = await supabase
    .from("operadores")
    .select("empresa_id")
    .eq("id", user.id)
    .maybeSingle()

  let empresaId = operador?.empresa_id

  if (!empresaId) {
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()
    empresaId = companyUser?.empresa_id
  }

  if (!empresaId) {
    return NextResponse.json({ error: "Empresa nao encontrada para o usuario" }, { status: 403 })
  }

  // Buscar filiais da empresa para filtrar transferencias
  const { data: filiaisEmpresa } = await supabase
    .from("filiais")
    .select("id")
    .eq("empresa_id", empresaId)

  const filialIds = filiaisEmpresa?.map(f => f.id) || []

  if (filialIds.length === 0) {
    return NextResponse.json([])
  }

  const filialDestino = searchParams.get("filialDestino")
  const filialOrigem = searchParams.get("filialOrigem")
  const status = searchParams.get("status")
  const dataInicio = searchParams.get("dataInicio")
  const dataFim = searchParams.get("dataFim")
  const numero = searchParams.get("numero")

  // Filtrar apenas transferencias onde a filial de origem OU destino pertence a empresa
  let query = supabase
    .from("transferencias_filiais")
    .select(`
      *,
      filial_origem:filial_origem_id(id, codigo, nome),
      filial_destino:filial_destino_id(id, codigo, nome)
    `)
    .or(`filial_origem_id.in.(${filialIds.join(",")}),filial_destino_id.in.(${filialIds.join(",")})`)
    .order("created_at", { ascending: false })

  if (numero && numero !== "0" && numero !== "") {
    query = query.eq("numero_requisicao", parseInt(numero))
  }
  if (filialDestino) {
    query = query.eq("filial_destino_id", filialDestino)
  }
  if (filialOrigem) {
    query = query.eq("filial_origem_id", filialOrigem)
  }
  if (status && status !== "todos") {
    query = query.eq("status", status)
  }
  if (dataInicio) {
    query = query.gte("data_saida", dataInicio)
  }
  if (dataFim) {
    query = query.lte("data_saida", dataFim + "T23:59:59")
  }

  const { data, error } = await query.limit(200)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data || [])
}

// POST - Criar nova transferencia
export async function POST(request: Request) {
  const supabase = await createClient()
  const body = await request.json()

  const { filial_origem_id, filial_destino_id, observacao, itens, empresa_id, tipo_movimentacao_id, numero_lote } = body

  if (!filial_origem_id || !filial_destino_id || !itens?.length) {
    return NextResponse.json({ error: "Filial origem, destino e itens sao obrigatorios" }, { status: 400 })
  }

  if (filial_origem_id === filial_destino_id) {
    return NextResponse.json({ error: "Filial origem e destino nao podem ser iguais" }, { status: 400 })
  }

  // Calcular valor total
  const custoTotal = itens.reduce((acc: number, item: any) => acc + (item.quantidade * (item.preco_custo || 0)), 0)

  // Criar transferencia - filial_origem_id e filial_destino_id sao UUIDs (FK para filiais.id)
  // Usar fuso horário de Brasília (America/Sao_Paulo) para a data
  const dataHojeBrasil = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
  
  const supabaseAdmin = getSupabaseAdmin()
  const { data: transf, error: errTransf } = await supabaseAdmin
    .from("transferencias_filiais")
    .insert({
      filial_origem_id,
      filial_destino_id,
      data_saida: dataHojeBrasil,
      observacoes: observacao || null,
      status: "INCLUIDO",
      custo_total_produtos: custoTotal,
      total_itens: itens.length,
      movimento_estoque: tipo_movimentacao_id || null,
      numero_lote: numero_lote || null,
    })
    .select()
    .single()

  if (errTransf) {
    return NextResponse.json({ error: errTransf.message }, { status: 500 })
  }

  // Inserir itens
  const itensData = itens.map((item: any) => ({
    transferencia_id: transf.id,
    produto_codigo: item.produto_codigo || "",
    produto_descricao: item.produto_descricao || "",
    quantidade: item.quantidade,
    unidade: item.unidade || "UN",
    preco_custo: item.preco_custo || 0,
    custo_item: (item.quantidade || 0) * (item.preco_custo || 0),
  }))

  const { error: errItens } = await supabaseAdmin
    .from("transferencias_filiais_itens")
    .insert(itensData)

  if (errItens) {
    await supabaseAdmin.from("transferencias_filiais").delete().eq("id", transf.id)
    return NextResponse.json({ error: errItens.message }, { status: 500 })
  }

  // Historico de estoque sera registrado apenas na confirmacao de saida/recebimento
  // para evitar duplicidade de lancamentos

  return NextResponse.json(transf)
}
