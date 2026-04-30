import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Package, Users, ShoppingCart, TrendingUp, Bell, Search, Plus } from "lucide-react"
import Link from "next/link"

export default function AppVendasPage() {
  redirect("/app-vendas/login")
}

async function AppVendasContent() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  // Buscar representante do usuário logado
  const { data: representante } = await supabase.from("representantes").select("*").eq("email", user.email).single()

  if (!representante) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="p-8 max-w-md text-center">
          <h1 className="text-2xl font-bold mb-4">Acesso Negado</h1>
          <p className="text-muted-foreground mb-6">
            Você não está cadastrado como representante. Entre em contato com o administrador do sistema.
          </p>
          <Button asChild>
            <Link href="/">Voltar ao Sistema</Link>
          </Button>
        </Card>
      </div>
    )
  }

  // Buscar estatísticas do representante
  const { data: clientes } = await supabase
    .from("clientes_representantes")
    .select("*, clientes(*)")
    .eq("representante_id", representante.id)
    .eq("ativo", true)

  const { data: pedidos } = await supabase
    .from("pedidos_representantes")
    .select("*")
    .eq("representante_id", representante.id)
    .order("created_at", { ascending: false })
    .limit(5)

  const { data: notificacoes } = await supabase
    .from("notificacoes_representantes")
    .select("*")
    .eq("representante_id", representante.id)
    .eq("lida", false)
    .order("created_at", { ascending: false })
    .limit(5)

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
                <ShoppingCart className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">App de Vendas</h1>
                <p className="text-sm text-muted-foreground">{representante.nome}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                {notificacoes && notificacoes.length > 0 && (
                  <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center">
                    {notificacoes.length}
                  </span>
                )}
              </Button>
              <Button asChild variant="ghost">
                <Link href="/">Sistema Completo</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo Principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Cards de Estatísticas */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
          <Card className="p-6 bg-gradient-to-br from-blue-500 to-blue-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100">Meus Clientes</p>
                <p className="text-3xl font-bold mt-2">{clientes?.length || 0}</p>
              </div>
              <Users className="h-12 w-12 text-blue-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-green-500 to-green-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100">Pedidos Este Mês</p>
                <p className="text-3xl font-bold mt-2">{pedidos?.length || 0}</p>
              </div>
              <ShoppingCart className="h-12 w-12 text-green-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-purple-500 to-purple-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100">Combos Ativos</p>
                <p className="text-3xl font-bold mt-2">12</p>
              </div>
              <Package className="h-12 w-12 text-purple-200" />
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-orange-500 to-orange-600 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-100">Minha Comissão</p>
                <p className="text-3xl font-bold mt-2">{representante.comissao_percentual}%</p>
              </div>
              <TrendingUp className="h-12 w-12 text-orange-200" />
            </div>
          </Card>
        </div>

        {/* Ações Rápidas */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-8">
          <Link href="/app-vendas/novo-pedido">
            <Card className="p-6 hover:shadow-lg transition-all cursor-pointer border-2 border-transparent hover:border-blue-500">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                  <Plus className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="font-semibold">Novo Pedido</h3>
                  <p className="text-sm text-muted-foreground">Criar pedido de venda</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/app-vendas/clientes">
            <Card className="p-6 hover:shadow-lg transition-all cursor-pointer border-2 border-transparent hover:border-green-500">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-green-100 dark:bg-green-900 flex items-center justify-center">
                  <Users className="h-6 w-6 text-green-600 dark:text-green-400" />
                </div>
                <div>
                  <h3 className="font-semibold">Meus Clientes</h3>
                  <p className="text-sm text-muted-foreground">Gerenciar carteira</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/app-vendas/estoque">
            <Card className="p-6 hover:shadow-lg transition-all cursor-pointer border-2 border-transparent hover:border-purple-500">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-purple-100 dark:bg-purple-900 flex items-center justify-center">
                  <Search className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                </div>
                <div>
                  <h3 className="font-semibold">Consultar Estoque</h3>
                  <p className="text-sm text-muted-foreground">Disponibilidade em tempo real</p>
                </div>
              </div>
            </Card>
          </Link>
        </div>

        {/* Seção de Notificações */}
        {notificacoes && notificacoes.length > 0 && (
          <Card className="p-6 mb-8">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notificações Recentes
            </h2>
            <div className="space-y-3">
              {notificacoes.map((notif) => (
                <div
                  key={notif.id}
                  className="p-4 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800"
                >
                  <h3 className="font-semibold text-sm">{notif.titulo}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{notif.mensagem}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Últimos Pedidos */}
        <Card className="p-6">
          <h2 className="text-xl font-bold mb-4">Últimos Pedidos</h2>
          {pedidos && pedidos.length > 0 ? (
            <div className="space-y-3">
              {pedidos.map((pedido) => (
                <div key={pedido.id} className="flex items-center justify-between p-4 rounded-lg border">
                  <div>
                    <p className="font-semibold">Pedido #{pedido.codigo}</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(pedido.data_pedido).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold">
                      {pedido.valor_liquido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </p>
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${
                        pedido.status === "APROVADO"
                          ? "bg-green-100 text-green-800"
                          : pedido.status === "AGUARDANDO"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-red-100 text-red-800"
                      }`}
                    >
                      {pedido.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">Nenhum pedido realizado ainda</p>
          )}
        </Card>
      </div>
    </div>
  )
}
