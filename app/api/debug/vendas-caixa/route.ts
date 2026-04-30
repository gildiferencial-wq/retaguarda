import { createAdminClient } from "@/lib/supabase/admin"
import { NextResponse } from "next/server"

// GET /api/debug/vendas-caixa?caixa_id=xxx
// Endpoint de debug para verificar vendas de um caixa
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const caixaId = searchParams.get("caixa_id")

  if (!caixaId) {
    return NextResponse.json({ error: "caixa_id obrigatório" }, { status: 400 })
  }

  try {
    const supabase = createAdminClient()

    // Busca simples pelo caixa_id
    const { data: vendas, error } = await supabase
      .from("vendas")
      .select("id, numero_cupom, valor_total, status, caixa_id, data_venda")
      .eq("caixa_id", caixaId)
      .order("data_venda", { ascending: false })

    if (error) {
      return NextResponse.json({ 
        error: error.message, 
        caixaId,
        debug: "Erro na query Supabase"
      }, { status: 500 })
    }

    return NextResponse.json({
      caixaId,
      totalVendas: vendas?.length || 0,
      valorTotal: vendas?.reduce((sum, v) => sum + Number(v.valor_total), 0) || 0,
      vendas: vendas || []
    })
  } catch (err: any) {
    return NextResponse.json({ 
      error: err.message,
      caixaId,
      debug: "Erro no servidor"
    }, { status: 500 })
  }
}
