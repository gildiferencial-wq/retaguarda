"use client"

import { useEffect, useState, useCallback, useRef, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import {
  Users,
  Monitor,
  Truck,
  ShoppingCart,
  Package,
  ClipboardList,
  FileText,
  Receipt,
  DollarSign,
  Settings,
  ArrowLeft,
  ShoppingBag,
  Building2,
  UserCheck,
  CreditCard,
  Boxes,
  BarChart3,
  FileCheck,
  Cog,
  Database,
  Plug,
  Upload,
  Plus,
  Layers,
  Tag,
  Ruler,
  Car,
  Percent,
  Table,
  PuzzleIcon,
  Store,
  Building,
  MapPin,
  ArrowRightLeft,
  TrendingUp,
  TrendingDown,
  Smartphone,
  Send,
  Printer,
  Link,
  Wifi,
  LogOut,
  ChevronUp,
  ChevronDown,
  Code2,
  Shield,
  ClipboardCheck,
  ScanLine,
  FileWarning,
  Factory,
  ListChecks,
  Globe,
  ShoppingBasket,
  RefreshCw,
  Link2,
  Mail,
} from "lucide-react"
import { CorreioBadge } from "@/components/correio/correio-badge"
import AutoAjudaButton from "@/components/shared/auto-ajuda-button"

type NavigationLevel = "menu" | "submenus" | "page"

const diasSemana = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"]

// Mapeamento dos cards de cadastro para os campos de compartilhamento na tabela parametros_compartilhamento
const compartilhamentoMap: Record<string, string> = {
  "produtos": "estoque_compartilhado",
  "clientes": "clientes_compartilhado",
  "fornecedores": "fornecedores_compartilhado",
  "representantes": "vendedores_compartilhado",
  "transportadoras": "fornecedores_compartilhado",
  "grupos": "estoque_compartilhado",
  "subgrupos": "estoque_compartilhado",
  "secoes": "estoque_compartilhado",
  "familias": "estoque_compartilhado",
  "unidades": "estoque_compartilhado",
  "composicoes": "estoque_compartilhado",
  "operadores": "caixa_pdv_compartilhado",
  "usuarios-sistema": "caixa_pdv_compartilhado",
  "formas-pagamento": "formas_pagamento_compartilhado",
  "cartoes-credito": "formas_pagamento_compartilhado",
  "condicoes-faturamento": "condicoes_faturamento_compartilhado",
  "tabelas-precos": "tabelas_precos_compartilhado",
  "maquinas-pdv": "caixa_pdv_compartilhado",
  "locais-cobranca": "locais_cobranca_compartilhado",
  "despesas": "despesas_compartilhado",
}

// Cards que não mostram compartilhamento
const cardsExcluidos = ["empresa", "grupos-empresariais", "filiais"]

const modules = [
  {
    id: "cadastros",
    name: "CADASTROS",
    icon: Users,
    submenus: [
      { name: "Produtos", id: "produtos", icon: ShoppingBag, route: "/cadastros/produtos" },
      { name: "Clientes", id: "clientes", icon: Users, route: "/cadastros/clientes" },
      { name: "Fornecedores", id: "fornecedores", icon: Truck, route: "/cadastros/fornecedores" },
      { name: "Representantes", id: "representantes", icon: UserCheck, route: "/cadastros/representantes" },
      { name: "Transportadoras", id: "transportadoras", icon: Car, route: "/cadastros/transportadoras" },
      { name: "Seções", id: "secoes", icon: Boxes, route: "/cadastros/secoes" },
      { name: "Grupos", id: "grupos", icon: Layers, route: "/cadastros/grupos" },
      { name: "Subgrupos", id: "subgrupos", icon: Tag, route: "/cadastros/subgrupos" },
      { name: "Famílias", id: "familias", icon: PuzzleIcon, route: "/cadastros/familias" },
      { name: "Unidades", id: "unidades", icon: Ruler, route: "/cadastros/unidades" },
      { name: "Composições", id: "composicoes", icon: PuzzleIcon, route: "/cadastros/composicoes" },
      { name: "Operadores", id: "operadores", icon: Users, route: "/cadastros/operadores" },
      { name: "Usuários Sistema", id: "usuarios-sistema", icon: Users, route: "/cadastros/usuarios" },
      { name: "Formas Pagamento", id: "formas-pagamento", icon: CreditCard, route: "/cadastros/formas-pagamento" },
      { name: "Cartões Crédito", id: "cartoes-credito", icon: CreditCard, route: "/cadastros/cartoes-credito" },
      {
        name: "Cond. Faturamento",
        id: "condicoes-faturamento",
        icon: Percent,
        route: "/cadastros/condicoes-faturamento",
      },
      { name: "Tabelas Preços", id: "tabelas-precos", icon: Table, route: "/cadastros/tabelas-precos" },
      { name: "Máquinas PDV", id: "maquinas-pdv", icon: Monitor, route: "/cadastros/maquinas-pdv" },
      { name: "Empresa", id: "empresa", icon: Building, route: "/cadastros/empresa" },
      {
        name: "Grupos Empresariais",
        id: "grupos-empresariais",
        icon: Building2,
        route: "/cadastros/grupos-empresariais",
      },
      { name: "Filiais", id: "filiais", icon: Store, route: "/cadastros/filiais" },
      { name: "Locais Cobrança", id: "locais-cobranca", icon: Building2, route: "/cadastros/locais-cobranca" },
      { name: "Tipos de Despesa", id: "despesas", icon: Receipt, route: "/cadastros/despesas" },
    ],
  },
  {
    id: "caixa-pdv",
    name: "CAIXA PDV",
    icon: Monitor,
    submenus: [
      { name: "Abrir Caixa", id: "pdv", icon: Monitor, route: "/pdv" },
      { name: "PDV Mobile", id: "pdv-mobile", icon: Smartphone, route: "/pdv-mobile" },
      { name: "QR Code Mobile", id: "qrcode-mobile", icon: ScanLine, route: "/caixa/mobile-access" },
      { name: "Fechamento", id: "fechamento", icon: FileCheck, route: "/caixa/fechamento" },
    ],
  },
  {
    id: "vendas",
    name: "VENDAS",
    icon: ShoppingBag,
    submenus: [
      { name: "Vendas Externas - Representantes", id: "pedidos-vendas", icon: FileText, route: "/vendas-externas/pedidos" },
      { name: "Novo Pedido Externo - Representantes", id: "novo-pedido-venda-ext", icon: Plus, route: "/vendas-externas/pedidos/novo" },
      { name: "App Representante", id: "app-representante", icon: Smartphone, route: "/vendas-externas/app-representante" },
      { name: "Pedidos Online", id: "pedidos-online", icon: ShoppingCart, route: "/vendas/pedidos-online" },
      { name: "QR Code / Link Loja Online", id: "qrcode-loja", icon: Link, route: "/vendas/pedidos-online/qrcode" },
      { name: "Relatorio de Vendas", id: "relatorio-vendas", icon: BarChart3, route: "/vendas/relatorio" },
    ],
  },
  {
    id: "compras",
    name: "COMPRAS",
    icon: ShoppingCart,
    submenus: [
      { name: "Pedidos", id: "pedidos-compras", icon: FileText, route: "/compras/pedidos" },
      { name: "Novo Pedido", id: "novo-pedido-compra", icon: Plus, route: "/compras/pedidos/novo" },
      { name: "Entrada de Notas/Importa XML", id: "importar-xml", icon: Upload, route: "/compras/importar-xml" },
      { name: "Lançamento/Conferência", id: "lancamento-conferencia", icon: Receipt, route: "/compras/baixa-nfe" },
      { name: "Notas Pendentes", id: "notas-pendentes", icon: FileCheck, route: "/compras/notas-pendentes" },
      { name: "Notas Finalizadas", id: "notas-finalizadas", icon: ClipboardCheck, route: "/compras/notas-finalizadas" },
    ],
  },
  {
    id: "estoque",
    name: "ESTOQUE",
    icon: Package,
    submenus: [
      { name: "Locais/Depósito", id: "locais-deposito", icon: MapPin, route: "/estoques/locais-deposito" },
      { name: "Endereços", id: "enderecos", icon: MapPin, route: "/estoques/enderecos" },
      {
        name: "Tipos Movimentação",
        id: "tipos-movimentacao",
        icon: ArrowRightLeft,
        route: "/estoques/tipos-movimentacao",
      },
      { name: "Entradas", id: "entradas", icon: TrendingUp, route: "/estoques/movimentacoes/entradas" },
      { name: "Saídas", id: "saidas", icon: TrendingDown, route: "/estoques/movimentacoes/saidas" },
      { name: "Manutenção Movimentações", id: "manutencao-movimentacoes", icon: ClipboardList, route: "/estoques/movimentacoes" },
      { name: "Transferências", id: "transferencias", icon: ArrowRightLeft, route: "/estoques/transferencias" },
      {
        name: "Posição Estoques",
        id: "posicao-estoques",
        icon: BarChart3,
        route: "/estoques/relatorios/posicao-estoques",
      },
      { name: "Impressão Etiquetas", id: "impressao-etiquetas", icon: Tag, route: "/estoque/etiquetas" },
    ],
  },
  {
    id: "inventario",
    name: "INVENTÁRIO",
    icon: ClipboardList,
  submenus: [
  { name: "Inventários", id: "inventarios", icon: ClipboardList, route: "/inventario" },
  { name: "Exportar Produtos", id: "exportar-produtos", icon: Upload, route: "/inventario" },
  { name: "Conferencia de Estoque", id: "conferencia-estoque", icon: ScanLine, route: "/inventario/conferencia" },
  { name: "Requisicoes de Debito", id: "requisicoes-debito", icon: FileWarning, route: "/inventario/requisicoes" },
  ],
  },
  {
    id: "pedidos",
    name: "PEDIDOS",
    icon: FileText,
    submenus: [
      { name: "Manutenção", id: "manutencao-pedidos", icon: FileText, route: "/pedidos/manutencao" },
      { name: "Novo Pedido", id: "novo-pedido", icon: Plus, route: "/pedidos/novo" },
    ],
  },
  {
id: "notas-fiscais",
  name: "NOTAS FISCAIS",
  icon: Receipt,
  submenus: [
  { name: "Romaneio", id: "romaneio", icon: Truck, route: "/notas-fiscais/romaneio" },
  { name: "Emitir NF-e", id: "emitir-nfe", icon: Send, route: "/fiscal/emitir" },
  { name: "Manutenção", id: "manutencao-nf", icon: FileText, route: "/notas-fiscais/manutencao" },
  ],
  },
  {
    id: "financeiro",
    name: "FINANCEIRO",
    icon: DollarSign,
    submenus: [
      { name: "Contas a Receber", id: "contas-receber", icon: TrendingUp, route: "/financeiro/contas-receber" },
      { name: "Contas a Pagar", id: "contas-pagar", icon: TrendingDown, route: "/financeiro/contas-pagar" },
      { name: "Novo Receber", id: "novo-receber", icon: Plus, route: "/financeiro/contas-receber/novo" },
      { name: "Novo Pagar", id: "novo-pagar", icon: Plus, route: "/financeiro/contas-pagar/novo" },

      { name: "Movto Diario", id: "tesouraria", icon: DollarSign, route: "/financeiro/tesouraria" },
      { name: "Extrato Movimento", id: "extrato-movimento", icon: FileText, route: "/financeiro/tesouraria/extrato" },
      { name: "Movimento Financeiro", id: "movimento-financeiro", icon: BarChart3, route: "/financeiro" },
    ],
  },
  {
    id: "marketplace",
    name: "MARKETPLACE",
    icon: Globe,
    submenus: [
      { name: "Central de Pedidos", id: "central-pedidos", icon: ShoppingBasket, route: "/marketplace/pedidos" },
      { name: "Produtos Vinculados", id: "produtos-vinculados", icon: Link2, route: "/marketplace/produtos" },
      { name: "Sincronização", id: "sincronizacao", icon: RefreshCw, route: "/marketplace/sincronizacao" },
      { name: "Configurar Integrações", id: "config-marketplace", icon: Settings, route: "/configuracoes/marketplaces" },
    ],
  },
  {
    id: "producao",
    name: "PRODUCAO",
    icon: Factory,
    submenus: [
      { name: "Ordens de Producao", id: "ordens-producao", icon: Factory, route: "/producao/ordens" },
      { name: "Fichas Tecnicas", id: "fichas-tecnicas", icon: FileText, route: "/producao/fichas-tecnicas" },
      { name: "Cadastro de Etapas", id: "cadastro-etapas", icon: ListChecks, route: "/producao/etapas" },
      { name: "Manutencao de Romaneios", id: "romaneios-manutencao", icon: Truck, route: "/producao/romaneios" },
    ],
  },
  {
    id: "configuracoes",
    name: "CONFIGURAÇÕES",
    icon: Settings,
    submenus: [
      { name: "Geral", id: "config-geral", icon: Cog, route: "/configuracoes" },
      { name: "Parametros", id: "parametros", icon: Settings, route: "/configuracoes/parametros" },
      { name: "Certificado Digital", id: "certificado-digital", icon: Shield, route: "/configuracoes/certificado-digital" },
      { name: "Banco de Dados", id: "banco-dados", icon: Database, route: "/configuracoes/banco-dados" },
      { name: "Integrações", id: "integracoes", icon: Plug, route: "/configuracoes/integracoes" },
      { name: "Importação", id: "importacao", icon: Upload, route: "/configuracoes/importacao" },
      { name: "Conexão Remota", id: "conexao-remota", icon: Wifi, route: "/configuracoes/conexao-remota" },
      { name: "Correio Interno", id: "correio-interno", icon: Mail, route: "/correio" },
    ],
  },
  {
    id: "desenvolvedor",
    name: "DESENVOLVEDOR",
    icon: Code2,
    submenus: [
      { name: "Painel Dev", id: "painel-dev", icon: Code2, route: "/desenvolvedor" },
      { name: "Conectar Terminal", id: "conectar-terminal", icon: Link, route: "/conectar-terminal" },
    ],
  },
]

function DashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [operador, setOperador] = useState<any>(null)
  const [empresaNome, setEmpresaNome] = useState("Carregando...")
  const [empresaLogotipo, setEmpresaLogotipo] = useState<string | null>(null)
  const [isEmpresaDesenvolvedora, setIsEmpresaDesenvolvedora] = useState(false)
  const [usaProducao, setUsaProducao] = useState(false)
  const [parametrosCompartilhamento, setParametrosCompartilhamento] = useState<Record<string, boolean>>({})
  const [currentTime, setCurrentTime] = useState(new Date())
  const [navigationLevel, setNavigationLevel] = useState<NavigationLevel>(() => {
    const levelParam = searchParams.get("level")
    // Se tiver returnModule, significa que veio de uma página interna - vai para submenus
    const returnModuleParam = searchParams.get("returnModule")
    if (returnModuleParam) return "submenus"
    return (levelParam as NavigationLevel) || "menu"
  })
  const [selectedModuleIndex, setSelectedModuleIndex] = useState(() => {
    // Prioriza returnModule (vindo de página interna) sobre module
    const returnModuleParam = searchParams.get("returnModule")
    const moduleParam = searchParams.get("module")
    const param = returnModuleParam || moduleParam
    return param ? Number.parseInt(param) : 0
  })
  const [selectedSubmenuIndex, setSelectedSubmenuIndex] = useState(() => {
    // Prioriza returnSubmenu (vindo de página interna) sobre submenu
    const returnSubmenuParam = searchParams.get("returnSubmenu")
    const submenuParam = searchParams.get("submenu")
    const param = returnSubmenuParam || submenuParam
    return param ? Number.parseInt(param) : 0
  })
  const submenuContainerRef = useRef<HTMLDivElement>(null)
  const menuContainerRef = useRef<HTMLDivElement>(null)

  const supabase = createBrowserClient()

  useEffect(() => {
    async function fetchUsuario() {
      try {
        // Verificar se tem bypass via URL
        const urlParams = new URLSearchParams(window.location.search)
        const bypass = urlParams.get("bypass")
        const bypassUserId = urlParams.get("user_id")
        const bypassEmpresaId = urlParams.get("empresa_id")
        const bypassNome = urlParams.get("nome")
        
        if (bypass === "true" && bypassUserId && bypassEmpresaId) {
          // Buscar dados do usuário pelo ID
          const { data: usuarioBypass } = await supabase
            .from("usuarios_sistema")
            .select("*, empresas:empresa_id(razao_social, nome_fantasia, empresa_desenvolvedora, logotipo, logo_url)")
            .eq("id", bypassUserId)
            .single()
          
          if (usuarioBypass) {
            const usuarioData = {
              id: usuarioBypass.id,
              empresa_id: usuarioBypass.empresa_id,
              nome: usuarioBypass.nome,
              email: usuarioBypass.email,
              nivel_acesso: usuarioBypass.nivel_acesso,
              empresa_desenvolvedora: usuarioBypass.empresas?.empresa_desenvolvedora || false,
            }
            setOperador(usuarioData)
            localStorage.setItem("operador", JSON.stringify(usuarioData))
            localStorage.setItem("usuario_sistema", JSON.stringify(usuarioData))
            
            const sessaoEmpresa = {
              empresaId: usuarioBypass.empresa_id,
              empresaNome: usuarioBypass.empresas?.razao_social || "Masystem",
              userId: usuarioBypass.id,
              userEmail: usuarioBypass.email,
              userName: usuarioBypass.nome,
              timestamp: Date.now()
            }
            sessionStorage.setItem("sessao_empresa", JSON.stringify(sessaoEmpresa))
            localStorage.setItem("sessao_empresa", JSON.stringify(sessaoEmpresa))
            localStorage.setItem("empresa", JSON.stringify({ 
              id: usuarioBypass.empresa_id, 
              razao_social: usuarioBypass.empresas?.razao_social || "Masystem" 
            }))
            
            setEmpresaNome(usuarioBypass.empresas?.razao_social || "Masystem")
            setEmpresaLogotipo(usuarioBypass.empresas?.logo_url || usuarioBypass.empresas?.logotipo)
            setIsEmpresaDesenvolvedora(usuarioBypass.empresas?.empresa_desenvolvedora || false)
            
            // Limpar URL para não mostrar os parâmetros
            window.history.replaceState({}, "", "/dashboard")
            return
          }
        }
        
        const {
          data: { user },
        } = await supabase.auth.getUser()
        
        if (!user) {
          return
        }
        
        // Buscar SOMENTE na tabela usuarios_sistema - ela determina a empresa do usuario
        // IMPORTANTE: Usar ilike para busca case-insensitive do email
        const { data: usuarioSistema } = await supabase
          .from("usuarios_sistema")
          .select("*, empresas:empresa_id(razao_social, nome_fantasia, empresa_desenvolvedora, logotipo, logo_url)")
          .ilike("email", user.email || "")
          .eq("ativo", true)
          .maybeSingle()
        
        // Verificar se usuario encontrado mas sem empresa vinculada
        if (usuarioSistema && !usuarioSistema.empresa_id) {
          // Usuario admin sem empresa - salvar dados basicos
          const usuarioData = {
            id: usuarioSistema.id,
            empresa_id: null,
            nome: usuarioSistema.nome,
            email: usuarioSistema.email,
            nivel_acesso: usuarioSistema.nivel_acesso || "admin",
          }
          setOperador(usuarioData)
          localStorage.setItem("operador", JSON.stringify(usuarioData))
          localStorage.setItem("usuario_sistema", JSON.stringify(usuarioData))
          setEmpresaNome("Sistema Retaguarda")
          setIsEmpresaDesenvolvedora(true) // Admin tem acesso total
          return
        }
        
        if (!usuarioSistema) {
          // Fallback: tentar buscar pelo user_id diretamente
          const { data: usuarioPorId } = await supabase
            .from("usuarios_sistema")
            .select("*, empresas:empresa_id(razao_social, nome_fantasia, empresa_desenvolvedora, logotipo, logo_url)")
            .eq("id", user.id)
            .eq("ativo", true)
            .maybeSingle()
          
          if (usuarioPorId) {
            const usuarioData = {
              id: usuarioPorId.id,
              empresa_id: usuarioPorId.empresa_id,
              nome: usuarioPorId.nome,
              email: usuarioPorId.email,
              nivel_acesso: usuarioPorId.nivel_acesso,
            }
            setOperador(usuarioData)
            localStorage.setItem("operador", JSON.stringify(usuarioData))
            localStorage.setItem("usuario_sistema", JSON.stringify(usuarioData))
            
            // IMPORTANTE: Salvar sessao_empresa também no fallback
            if (usuarioPorId.empresas) {
              const nomeEmpresa = usuarioPorId.empresas.nome_fantasia || usuarioPorId.empresas.razao_social || "Empresa"
              setEmpresaNome(nomeEmpresa)
              
              const sessaoEmpresa = {
                empresaId: usuarioPorId.empresa_id,
                empresaNome: nomeEmpresa,
                userId: usuarioPorId.id,
                userEmail: usuarioPorId.email,
                userName: usuarioPorId.nome,
                timestamp: Date.now(),
                expiry: Date.now() + (24 * 60 * 60 * 1000)
              }
              sessionStorage.setItem("sessao_empresa", JSON.stringify(sessaoEmpresa))
              localStorage.setItem("sessao_empresa", JSON.stringify(sessaoEmpresa))
              localStorage.setItem("empresa", JSON.stringify({ 
                id: usuarioPorId.empresa_id, 
                razao_social: nomeEmpresa 
              }))
              
              if (usuarioPorId.empresas.empresa_desenvolvedora) {
                setIsEmpresaDesenvolvedora(true)
              }
            }
            return
          }
          
          setEmpresaNome("Empresa")
          return
        }
        
        // Salvar dados do usuario (usado em outras partes do sistema)
        const usuarioData = {
          id: usuarioSistema.id,
          empresa_id: usuarioSistema.empresa_id,
          nome: usuarioSistema.nome,
          email: usuarioSistema.email,
          nivel_acesso: usuarioSistema.nivel_acesso,
          modulo_vendas: usuarioSistema.modulo_vendas,
          modulo_caixa: usuarioSistema.modulo_caixa,
          modulo_produtos: usuarioSistema.modulo_produtos,
          modulo_relatorios: usuarioSistema.modulo_relatorios,
          modulo_fiscal: usuarioSistema.modulo_fiscal,
          modulo_usuarios: usuarioSistema.modulo_usuarios,
          modulo_configuracoes: usuarioSistema.modulo_configuracoes,
          perm_criar: usuarioSistema.perm_criar,
          perm_editar: usuarioSistema.perm_editar,
          perm_excluir: usuarioSistema.perm_excluir,
          perm_cancelar: usuarioSistema.perm_cancelar,
        }
        setOperador(usuarioData)
        localStorage.setItem("operador", JSON.stringify(usuarioData))
        localStorage.setItem("usuario_sistema", JSON.stringify(usuarioData))
        
        // Salvar sessão da empresa no localStorage E sessionStorage
        const nomeEmpresaReal = usuarioSistema.empresas?.nome_fantasia || usuarioSistema.empresas?.razao_social || "Empresa"
        const sessaoEmpresa = {
          empresaId: usuarioSistema.empresa_id,
          empresaNome: nomeEmpresaReal,
          userId: usuarioSistema.id,
          userEmail: usuarioSistema.email,
          userName: usuarioSistema.nome,
          timestamp: Date.now(),
          expiry: Date.now() + (24 * 60 * 60 * 1000) // 24 horas
        }
        sessionStorage.setItem("sessao_empresa", JSON.stringify(sessaoEmpresa))
        localStorage.setItem("sessao_empresa", JSON.stringify(sessaoEmpresa))
        localStorage.setItem("empresa", JSON.stringify({ 
          id: usuarioSistema.empresa_id, 
          razao_social: nomeEmpresaReal 
        }))
        
        // Dados da empresa
        if (usuarioSistema.empresas) {
          setEmpresaNome(usuarioSistema.empresas.nome_fantasia || usuarioSistema.empresas.razao_social || "Empresa")
          if (usuarioSistema.empresas.empresa_desenvolvedora) {
            setIsEmpresaDesenvolvedora(true)
          }
          if (usuarioSistema.empresas.logo_url) {
            setEmpresaLogotipo(usuarioSistema.empresas.logo_url)
          } else if (usuarioSistema.empresas.logotipo) {
            setEmpresaLogotipo(usuarioSistema.empresas.logotipo)
          }
        }
        
        // Buscar parametros de compartilhamento da empresa do usuario
        const { data: parametros } = await supabase
          .from("parametros_compartilhamento")
          .select("*")
          .eq("empresa_id", usuarioSistema.empresa_id)
          .maybeSingle()
        
        if (parametros) {
          setParametrosCompartilhamento(parametros)
          
          if (parametros.usa_producao === true) {
            setUsaProducao(true)
          }
          
          const fromPdv = sessionStorage.getItem("voltando_do_pdv")
          if (parametros.atalho_caixa_pdv && !fromPdv) {
            router.push("/pdv")
            return
          }
          if (fromPdv) {
            sessionStorage.removeItem("voltando_do_pdv")
          }
        }
      } catch (error) {
        console.error("Erro ao buscar usuario:", error)
        setEmpresaNome("Empresa")
      }
    }
    fetchUsuario()
  }, [])

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const handleSubmenuAction = (item: any, submenuIndex: number) => {
    if (item.route === "EXTERNAL_APP_VENDAS") {
      const appVendasUrl = process.env.NEXT_PUBLIC_APP_VENDAS_URL || "https://v0-app-de-vendas-one.vercel.app/login"
      
      try {
        const newWindow = window.open(appVendasUrl, "_blank", "noopener,noreferrer")
        
        if (!newWindow || newWindow.closed || typeof newWindow.closed === "undefined") {
          const confirmar = confirm(
            `O navegador bloqueou a abertura do App de Vendas.\n\n` +
              `URL: ${appVendasUrl}\n\n` +
              `Clique OK para abrir na mesma aba ou Cancelar para copiar o link.`,
          )

          if (confirmar) {
            window.location.href = appVendasUrl
          } else {
            navigator.clipboard
              .writeText(appVendasUrl)
              .then(() => alert(`Link copiado!\n\n${appVendasUrl}`))
              .catch(() => alert(`Link do App de Vendas:\n\n${appVendasUrl}`))
          }
        }
      } catch (error) {
        alert(`Erro ao abrir App de Vendas. Acesse manualmente:\n\n${appVendasUrl}`)
      }

      setSelectedSubmenuIndex(0)
      return
    } 
    
    if (item.route) {
      const returnParams = `?returnModule=${selectedModuleIndex}&returnSubmenu=${submenuIndex}`
      router.push(item.route + returnParams)
    }
  }

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const currentModule = modules[selectedModuleIndex]
      const submenus = currentModule?.submenus || []

  // Calcular modulos visiveis para navegacao correta
  const visibleMods = modules
  .map((module, realIndex) => ({ ...module, realIndex }))
  .filter((module) => {
    if (module.id === "desenvolvedor") return isEmpresaDesenvolvedora
    if (module.id === "producao") return usaProducao
    return true
  })

      if (navigationLevel === "menu") {
        if (e.key === "ArrowDown") {
          e.preventDefault()
          // Navegar para o proximo modulo visivel
          const currentVisibleIdx = visibleMods.findIndex(m => m.realIndex === selectedModuleIndex)
          const nextVisibleIdx = Math.min(currentVisibleIdx + 1, visibleMods.length - 1)
          setSelectedModuleIndex(visibleMods[nextVisibleIdx].realIndex)
        } else if (e.key === "ArrowUp") {
          e.preventDefault()
          const currentVisibleIdx = visibleMods.findIndex(m => m.realIndex === selectedModuleIndex)
          const prevVisibleIdx = Math.max(currentVisibleIdx - 1, 0)
          setSelectedModuleIndex(visibleMods[prevVisibleIdx].realIndex)
        } else if (e.key === "Enter") {
          e.preventDefault()
          setNavigationLevel("submenus")
          setSelectedSubmenuIndex(0)
        }
      } else if (navigationLevel === "submenus") {
        if (e.key === "ArrowDown") {
          e.preventDefault()
          setSelectedSubmenuIndex((prev) => Math.min(prev + 1, submenus.length))
        } else if (e.key === "ArrowUp") {
          e.preventDefault()
          setSelectedSubmenuIndex((prev) => Math.max(prev - 1, 0))
        } else if (e.key === "ArrowLeft") {
          e.preventDefault()
          setNavigationLevel("menu")
        } else if (e.key === "Enter") {
          e.preventDefault()
          if (selectedSubmenuIndex === submenus.length) {
            setNavigationLevel("menu")
          } else {
            const selectedItem = submenus[selectedSubmenuIndex]
            if (selectedItem) {
              handleSubmenuAction(selectedItem, selectedSubmenuIndex)
            }
          }
        }
      }
    },
    [navigationLevel, selectedModuleIndex, selectedSubmenuIndex, router, isEmpresaDesenvolvedora, usaProducao],
  )

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  // Bloquear F11 e ESC para evitar deslocamentos de tela
  useEffect(() => {
    const bloquearTeclasNavegador = (e: KeyboardEvent) => {
      // Bloquear F11 (fullscreen toggle do navegador)
      if (e.key === "F11") {
        e.preventDefault()
        e.stopPropagation()
        return false
      }
      // Bloquear ESC apenas se estiver em fullscreen (para não sair do fullscreen)
      if (e.key === "Escape" && document.fullscreenElement) {
        e.preventDefault()
        e.stopPropagation()
        return false
      }
    }
    
    // Usar capture: true para interceptar antes de qualquer outro handler
    window.addEventListener("keydown", bloquearTeclasNavegador, { capture: true })
    return () => window.removeEventListener("keydown", bloquearTeclasNavegador, { capture: true })
  }, [])

  // Tentar abrir em fullscreen automaticamente ao carregar
  useEffect(() => {
    const tryFullscreen = async () => {
      try {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          // Só tenta fullscreen se o usuário já interagiu com a página (click)
          const handleFirstClick = async () => {
            try {
              await document.documentElement.requestFullscreen()
            } catch (e) {
              // Fullscreen pode falhar silenciosamente
            }
            document.removeEventListener('click', handleFirstClick)
          }
          document.addEventListener('click', handleFirstClick, { once: true })
        }
      } catch (e) {
        // Ignora erro de fullscreen
      }
    }
    tryFullscreen()
  }, [])

  useEffect(() => {
    if (submenuContainerRef.current && navigationLevel === "submenus") {
      const container = submenuContainerRef.current
      const selectedElement = container.querySelector(`[data-index="${selectedSubmenuIndex}"]`)
      if (selectedElement) {
        selectedElement.scrollIntoView({ behavior: "smooth", block: "nearest" })
      }
    }
  }, [selectedSubmenuIndex, navigationLevel])

  // Auto-scroll no menu lateral quando navegar com teclado
  useEffect(() => {
    if (menuContainerRef.current && navigationLevel === "menu") {
      const container = menuContainerRef.current
      const selectedElement = container.querySelector(`[data-menu-index="${selectedModuleIndex}"]`)
      if (selectedElement) {
        selectedElement.scrollIntoView({ behavior: "smooth", block: "nearest" })
      }
    }
  }, [selectedModuleIndex, navigationLevel])

