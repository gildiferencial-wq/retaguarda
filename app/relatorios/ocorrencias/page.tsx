import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { AlertCircle, AlertTriangle, XCircle } from "lucide-react"

export default async function RelatorioOcorrenciasPage() {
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

  // Buscar ocorrências dos últimos 30 dias usando ADMIN CLIENT
  const dataInicio = new Date()
  dataInicio.setDate(dataInicio.getDate() - 30)

  const { data: ocorrencias } = await adminClient
    .from("ocorrencias")
    .select("*, operadores(nome, codigo), caixas(numero)")
    .eq("empresa_id", usuario.empresa_id)
    .gte("data_ocorrencia", dataInicio.toISOString())
    .order("data_ocorrencia", { ascending: false })

  // Agrupar por tipo
  const porTipo = ocorrencias?.reduce(
    (acc, oc) => {
      if (!acc[oc.tipo]) acc[oc.tipo] = 0
      acc[oc.tipo]++
      return acc
    },
    {} as Record<string, number>,
  )

  const totalValor = ocorrencias?.reduce((sum, oc) => sum + (Number(oc.valor_envolvido) || 0), 0) || 0

  const getTipoIcon = (tipo: string) => {
    if (tipo.includes("CANCELAMENTO")) return XCircle
    if (tipo.includes("DIFERENCA")) return AlertTriangle
    return AlertCircle
  }

  const getTipoColor = (tipo: string) => {
    if (tipo.includes("CANCELAMENTO")) return "text-red-600"
    if (tipo.includes("DIFERENCA")) return "text-yellow-600"
    return "text-orange-600"
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Relatório de Ocorrências</h1>
            <p className="text-sm text-gray-600">Últimos 30 dias</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/relatorios">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6 space-y-6">
        {/* Cards resumo */}
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total de Ocorrências</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-red-600" />
                <span className="text-2xl font-bold">{ocorrencias?.length || 0}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Valor Envolvido</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-red-600">R$ {totalValor.toFixed(2).replace(".", ",")}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Tipos Registrados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold">{Object.keys(porTipo || {}).length}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Ocorrências por tipo */}
        <Card>
          <CardHeader>
            <CardTitle>Ocorrências por Tipo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(porTipo || {}).map(([tipo, quantidade]) => {
                const Icon = getTipoIcon(tipo)
                return (
                  <div key={tipo} className="flex items-center justify-between rounded-lg border p-4">
                    <div className="flex items-center gap-3">
                      <Icon className={`h-5 w-5 ${getTipoColor(tipo)}`} />
                      <span className="font-medium">{tipo.replace("_", " ")}</span>
                    </div>
                    <Badge variant="outline">{String(quantidade)}</Badge>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Lista de ocorrências */}
        <Card>
          <CardHeader>
            <CardTitle>Histórico de Ocorrências</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Operador</TableHead>
                  <TableHead>Caixa</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ocorrencias?.map((ocorrencia) => {
                  const Icon = getTipoIcon(ocorrencia.tipo)
                  return (
                    <TableRow key={ocorrencia.id}>
                      <TableCell className="text-sm">
                        {new Date(ocorrencia.data_ocorrencia).toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Icon className={`h-4 w-4 ${getTipoColor(ocorrencia.tipo)}`} />
                          <Badge variant="outline" className="text-xs">
                            {ocorrencia.tipo.replace("_", " ")}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">{ocorrencia.descricao}</TableCell>
                      <TableCell>
                        {ocorrencia.operadores?.nome} ({ocorrencia.operadores?.codigo})
                      </TableCell>
                      <TableCell>{ocorrencia.caixas ? `Caixa ${ocorrencia.caixas.numero}` : "-"}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {ocorrencia.valor_envolvido
                          ? `R$ ${Number(ocorrencia.valor_envolvido).toFixed(2).replace(".", ",")}`
                          : "-"}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>

            {(!ocorrencias || ocorrencias.length === 0) && (
              <p className="py-8 text-center text-gray-500">Nenhuma ocorrência registrada</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
