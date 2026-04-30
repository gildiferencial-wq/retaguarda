import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { DollarSign, ArrowDown, ArrowUp, Calculator } from "lucide-react"

export default async function RelatorioCaixaPage({
  searchParams,
}: {
  searchParams: Promise<{ dataInicio?: string; dataFim?: string }>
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

  // Datas padrão: últimos 7 dias
  const hoje = new Date()
  const seteDiasAtras = new Date()
  seteDiasAtras.setDate(hoje.getDate() - 7)
  
  const dataInicio = params.dataInicio || seteDiasAtras.toISOString().split("T")[0]
  const dataFim = params.dataFim || hoje.toISOString().split("T")[0]

  // Buscar movimentos de caixa usando ADMIN CLIENT
  const { data: movimentos } = await adminClient
    .from("movimentos_caixa")
    .select("*, caixas(numero, empresa_id), operadores(nome)")
    .gte("data_movimento", `${dataInicio}T00:00:00`)
    .lte("data_movimento", `${dataFim}T23:59:59`)
    .order("data_movimento", { ascending: false })

  // Filtrar apenas movimentos da empresa
  const movimentosEmpresa = movimentos?.filter(m => m.caixas?.empresa_id === usuario.empresa_id) || []

  // Buscar sangrias usando ADMIN CLIENT
  const { data: sangrias } = await adminClient
    .from("sangrias")
    .select("*, caixas(numero, empresa_id), operadores(nome)")
    .gte("data_sangria", `${dataInicio}T00:00:00`)
    .lte("data_sangria", `${dataFim}T23:59:59`)
    .order("data_sangria", { ascending: false })

  // Filtrar apenas sangrias da empresa
  const sangriasEmpresa = sangrias?.filter(s => s.caixas?.empresa_id === usuario.empresa_id) || []

  // Calcular totais
  const aberturas = movimentosEmpresa.filter(m => m.tipo === "ABERTURA")
  const fechamentos = movimentosEmpresa.filter(m => m.tipo === "FECHAMENTO")
  
  const totalAberturas = aberturas.reduce((sum, m) => sum + Number(m.valor_inicial || 0), 0)
  const totalVendas = movimentosEmpresa.reduce((sum, m) => sum + Number(m.valor_vendas || 0), 0)
  const totalSangrias = sangriasEmpresa.reduce((sum, s) => sum + Number(s.valor || 0), 0)
  const totalDiferencas = fechamentos.reduce((sum, m) => sum + Number(m.valor_diferenca || 0), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Movimentação de Caixa</h1>
            <p className="text-sm text-gray-600">Aberturas, fechamentos e sangrias</p>
          </div>
          <Button asChild variant="outline" className="bg-transparent">
            <Link href="/relatorios">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6 space-y-6">
        {/* Filtros */}
        <Card>
          <CardHeader>
            <CardTitle>Filtros</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="flex gap-4 items-end">
              <div>
                <label className="text-sm font-medium">Data Início</label>
                <input
                  type="date"
                  name="dataInicio"
                  defaultValue={dataInicio}
                  className="block w-full border rounded-md px-3 py-2 mt-1"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Data Fim</label>
                <input
                  type="date"
                  name="dataFim"
                  defaultValue={dataFim}
                  className="block w-full border rounded-md px-3 py-2 mt-1"
                />
              </div>
              <Button type="submit">Filtrar</Button>
            </form>
          </CardContent>
        </Card>

        {/* Cards resumo */}
        <div className="grid gap-6 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <ArrowUp className="h-4 w-4 text-green-600" />
                Total Aberturas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-green-600">
                R$ {totalAberturas.toFixed(2).replace(".", ",")}
              </span>
              <p className="text-xs text-gray-500 mt-1">{aberturas.length} abertura(s)</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-blue-600" />
                Total Vendas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-blue-600">
                R$ {totalVendas.toFixed(2).replace(".", ",")}
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <ArrowDown className="h-4 w-4 text-red-600" />
                Total Sangrias
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-red-600">
                R$ {totalSangrias.toFixed(2).replace(".", ",")}
              </span>
              <p className="text-xs text-gray-500 mt-1">{sangriasEmpresa.length} sangria(s)</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Calculator className="h-4 w-4 text-orange-600" />
                Total Diferenças
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className={`text-2xl font-bold ${totalDiferencas >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                R$ {Math.abs(totalDiferencas).toFixed(2).replace(".", ",")}
              </span>
              <p className="text-xs text-gray-500 mt-1">{fechamentos.length} fechamento(s)</p>
            </CardContent>
          </Card>
        </div>

        {/* Movimentos de Caixa */}
        <Card>
          <CardHeader>
            <CardTitle>Movimentos de Caixa</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Caixa</TableHead>
                  <TableHead>Operador</TableHead>
                  <TableHead className="text-right">Valor Inicial</TableHead>
                  <TableHead className="text-right">Vendas</TableHead>
                  <TableHead className="text-right">Diferença</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movimentosEmpresa.map((movimento) => (
                  <TableRow key={movimento.id}>
                    <TableCell className="text-sm">
                      {new Date(movimento.data_movimento).toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={movimento.tipo === "ABERTURA" ? "default" : "secondary"}>
                        {movimento.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell>Caixa {movimento.caixas?.numero}</TableCell>
                    <TableCell>{movimento.operadores?.nome || "-"}</TableCell>
                    <TableCell className="text-right">
                      R$ {Number(movimento.valor_inicial || 0).toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell className="text-right text-green-600">
                      R$ {Number(movimento.valor_vendas || 0).toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell className={`text-right ${Number(movimento.valor_diferenca || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      R$ {Number(movimento.valor_diferenca || 0).toFixed(2).replace(".", ",")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {movimentosEmpresa.length === 0 && (
              <p className="py-8 text-center text-gray-500">Nenhum movimento encontrado no período</p>
            )}
          </CardContent>
        </Card>

        {/* Sangrias */}
        <Card>
          <CardHeader>
            <CardTitle>Sangrias</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Caixa</TableHead>
                  <TableHead>Operador</TableHead>
                  <TableHead>Destino</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sangriasEmpresa.map((sangria) => (
                  <TableRow key={sangria.id}>
                    <TableCell className="text-sm">
                      {new Date(sangria.data_sangria).toLocaleString("pt-BR")}
                    </TableCell>
                    <TableCell>Caixa {sangria.caixas?.numero}</TableCell>
                    <TableCell>{sangria.operadores?.nome || "-"}</TableCell>
                    <TableCell>{sangria.destino || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate">{sangria.motivo || "-"}</TableCell>
                    <TableCell className="text-right font-semibold text-red-600">
                      R$ {Number(sangria.valor || 0).toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={sangria.estornado ? "destructive" : "outline"}>
                        {sangria.estornado ? "Estornado" : "OK"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {sangriasEmpresa.length === 0 && (
              <p className="py-8 text-center text-gray-500">Nenhuma sangria encontrada no período</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
