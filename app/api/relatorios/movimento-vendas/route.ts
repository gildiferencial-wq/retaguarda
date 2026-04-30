import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { NextRequest, NextResponse } from "next/server"

// API SIMPLIFICADA - Mesma lógica do fechamento de caixa
// Busca vendas direto do banco usando adminClient (bypassa RLS)
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const adminClient = createAdminClient()
  
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  // Buscar empresa via company_users
  const { data: usuario } = await adminClient
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!usuario) {
    return NextResponse.json({ error: "Empresa não encontrada" }, { status: 404 })
  }

  // Parâmetros da URL
  const searchParams = request.nextUrl.searchParams
  const dataInicio = searchParams.get("dataInicio") || new Date().toISOString().split("T")[0]
  const dataFim = searchParams.get("dataFim") || new Date().toISOString().split("T")[0]
  const filialId = searchParams.get("filialId")
  const pdvId = searchParams.get("pdvId") // "todos" ou "por_pdv" ou ID específico

  // Buscar filiais da empresa
  const { data: filiais } = await adminClient
    .from("filiais")
    .select("id, nome, codigo")
    .eq("empresa_id", usuario.empresa_id)
    .eq("ativa", true)
    .order("codigo")

  // Buscar caixas que tiveram movimentação no período (igual fechamento de caixa)
  const { data: caixas } = await adminClient
    .from("caixas")
    .select("id, numero, filial_id")
    .eq("empresa_id", usuario.empresa_id)
    .gte("data_abertura", `${dataInicio}T00:00:00`)
    .lte("data_abertura", `${dataFim}T23:59:59`)
    .order("numero")

  // Buscar vendas do período usando adminClient (bypassa RLS)
  // IMPORTANTE: Buscar TODAS as vendas com paginação (sem limite de 1000)
  const allVendas: any[] = []
  const PAGE_SIZE = 500
  let page = 0
  let hasMore = true

  while (hasMore) {
    const from = page * PAGE_SIZE
    const to = from + PAGE_SIZE - 1

    let vendasQuery = adminClient
      .from("vendas")
      .select("*, vendas_pagamentos(*, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(*)), vendas_itens(quantidade)")
      .eq("empresa_id", usuario.empresa_id)
      .eq("status", "FINALIZADO")
      .gte("data_venda", `${dataInicio}T00:00:00`)
      .lte("data_venda", `${dataFim}T23:59:59`)
      .order("data_venda", { ascending: true })

    // Filtrar por filial DIRETO na venda (mesmo método do Relatório de Vendas)
    if (filialId && filialId !== "todas") {
      vendasQuery = vendasQuery.eq("filial_id", filialId)
    }

    vendasQuery = vendasQuery.range(from, to)

    const { data: vendas, error: vendasError } = await vendasQuery

    if (vendasError) {
      return NextResponse.json({ error: vendasError.message }, { status: 500 })
    }

    if (vendas && vendas.length > 0) {
      allVendas.push(...vendas)
      hasMore = vendas.length === PAGE_SIZE
      page++
    } else {
      hasMore = false
    }
  }

  const vendasFiltradas = allVendas

  // Calcular totais por forma de pagamento (igual fechamento de caixa)
  const formasPagamentoMap: Record<string, { forma_pagamento: string; total: number; quantidade: number }> = {}
  let totalVendas = 0
  let totalTickets = 0
  let totalItens = 0

  for (const venda of vendasFiltradas) {
    totalVendas += Number(venda.valor_total) || 0
    totalTickets += 1

    // Somar itens vendidos
    const itens = venda.vendas_itens || []
    for (const item of itens) {
      totalItens += Number(item.quantidade) || 0
    }

    // Somar por forma de pagamento
    const pagamentos = venda.vendas_pagamentos || []
    for (const pag of pagamentos) {
      const formaDesc = pag.formas_pagamento?.descricao || "Outros"
      if (!formasPagamentoMap[formaDesc]) {
        formasPagamentoMap[formaDesc] = { forma_pagamento: formaDesc, total: 0, quantidade: 0 }
      }
      formasPagamentoMap[formaDesc].total += Number(pag.valor) || 0
      formasPagamentoMap[formaDesc].quantidade += 1
    }
  }

  // Converter para array e ordenar
  const formasPagamento = Object.values(formasPagamentoMap).sort((a, b) => b.total - a.total)

  // Se for "por_pdv", criar resumo separado para cada PDV
  let resumos: any[] = []
  
  if (pdvId === "por_pdv") {
    // Agrupar vendas por PDV (caixa)
    const vendasPorCaixa: Record<string, any[]> = {}
    for (const venda of vendasFiltradas) {
      const caixaId = venda.caixa_id || "sem_caixa"
      if (!vendasPorCaixa[caixaId]) {
        vendasPorCaixa[caixaId] = []
      }
      vendasPorCaixa[caixaId].push(venda)
    }
    
    // Buscar info dos caixas com filial
    const { data: caixasInfo } = await adminClient
      .from("caixas")
      .select("id, numero, filial_id, filiais(nome, codigo)")
      .eq("empresa_id", usuario.empresa_id)
    
    const caixasMap = new Map(caixasInfo?.map(c => [c.id, c]) || [])
    
    // Criar resumo para cada PDV
    for (const [caixaId, vendasDoCaixa] of Object.entries(vendasPorCaixa)) {
      const caixaInfo = caixasMap.get(caixaId) as any
      
      let pdvTotalVendas = 0
      let pdvTotalTickets = 0
      let pdvTotalItens = 0
      const pdvFormasMap: Record<string, { forma_pagamento: string; total: number; quantidade: number }> = {}
      
      for (const venda of vendasDoCaixa) {
        pdvTotalVendas += Number(venda.valor_total) || 0
        pdvTotalTickets += 1
        
        const itens = venda.vendas_itens || []
        for (const item of itens) {
          pdvTotalItens += Number(item.quantidade) || 0
        }
        
        const pagamentos = venda.vendas_pagamentos || []
        for (const pag of pagamentos) {
          const formaDesc = pag.formas_pagamento?.descricao || "Outros"
          if (!pdvFormasMap[formaDesc]) {
            pdvFormasMap[formaDesc] = { forma_pagamento: formaDesc, total: 0, quantidade: 0 }
          }
          pdvFormasMap[formaDesc].total += Number(pag.valor) || 0
          pdvFormasMap[formaDesc].quantidade += 1
        }
      }
      
      const filialInfo = caixaInfo?.filiais as any
      resumos.push({
        filial_id: caixaInfo?.filial_id || "desconhecido",
        filial_nome: `PDV ${caixaInfo?.numero || "?"} - ${filialInfo?.nome || "Filial"}`,
        filial_codigo: `PDV ${caixaInfo?.numero || "?"}`,
        pdv_numero: caixaInfo?.numero,
        total_vendas: pdvTotalVendas,
        total_tickets: pdvTotalTickets,
        media_ticket: pdvTotalTickets > 0 ? pdvTotalVendas / pdvTotalTickets : 0,
        total_itens: pdvTotalItens,
        media_item: pdvTotalItens > 0 ? pdvTotalVendas / pdvTotalItens : 0,
        formas_pagamento: Object.values(pdvFormasMap).sort((a, b) => b.total - a.total)
      })
    }
    
    // Ordenar por número do PDV
    resumos.sort((a, b) => (a.pdv_numero || 0) - (b.pdv_numero || 0))
  } else {
    // Resumo consolidado (Todos PDV ou PDV específico)
    const resumo = {
      filial_id: filialId || "todas",
      filial_nome: filialId && filialId !== "todas" 
        ? (filiais?.find(f => f.id === filialId)?.nome || "Filial") 
        : "Todas as Filiais",
      filial_codigo: filialId && filialId !== "todas"
        ? (filiais?.find(f => f.id === filialId)?.codigo || "000")
        : "000",
      total_vendas: totalVendas,
      total_tickets: totalTickets,
      media_ticket: totalTickets > 0 ? totalVendas / totalTickets : 0,
      total_itens: totalItens,
      media_item: totalItens > 0 ? totalVendas / totalItens : 0,
      formas_pagamento: formasPagamento
    }
    
    resumos = totalTickets > 0 ? [resumo] : []
  }

  return NextResponse.json({
    filiais: filiais || [],
    caixas: caixas || [],
    resumos,
    empresaId: usuario.empresa_id
  })
}

