import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import Link from "next/link"
import { ArrowLeft, CheckCircle, AlertTriangle } from "lucide-react"
import { AprovarInventarioButton } from "@/components/inventario/aprovar-inventario-button"

async function getInventario(id: string) {
  const supabase = await createClient()

  const { data, error } = await supabase.from("inventarios").select("*").eq("id", id).single()

  if (error) {
    console.error("Erro ao buscar inventário:", error)
    return null
  }

  return data
}

async function getItensInventario(id: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("inventarios_itens")
    .select("*, produtos(codigo, descricao)")
    .eq("inventario_id", id)

  if (error) {
    console.error("Erro ao buscar itens:", error)
    return []
  }

  return data || []
}

export default async function InventarioDetalhesPage({ params }: { params: { id: string } }) {
  const inventario = await getInventario(params.id)
  const itens = await getItensInventario(params.id)

  if (!inventario) {
    return <div className="p-6">Inventário não encontrado</div>
  }

  const totalDivergencias = itens.filter((item) => Math.abs(item.divergencia || 0) > 0.001).length

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/inventario">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{inventario.codigo}</h1>
          <p className="text-muted-foreground">{inventario.descricao}</p>
        </div>

        {inventario.status === "AGUARDANDO_APROVACAO" && <AprovarInventarioButton inventarioId={inventario.id} />}
      </div>

      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Status</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="outline" className="text-base">
              {inventario.status.replace("_", " ")}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Produtos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{inventario.total_produtos}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Itens Contados</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{inventario.total_itens}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Divergências</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-orange-600">{totalDivergencias}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Itens do Inventário</CardTitle>
          <CardDescription>Conferência intermediária antes da aplicação</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">Qtd Sistema</TableHead>
                <TableHead className="text-right">Qtd Contada</TableHead>
                <TableHead className="text-right">Divergência</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itens.map((item) => {
                const temDivergencia = Math.abs(item.divergencia || 0) > 0.001
                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono">{item.codigo_produto}</TableCell>
                    <TableCell>{item.produtos?.descricao}</TableCell>
                    <TableCell className="text-right">{item.quantidade_sistema?.toFixed(3)}</TableCell>
                    <TableCell className="text-right font-semibold">{item.quantidade_contada.toFixed(3)}</TableCell>
                    <TableCell
                      className={`text-right font-semibold ${temDivergencia ? "text-orange-600" : "text-green-600"}`}
                    >
                      {item.divergencia?.toFixed(3)}
                    </TableCell>
                    <TableCell>
                      {temDivergencia ? (
                        <Badge variant="outline" className="bg-orange-50 text-orange-700">
                          <AlertTriangle className="w-3 h-3 mr-1" />
                          Divergente
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="bg-green-50 text-green-700">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Correto
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
