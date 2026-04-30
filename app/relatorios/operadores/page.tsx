import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { User, TrendingUp, Receipt, ShoppingCart } from "lucide-react"

export default async function RelatorioOperadoresPage({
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

  // Datas padrão: últimos 30 dias
  const hoje = new Date()
  const trintaDiasAtras = new Date()
  trintaDiasAtras.setDate(hoje.getDate() - 30)
  
  const dataInicio = params.dataInicio || trintaDiasAtras.toISOString().split("T")[0]
  const dataFim = params.dataFim || hoje.toISOString().split("T")[0]

  // Buscar caixas da empresa
  const { data: caixasData } = await adminClient
    .from("caixas")
    .select("id")
    .eq("empresa_id", usuario.empresa_id)
  
  const caixaIds = caixasData?.map(c => c.id) || []

  // Buscar vendas usando ADMIN CLIENT
  const { data: vendas } = caixaIds.length > 0 
    ? await adminClient
        .from("vendas")
        .select("id, valor_total, operador_id, operadores(nome, codigo), vendas_itens(quantidade)")
        .in("caixa_id", caixaIds)
        .eq("status", "FINALIZADO")
        .gte("data_venda", `${dataInicio}T00:00:00`)
        .lte("data_venda", `${dataFim}T23:59:59`)
    : { data: [] }

  // Agrupar vendas por operador
  const vendasPorOperador: Record<string, {
    operador_id: string
    operador_nome: string
    operador_codigo: string
    total_vendas: number
    quantidade_cupons: number
    total_itens: number
    ticket_medio: number
    media_itens: number
  }> = {}

  for (const venda of vendas || []) {
    const opId = venda.operador_id || "sem_operador"
    const opNome = (venda.operadores as any)?.nome || "Sem Operador"
    const opCodigo = (venda.operadores as any)?.codigo || "000"
    
    if (!vendasPorOperador[opId]) {
      vendasPorOperador[opId] = {
        operador_id: opId,
        operador_nome: opNome,
        operador_codigo: opCodigo,
        total_vendas: 0,
        quantidade_cupons: 0,
        total_itens: 0,
        ticket_medio: 0,
        media_itens: 0
      }
    }
    
    vendasPorOperador[opId].total_vendas += Number(venda.valor_total || 0)
    vendasPorOperador[opId].quantidade_cupons += 1
    
    const itens = venda.vendas_itens as any[] || []
    for (const item of itens) {
      vendasPorOperador[opId].total_itens += Number(item.quantidade || 0)
    }
  }

  // Calcular médias e ordenar
  const operadores = Object.values(vendasPorOperador)
    .map(op => ({
      ...op,
      ticket_medio: op.quantidade_cupons > 0 ? op.total_vendas / op.quantidade_cupons : 0,
      media_itens: op.quantidade_cupons > 0 ? op.total_itens / op.quantidade_cupons : 0
    }))
    .sort((a, b) => b.total_vendas - a.total_vendas)

  // Totais gerais
  const totalGeral = operadores.reduce((sum, op) => sum + op.total_vendas, 0)
  const totalCupons = operadores.reduce((sum, op) => sum + op.quantidade_cupons, 0)
  const totalItens = operadores.reduce((sum, op) => sum + op.total_itens, 0)
  const ticketMedioGeral = totalCupons > 0 ? totalGeral / totalCupons : 0

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Vendas por Operador</h1>
            <p className="text-sm text-gray-600">Performance dos operadores</p>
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
                <User className="h-4 w-4 text-blue-600" />
                Total Operadores
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-blue-600">{operadores.length}</span>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-green-600" />
                Total Vendas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-green-600">
                R$ {totalGeral.toFixed(2).replace(".", ",")}
              </span>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <Receipt className="h-4 w-4 text-purple-600" />
                Total Cupons
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-purple-600">{totalCupons}</span>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600 flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-orange-600" />
                Ticket Médio
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-orange-600">
                R$ {ticketMedioGeral.toFixed(2).replace(".", ",")}
              </span>
            </CardContent>
          </Card>
        </div>

        {/* Ranking de Operadores */}
        <Card>
          <CardHeader>
            <CardTitle>Ranking de Operadores</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Posição</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Operador</TableHead>
                  <TableHead className="text-right">Total Vendas</TableHead>
                  <TableHead className="text-right">Cupons</TableHead>
                  <TableHead className="text-right">Itens</TableHead>
                  <TableHead className="text-right">Ticket Médio</TableHead>
                  <TableHead className="text-right">Média Itens/Cupom</TableHead>
                  <TableHead className="text-right">Participação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {operadores.map((operador, index) => (
                  <TableRow key={operador.operador_id}>
                    <TableCell>
                      <Badge variant={index < 3 ? "default" : "outline"}>#{index + 1}</Badge>
                    </TableCell>
                    <TableCell className="font-mono">{operador.operador_codigo}</TableCell>
                    <TableCell className="font-medium">{operador.operador_nome}</TableCell>
                    <TableCell className="text-right font-semibold text-green-600">
                      R$ {operador.total_vendas.toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell className="text-right">{operador.quantidade_cupons}</TableCell>
                    <TableCell className="text-right">{operador.total_itens.toFixed(0)}</TableCell>
                    <TableCell className="text-right">
                      R$ {operador.ticket_medio.toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell className="text-right">
                      {operador.media_itens.toFixed(1)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">
                        {totalGeral > 0 ? ((operador.total_vendas / totalGeral) * 100).toFixed(1) : 0}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {operadores.length === 0 && (
              <p className="py-8 text-center text-gray-500">Nenhuma venda encontrada no período</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
