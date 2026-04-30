"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Package, 
  Users, 
  TrendingUp, 
  Bell, 
  LogOut, 
  MessageSquare, 
  FileText, 
  Home, 
  BarChart3,
  MoreHorizontal,
  Building2,
  Send,
  ClipboardList,
  Coins,
  CreditCard,
  Table
} from "lucide-react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"

interface Representante {
  id: number
  nome: string
  codigo: string
  tipo: string
  empresa_id: string
  empresa_nome?: string
  empresa_logo?: string
}

interface CondicaoFaturamento {
  id: number
  codigo: number
  descricao: string
  parcelas: number
  intervalo_dias: number
  entrada_percentual: number
}

interface TabelaFlutuante {
  id: number
  letra: string
  descricao: string
  percentual_acrescimo: number
}

export default function AppVendasDashboard() {
  const [representante, setRepresentante] = useState<Representante | null>(null)
  const [stats, setStats] = useState({
    clientes: 0,
    pedidos: 0,
    combos: 0,
    comissao: 0,
    propostas_pendentes: 0,
    saldo_credito: 0,
  })
  const [dialogNovoPedido, setDialogNovoPedido] = useState(false)
  const [condicoesFaturamento, setCondicoesFaturamento] = useState<CondicaoFaturamento[]>([])
  const [tabelasFlutuantes, setTabelasFlutuantes] = useState<TabelaFlutuante[]>([])
  const [condicaoSelecionada, setCondicaoSelecionada] = useState("")
  const [tabelaSelecionada, setTabelaSelecionada] = useState("")
  const [etapaSelecionada, setEtapaSelecionada] = useState<"condicao" | "tabela">("condicao")
  const [prazoPersonalizado, setPrazoPersonalizado] = useState(false)
  const [prazoPersonalizadoDias, setPrazoPersonalizadoDias] = useState("")
  const router = useRouter()

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    const rep = JSON.parse(repData)
    setRepresentante(rep)

    async function loadStats() {
      const supabase = createClient()

      // Buscar clientes vinculados na tabela clientes_representantes
      const { data: vinculos } = await supabase
        .from("clientes_representantes")
        .select("cliente_id")
        .eq("representante_id", rep.id)
        .eq("ativo", true)

      // Buscar clientes onde vendedor_id = representante.id (codigo do representante)
      const { data: clientesDireto } = await supabase
        .from("clientes")
        .select("id")
        .eq("vendedor_id", rep.id)
        .eq("ativo", true)

      const totalClientes = (vinculos?.length || 0) + (clientesDireto?.length || 0)

      const { data: pedidos } = await supabase
        .from("pedidos_representantes")
        .select("id")
        .eq("representante_id", rep.id)

      const { data: repData } = await supabase
        .from("representantes")
        .select("comissao_percentual")
        .eq("id", rep.id)
        .single()

      const { count: combosCount } = await supabase
        .from("composicoes")
        .select("*", { count: "exact", head: true })
        .eq("ativa", true)

      // Buscar propostas pendentes (retornadas pelo cliente, aguardando envio)
      const { count: propostasPendentes } = await supabase
        .from("propostas_representante")
        .select("*", { count: "exact", head: true })
        .eq("representante_id", rep.id)
        .eq("status", "assinada")
      
      // Buscar saldo de credito do vendedor
      const { data: vendedorData } = await supabase
        .from("vendedores")
        .select("saldo_credito_total")
        .eq("id", rep.id)
        .single()

      setStats({
        clientes: totalClientes,
        pedidos: pedidos?.length || 0,
        combos: combosCount || 0,
        comissao: repData?.comissao_percentual || 0,
        propostas_pendentes: propostasPendentes || 0,
        saldo_credito: vendedorData?.saldo_credito_total || 0,
      })
    }

    loadStats()

    // Carregar condicoes de faturamento e tabelas flutuantes via API (bypassa RLS)
    async function loadOpcoesPedido() {
      try {
        const repData = localStorage.getItem("representante_app")
        const empresaId = repData ? JSON.parse(repData).empresa_id : null
        
        const url = empresaId 
          ? `/api/app-vendas/opcoes-pedido?empresa_id=${empresaId}`
          : `/api/app-vendas/opcoes-pedido`
        
        const response = await fetch(url)
        const data = await response.json()
        
        if (data.condicoes && data.condicoes.length > 0) {
          setCondicoesFaturamento(data.condicoes.map((c: any) => ({
            id: c.id,
            codigo: c.codigo,
            descricao: c.descricao,
            parcelas: c.quantidade_parcelas || 1,
            intervalo_dias: c.intervalo_dias || 0,
            entrada_percentual: c.percentual_entrada || 0
          })))
        }
        
        if (data.tabelas) {
          setTabelasFlutuantes(data.tabelas)
        }
      } catch (error) {
        console.error("[v0] Erro ao carregar opcoes:", error)
      }
    }

    loadOpcoesPedido()
  }, [router])

  function handleAbrirNovoPedido() {
    setEtapaSelecionada("condicao")
    setCondicaoSelecionada("")
    setTabelaSelecionada("")
    setPrazoPersonalizado(false)
    setPrazoPersonalizadoDias("")
    setDialogNovoPedido(true)
  }

  function handleAvancarParaTabela() {
    if (!condicaoSelecionada && !prazoPersonalizado) return
    if (prazoPersonalizado && !prazoPersonalizadoDias) return
    setEtapaSelecionada("tabela")
  }

  function handleConfirmarNovoPedido() {
    if (!condicaoSelecionada && !prazoPersonalizado) return
    if (prazoPersonalizado && !prazoPersonalizadoDias) return
    
    // Salvar no localStorage para usar na criacao do pedido
    localStorage.setItem("pedido_config", JSON.stringify({
      condicao_faturamento_id: prazoPersonalizado ? null : condicaoSelecionada,
      tabela_preco: tabelaSelecionada || "A",
      prazo_personalizado: prazoPersonalizado,
      prazo_personalizado_dias: prazoPersonalizado ? Number(prazoPersonalizadoDias) : null
    }))
    setDialogNovoPedido(false)
    router.push("/app-vendas/clientes?selecionar=true")
  }

  function handleLogout() {
    localStorage.removeItem("representante_app")
    router.push("/app-vendas/login")
  }

  if (!representante) {
    return null
  }

  const primeiroNome = representante.nome?.split(" ")[0] || "Usuario"

  return (
    <div className="h-dvh flex flex-col bg-gray-50 overflow-hidden">
      {/* Header Fixo */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Logo da Empresa */}
              {representante.empresa_logo ? (
                <div className="h-10 w-10 relative flex-shrink-0">
                  <Image
                    src={representante.empresa_logo}
                    alt={representante.empresa_nome || "Empresa"}
                    fill
                    className="object-contain rounded-lg"
                  />
                </div>
              ) : (
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center flex-shrink-0">
                  <Building2 className="h-5 w-5 text-white" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Ola,</p>
                <p className="font-bold text-sm uppercase">{primeiroNome}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button className="p-2 rounded-full hover:bg-gray-100">
                <Bell className="h-5 w-5 text-muted-foreground" />
              </button>
              <button onClick={handleLogout} className="p-2 rounded-full hover:bg-gray-100">
                <LogOut className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Conteudo Principal - Tela Fixa */}
      <main className="flex-1 overflow-hidden p-4 flex flex-col">
        {/* Botao Novo Pedido - Grande e Verde - Abre dialog de configuracao */}
        <button onClick={handleAbrirNovoPedido} className="block mb-4 flex-shrink-0 w-full text-left">
          <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white p-4 hover:from-green-600 hover:to-green-700 transition-all shadow-lg">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
                <FileText className="h-6 w-6" />
              </div>
              <div>
                <p className="font-bold text-lg">Novo Pedido</p>
                <p className="text-sm text-white/80">Toque para iniciar</p>
              </div>
            </div>
          </Card>
        </button>

        {/* Grid de Menu 3x2 - Cards que expandem */}
        <div className="grid grid-cols-3 grid-rows-2 gap-3 flex-1 min-h-0">
          {/* Linha 1 */}
          <Link href="/app-vendas/painel" className="block h-full">
            <Card className="h-full flex flex-col items-center justify-center p-3 hover:bg-gray-50 transition-colors">
              <div className="w-11 h-11 bg-purple-100 rounded-full flex items-center justify-center mb-2">
                <BarChart3 className="h-5 w-5 text-purple-600" />
              </div>
              <span className="text-sm font-medium text-center">Painel</span>
            </Card>
          </Link>

          <Link href="/app-vendas/clientes" className="block h-full">
            <Card className="h-full flex flex-col items-center justify-center p-3 hover:bg-gray-50 transition-colors">
              <div className="w-11 h-11 bg-blue-100 rounded-full flex items-center justify-center mb-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <span className="text-sm font-medium text-center">Clientes</span>
              {stats.clientes > 0 && (
                <span className="text-xs text-muted-foreground">{stats.clientes}</span>
              )}
            </Card>
          </Link>

          <Link href="/app-vendas/produtos" className="block h-full">
            <Card className="h-full flex flex-col items-center justify-center p-3 hover:bg-gray-50 transition-colors">
              <div className="w-11 h-11 bg-orange-100 rounded-full flex items-center justify-center mb-2">
                <Package className="h-5 w-5 text-orange-600" />
              </div>
              <span className="text-sm font-medium text-center">Catalogo</span>
            </Card>
          </Link>

          {/* Linha 2 */}
          <Link href="/app-vendas/ofertas" className="block h-full">
            <Card className="h-full flex flex-col items-center justify-center p-3 hover:bg-gray-50 transition-colors">
              <div className="w-11 h-11 bg-pink-100 rounded-full flex items-center justify-center mb-2">
                <TrendingUp className="h-5 w-5 text-pink-600" />
              </div>
              <span className="text-sm font-medium text-center">Ofertas</span>
              {stats.combos > 0 && (
                <span className="text-xs text-muted-foreground">{stats.combos} combos</span>
              )}
            </Card>
          </Link>

          <Link href="/app-vendas/mensagens" className="block h-full">
            <Card className="h-full flex flex-col items-center justify-center p-3 hover:bg-gray-50 transition-colors">
              <div className="w-11 h-11 bg-cyan-100 rounded-full flex items-center justify-center mb-2">
                <MessageSquare className="h-5 w-5 text-cyan-600" />
              </div>
              <span className="text-sm font-medium text-center">Mensagens</span>
            </Card>
          </Link>

          <Link href="/app-vendas/titulos" className="block h-full">
            <Card className="h-full flex flex-col items-center justify-center p-3 hover:bg-gray-50 transition-colors">
              <div className="w-11 h-11 bg-gray-200 rounded-full flex items-center justify-center mb-2">
                <FileText className="h-5 w-5 text-gray-600" />
              </div>
              <span className="text-sm font-medium text-center">Titulos</span>
            </Card>
          </Link>
        </div>
        
        {/* Card de Saldo de Creditos */}
        <Link href="/app-vendas/creditos" className="block mt-3 flex-shrink-0">
          <Card className="bg-gradient-to-r from-amber-400 to-amber-500 text-white p-3 hover:from-amber-500 hover:to-amber-600 transition-all shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <Coins className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-base">Meus Creditos</p>
                <p className="text-xs text-white/80">Saldo disponivel para uso</p>
              </div>
              <div className="bg-white text-amber-600 rounded-full px-3 py-1 text-sm font-bold">
                R$ {stats.saldo_credito.toFixed(2)}
              </div>
            </div>
          </Card>
        </Link>

        {/* Botao Gerar Propostas */}
        <Link href="/app-vendas/propostas" className="block mt-3 flex-shrink-0">
          <Card className="bg-gradient-to-r from-emerald-400 to-emerald-500 text-white p-3 hover:from-emerald-500 hover:to-emerald-600 transition-all shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <Send className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="font-bold text-base">Gerar Propostas</p>
                <p className="text-xs text-white/80">Envie propostas personalizadas para seus clientes</p>
              </div>
              {stats.propostas_pendentes > 0 && (
                <div className="bg-white text-emerald-600 rounded-full px-2 py-1 text-xs font-bold">
                  {stats.propostas_pendentes} pendentes
                </div>
              )}
            </div>
          </Card>
        </Link>
      </main>

      {/* Rodape Fixo com 5 Icones de Atalho */}
      <footer className="bg-white border-t flex-shrink-0">
        <nav className="flex items-center justify-around h-16 relative">
          <Link href="/app-vendas/dashboard" className="flex flex-col items-center gap-1 p-2 text-primary">
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-medium">Inicio</span>
          </Link>
          
          <Link href="/app-vendas/clientes" className="flex flex-col items-center gap-1 p-2 text-muted-foreground hover:text-primary">
            <Users className="h-5 w-5" />
            <span className="text-[10px]">Clientes</span>
          </Link>

          {/* Botao Central Destacado - Abre dialog de configuracao */}
          <button onClick={handleAbrirNovoPedido} className="flex flex-col items-center -mt-5">
            <div className="w-14 h-14 bg-gray-900 rounded-full flex items-center justify-center shadow-lg">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <span className="text-[10px] mt-1 font-medium">Pedido</span>
          </button>
          
          <Link href="/app-vendas/produtos" className="flex flex-col items-center gap-1 p-2 text-muted-foreground hover:text-primary">
            <Package className="h-5 w-5" />
            <span className="text-[10px]">Produtos</span>
          </Link>
          
          <Link href="/app-vendas/configuracoes" className="flex flex-col items-center gap-1 p-2 text-muted-foreground hover:text-primary">
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[10px]">Mais</span>
          </Link>
        </nav>
      </footer>

      {/* Dialog para Configurar Novo Pedido */}
      <Dialog open={dialogNovoPedido} onOpenChange={setDialogNovoPedido}>
        <DialogContent className="max-w-sm mx-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {etapaSelecionada === "condicao" ? (
                <>
                  <CreditCard className="h-5 w-5 text-primary" />
                  Condicao de Faturamento
                </>
              ) : (
                <>
                  <Table className="h-5 w-5 text-primary" />
                  Tabela de Preco
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {etapaSelecionada === "condicao" 
                ? "Selecione a forma de pagamento para este pedido"
                : "Selecione a tabela de preco a ser aplicada"
              }
            </DialogDescription>
          </DialogHeader>

          {etapaSelecionada === "condicao" ? (
            <div className="space-y-4">
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {condicoesFaturamento.length > 0 ? (
                  <>
                    {condicoesFaturamento.map((cond) => (
                      <button
                        key={cond.id}
                        onClick={() => {
                          setCondicaoSelecionada(cond.id.toString())
                          setPrazoPersonalizado(false)
                        }}
                        className={`w-full p-3 rounded-lg border text-left transition-all ${
                          condicaoSelecionada === cond.id.toString() && !prazoPersonalizado
                            ? "border-primary bg-primary/5"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <div className="font-medium">{cond.descricao}</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {cond.parcelas > 1 
                            ? `${cond.parcelas}x com intervalo de ${cond.intervalo_dias} dias`
                            : "Pagamento a vista"
                          }
                          {cond.entrada_percentual > 0 && ` - Entrada de ${cond.entrada_percentual}%`}
                        </div>
                      </button>
                    ))}
                    
                    {/* Opção de Prazo Personalizado (X dias) */}
                    <button
                      onClick={() => {
                        setPrazoPersonalizado(true)
                        setCondicaoSelecionada("")
                      }}
                      className={`w-full p-3 rounded-lg border text-left transition-all ${
                        prazoPersonalizado
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-medium">Prazo Personalizado</div>
                        <Badge variant="outline" className="text-xs">
                          Dias
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        Informe o numero de dias para faturamento
                      </div>
                      {prazoPersonalizado && (
                        <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                          <Input
                            type="number"
                            min="0"
                            placeholder="Digite os dias (ex: 7, 15, 45)"
                            value={prazoPersonalizadoDias}
                            onChange={(e) => setPrazoPersonalizadoDias(e.target.value)}
                            className="h-9"
                          />
                          <p className="text-xs text-orange-600 mt-1">
                            Prazo personalizado sera analisado pelo credito
                          </p>
                        </div>
                      )}
                    </button>
                  </>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <CreditCard className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p>Nenhuma condicao de faturamento cadastrada</p>
                    <p className="text-xs mt-1">Entre em contato com o administrador</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline"
                  onClick={() => setDialogNovoPedido(false)} 
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={handleAvancarParaTabela} 
                  className="flex-1" 
                  disabled={!condicaoSelecionada && !(prazoPersonalizado && prazoPersonalizadoDias)}
                >
                  Proximo
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                {tabelasFlutuantes.length > 0 ? (
                  tabelasFlutuantes.map((tabela) => (
                    <button
                      key={tabela.id}
                      onClick={() => setTabelaSelecionada(tabela.letra)}
                      className={`w-full p-3 rounded-lg border text-left transition-all ${
                        tabelaSelecionada === tabela.letra
                          ? "border-primary bg-primary/5"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-medium">Tabela {tabela.letra}</div>
                        {tabela.percentual_acrescimo > 0 && (
                          <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
                            +{tabela.percentual_acrescimo}%
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        {tabela.descricao}
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="text-center py-4 text-muted-foreground">
                    <p>Nenhuma tabela de preco cadastrada</p>
                    <p className="text-xs mt-1">Sera usado o preco padrao dos produtos</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  onClick={() => setEtapaSelecionada("condicao")} 
                  className="flex-1"
                >
                  Voltar
                </Button>
                <Button 
                  onClick={handleConfirmarNovoPedido} 
                  className="flex-1"
                >
                  Iniciar Pedido
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
