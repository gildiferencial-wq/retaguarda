import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const empresaId = searchParams.get("empresaId")
  const dataInicio = searchParams.get("dataInicio")
  const dataFim = searchParams.get("dataFim")
  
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
    // Buscar vendas paginado para evitar limite de 1000 (igual ao relatorio de vendas)
    const allVendas: any[] = []
    const PAGE_SIZE = 500
    let page = 0
    let hasMore = true

    while (hasMore) {
      const from = page * PAGE_SIZE
      const to = from + PAGE_SIZE - 1

      let query = supabase
        .from("vendas")
        .select(`
          id, valor_total, valor_desconto, valor_subtotal,
          filial_id,
          filiais(id, codigo, nome),
          vendas_itens(id, produto_id, quantidade, preco_total, preco_final, cancelado),
          vendas_pagamentos(valor, troco, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(descricao))
        `)
        .eq("empresa_id", empresaId)
        .eq("status", "FINALIZADO")
        .gte("data_venda", `${dataInicio}T00:00:00`)
        .lte("data_venda", `${dataFim}T23:59:59`)
        .order("data_venda", { ascending: true })
        .range(from, to)

      const { data, error } = await query

      if (error) {
        console.error("[API] Erro ao buscar vendas pagina", page, ":", error.message)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }

      if (data && data.length > 0) {
        allVendas.push(...data)
        hasMore = data.length === PAGE_SIZE
        page++
      } else {
        hasMore = false
      }
    }

    // Buscar produtos para calcular custo (igual ao relatorio de vendas)
    const produtoIds = new Set<string>()
    for (const v of allVendas) {
      for (const item of v.vendas_itens || []) {
        if (item.produto_id && !item.cancelado) produtoIds.add(item.produto_id)
      }
    }

    const produtosMap: Record<string, any> = {}
    if (produtoIds.size > 0) {
      const ids = Array.from(produtoIds)
      for (let i = 0; i < ids.length; i += 200) {
        const batch = ids.slice(i, i + 200)
        const { data: prods } = await supabase
          .from("produtos")
          .select("id, preco_custo")
          .in("id", batch)
        for (const p of prods || []) {
          produtosMap[p.id] = p
        }
      }
    }
    
    return NextResponse.json({ vendas: allVendas, produtos: produtosMap })
  } catch (err: any) {
    console.error("[API] Fechamento Mensal EXCEPTION:", err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
