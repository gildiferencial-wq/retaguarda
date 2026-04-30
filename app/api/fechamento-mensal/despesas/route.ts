import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const empresaId = searchParams.get("empresaId")
  const dataInicio = searchParams.get("dataInicio")
  const dataFim = searchParams.get("dataFim")
  const filialId = searchParams.get("filialId") // Opcional: filtra por filial específica
  
  if (!empresaId || !dataInicio || !dataFim) {
    return NextResponse.json({ error: "Parametros obrigatorios faltando" }, { status: 400 })
  }
  
  // Usar service role para garantir acesso (igual ao relatorio de vendas)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Configuracao Supabase ausente" }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  
  try {
    console.log("[API Despesas] Iniciando - empresaId:", empresaId, "dataInicio:", dataInicio, "dataFim:", dataFim, "filialId:", filialId)
    
    // Determinar quais filiais buscar
    let filiaisIds: string[] = []
    
    if (filialId) {
      // Filial específica selecionada
      filiaisIds = [filialId]
      console.log("[API Despesas] Usando filial específica:", filialId)
    } else {
      // Buscar todas as filiais da empresa
      const { data: filiais, error: errFiliais } = await supabase
        .from("filiais")
        .select("id")
        .eq("empresa_id", empresaId)
      
      if (errFiliais) {
        console.error("[API Despesas] Erro ao buscar filiais:", errFiliais.message)
        return NextResponse.json({ error: errFiliais.message }, { status: 500 })
      }
      
      filiaisIds = (filiais || []).map(f => f.id)
      console.log("[API Despesas] Filiais encontradas:", filiaisIds.length)
    }
    
    if (filiaisIds.length === 0) {
      return NextResponse.json({ despesas: [], totalGeral: 0, totalCategorias: 0, totalLancamentos: 0 })
    }
    
    // 2. Buscar tipos de despesa da tabela "despesas" (não "tipos_despesa" que está vazia)
    // A tabela "despesas" tem id e descricao (não nome)
    // Incluir campos de classificação contábil para filtrar
    const { data: tiposDespesa } = await supabase
      .from("despesas")
      .select("id, descricao, ativo_circulante, apuracao_haveres")
    
    // Criar mapa para lookup rápido de tipos de despesa
    const tiposDespesaMap: Record<string, string> = {}
    // Criar set de IDs de despesas a serem excluídas (Ativo Circulante e Apuração de Haveres)
    const despesasExcluidas = new Set<string>()
    
    for (const tipo of (tiposDespesa || [])) {
      tiposDespesaMap[tipo.id] = tipo.descricao
      // Excluir despesas com classificação Ativo Circulante ou Apuração de Haveres
      if (tipo.ativo_circulante === true || tipo.apuracao_haveres === true) {
        despesasExcluidas.add(tipo.id)
      }
    }
    console.log("[API Despesas] Tipos de despesa carregados:", Object.keys(tiposDespesaMap).length, "| Excluídas (Ativo Circulante/Apuração Haveres):", despesasExcluidas.size)
    
    // 3. Buscar lançamentos de contas_pagar PAGOS no período
    // SEM join de tipos_despesa (pois não há FK configurada)
    const { data: lancamentosPagos, error: errPagos } = await supabase
      .from("contas_pagar")
      .select(`
        id,
        valor_pago,
        valor_documento,
        data_pagamento,
        data_vencimento,
        documento,
        fornecedor_nome,
        observacao,
        categoria_despesa,
        tipo_despesa_id,
        situacao
      `)
      .in("filial_id", filiaisIds)
      .eq("ativo", true)
      .in("situacao", ["LIQUIDADO", "PAGO", "QUITADO"])
      .gte("data_pagamento", dataInicio)
      .lte("data_pagamento", dataFim)
      .order("data_pagamento", { ascending: true })
    
    if (errPagos) {
      console.error("[API Despesas] Erro ao buscar despesas pagas:", errPagos)
      return NextResponse.json({ error: errPagos.message }, { status: 500 })
    }
    
    console.log("[API Despesas] Despesas pagas encontradas:", lancamentosPagos?.length || 0)
    
    // 4. Buscar despesas com VENCIMENTO no período (para incluir pendentes)
    const { data: lancamentosVencimento, error: errVenc } = await supabase
      .from("contas_pagar")
      .select(`
        id,
        valor_pago,
        valor_documento,
        data_pagamento,
        data_vencimento,
        documento,
        fornecedor_nome,
        observacao,
        categoria_despesa,
        tipo_despesa_id,
        situacao
      `)
      .in("filial_id", filiaisIds)
      .eq("ativo", true)
      .gte("data_vencimento", dataInicio)
      .lte("data_vencimento", dataFim)
      .order("data_vencimento", { ascending: true })
    
    if (errVenc) {
      console.error("[API Despesas] Erro ao buscar despesas por vencimento:", errVenc)
      return NextResponse.json({ error: errVenc.message }, { status: 500 })
    }
    
    // Mesclar e remover duplicados (priorizar versão paga se existir ambos)
    const idsProcessados = new Set<string>()
    const lancamentos: any[] = []
    
    // Primeiro adiciona os pagos
    for (const l of (lancamentosPagos || [])) {
      if (!idsProcessados.has(l.id.toString())) {
        idsProcessados.add(l.id.toString())
        lancamentos.push(l)
      }
    }
    
    // Depois adiciona os pendentes que não foram pagos
    for (const l of (lancamentosVencimento || [])) {
      if (!idsProcessados.has(l.id.toString())) {
        idsProcessados.add(l.id.toString())
        lancamentos.push(l)
      }
    }
    
    console.log("[API Despesas] Despesas pagas:", lancamentosPagos?.length || 0, "| Por vencimento:", lancamentosVencimento?.length || 0, "| Total (sem duplicados):", lancamentos.length)
    
    // Filtrar lançamentos excluindo os que pertencem a despesas com classificação Ativo Circulante ou Apuração de Haveres
    const lancamentosValidos = lancamentos.filter((l: any) => {
      const tipoDespesaId = l.tipo_despesa_id || l.categoria_despesa
      // Se o tipo de despesa está na lista de excluídos, não incluir
      if (tipoDespesaId && despesasExcluidas.has(tipoDespesaId)) {
        return false
      }
      return true
    })
    
    console.log("[API Despesas] Após filtro de classificação contábil:", lancamentosValidos.length, "| Excluídos:", lancamentos.length - lancamentosValidos.length)
    
    // Calcular estatísticas usando o mapa de tipos_despesa
    const comTipoDespesa = lancamentosValidos.filter((l: any) => l.tipo_despesa_id && tiposDespesaMap[l.tipo_despesa_id]).length
    const comCategoria = lancamentosValidos.filter((l: any) => !tiposDespesaMap[l.tipo_despesa_id] && l.categoria_despesa).length
    const semCategoria = lancamentosValidos.filter((l: any) => !tiposDespesaMap[l.tipo_despesa_id] && !l.categoria_despesa).length
    console.log("[API Despesas] Com tipo_despesa:", comTipoDespesa, "| Com categoria_despesa:", comCategoria, "| Sem categoria:", semCategoria)
    
    // Agrupar por tipo de despesa (categoria)
    // Usar o mapa tiposDespesaMap para buscar o nome do tipo de despesa
    const despesasPorCategoria: { [key: string]: { total: number; lancamentos: any[] } } = {}
    
    lancamentosValidos.forEach((l: any) => {
      // Prioridade: 1) tipo_despesa_id, 2) categoria_despesa (que também é um UUID), 3) "Outras Despesas"
      // Ambos os campos armazenam o UUID do tipo de despesa, então usar o mapa para buscar o nome
      let categoria = "Outras Despesas"
      
      if (l.tipo_despesa_id && tiposDespesaMap[l.tipo_despesa_id]) {
        categoria = tiposDespesaMap[l.tipo_despesa_id]
      } else if (l.categoria_despesa && tiposDespesaMap[l.categoria_despesa]) {
        // categoria_despesa também contém UUID, buscar nome no mapa
        categoria = tiposDespesaMap[l.categoria_despesa]
      }
      
      if (!despesasPorCategoria[categoria]) {
        despesasPorCategoria[categoria] = {
          total: 0,
          lancamentos: []
        }
      }
      
      const valor = parseFloat(l.valor_pago) || parseFloat(l.valor_documento) || 0
      despesasPorCategoria[categoria].total += valor
      despesasPorCategoria[categoria].lancamentos.push({
        id: l.id,
        descricao: l.fornecedor_nome || l.documento || "Sem descrição",
        valor: valor,
        data_pagamento: l.data_pagamento,
        fornecedor: l.fornecedor_nome,
        documento: l.documento,
        observacao: l.observacao
      })
    })
    
    // Converter para array e ordenar por valor (maior para menor) para facilitar visualização
    const despesasAgrupadas = Object.entries(despesasPorCategoria)
      .map(([categoria, dados]) => ({
        categoria,
        total: dados.total,
        lancamentos: dados.lancamentos
      }))
      .sort((a, b) => b.total - a.total)
    
    // Calcular total geral
    const totalGeral = despesasAgrupadas.reduce((acc, d) => acc + d.total, 0)
    
    return NextResponse.json({ 
      despesas: despesasAgrupadas,
      totalGeral,
      totalCategorias: despesasAgrupadas.length,
      totalLancamentos: lancamentosValidos.length
    })
  } catch (err: any) {
    console.error("[API] Fechamento Mensal Despesas EXCEPTION:", err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
