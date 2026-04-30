import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  const supabase = await createClient()

  // Buscar empresa do usuário
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!companyUser) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  const empresaId = companyUser.empresa_id

  // Obter dados do formulário
  const formData = await request.formData()
  const tipoRelatorio = formData.get("tipo_relatorio") as string
  const filialId = formData.get("filial_id") as string
  const fornecedorId = formData.get("fornecedor_id") as string
  const tipoEstoque = formData.get("tipo_estoque") as string
  const ordenacao = formData.get("ordenacao") as string
  const situacao = formData.get("situacao") as string
  const formatoSaida = formData.get("formato_saida") as string
  const movimentoDataInicial = formData.get("movimento_data_inicial") as string
  const movimentoDataFinal = formData.get("movimento_data_final") as string
  const validadeDataInicial = formData.get("validade_data_inicial") as string
  const validadeDataFinal = formData.get("validade_data_final") as string
  const mes = formData.get("mes") as string
  const ano = formData.get("ano") as string
  
  // Filtros de selecao
  const secoesSelecionadas = formData.getAll("secoes_selecionadas[]") as string[]
  const subgruposSelecionados = formData.getAll("subgrupos_selecionados[]") as string[]
  const gruposSelecionados = formData.getAll("grupos_selecionados[]") as string[]
  const produtoUnico = formData.get("produto_especifico") as string

  // Construir query base de produtos
  let query = supabase
    .from("produtos")
    .select(`
      id,
      codigo,
      descricao,
      estoque_atual,
      estoque_minimo,
      preco_custo,
      preco_venda,
      ativo,
      fornecedor_id,
      fornecedores (id, razao_social),
      data_validade
    `)
    .eq("empresa_id", empresaId)

  // Aplicar filtros
  if (situacao === "ativos") {
    query = query.eq("ativo", true)
  } else if (situacao === "inativos") {
    query = query.eq("ativo", false)
  }

  if (tipoEstoque === "com_estoque") {
    query = query.gt("estoque_atual", 0)
  } else if (tipoEstoque === "sem_estoque") {
    query = query.lte("estoque_atual", 0)
  } else if (tipoEstoque === "estoque_minimo") {
    query = query.lte("estoque_atual", supabase.rpc("estoque_minimo"))
  }

  if (fornecedorId) {
    query = query.eq("fornecedor_id", fornecedorId)
  }

  if (produtoUnico) {
    query = query.or(`codigo.eq.${produtoUnico},codigo_barras.eq.${produtoUnico}`)
  }

  if (secoesSelecionadas.length > 0) {
    query = query.in("secao_id", secoesSelecionadas)
  }

  if (subgruposSelecionados.length > 0) {
    query = query.in("subgrupo_id", subgruposSelecionados)
  }

  if (gruposSelecionados.length > 0) {
    query = query.in("grupo_id", gruposSelecionados)
  }

  // Ordenação
  switch (ordenacao) {
    case "descricao":
      query = query.order("descricao")
      break
    case "estoque":
      query = query.order("estoque_atual", { ascending: false })
      break
    case "valor":
      query = query.order("preco_venda", { ascending: false })
      break
    default:
      query = query.order("codigo")
  }

  const { data: produtos, error } = await query

  if (error) {
    console.error("Erro ao buscar produtos:", error)
    return NextResponse.json({ error: "Erro ao gerar relatório" }, { status: 500 })
  }

  // Buscar filiais para o relatório
  let filiais: any[] = []
  if (tipoRelatorio === "movimento_filial" || filialId) {
    const filiaisQuery = supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)

    if (filialId) {
      filiaisQuery.eq("id", filialId)
    }

    const { data } = await filiaisQuery
    filiais = data || []
  }

  // Redirecionar para página de resultado com dados
  const params = new URLSearchParams({
    tipo: tipoRelatorio,
    formato: formatoSaida,
    empresa_id: empresaId,
    filial_id: filialId || "",
    fornecedor_id: fornecedorId || "",
    ordenacao: ordenacao || "codigo",
    situacao: situacao || "todos",
    tipo_estoque: tipoEstoque || "todos",
    data_inicial: movimentoDataInicial || "",
    data_final: movimentoDataFinal || "",
    validade_inicial: validadeDataInicial || "",
    validade_final: validadeDataFinal || "",
    mes: mes || "",
    ano: ano || "",
    produto_especifico: produtoUnico || "",
  })

  // Adicionar arrays de filtros
  secoesSelecionadas.forEach(id => params.append("secao_id", id))
  subgruposSelecionados.forEach(id => params.append("subgrupo_id", id))
  gruposSelecionados.forEach(id => params.append("grupo_id", id))

  // Redirecionar para página de resultado
  return NextResponse.redirect(
    new URL(`/estoques/relatorios/posicao-estoques/resultado?${params.toString()}`, request.url)
  )
}

export async function GET(request: NextRequest) {
  // Redirecionar GET para a página principal
  return NextResponse.redirect(new URL("/estoques/relatorios/posicao-estoques", request.url))
}
