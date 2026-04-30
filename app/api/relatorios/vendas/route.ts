import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

export async function GET(req: Request) {
  const url = new URL(req.url)
  const empresaId = url.searchParams.get("empresa_id")
  const filialId = url.searchParams.get("filial_id") || "todas"
  const dataInicio = url.searchParams.get("data_inicio") || new Date().toISOString().split("T")[0]
  const dataFim = url.searchParams.get("data_fim") || new Date().toISOString().split("T")[0]
  const tipo = url.searchParams.get("tipo") || "pdv"

  if (!empresaId) return NextResponse.json({ error: "empresa_id obrigatorio" }, { status: 400 })

  // Usar createClient direto com service role para garantir acesso
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Configuracao Supabase ausente", debug: { url: !!supabaseUrl, key: !!supabaseKey } }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  try {
    // Buscar vendas paginado para evitar limite de 1000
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
          id, numero_cupom, data_venda, valor_total, valor_desconto, valor_subtotal,
          caixa_id, filial_id, operador_id,
          caixas(numero, filial_id),
          filiais(nome, codigo),
          operadores(nome),
          vendas_itens(id, produto_id, quantidade, preco_unitario, preco_total, preco_final, desconto, cancelado, descricao_produto, codigo_produto),
          vendas_pagamentos(valor, troco, forma_pagamento_id, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(descricao, tipo))
        `)
        .eq("empresa_id", empresaId)
        .eq("status", "FINALIZADO")
        .gte("data_venda", `${dataInicio}T00:00:00`)
        .lte("data_venda", `${dataFim}T23:59:59`)
        .order("data_venda", { ascending: true })

      if (filialId !== "todas") {
        query = query.eq("filial_id", filialId)
      }

      // Aplicar range por ultimo
      query = query.range(from, to)

      const { data, error } = await query

      if (error) {
        console.error("[v0] Relatorio ERRO pagina", page, ":", error.message, error.details, error.hint)
        return NextResponse.json({ error: error.message, details: error.details }, { status: 500 })
      }

      if (data && data.length > 0) {
        allVendas.push(...data)
        hasMore = data.length === PAGE_SIZE
        page++
      } else {
        hasMore = false
      }
    }

    // Buscar filiais
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("codigo")

    // Buscar produtos para custo (todos tipos exceto pdv)
    if (tipo !== "pdv") {
      const produtoIds = new Set<string>()
      for (const v of allVendas) {
        for (const item of v.vendas_itens || []) {
          if (item.produto_id && !item.cancelado) produtoIds.add(item.produto_id)
        }
      }

      if (produtoIds.size > 0) {
        const ids = Array.from(produtoIds)
        const produtosMap = new Map<string, any>()
        for (let i = 0; i < ids.length; i += 200) {
          const batch = ids.slice(i, i + 200)
          const { data: prods } = await supabase
            .from("produtos")
            .select("id, codigo, codigo_barras, descricao, preco_custo, preco_venda, subgrupo_id, subgrupos(descricao)")
            .in("id", batch)
          for (const p of prods || []) {
            produtosMap.set(p.id, p)
          }
        }
        return NextResponse.json({ vendas: allVendas, filiais, produtos: Object.fromEntries(produtosMap) })
      }
    }

    return NextResponse.json({ vendas: allVendas, filiais })
  } catch (err: any) {
    console.error("[v0] Relatorio EXCEPTION:", err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
