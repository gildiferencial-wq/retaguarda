"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"
import { Package, Users, FileText, Settings, ShoppingCart, Truck, ClipboardList, DollarSign, Tag, Building2, Store, UserCircle, UserCog, CreditCard, Smartphone, ShoppingBag, Warehouse, MapPin, ArrowDownToLine, ArrowUpFromLine, ArrowLeftRight, FileBarChart, Monitor, Wallet, ReceiptText, Layers, ExternalLink, ClipboardCheck, Code2, Barcode, Landmark, ScrollText, Banknote, ScanLine, FileWarning, Factory, ListChecks, Cog, Globe, ShoppingBasket, RefreshCw, Link2 } from "lucide-react"
import type { LucideIcon } from "lucide-react"

interface MenuItem {
  href: string
  label: string
  icon: LucideIcon
}

interface MenuSection {
  title: string
  items: MenuItem[]
}

const menuItems: MenuSection[] = [
  {
    title: "Cadastros",
    items: [
      { href: "/cadastros/produtos", label: "Produtos", icon: Package },
      { href: "/cadastros/clientes", label: "Clientes", icon: Users },
      { href: "/cadastros/fornecedores", label: "Fornecedores", icon: Building2 },
      { href: "/cadastros/representantes", label: "Representantes", icon: UserCog },
      { href: "/cadastros/transportadoras", label: "Transportadoras", icon: Truck },
      { href: "/cadastros/cartoes-credito", label: "Cartões de Crédito", icon: CreditCard },
      { href: "/cadastros/maquinas-pdv", label: "Máquinas de PDV", icon: Smartphone },
      { href: "/cadastros/familias", label: "Famílias", icon: Tag },
      { href: "/cadastros/unidades", label: "Unidades", icon: Package },
      { href: "/cadastros/grupos-empresariais", label: "Grupos Empresariais", icon: Building2 },
      { href: "/cadastros/filiais", label: "Filiais", icon: Store },
      { href: "/cadastros/tabelas-precos", label: "Tabelas de Preços", icon: DollarSign },
      { href: "/cadastros/composicoes", label: "Composições/Combos", icon: Layers }, // Adicionado item Composições
      { href: "/cadastros/usuarios", label: "Usuários", icon: UserCircle },
      { href: "/cadastros/condicoes-faturamento", label: "Condicoes de Faturamento", icon: FileText },
      { href: "/cadastros/despesas", label: "Tipos de Despesa", icon: Tag },
      { href: "/cadastros/locais-cobranca", label: "Locais de Cobranca", icon: Landmark },
    ],
  },
{
  title: "Caixa/PDV",
  items: [
  { href: "/pdv", label: "Caixa - PDV", icon: Wallet },
  { href: "/pdv-mobile", label: "PDV Mobile", icon: Smartphone },
  { href: "/caixa/mobile-access", label: "QR Code Acesso Mobile", icon: ScanLine },
  { href: "/caixa/fechamento", label: "Movimento do PDV", icon: ReceiptText },
  ],
  },
  {
    title: "Vendas",
    items: [
      { href: "/vendas-externas/app-representante", label: "App Representante", icon: ExternalLink },
      { href: "/vendas-externas/pedidos", label: "Pedidos Externos", icon: ClipboardList },
      { href: "/vendas/pedidos-online", label: "Pedidos Online", icon: ShoppingCart },
      { href: "/vendas/relatorio", label: "Relatorio de Vendas", icon: FileBarChart },
    ],
  },
  {
    title: "Compras",
    items: [{ href: "/compras/pedidos", label: "Pedidos de Compra", icon: ShoppingBag }],
  },
  {
    title: "Estoques",
    items: [
      { href: "/estoques/locais-deposito", label: "Locais/Depósitos", icon: Warehouse },
      { href: "/estoques/enderecos", label: "Endereços de Estoque", icon: MapPin },
      { href: "/estoques/tipos-movimentacao", label: "Tipos de Movimentação", icon: Settings },
      { href: "/estoques/movimentacoes", label: "Manutencao Movimentacoes", icon: ClipboardList },
      { href: "/estoques/movimentacoes/entradas", label: "Entradas", icon: ArrowDownToLine },
      { href: "/estoques/movimentacoes/saidas", label: "Saídas", icon: ArrowUpFromLine },
      { href: "/estoques/transferencias", label: "Transferências Entre Filiais", icon: ArrowLeftRight },
      { href: "/estoque/posicao", label: "Posição de Estoques (Relatórios)", icon: FileBarChart },
      { href: "/estoque/etiquetas", label: "Impressão de Etiquetas", icon: Barcode },
    ],
  },
  {
    title: "Inventário",
    items: [
      { href: "/inventario", label: "Gerenciar Inventários", icon: ClipboardCheck },
      { href: "/inventario/conferencia", label: "Conferencia de Estoque", icon: ScanLine },
      { href: "/inventario/requisicoes", label: "Requisicoes de Debito", icon: FileWarning },
    ],
  },
  {
    title: "Pedidos",
    items: [
      { href: "/pedidos/manutencao", label: "Manutenção de Pedidos", icon: ClipboardList },
      { href: "/pedidos/novo", label: "Novo Pedido", icon: ShoppingCart },
    ],
  },
  {
    title: "Notas Fiscais",
    items: [
      { href: "/notas-fiscais/manutencao", label: "Manutenção de NF-e", icon: FileText },
      { href: "/notas-fiscais/romaneio", label: "Romaneio de Carga", icon: Truck },
    ],
  },
  {
    title: "Marketplace",
    items: [
      { href: "/marketplace/pedidos", label: "Central de Pedidos", icon: ShoppingBasket },
      { href: "/marketplace/produtos", label: "Produtos Vinculados", icon: Link2 },
      { href: "/marketplace/sincronizacao", label: "Sincronização", icon: RefreshCw },
      { href: "/configuracoes/marketplaces", label: "Configurar Integrações", icon: Globe },
    ],
  },
  {
    title: "Configurações",
    items: [
      { href: "/configuracoes/conexao-remota", label: "Conexão Remota", icon: Monitor },
      { href: "/configuracoes", label: "Configurações do Sistema", icon: Settings },
    ],
  },
  {
    title: "Financeiro",
    items: [
      { href: "/financeiro/contas-receber", label: "Contas a Receber", icon: DollarSign },
      { href: "/financeiro/contas-pagar", label: "Contas a Pagar", icon: DollarSign },
      { href: "/financeiro/tesouraria", label: "Movto das Contas", icon: Banknote },
      { href: "/financeiro/tesouraria/extrato", label: "Extrato de Movimento", icon: ScrollText },
      { href: "/financeiro/movimento-vendas", label: "Movimento de Vendas", icon: FileBarChart },
    ],
  },
]

