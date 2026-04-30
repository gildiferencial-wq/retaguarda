import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

export async function GET(request: Request) {
  const supabase = await createClient()
  const adminClient = createAdminClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  // Buscar empresa via company_users
  const { data: usuario } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!usuario) {
    return NextResponse.json({ error: "Usuário sem empresa" }, { status: 400 })
  }

  const url = new URL(request.url)
  const mesParam = url.searchParams.get("mes") // formato: "YYYY-MM"
  
  let dataInicioStr: string, dataFimStr: string
  
  if (mesParam) {
    const [ano, mes] = mesParam.split("-").map(Number)
    // Formato igual ao movimento-vendas: YYYY-MM-DDT00:00:00
    const ultimoDia = new Date(ano, mes, 0).getDate()
    dataInicioStr = `${ano}-${mes.toString().padStart(2, '0')}-01T00:00:00`
    dataFimStr = `${ano}-${mes.toString().padStart(2, '0')}-${ultimoDia}T23:59:59`
  } else {
    const hoje = new Date()
    const ano = hoje.getFullYear()
    const mes = hoje.getMonth() + 1
    const ultimoDia = new Date(ano, mes, 0).getDate()
    dataInicioStr = `${ano}-${mes.toString().padStart(2, '0')}-01T00:00:00`
    dataFimStr = `${ano}-${mes.toString().padStart(2, '0')}-${ultimoDia}T23:59:59`
  }

  console.log("[v0] vendas-mensal API - periodo:", dataInicioStr, "a", dataFimStr)
  console.log("[v0] vendas-mensal API - empresa_id:", usuario.empresa_id)

  // Usar adminClient para bypassar RLS (igual movimento-vendas)
  const { data: vendas, error } = await adminClient
    .from("vendas")
    .select("id, filial_id, valor_total, filiais(id, codigo, nome)")
    .eq("empresa_id", usuario.empresa_id)
    .eq("status", "FINALIZADO")
    .gte("data_venda", dataInicioStr)
    .lte("data_venda", dataFimStr)

  console.log("[v0] vendas-mensal API - vendas encontradas:", vendas?.length || 0)

  if (error) {
    console.log("[v0] vendas-mensal API - ERRO:", error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Agrupar por filial
  const porFilial: Record<string, { filial_id: string; filial_codigo: string; filial_nome: string; total: number; qtd_vendas: number }> = {}
  
  for (const v of vendas || []) {
    const fid = v.filial_id || "sem-filial"
    const filialData = v.filiais as any
    const fcodigo = filialData?.codigo || "000"
    const fnome = filialData?.nome || "Sem Filial"
    
    if (!porFilial[fid]) {
      porFilial[fid] = { 
        filial_id: fid, 
        filial_codigo: fcodigo,
        filial_nome: fnome, 
        total: 0, 
        qtd_vendas: 0 
      }
    }
    porFilial[fid].total += Number(v.valor_total) || 0
    porFilial[fid].qtd_vendas += 1
  }

  const resultado = Object.values(porFilial).sort((a, b) => {
    // Ordenar por código da filial
    return a.filial_codigo.localeCompare(b.filial_codigo)
  })

  return NextResponse.json({
    vendas: resultado,
    periodo: {
      inicio: dataInicioStr,
      fim: dataFimStr
    }
  })
}
