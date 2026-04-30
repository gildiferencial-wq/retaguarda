import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Package, TrendingUp } from "lucide-react"

export default async function RelatorioProdutosPage() {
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

  // Buscar vendas dos últimos 30 dias diretamente pela empresa_id
  const dataInicio = new Date()
  dataInicio.setDate(dataInicio.getDate() - 30)

  // Buscar vendas usando empresa_id (tabela vendas TEM empresa_id)
  const { data: vendas } = await adminClient
    .from("vendas")
    .select("id, vendas_itens(produto_id, codigo_produto, descricao_produto, quantidade, preco_final, cancelado)")
    .eq("empresa_id", usuario.empresa_id)
    .eq("status", "FINALIZADO")
    .gte("data_venda", dataInicio.toISOString())
  
  // Extrair itens vendidos das vendas
  const itensVendidos = vendas?.flatMap(v => 
    (v.vendas_itens || []).filter((item: any) => !item.cancelado)
  ) || []

  // Agrupar por produto
  const produtosAgrupados = itensVendidos?.reduce(
    (acc, item) => {
      const key = item.produto_id
      if (!acc[key]) {
        acc[key] = {
          produto_id: item.produto_id,
          codigo: item.codigo_produto,
          descricao: item.descricao_produto,
          quantidade: 0,
          valor_total: 0,
          vendas: 0,
        }
      }
      acc[key].quantidade += Number(item.quantidade)
      acc[key].valor_total += Number(item.preco_final)
      acc[key].vendas += 1
      return acc
    },
    {} as Record<
      string,
      { produto_id: string; codigo: string; descricao: string; quantidade: number; valor_total: number; vendas: number }
    >,
  )

  const produtos = Object.values(produtosAgrupados || {}).sort((a, b) => b.valor_total - a.valor_total)

  const totalVendido = produtos.reduce((sum, p) => sum + p.valor_total, 0)
  const totalQuantidade = produtos.reduce((sum, p) => sum + p.quantidade, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Vendas por Produto</h1>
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
              <CardTitle className="text-sm font-medium text-gray-600">Produtos Vendidos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-blue-600" />
                <span className="text-2xl font-bold">{produtos.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Quantidade Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                <span className="text-2xl font-bold">{totalQuantidade.toFixed(0)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Valor Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-green-600">
                  R$ {totalVendido.toFixed(2).replace(".", ",")}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Top 10 produtos */}
        <Card>
          <CardHeader>
            <CardTitle>Top 10 Produtos Mais Vendidos</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Posição</TableHead>
                  <TableHead>Código</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Quantidade</TableHead>
                  <TableHead className="text-right">Valor Total</TableHead>
                  <TableHead className="text-right">Vendas</TableHead>
                  <TableHead className="text-right">Ticket Médio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {produtos.slice(0, 10).map((produto, index) => (
                  <TableRow key={produto.produto_id}>
                    <TableCell>
                      <Badge variant={index < 3 ? "default" : "outline"}>#{index + 1}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">{produto.codigo}</TableCell>
                    <TableCell>{produto.descricao}</TableCell>
                    <TableCell className="text-right font-semibold">{produto.quantidade.toFixed(3)}</TableCell>
                    <TableCell className="text-right font-semibold text-green-600">
                      R$ {produto.valor_total.toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell className="text-right">{produto.vendas}</TableCell>
                    <TableCell className="text-right">
                      R$ {(produto.valor_total / produto.vendas).toFixed(2).replace(".", ",")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Todos os produtos */}
        <Card>
          <CardHeader>
            <CardTitle>Todos os Produtos Vendidos</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Quantidade</TableHead>
                  <TableHead className="text-right">Valor Total</TableHead>
                  <TableHead className="text-right">Participação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {produtos.map((produto) => (
                  <TableRow key={produto.produto_id}>
                    <TableCell className="font-medium">{produto.codigo}</TableCell>
                    <TableCell>{produto.descricao}</TableCell>
                    <TableCell className="text-right">{produto.quantidade.toFixed(3)}</TableCell>
                    <TableCell className="text-right font-semibold">
                      R$ {produto.valor_total.toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{((produto.valor_total / totalVendido) * 100).toFixed(1)}%</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {produtos.length === 0 && (
              <p className="py-8 text-center text-gray-500">Nenhum produto vendido no período</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
