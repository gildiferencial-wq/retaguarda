import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft, CheckCircle, Clock, XCircle, Package, Download, Upload, ExternalLink } from "lucide-react"
import InventarioActions from "./inventario-actions"
import ExportarProdutosButton from "./exportar-produtos-button"
import ZerarEstoqueButton from "./zerar-estoque-button"

async function getInventarios() {
  const supabase = await createClient()

  const { data, error } = await supabase.from("inventarios").select("*").order("created_at", { ascending: false })

  if (error) {
    console.error("Erro ao buscar inventários:", error)
    return []
  }

  return data || []
}

async function getTotalProdutos() {
  const supabase = await createClient()
  const { count } = await supabase.from("produtos").select("*", { count: "exact", head: true })
  return count || 0
}

function getStatusBadge(status: string) {
  switch (status) {
    case "EM_ANDAMENTO":
      return (
        <Badge variant="outline" className="bg-blue-50 text-blue-700">
          <Clock className="w-3 h-3 mr-1" />
          Em Andamento
        </Badge>
      )
    case "AGUARDANDO_APROVACAO":
      return (
        <Badge variant="outline" className="bg-yellow-50 text-yellow-700">
          <Package className="w-3 h-3 mr-1" />
          Aguardando Aprovação
        </Badge>
      )
    case "APROVADO":
      return (
        <Badge variant="outline" className="bg-green-50 text-green-700">
          <CheckCircle className="w-3 h-3 mr-1" />
          Aprovado
        </Badge>
      )
    case "REJEITADO":
      return (
        <Badge variant="outline" className="bg-red-50 text-red-700">
          <XCircle className="w-3 h-3 mr-1" />
          Rejeitado
        </Badge>
      )
    default:
      return <Badge>{status}</Badge>
  }
}

export default async function InventarioPage() {
  const [inventarios, totalProdutos] = await Promise.all([getInventarios(), getTotalProdutos()])

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/dashboard?module=5&level=submenus">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Inventário</h1>
          <p className="text-muted-foreground">Gerencie os inventários enviados pelo aplicativo externo</p>
        </div>
        <InventarioActions />
      </div>

      {/* Card com Link do Aplicativo */}
      <Card className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white">
        <CardContent className="py-6">
          <div className="flex items-center justify-between">
            <div className="space-y-2">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <ExternalLink className="h-5 w-5" />
                Aplicativo de Balanço/Inventário
              </h3>
              <p className="text-purple-100">
                Acesse o aplicativo para realizar a contagem física dos produtos
              </p>
              <p className="text-sm text-purple-200 font-mono bg-white/10 px-3 py-1 rounded inline-block">
                /app-inventario/Balanco
              </p>
            </div>
            <Link href="/app-inventario/Balanco">
              <Button size="lg" className="bg-white text-purple-700 hover:bg-purple-50">
                <ExternalLink className="h-5 w-5 mr-2" />
                Abrir Aplicativo
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card className="border-2 border-dashed border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ExternalLink className="h-5 w-5 text-primary" />
            Integração com App de Inventário
          </CardTitle>
          <CardDescription>
            Exporte os produtos do Retaguarda para o aplicativo de inventário e importe os resultados finalizados
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-3 gap-4">
            {/* Zerar Estoque */}
            <ZerarEstoqueButton />
            
            {/* Exportar Produtos */}
            <Card className="bg-green-50 border-green-200">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-green-100 rounded-lg">
                    <Upload className="h-6 w-6 text-green-700" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <h3 className="font-semibold text-green-900">Exportar Produtos</h3>
                    <p className="text-sm text-green-700">
                      Envia {totalProdutos} produtos cadastrados para o aplicativo de inventário
                    </p>
                    <ExportarProdutosButton totalProdutos={totalProdutos} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Importar Inventário */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Download className="h-6 w-6 text-blue-700" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <h3 className="font-semibold text-blue-900">Importar Inventario</h3>
                    <p className="text-sm text-blue-700">Importe arquivo Excel com contagem para atualizar o estoque</p>
                    <Button asChild className="bg-blue-600 hover:bg-blue-700">
                      <Link href="/inventario/importar">
                        <Download className="h-4 w-4 mr-2" />
                        Importar Inventario
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-900">Como Funciona</CardTitle>
          <CardDescription>Sistema de integração com aplicativo de inventário</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-blue-800">
          <p>
            ✓ <strong>Exporte os produtos</strong> do Retaguarda para o aplicativo de inventário
          </p>
          <p>✓ O aplicativo externo realiza toda a contagem física (1ª contagem, 2ª contagem, divergências)</p>
          <p>✓ Ao finalizar, o app envia os dados para a tabela temporária do sistema</p>
          <p>✓ Você pode conferir e visualizar todas as contagens antes de aprovar</p>
          <p>✓ Antes de aplicar, o sistema faz backup automático do estoque atual</p>
          <p>✓ Após aprovar, o sistema atualiza o estoque com base no inventário</p>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        <h2 className="text-xl font-semibold">Inventários Recebidos</h2>

        {inventarios.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              Nenhum inventário recebido ainda
            </CardContent>
          </Card>
        ) : (
          inventarios.map((inv) => (
            <Card key={inv.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      {inv.codigo}
                      {getStatusBadge(inv.status)}
                    </CardTitle>
                    <CardDescription>{inv.descricao}</CardDescription>
                  </div>
                  <Link href={`/inventario/${inv.id}`}>
                    <Button>Ver Detalhes</Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Responsável:</span>
                    <p className="font-medium">{inv.responsavel_app || "N/A"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Data Início:</span>
                    <p className="font-medium">{new Date(inv.data_inicio).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Total Produtos:</span>
                    <p className="font-medium">{inv.total_produtos}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Total Itens:</span>
                    <p className="font-medium">{inv.total_itens}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
