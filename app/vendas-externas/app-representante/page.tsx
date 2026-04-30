import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Package, Users, ShoppingCart, Bell, TrendingUp, ArrowLeft, MessageSquare } from "lucide-react"
import { WhatsAppButton } from "./whatsapp-button"
import { AbrirAppButton } from "./abrir-app-button"
import { QRCodeAppButton } from "./qrcode-app"

export default async function AppRepresentantePage() {
  const supabase = await createClient()
  
  // Buscar empresa_id do operador logado via Supabase Auth + tabela operadores
  const { data: { user } } = await supabase.auth.getUser()
  let empresaId: string | null = null
  
  if (user?.id) {
    // Primeiro tentar usuarios_empresa
    const { data: companyUser } = await supabase
      .from("usuarios_empresa")
      .select("empresa_id")
      .eq("user_id", user.id)
      .maybeSingle()
    
    if (companyUser?.empresa_id) {
      empresaId = companyUser.empresa_id
    } else {
      // Fallback para tabela operadores
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", user.id)
        .maybeSingle()
      
      if (operador?.empresa_id) {
        empresaId = operador.empresa_id
      }
    }
  }

  // Buscar dados da empresa (slug e nome) para o QR Code
  let empresaSlug: string | null = null
  let empresaNome: string | null = null
  
  if (empresaId) {
    const { data: empresa } = await supabase
      .from("empresas")
      .select("slug, nome_fantasia, razao_social")
      .eq("id", empresaId)
      .single()
    
    if (empresa) {
      empresaSlug = empresa.slug
      empresaNome = empresa.nome_fantasia || empresa.razao_social
    }
  }

  // Buscar estatísticas FILTRADAS pela empresa do operador logado
  const { data: representantes } = empresaId 
    ? await supabase.from("representantes").select("*", { count: "exact" }).eq("empresa_id", empresaId)
    : await supabase.from("representantes").select("*", { count: "exact" })

  const { data: pedidosAguardando } = empresaId
    ? await supabase.from("pedidos_representantes").select("*", { count: "exact" }).eq("status", "AGUARDANDO").eq("empresa_id", empresaId)
    : await supabase.from("pedidos_representantes").select("*", { count: "exact" }).eq("status", "AGUARDANDO")

  // Composicoes não tem empresa_id, buscar todas ativas
  const { data: composicoes } = await supabase.from("composicoes").select("*", { count: "exact" }).eq("ativa", true)

  // Buscar mensagens pendentes dos representantes
  const { data: mensagensPendentes } = await supabase
    .from("mensagens_representantes")
    .select(`
      *,
      representantes(nome)
    `)
    .eq("status", "PENDENTE")
    .order("data_envio", { ascending: false })
    .limit(10)

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link href="/dashboard?module=2&level=submenus&submenu=2">
            <Button variant="outline" size="icon" className="h-10 w-10 bg-transparent">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-foreground">App do Representante</h1>
            <p className="text-muted-foreground mt-2">
              Sistema completo de vendas externas com análise financeira em tempo real e controle de estoque
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <QRCodeAppButton empresaSlug={empresaSlug} empresaNome={empresaNome} />
          <WhatsAppButton />
          <AbrirAppButton />
        </div>
      </div>

      {/* Cards de estatísticas */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 mb-8">
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-blue-500/10">
              <Users className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Representantes</p>
              <p className="text-2xl font-bold">{representantes?.length || 0}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-orange-500/10">
              <ShoppingCart className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Pedidos Aguardando</p>
              <p className="text-2xl font-bold">{pedidosAguardando?.length || 0}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-green-500/10">
              <Package className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Combos Ativos</p>
              <p className="text-2xl font-bold">{composicoes?.length || 0}</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-lg bg-purple-500/10">
              <MessageSquare className="h-6 w-6 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Mensagens Pendentes</p>
              <p className="text-2xl font-bold">{mensagensPendentes?.length || 0}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Mensagens dos Representantes */}
      {mensagensPendentes && mensagensPendentes.length > 0 && (
        <Card className="p-6 mb-8 border-yellow-500 bg-yellow-50 dark:bg-yellow-950">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-yellow-800 dark:text-yellow-100">
            <MessageSquare className="h-5 w-5" />
            Mensagens dos Representantes
            <Badge variant="destructive">{mensagensPendentes.length} pendente(s)</Badge>
          </h2>
          <div className="space-y-3">
            {mensagensPendentes.map((msg: any) => (
              <div key={msg.id} className="bg-white dark:bg-gray-800 p-4 rounded-lg border">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-sm">{msg.representantes?.nome || `Rep. #${msg.representante_id}`}</p>
                    <p className="text-sm text-muted-foreground mt-1">{msg.mensagem}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {new Date(msg.data_envio || msg.created_at).toLocaleString("pt-BR")}
                    </p>
                  </div>
                  <Badge variant="outline" className="bg-yellow-100 text-yellow-800">Pendente</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Seção de funcionalidades */}
      <div className="grid gap-6 md:grid-cols-2 mb-8">
        <Card className="p-6">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Funcionalidades do App
          </h2>
          <ul className="space-y-3">
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm">Cadastro de clientes com anexos de documentos</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm">Análise financeira em tempo real do cliente</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm">Consulta de limites e histórico de pagamentos</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm font-semibold">Controle de estoque em tempo real por produto</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm">Envio de pedidos com tabelas de preço e desconto</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm">Aprovação automática ou manual de pedidos</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm font-semibold">Registro de faltas e avarias por pedido</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-green-500" />
              <span className="text-sm">Visualização e venda de combos promocionais</span>
            </li>
          </ul>
        </Card>

        <Card className="p-6">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notificações e Alertas
          </h2>
          <ul className="space-y-3">
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-yellow-500" />
              <span className="text-sm">Alertas de inadimplência de clientes</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-yellow-500" />
              <span className="text-sm">Ofertas relâmpago e promoções especiais</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-yellow-500" />
              <span className="text-sm">Aprovação ou rejeição de pedidos</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-yellow-500" />
              <span className="text-sm">Novos combos e tabelas de preço</span>
            </li>
            <li className="flex items-start gap-2">
              <div className="mt-1 h-2 w-2 rounded-full bg-yellow-500" />
              <span className="text-sm">Atualizações de limite de crédito</span>
            </li>
          </ul>
        </Card>
      </div>

      {/* Links rápidos */}
      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/vendas-externas/pedidos">
          <Card className="p-6 hover:bg-accent transition-colors cursor-pointer">
            <h3 className="font-semibold mb-2">Pedidos para Aprovação</h3>
            <p className="text-sm text-muted-foreground">Aprovar ou rejeitar pedidos de representantes</p>
          </Card>
        </Link>

        <Link href="/cadastros/composicoes">
          <Card className="p-6 hover:bg-accent transition-colors cursor-pointer">
            <h3 className="font-semibold mb-2">Gerenciar Combos</h3>
            <p className="text-sm text-muted-foreground">Criar e editar composições promocionais</p>
          </Card>
        </Link>

        <Link href="/cadastros/representantes">
          <Card className="p-6 hover:bg-accent transition-colors cursor-pointer">
            <h3 className="font-semibold mb-2">Representantes</h3>
            <p className="text-sm text-muted-foreground">Cadastrar e gerenciar vendedores externos</p>
          </Card>
        </Link>
      </div>

      {/* Informações do sistema */}
      <Card className="p-6 mt-8 bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
        <h2 className="text-lg font-bold mb-3 text-blue-900 dark:text-blue-100">Como Funciona</h2>
        <div className="space-y-2 text-sm text-blue-800 dark:text-blue-200">
          <p>
            <strong>1. Representante acessa o app</strong> - Cada representante cadastrado tem acesso apenas aos seus
            clientes vinculados
          </p>
          <p>
            <strong>2. Consulta financeira e estoque</strong> - Antes de enviar o pedido, o app mostra o histórico de
            pagamentos, limites, alertas e estoque disponível em tempo real de cada produto
          </p>
          <p>
            <strong>3. Monta o pedido</strong> - Seleciona cliente, tabela de preço, desconto e produtos (ou combos) com
            disponibilidade verificada
          </p>
          <p>
            <strong>4. Aprovação online</strong> - O pedido é enviado em tempo real e vai para fila de aprovação. SEM
            reserva de estoque
          </p>
          <p>
            <strong>5. Reserva automática</strong> - Somente após aprovação, o sistema reserva automaticamente o estoque
            dos produtos
          </p>
          <p>
            <strong>6. Registro de problemas</strong> - Representante pode reportar faltas ou avarias no produto para
            notificar o cliente
          </p>
          <p>
            <strong>7. Integração total</strong> - Pedidos aprovados vão direto para Separação e Romaneio de Carga
          </p>
        </div>
      </Card>
    </div>
  )
}
