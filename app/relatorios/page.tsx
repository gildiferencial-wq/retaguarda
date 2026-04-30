import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { TrendingUp, Package, DollarSign, AlertCircle, Clock, RefreshCw } from "lucide-react"

export default async function RelatoriosPage() {
  const supabase = await createClient()
  const adminClient = createAdminClient()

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
  
  // Buscar dados da empresa
  const { data: empresa } = await adminClient
    .from("empresas")
    .select("nome_fantasia, razao_social")
    .eq("id", usuario.empresa_id)
    .single()

  const relatorios = [
    {
      title: "Vendas por Período",
      description: "Análise detalhada das vendas",
      icon: TrendingUp,
      href: "/relatorios/vendas",
      color: "bg-blue-500",
    },
    {
      title: "Vendas por Produto",
      description: "Produtos mais vendidos",
      icon: Package,
      href: "/relatorios/produtos",
      color: "bg-green-500",
    },
    {
      title: "Movimentação de Caixa",
      description: "Aberturas, fechamentos e sangrias",
      icon: DollarSign,
      href: "/relatorios/caixa",
      color: "bg-purple-500",
    },
    {
      title: "Ocorrências",
      description: "Cancelamentos e diferenças",
      icon: AlertCircle,
      href: "/relatorios/ocorrencias",
      color: "bg-red-500",
    },
    {
      title: "Vendas por Operador",
      description: "Performance dos operadores",
      icon: Clock,
      href: "/relatorios/operadores",
      color: "bg-orange-500",
    },
    {
      title: "Trocas e Devoluções",
      description: "Relatório de trocas de produtos",
      icon: RefreshCw,
      href: "/relatorios/trocas",
      color: "bg-teal-500",
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Relatórios</h1>
            <p className="text-sm text-gray-600">{empresa?.nome_fantasia}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Selecione um Relatório</h2>
          <p className="text-gray-600">Análises e visualizações de dados do sistema</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {relatorios.map((relatorio) => {
            const Icon = relatorio.icon
            return (
              <Link key={relatorio.href} href={relatorio.href}>
                <Card className="transition-all hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div
                      className={`mb-3 inline-flex h-12 w-12 items-center justify-center rounded-lg ${relatorio.color}`}
                    >
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-lg">{relatorio.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600">{relatorio.description}</p>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      </main>
    </div>
  )
}