export function Sidebar() {
  const pathname = usePathname()
  const [isDevEmpresa, setIsDevEmpresa] = useState(false)
  const [moduloProducao, setModuloProducao] = useState(false)
  const [operadorNome, setOperadorNome] = useState("Administrador")
  const [operadorCargo, setOperadorCargo] = useState("Gerente")

  useEffect(() => {
    async function verificarEmpresaDesenvolvedora() {
      try {
        const supabase = createClient()

        // SEMPRE busca o usuário autenticado primeiro
        const { data: { user } } = await supabase.auth.getUser()
        
        if (!user) return
        
        // Verifica se o localStorage tem dados do MESMO usuário
        let operador: { id?: string; nome?: string; funcao?: string; empresa_id?: string } | null = null
        const operadorStr = localStorage.getItem("operador")
        
        if (operadorStr) {
          const operadorCache = JSON.parse(operadorStr) as { id?: string; nome?: string; funcao?: string; empresa_id?: string }
          // Só usa o cache se for do mesmo usuário autenticado
          if (operadorCache.id === user.id) {
            operador = operadorCache
          } else {
            // Limpa cache desatualizado de outro usuário
            localStorage.removeItem("operador")
            localStorage.removeItem("usuario_sistema")
            localStorage.removeItem("empresa")
          }
        }
        
        // Se não tem cache válido, busca do banco
        if (!operador) {
          const { data: operadorData } = await supabase
            .from("operadores")
            .select("*")
            .eq("id", user.id)
            .single()
          
          if (operadorData) {
            operador = operadorData
            // Salva no localStorage para uso futuro
            localStorage.setItem("operador", JSON.stringify(operadorData))
          }
        }

        if (!operador) return

        setOperadorNome(operador.nome || "Administrador")
        setOperadorCargo(operador.funcao || "Gerente")

        // Verifica se a empresa é desenvolvedora
        if (operador.empresa_id) {
          const { data: empresa } = await supabase
            .from("empresas")
            .select("empresa_desenvolvedora, nome_fantasia")
            .eq("id", operador.empresa_id)
            .single()

          if (empresa?.empresa_desenvolvedora) {
            setIsDevEmpresa(true)
          }
        }

        // Verificar se a empresa tem modulo de producao habilitado (parametros)
        if (operador.empresa_id) {
          const { data: parametros } = await supabase
            .from("parametros_compartilhamento")
            .select("usa_producao")
            .eq("empresa_id", operador.empresa_id)
            .maybeSingle()

          if (parametros?.usa_producao === true) {
            setModuloProducao(true)
          }
        }
      } catch (error) {
        console.error("Erro ao verificar empresa:", error)
      }
    }

    verificarEmpresaDesenvolvedora()
  }, [])

  // Menu de Producao (so aparece se filial tem modulo_producao)
  const producaoMenu: MenuSection = {
    title: "Producao",
    items: [
      { href: "/producao/ordens", label: "Ordens de Producao", icon: Factory },
      { href: "/producao/romaneios", label: "Romaneios", icon: FileText },
      { href: "/producao/etapas", label: "Cadastro de Etapas", icon: ListChecks },
    ],
  }

  // Menu de desenvolvedor (só aparece para empresa desenvolvedora)
  const devMenu: MenuSection = {
    title: "Desenvolvedor",
    items: [
      { href: "/desenvolvedor", label: "Painel Dev", icon: Code2 },
    ],
  }

  // Monta menu dinamicamente
  const allMenuItems = [
    ...menuItems,
    ...(moduloProducao ? [producaoMenu] : []),
    devMenu,
  ]

  return (
    <aside className="flex h-screen w-64 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="border-b border-sidebar-border bg-gradient-to-br from-sidebar to-sidebar/90 p-6">
        <h2 className="text-xl font-bold text-sidebar-foreground tracking-tight">RETAGUARDA</h2>
        <p className="text-sm text-sidebar-foreground/70 mt-1">Sistema POS</p>
      </div>

      <nav className="flex-1 overflow-y-auto p-4 space-y-8">
        {allMenuItems.map((section) => (
          <div key={section.title}>
            <h3 className={cn(
              "mb-3 px-3 text-xs font-semibold uppercase tracking-wider",
              section.title === "Desenvolvedor" 
                ? "text-amber-400" 
                : "text-sidebar-foreground/60"
            )}>
              {section.title}
            </h3>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href
                const isDevItem = section.title === "Desenvolvedor"
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                        isActive
                          ? isDevItem
                            ? "bg-amber-500 text-white shadow-lg shadow-amber-500/20"
                            : "bg-sidebar-primary text-sidebar-primary-foreground shadow-lg shadow-sidebar-primary/20"
                          : isDevItem
                            ? "text-amber-400 hover:bg-amber-500/20"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      )}
                    >
                      <Icon className={cn("h-5 w-5", isActive ? (isDevItem ? "text-white" : "text-sidebar-primary-foreground") : "")} />
                      <span className="text-pretty">{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-4 bg-sidebar/50">
        <div className="flex items-center gap-3 rounded-lg bg-sidebar-accent/50 px-3 py-2">
          <UserCircle className="h-8 w-8 text-sidebar-foreground/70" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-sidebar-foreground truncate">{operadorNome}</p>
            <p className="text-xs text-sidebar-foreground/60 truncate">{operadorCargo}</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
