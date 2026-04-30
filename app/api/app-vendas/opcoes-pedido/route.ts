import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    // Criar cliente admin dentro da funcao para evitar erro no build
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
    const { searchParams } = new URL(request.url)
    const empresaId = searchParams.get("empresa_id")

    // Buscar condições de faturamento ativas
    const { data: condicoes, error: errCond } = await supabaseAdmin
      .from("condicoes_faturamento")
      .select("id, codigo, descricao, quantidade_parcelas, intervalo_dias, percentual_entrada, entrada")
      .eq("ativo", true)
      .order("codigo")

    if (errCond) {
      console.error("Erro ao buscar condicoes:", errCond)
      return NextResponse.json({ error: errCond.message }, { status: 500 })
    }

    // Buscar tabelas de preços flutuantes (filtrar por empresa se informado)
    let tabelasQuery = supabaseAdmin
      .from("tabelas_precos_flutuantes")
      .select("id, letra, descricao, percentual_acrescimo")
      .eq("ativo", true)
      .order("letra")

    if (empresaId) {
      tabelasQuery = tabelasQuery.eq("empresa_id", empresaId)
    }

    const { data: tabelas, error: errTab } = await tabelasQuery

    if (errTab) {
      console.error("Erro ao buscar tabelas:", errTab)
    }

    return NextResponse.json({
      condicoes: condicoes || [],
      tabelas: tabelas || []
    })

  } catch (error: any) {
    console.error("Erro na API opcoes-pedido:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
