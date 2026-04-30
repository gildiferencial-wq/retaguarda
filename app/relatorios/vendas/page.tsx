import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { RelatorioVendasInterface } from "@/components/relatorios/relatorio-vendas"

export default async function RelatorioVendasPage({
  searchParams,
}: {
  searchParams: Promise<{ dataInicio?: string; dataFim?: string; filialId?: string }>
}) {
  const supabase = await createClient()
  const adminClient = createAdminClient()
  const params = await searchParams

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  // Buscar empresa via company_users
  const { data: usuario } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!usuario) {
    redirect("/dashboard")
  }

  // Datas padrão: hoje
  const hoje = new Date()
  const dataInicio = params.dataInicio || hoje.toISOString().split("T")[0]
  const dataFim = params.dataFim || hoje.toISOString().split("T")[0]
  const filialId = params.filialId || ""

  // Buscar filiais da empresa para o filtro
  const { data: filiais } = await adminClient
    .from("filiais")
    .select("id, nome, codigo")
    .eq("empresa_id", usuario.empresa_id)
    .eq("ativa", true)
    .order("codigo")

  // Buscar vendas diretamente pela empresa_id (tabela vendas TEM empresa_id)
  // Inclui filial e caixa para permitir filtros detalhados
  let query = adminClient
    .from("vendas")
    .select(
      "*, operadores(nome), filiais(nome, codigo), caixas(numero, filial_id), vendas_itens(quantidade, preco_final, preco_total), vendas_pagamentos(*, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(descricao))",
    )
    .eq("empresa_id", usuario.empresa_id)
    .eq("status", "FINALIZADO")
    .gte("data_venda", `${dataInicio}T00:00:00`)
    .lte("data_venda", `${dataFim}T23:59:59`)
    .order("data_venda", { ascending: false })

  // Filtrar por filial se especificada (IMPORTANTE: usa filial_id da venda)
  if (filialId && filialId !== "todas") {
    query = query.eq("filial_id", filialId)
  }

  const { data: vendas } = await query

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Relatório de Vendas</h1>
            <p className="text-sm text-gray-600">Análise detalhada das vendas por período</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/relatorios">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <RelatorioVendasInterface 
          vendas={vendas || []} 
          dataInicio={dataInicio} 
          dataFim={dataFim}
          filiais={filiais || []}
          filialSelecionada={filialId}
        />
      </main>
    </div>
  )
}
