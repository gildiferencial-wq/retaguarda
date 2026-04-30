import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function GET() {
  const supabase = await createClient()
  const adminClient = createAdminClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 })
  }

  const { data: usuario } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!usuario) {
    return NextResponse.json({ error: "Usuário sem empresa" }, { status: 400 })
  }

  const empresaId = usuario.empresa_id
  
  // Período: fevereiro 2026
  const dataInicio = "2026-02-01T00:00:00"
  const dataFim = "2026-02-28T23:59:59"

  // Buscar filiais da empresa
  const { data: filiais } = await adminClient
    .from("filiais")
    .select("id, codigo, nome")
    .eq("empresa_id", empresaId)
    .eq("ativa", true)

  const resultados: any[] = []

  for (const filial of filiais || []) {
    // MÉTODO 1: Query com adminClient filtrado por filial_id (igual movimento-vendas)
    const { data: vendasAdmin, count: countAdmin } = await adminClient
      .from("vendas")
      .select("id, valor_total, filial_id, status", { count: "exact" })
      .eq("empresa_id", empresaId)
      .eq("filial_id", filial.id)
      .eq("status", "FINALIZADO")
      .gte("data_venda", dataInicio)
      .lte("data_venda", dataFim)

    const totalAdmin = vendasAdmin?.reduce((sum, v) => sum + (Number(v.valor_total) || 0), 0) || 0

    // MÉTODO 2: Query com cliente normal (aplica RLS)
    const { data: vendasNormal, count: countNormal } = await supabase
      .from("vendas")
      .select("id, valor_total, filial_id, status", { count: "exact" })
      .eq("empresa_id", empresaId)
      .eq("filial_id", filial.id)
      .eq("status", "FINALIZADO")
      .gte("data_venda", dataInicio)
      .lte("data_venda", dataFim)

    const totalNormal = vendasNormal?.reduce((sum, v) => sum + (Number(v.valor_total) || 0), 0) || 0

    // MÉTODO 3: Buscar TODOS os status para ver se tem outros status
    const { data: vendasTodosStatus } = await adminClient
      .from("vendas")
      .select("id, valor_total, status")
      .eq("empresa_id", empresaId)
      .eq("filial_id", filial.id)
      .gte("data_venda", dataInicio)
      .lte("data_venda", dataFim)

    // Agrupar por status
    const porStatus: Record<string, { qtd: number, total: number }> = {}
    for (const v of vendasTodosStatus || []) {
      const st = v.status || "NULL"
      if (!porStatus[st]) porStatus[st] = { qtd: 0, total: 0 }
      porStatus[st].qtd++
      porStatus[st].total += Number(v.valor_total) || 0
    }

    resultados.push({
      filial: `${filial.codigo} - ${filial.nome}`,
      filial_id: filial.id,
      admin: {
        qtd: countAdmin,
        total: totalAdmin,
        totalFormatado: totalAdmin.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      },
      normal: {
        qtd: countNormal,
        total: totalNormal,
        totalFormatado: totalNormal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      },
      diferenca: {
        qtd: (countAdmin || 0) - (countNormal || 0),
        total: totalAdmin - totalNormal,
        totalFormatado: (totalAdmin - totalNormal).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      },
      porStatus
    })
  }

  // Total geral
  const totalGeralAdmin = resultados.reduce((sum, r) => sum + r.admin.total, 0)
  const totalGeralNormal = resultados.reduce((sum, r) => sum + r.normal.total, 0)

  return NextResponse.json({
    periodo: { inicio: dataInicio, fim: dataFim },
    empresa_id: empresaId,
    filiais: resultados,
    totais: {
      admin: totalGeralAdmin.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      normal: totalGeralNormal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }),
      diferenca: (totalGeralAdmin - totalGeralNormal).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
    }
  })
}