// POST - Buscar cupons ou itens (usa mesma lógica simplificada)
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const adminClient = createAdminClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const { data: usuario } = await adminClient
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!usuario) {
    return NextResponse.json({ error: "Empresa não encontrada" }, { status: 404 })
  }

  const body = await request.json()
  const { dataInicio, dataFim, filialId, tipo } = body

  // Buscar TODAS as vendas com paginação (sem limite de 1000)
  const allVendas: any[] = []
  const PAGE_SIZE = 500
  let page = 0
  let hasMore = true

  while (hasMore) {
    const from = page * PAGE_SIZE
    const to = from + PAGE_SIZE - 1

    let vendasQuery = adminClient
      .from("vendas")
      .select("*, vendas_pagamentos(*, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(*)), vendas_itens(*, produtos(descricao)), operadores(nome), caixas(numero, filial_id, filiais(nome, codigo)), filiais!vendas_filial_id_fkey(nome, codigo)")
      .eq("empresa_id", usuario.empresa_id)
      .eq("status", "FINALIZADO")
      .gte("data_venda", `${dataInicio}T00:00:00`)
      .lte("data_venda", `${dataFim}T23:59:59`)
      .order("data_venda", { ascending: false })

    // Filtrar por filial DIRETO na venda
    if (filialId && filialId !== "todas") {
      vendasQuery = vendasQuery.eq("filial_id", filialId)
    }

    vendasQuery = vendasQuery.range(from, to)

    const { data: vendas } = await vendasQuery

    if (vendas && vendas.length > 0) {
      allVendas.push(...vendas)
      hasMore = vendas.length === PAGE_SIZE
      page++
    } else {
      hasMore = false
    }
  }

  const vendasFiltradas = allVendas

  if (tipo === "cupons") {
    const cupons = vendasFiltradas.map((venda: any) => {
      const pagamentos = venda.vendas_pagamentos || []
      const formas = pagamentos.map((p: any) => p.formas_pagamento?.descricao).filter(Boolean)
      // Priorizar filial da venda (vendas.filial_id), fallback para filial do caixa
      const filialDaVenda = venda.filiais
      const filialDoCaixa = venda.caixas?.filiais
      const filialInfo = filialDaVenda || filialDoCaixa
      
      return {
        id: venda.id,
        numero_venda: venda.numero_cupom || 0,
        data_venda: venda.data_venda,
        valor_total: Number(venda.valor_total) || 0,
        operador_nome: venda.operadores?.nome || "Operador",
        caixa_numero: venda.caixas?.numero || 0,
        filial_nome: filialInfo ? `${filialInfo.codigo} - ${filialInfo.nome}` : "Filial",
        forma_pagamento: formas.join(", ") || "N/A"
      }
    })
    return NextResponse.json({ cupons })
  }

  // Itens vendidos
  const itensPorProduto: Record<string, any> = {}
  for (const venda of vendasFiltradas) {
    for (const item of venda.vendas_itens || []) {
      const produtoId = item.produto_id
      if (!itensPorProduto[produtoId]) {
        itensPorProduto[produtoId] = {
          produto_id: produtoId,
          produto_nome: item.produtos?.descricao || "Produto",
          quantidade: 0,
          valor_total: 0
        }
      }
      itensPorProduto[produtoId].quantidade += Number(item.quantidade) || 0
      itensPorProduto[produtoId].valor_total += Number(item.preco_total) || 0
    }
  }

  const itensOrdenados = Object.values(itensPorProduto).sort((a: any, b: any) => b.quantidade - a.quantidade)
  return NextResponse.json({ itens: itensOrdenados })
}
