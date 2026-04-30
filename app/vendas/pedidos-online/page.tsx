import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ShoppingBag, Clock, CheckCircle, XCircle, Package, QrCode, ExternalLink, ArrowLeft, Megaphone } from "lucide-react"
import { PedidosOnlineContent } from "./pedidos-online-content"
import Link from "next/link"

export default async function PedidosOnlinePage() {
  const supabase = await createClient()

  // Verificar autenticação
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  // Buscar empresa do usuário
  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!companyUser) redirect("/login")

  // Buscar filiais da empresa
  const { data: filiais } = await supabase
    .from("filiais")
    .select("id, codigo, nome")
    .eq("empresa_id", companyUser.empresa_id)
    .eq("ativa", true)
    .order("codigo")

  // Buscar pedidos online
  const { data: pedidos } = await supabase
    .from("pedidos_online")
    .select(`
      *,
      filiais(codigo, nome),
      pedidos_online_itens(
        id,
        quantidade,
        preco_unitario,
        subtotal,
        produtos(codigo, descricao)
      )
    `)
    .eq("empresa_id", companyUser.empresa_id)
    .order("created_at", { ascending: false })
    .limit(100)

  // Calcular estatísticas
  const pendentes = pedidos?.filter(p => p.status === "PENDENTE").length || 0
  const importados = pedidos?.filter(p => p.status === "IMPORTADO").length || 0
  const finalizados = pedidos?.filter(p => p.status === "FINALIZADO").length || 0
  const cancelados = pedidos?.filter(p => p.status === "CANCELADO").length || 0
  const totalVendas = pedidos?.filter(p => p.status !== "CANCELADO").reduce((acc, p) => acc + Number(p.valor_total), 0) || 0

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard?module=2&level=submenus&submenu=3">
            <Button variant="outline" size="icon" className="h-9 w-9 bg-transparent">
              <ArrowLeft className="h-5 w-5" />
              <span className="sr-only">Retornar</span>
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShoppingBag className="h-6 w-6" />
              Pedidos Online (Store Pop)
            </h1>
          <p className="text-muted-foreground">Gerencie os pedidos recebidos pelo app de vendas online</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href="/vendas/pedidos-online/enviar-notificacao">
            <Button className="bg-green-600 hover:bg-green-700 text-white">
              <Megaphone className="h-4 w-4 mr-2" />
              Enviar Notificacao
            </Button>
          </Link>
          <Link href="/vendas/pedidos-online/qrcode">
            <Button variant="outline">
              <QrCode className="h-4 w-4 mr-2" />
              QR Code / Link da Loja
            </Button>
          </Link>
        </div>
      </div>

      {/* Cards de estatísticas */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pendentes</p>
                <p className="text-2xl font-bold text-yellow-600">{pendentes}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Package className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Importados</p>
                <p className="text-2xl font-bold text-blue-600">{importados}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Finalizados</p>
                <p className="text-2xl font-bold text-green-600">{finalizados}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Cancelados</p>
                <p className="text-2xl font-bold text-red-600">{cancelados}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <ShoppingBag className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Vendas</p>
                <p className="text-xl font-bold text-primary">
                  {totalVendas.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabela de pedidos */}
      <PedidosOnlineContent 
        pedidosIniciais={pedidos || []} 
        filiais={filiais || []}
        empresaId={companyUser.empresa_id}
      />
    </div>
  )
}
