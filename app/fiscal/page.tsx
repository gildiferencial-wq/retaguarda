import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { FileText, Download, Settings, AlertCircle } from "lucide-react"

export default async function FiscalPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  const { data: operador } = await supabase.from("operadores").select("*, empresas(*)").eq("id", user.id).single()

  if (!operador || operador.nivel_acesso === "OPERADOR") {
    redirect("/dashboard")
  }

  // Buscar estatísticas NFCe
  const hoje = new Date()
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)

  const { count: nfcesEmitidas } = await supabase
    .from("vendas")
    .select("*", { count: "exact", head: true })
    .eq("empresa_id", operador.empresa_id)
    .eq("nfce_status", "AUTORIZADA")
    .gte("data_venda", inicioMes.toISOString())

  const { count: nfcesPendentes } = await supabase
    .from("vendas")
    .select("*", { count: "exact", head: true })
    .eq("empresa_id", operador.empresa_id)
    .eq("nfce_status", "PENDENTE")

  const opcoes = [
    {
      title: "Emitir NFCe Pendentes",
      description: `${nfcesPendentes || 0} NFCe(s) aguardando emissão`,
      icon: FileText,
      href: "/fiscal/emitir",
      color: "bg-blue-500",
    },
    {
      title: "Consultar NFCe",
      description: "Visualizar e consultar notas emitidas",
      icon: Download,
      href: "/fiscal/consultar",
      color: "bg-green-500",
    },
    {
      title: "Exportar XML (Contabilidade)",
      description: "Gerar arquivos XML mensais para contador",
      icon: Download,
      href: "/fiscal/exportar-xml",
      color: "bg-teal-500",
    },
    {
      title: "Validar Produtos",
      description: "Verificar produtos com informações faltantes",
      icon: AlertCircle,
      href: "/fiscal/validar-produtos",
      color: "bg-yellow-500",
    },
    {
      title: "Configurações Fiscais",
      description: "Certificado digital e parâmetros",
      icon: Settings,
      href: "/cadastros/empresa",
      color: "bg-purple-500",
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Gestão Fiscal</h1>
            <p className="text-sm text-gray-600">{operador.empresas.nome_fantasia}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        {/* Alerta ambiente */}
        <div
          className={`mb-6 rounded-lg p-4 ${operador.empresas.ambiente_nfce === "HOMOLOGACAO" ? "bg-yellow-50 border border-yellow-200" : "bg-green-50 border border-green-200"}`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle
              className={`h-5 w-5 ${operador.empresas.ambiente_nfce === "HOMOLOGACAO" ? "text-yellow-600" : "text-green-600"}`}
            />
            <p
              className={`font-semibold ${operador.empresas.ambiente_nfce === "HOMOLOGACAO" ? "text-yellow-900" : "text-green-900"}`}
            >
              Ambiente: {operador.empresas.ambiente_nfce}
            </p>
          </div>
          <p
            className={`mt-1 text-sm ${operador.empresas.ambiente_nfce === "HOMOLOGACAO" ? "text-yellow-800" : "text-green-800"}`}
          >
            {operador.empresas.ambiente_nfce === "HOMOLOGACAO"
              ? "Você está em ambiente de testes. As notas emitidas não têm validade fiscal."
              : "Você está em ambiente de produção. As notas emitidas têm validade fiscal."}
          </p>
        </div>

        {/* Estatísticas */}
        <div className="mb-6 grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">NFCe Emitidas (Mês)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-green-600" />
                <span className="text-2xl font-bold">{nfcesEmitidas || 0}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Pendentes de Emissão</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-yellow-600" />
                <span className="text-2xl font-bold">{nfcesPendentes || 0}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Próximo Número</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold">{operador.empresas.numero_nfce_atual + 1}</span>
              </div>
              <p className="text-sm text-gray-500">Série {operador.empresas.serie_nfce}</p>
            </CardContent>
          </Card>
        </div>

        {/* Opções */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {opcoes.map((opcao) => {
            const Icon = opcao.icon
            return (
              <Link key={opcao.href} href={opcao.href}>
                <Card className="transition-all hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div className={`mb-3 inline-flex h-12 w-12 items-center justify-center rounded-lg ${opcao.color}`}>
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-lg">{opcao.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-gray-600">{opcao.description}</p>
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
