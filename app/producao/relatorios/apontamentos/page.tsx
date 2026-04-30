import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { RelatorioApontamentosInterface } from "@/components/producao/relatorio-apontamentos"

export default async function RelatorioApontamentosPage({
  searchParams,
}: {
  searchParams: Promise<{ dataInicio?: string; dataFim?: string; etapaId?: string }>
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

  // Datas padrão: últimos 30 dias
  const hoje = new Date()
  const trintaDiasAtras = new Date()
  trintaDiasAtras.setDate(hoje.getDate() - 30)
  
  const dataInicio = params.dataInicio || trintaDiasAtras.toISOString().split("T")[0]
  const dataFim = params.dataFim || hoje.toISOString().split("T")[0]
  const etapaIdFiltro = params.etapaId || ""

  // Buscar etapas disponíveis (etapas que foram executadas no período)
  const { data: etapasExecutadas } = await adminClient
    .from("ordens_producao_etapas")
    .select(`
      etapa_id,
      etapa_nome,
      ordens_producao!inner(empresa_id)
    `)
    .eq("ordens_producao.empresa_id", usuario.empresa_id)
    .eq("status", "CONCLUIDA")
    .gte("fim", `${dataInicio}T00:00:00`)
    .lte("fim", `${dataFim}T23:59:59`)

  // Remover duplicatas de etapas
  const etapasUnicas = etapasExecutadas?.reduce((acc: any[], etapa) => {
    if (!acc.find(e => e.etapa_id === etapa.etapa_id)) {
      acc.push({ etapa_id: etapa.etapa_id, etapa_nome: etapa.etapa_nome })
    }
    return acc
  }, []) || []

  // Buscar apontamentos (etapas concluídas) no período
  let query = adminClient
    .from("ordens_producao_etapas")
    .select(`
      id,
      etapa_id,
      etapa_nome,
      ordem_etapa,
      status,
      inicio,
      fim,
      tempo_real_minutos,
      quantidade_entrada,
      quantidade_saida,
      quantidade_perda,
      tipo_execucao,
      ordens_producao!inner(
        id,
        numero,
        empresa_id,
        status,
        quantidade,
        produtos(id, descricao, codigo)
      )
    `)
    .eq("ordens_producao.empresa_id", usuario.empresa_id)
    .eq("status", "CONCLUIDA")
    .gte("fim", `${dataInicio}T00:00:00`)
    .lte("fim", `${dataFim}T23:59:59`)
    .order("fim", { ascending: false })

  // Filtrar por etapa se especificada
  if (etapaIdFiltro && etapaIdFiltro !== "todas") {
    query = query.eq("etapa_id", etapaIdFiltro)
  }

  const { data: apontamentos } = await query

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Relatório Analítico de Apontamentos</h1>
            <p className="text-sm text-muted-foreground">Apontamentos de produção por período e etapa</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/producao">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <RelatorioApontamentosInterface 
          apontamentos={(apontamentos || []) as any} 
          dataInicio={dataInicio} 
          dataFim={dataFim}
          etapas={etapasUnicas}
          etapaSelecionada={etapaIdFiltro}
        />
      </main>
    </div>
  )
}