const handleLogout = async () => {
    // Limpar todas as sessões e dados locais
    sessionStorage.clear()
    localStorage.removeItem("operador")
    localStorage.removeItem("usuario_sistema")
    localStorage.removeItem("empresa")
    localStorage.removeItem("licenca")
    localStorage.removeItem("sessao_empresa")
    
    await supabase.auth.signOut()
    router.push("/auth/login")
  }

  // Filtrar modulos visiveis e usar indices reais do array original
  const visibleModules = modules
  .map((module, realIndex) => ({ ...module, realIndex }))
  .filter((module) => {
    if (module.id === "desenvolvedor") return isEmpresaDesenvolvedora
    if (module.id === "producao") return usaProducao
    return true
  })

  const currentModule = modules[selectedModuleIndex]
  const submenus = currentModule?.submenus || []

  return (
    <div className="h-screen w-screen flex flex-col bg-gray-900 overflow-hidden">
      <header className="h-14 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          {empresaLogotipo ? (
            <img 
              src={empresaLogotipo || "/placeholder.svg"} 
              alt="Logo" 
              className="w-9 h-9 rounded-lg object-contain bg-white"
            />
          ) : (
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-lg">R</span>
            </div>
          )}
          <div>
            <h1 className="text-white font-semibold text-sm">Retaguarda</h1>
            <p className="text-gray-400 text-xs">Sistema de Gestão Empresarial</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-gray-300 text-sm">{currentTime.toLocaleDateString("pt-BR")}</span>
          <span className="bg-gray-700 text-white px-3 py-1 rounded text-sm font-mono">
            {currentTime.toLocaleTimeString("pt-BR")}
          </span>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <aside className="w-48 bg-gray-800 border-r border-gray-700 flex flex-col flex-shrink-0">
          {/* Título Menu */}
          <div className="px-4 py-3 border-b border-gray-700">
            <h2 className="text-gray-400 text-xs font-semibold uppercase tracking-wider" translate="no">Menu</h2>
          </div>
          <nav ref={menuContainerRef as React.RefObject<HTMLElement>} className="flex-1 py-2 overflow-y-auto">
            {visibleModules.map((module) => {
              const IconComponent = module.icon
              const isSelected = selectedModuleIndex === module.realIndex
              return (
                <button
                  key={module.id}
                  data-menu-index={module.realIndex}
                  onClick={() => {
                    // Clique simples: seleciona o módulo
                    setSelectedModuleIndex(module.realIndex)
                    // Se já estava selecionado, abre os submenus
                    if (isSelected || navigationLevel === "submenus") {
                      setNavigationLevel("submenus")
                      setSelectedSubmenuIndex(0)
                    }
                  }}
                  onDoubleClick={() => {
                    // Duplo clique: seleciona e abre os submenus diretamente
                    setSelectedModuleIndex(module.realIndex)
                    setNavigationLevel("submenus")
                    setSelectedSubmenuIndex(0)
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    isSelected ? "bg-blue-600 text-white" : "text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  <IconComponent className="h-5 w-5 flex-shrink-0" />
                  <span className="text-sm font-medium truncate">{module.name}</span>
                </button>
              )
            })}
          </nav>

          <div className="border-t border-gray-700 p-3">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 bg-gray-600 rounded-full flex items-center justify-center">
                <Users className="h-4 w-4 text-gray-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white text-sm font-medium truncate">{operador?.nome || "Administrador"}</p>
                <p className="text-green-400 text-xs">Online</p>
              </div>
              {operador?.id && operador?.empresa_id && (
                <CorreioBadge 
                  operadorId={operador.id} 
                  empresaId={operador.empresa_id}
                  className="text-gray-300 hover:bg-gray-700"
                />
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleLogout}
                className="flex-1 flex items-center gap-2 px-3 py-2 text-gray-300 hover:bg-gray-700 rounded transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span className="text-sm">Sair</span>
              </button>
              <AutoAjudaButton variant="sidebar" />
            </div>
          </div>
        </aside>

        <main className="flex-1 bg-gray-900 flex flex-col overflow-hidden">
          {navigationLevel === "menu" ? (
            <div className="flex-1 flex flex-col items-center justify-center">
              {empresaLogotipo ? (
                <img 
                  src={empresaLogotipo || "/placeholder.svg"} 
                  alt="Logo da Empresa" 
                  className="w-32 h-32 rounded-2xl object-contain bg-white p-2 mb-6"
                />
              ) : (
                <div className="w-24 h-24 bg-blue-600 rounded-2xl flex items-center justify-center mb-6">
                  <span className="text-white font-bold text-5xl">R</span>
                </div>
              )}
              <h2 className="text-3xl font-bold text-white mb-2">Bem-vindo ao Retaguarda</h2>
              <p className="text-gray-400 mb-8">Sistema de Gestão Empresarial</p>
              <div className="flex flex-col items-center gap-2 text-gray-500 text-sm">
  <div className="flex items-center gap-2">
  <ChevronUp className="h-4 w-4" />
  <ChevronDown className="h-4 w-4" />
  <span>Navegue pelo menu</span>
  </div>
  <div className="flex items-center gap-2">
  <span className="px-2 py-0.5 bg-gray-700 rounded text-xs">Enter</span>
  <span>Selecionar módulo</span>
  </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col p-6 overflow-hidden">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-white">{currentModule?.name}</h2>
                <p className="text-gray-400 text-sm">Selecione uma opção abaixo</p>
              </div>

              <div
                ref={submenuContainerRef}
                className="flex-1 overflow-y-auto grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 content-start"
              >
                {submenus.map((item, index) => {
                  const IconComponent = item.icon
                  const isSelected = selectedSubmenuIndex === index
                  
                  // Verificar compartilhamento apenas para o módulo CADASTROS
                  const isCadastrosModule = currentModule?.id === "cadastros"
                  const mostrarCompartilhamento = isCadastrosModule && !cardsExcluidos.includes(item.id)
                  const campoCompartilhamento = compartilhamentoMap[item.id]
                  const isCompartilhado = campoCompartilhamento 
                    ? (parametrosCompartilhamento[campoCompartilhamento] !== undefined 
                        ? parametrosCompartilhamento[campoCompartilhamento] 
                        : true) 
                    : false
                  
                  return (
                    <button
                      key={item.id}
                      data-index={index}
                      onClick={() => {
                        if (item.route !== "EXTERNAL_APP_VENDAS") {
                          setSelectedSubmenuIndex(index)
                        }
                        handleSubmenuAction(item, index)
                      }}
                      className={`flex flex-col items-start p-4 rounded-xl transition-all ${
                        isSelected
                          ? "bg-blue-600 text-white shadow-lg shadow-blue-500/25"
                          : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                      }`}
                    >
                      <IconComponent className="h-6 w-6 mb-3" />
                      <span className="text-sm font-medium">{item.name}</span>
                      {mostrarCompartilhamento && (
                        <span className={`text-xs mt-1 ${isSelected ? "text-blue-200" : isCompartilhado ? "text-green-400" : "text-orange-400"}`}>
                          {isCompartilhado ? "Compartilhado" : "Não Compartilhado"}
                        </span>
                      )}
                    </button>
                  )
                })}

                <button
                  data-index={submenus.length}
                  onClick={() => setNavigationLevel("menu")}
                  className={`flex flex-col items-start p-4 rounded-xl transition-all ${
                    selectedSubmenuIndex === submenus.length
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-500/25"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  <ArrowLeft className="h-6 w-6 mb-3" />
                  <span className="text-sm font-medium">Voltar</span>
                </button>
              </div>

              <div className="mt-4 flex justify-center gap-6 text-gray-500 text-xs">
                <div className="flex items-center gap-1">
                  <ChevronUp className="h-3 w-3" />
                  <ChevronDown className="h-3 w-3" />
                  <span>Navegar</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-0.5 bg-gray-700 rounded text-xs">Enter</span>
                  <span>Abrir</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="px-1.5 py-0.5 bg-gray-700 rounded text-xs">Esc</span>
                  <span>Voltar</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <footer className="h-10 bg-gray-800 border-t border-gray-700 flex items-center justify-between px-4 flex-shrink-0">
        <span className="text-gray-400 text-sm">{diasSemana[currentTime.getDay()]}</span>
        <span className="text-gray-400 text-sm">Licenciado para: {empresaNome}</span>
        <span className="text-gray-400 text-sm">v1.0.0</span>
      </footer>
    </div>
  )
}

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <DashboardContent />
    </Suspense>
  )
}
