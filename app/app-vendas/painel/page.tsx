"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, TrendingUp, Target, DollarSign, ShoppingCart, Calendar, BarChart3, Eye, MessageCircle, Clock, CheckCircle, Package, Truck, FileText, RefreshCw } from "lucide-react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Representante {
  id: number
  nome: string
  empresa_id: string
}

interface Meta {
  periodo: string
  meta_valor: number
  realizado: number
  percentual: number
}

interface PedidoItem {
  id: number
  descricao: string
  quantidade: number
  preco_unitario: number
  valor_total: number
}

interface Pedido {
  id: number
  codigo: string
  created_at: string
  status: string
  valor_total: number
  valor_liquido: number
  prazo_pagamento: string
  cliente: {
    nome_fantasia: string
    razao_social: string
    telefone: string
    endereco: string
    bairro: string
    cidade: string
  }
  itens?: PedidoItem[]
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any; ordem: number }> = {
  "AGUARDANDO": { label: "Aguardando", color: "bg-yellow-500", icon: Clock, ordem: 1 },
  "PENDENTE": { label: "Pendente", color: "bg-yellow-500", icon: Clock, ordem: 1 },
  "EM_ANALISE": { label: "Em Analise", color: "bg-blue-500", icon: Eye, ordem: 2 },
  "APROVADO": { label: "Aprovado", color: "bg-green-500", icon: CheckCircle, ordem: 3 },
  "SEPARANDO": { label: "Separando", color: "bg-purple-500", icon: Package, ordem: 4 },
  "FATURADO": { label: "Faturado", color: "bg-indigo-500", icon: FileText, ordem: 5 },
  "ENVIADO": { label: "Enviado", color: "bg-cyan-500", icon: Truck, ordem: 6 },
  "ENTREGUE": { label: "Entregue", color: "bg-emerald-600", icon: CheckCircle, ordem: 7 },
  "CANCELADO": { label: "Cancelado", color: "bg-red-500", icon: Clock, ordem: 0 },
}

export default function PainelPage() {
  const [representante, setRepresentante] = useState<Representante | null>(null)
  const [loading, setLoading] = useState(true)
  const [vendas, setVendas] = useState({
    hoje: 0,
    semana: 0,
    mes: 0,
    total: 0
  })
  const [metas, setMetas] = useState<Meta[]>([])
  const [ultimosPedidos, setUltimosPedidos] = useState<Pedido[]>([])
  const [empresaData, setEmpresaData] = useState<any>(null)
  const [pedidoSelecionado, setPedidoSelecionado] = useState<Pedido | null>(null)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [carregandoItens, setCarregandoItens] = useState(false)
  const router = useRouter()

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    const rep = JSON.parse(repData)
    setRepresentante(rep)
    loadDados(rep)
  }, [router])

  async function loadDados(rep: Representante) {
    const supabase = createClient()
    // Garantir que o ID seja numero para comparacao correta com bigint no banco
    const repId = typeof rep.id === 'string' ? parseInt(rep.id, 10) : rep.id

    console.log("[v0] Carregando dados do painel para representante ID:", repId, "tipo:", typeof repId, "original:", rep.id)

    // Buscar empresa
    const { data: empresa } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", rep.empresa_id)
      .single()
    
    if (empresa) setEmpresaData(empresa)

    // Buscar TODOS os pedidos do representante primeiro para debug
    const { data: pedidos, error: erroPedidos } = await supabase
      .from("pedidos_representantes")
      .select(`
        id,
        codigo,
        valor_total,
        valor_liquido,
        created_at,
        status,
        prazo_pagamento,
        representante_id,
        clientes:cliente_id (
          nome_fantasia,
          razao_social,
          telefone,
          endereco,
          bairro,
          cidade
        )
      `)
      .eq("representante_id", repId)
      .order("created_at", { ascending: false })

    console.log("[v0] Pedidos encontrados:", pedidos?.length || 0, "Erro:", erroPedidos, "RepID usado:", repId)

    if (pedidos) {
      const hoje = new Date()
      hoje.setHours(0, 0, 0, 0)
      
      const inicioSemana = new Date(hoje)
      inicioSemana.setDate(hoje.getDate() - hoje.getDay())
      
      const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)

      let vendasHoje = 0
      let vendasSemana = 0
      let vendasMes = 0
      let vendasTotal = 0

      pedidos.forEach((p: any) => {
        const valor = Number(p.valor_liquido || p.valor_total) || 0
        const data = new Date(p.created_at)
        
        vendasTotal += valor

        if (data >= hoje) {
          vendasHoje += valor
        }
        if (data >= inicioSemana) {
          vendasSemana += valor
        }
        if (data >= inicioMes) {
          vendasMes += valor
        }
      })

      setVendas({
        hoje: vendasHoje,
        semana: vendasSemana,
        mes: vendasMes,
        total: vendasTotal
      })

      // Ultimos 5 pedidos
      const ultimos = pedidos.slice(0, 5).map((p: any) => ({
        ...p,
        cliente: p.clientes
      }))
      setUltimosPedidos(ultimos)
    }

    // Buscar metas do representante
    const { data: metasData } = await supabase
      .from("metas_representantes")
      .select("*")
      .eq("representante_id", repId)
      .order("created_at", { ascending: false })
      .limit(3)

    if (metasData && metasData.length > 0) {
      setMetas(metasData.map((m: any) => ({
        periodo: m.periodo || "Mensal",
        meta_valor: m.meta_valor || 0,
        realizado: m.realizado || 0,
        percentual: m.meta_valor > 0 ? ((m.realizado / m.meta_valor) * 100) : 0
      })))
    } else {
      // Metas simuladas se nao houver no banco
      setMetas([{
        periodo: "Este Mes",
        meta_valor: 50000,
        realizado: vendas.mes,
        percentual: 50000 > 0 ? ((vendas.mes / 50000) * 100) : 0
      }])
    }

    setLoading(false)
  }

  function formatarMoeda(valor: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL"
    }).format(valor)
  }

  function getStatusConfig(status: string) {
    const key = status?.toUpperCase() || "AGUARDANDO"
    return STATUS_CONFIG[key] || STATUS_CONFIG["AGUARDANDO"]
  }

  async function verPedido(pedido: Pedido) {
    setPedidoSelecionado(pedido)
    setDialogAberto(true)
    setCarregandoItens(true)

    const supabase = createClient()
    const { data: itens } = await supabase
      .from("pedidos_representantes_itens")
      .select("*")
      .eq("pedido_id", pedido.id)

    if (itens) {
      setPedidoSelecionado({ ...pedido, itens })
    }
    setCarregandoItens(false)
  }

  function enviarWhatsApp(pedido: Pedido) {
    const dataHoje = new Date(pedido.created_at).toLocaleDateString("pt-BR")
    let mensagem = `*${empresaData?.nome_fantasia || "EMPRESA"}*\n`
    mensagem += `_Pedido de Venda_\n\n`
    mensagem += `*Pedido:* ${pedido.codigo}\n`
    mensagem += `*Data:* ${dataHoje}\n`
    mensagem += `*Status:* ${getStatusConfig(pedido.status).label}\n\n`
    mensagem += `*Cliente:* ${pedido.cliente?.razao_social || pedido.cliente?.nome_fantasia || "Cliente"}\n`
    if (pedido.cliente?.endereco) {
      mensagem += `*Endereco:* ${pedido.cliente.endereco}, ${pedido.cliente.bairro || ""} - ${pedido.cliente.cidade || ""}\n`
    }
    mensagem += `\n*VALOR TOTAL: R$ ${(pedido.valor_liquido || pedido.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}*\n`
    if (pedido.prazo_pagamento) {
      mensagem += `*Prazo:* ${pedido.prazo_pagamento} dias\n`
    }
    mensagem += `\n_Por favor, confirme o recebimento._`

    const telefone = pedido.cliente?.telefone?.replace(/\D/g, "") || ""
    
    // Se nao tem telefone, abrir lista de contatos do WhatsApp
    let whatsUrl: string
    if (telefone) {
      whatsUrl = `https://wa.me/55${telefone}?text=${encodeURIComponent(mensagem)}`
    } else {
      // Sem telefone: abre seletor de contatos do WhatsApp
      whatsUrl = `whatsapp://send?text=${encodeURIComponent(mensagem)}`
    }
    
    // Usar window.location para garantir que funcione em mobile
    window.location.href = whatsUrl
  }

  if (!representante) return null

  return (
    <div className="h-dvh flex flex-col bg-gray-50 overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3 flex items-center gap-3">
          <Link href="/app-vendas/dashboard" className="p-2 -ml-2 rounded-full hover:bg-gray-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-bold text-lg">Painel de Vendas</h1>
            <p className="text-xs text-muted-foreground">Acompanhe seu desempenho</p>
          </div>
        </div>
      </header>

      {/* Conteudo */}
      <main className="flex-1 overflow-auto p-4 space-y-4">
        {/* Cards de Vendas */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4 bg-gradient-to-br from-green-500 to-green-600 text-white">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-4 w-4" />
              <span className="text-xs opacity-90">Hoje</span>
            </div>
            <p className="text-xl font-bold">{formatarMoeda(vendas.hoje)}</p>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-blue-500 to-blue-600 text-white">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-4 w-4" />
              <span className="text-xs opacity-90">Semana</span>
            </div>
            <p className="text-xl font-bold">{formatarMoeda(vendas.semana)}</p>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-purple-500 to-purple-600 text-white">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="h-4 w-4" />
              <span className="text-xs opacity-90">Este Mes</span>
            </div>
            <p className="text-xl font-bold">{formatarMoeda(vendas.mes)}</p>
          </Card>

          <Card className="p-4 bg-gradient-to-br from-orange-500 to-orange-600 text-white">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="h-4 w-4" />
              <span className="text-xs opacity-90">Total</span>
            </div>
            <p className="text-xl font-bold">{formatarMoeda(vendas.total)}</p>
          </Card>
        </div>

        {/* Metas */}
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Target className="h-5 w-5 text-primary" />
            <h2 className="font-bold">Metas</h2>
          </div>

          {metas.length > 0 ? (
            <div className="space-y-4">
              {metas.map((meta, index) => (
                <div key={index}>
                  <div className="flex justify-between text-sm mb-1">
                    <span>{meta.periodo}</span>
                    <span className="font-medium">{meta.percentual.toFixed(1)}%</span>
                  </div>
                  <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all ${
                        meta.percentual >= 100 
                          ? "bg-green-500" 
                          : meta.percentual >= 70 
                            ? "bg-blue-500" 
                            : "bg-orange-500"
                      }`}
                      style={{ width: `${Math.min(meta.percentual, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground mt-1">
                    <span>{formatarMoeda(meta.realizado)}</span>
                    <span>{formatarMoeda(meta.meta_valor)}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Nenhuma meta definida ainda
            </p>
          )}
        </Card>

        {/* Ultimos Pedidos */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-primary" />
              <h2 className="font-bold">Ultimos Pedidos</h2>
            </div>
            <Link href="/app-vendas/pedidos">
              <Button variant="ghost" size="sm" className="text-xs">
                Ver todos
              </Button>
            </Link>
          </div>

          {ultimosPedidos.length > 0 ? (
            <div className="space-y-3">
              {ultimosPedidos.map((pedido) => {
                const statusConfig = getStatusConfig(pedido.status)
                const StatusIcon = statusConfig.icon

                return (
                  <div key={pedido.id} className="p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{pedido.codigo}</span>
                          <Badge className={`${statusConfig.color} text-white text-[10px] px-1.5 py-0`}>
                            <StatusIcon className="h-2.5 w-2.5 mr-0.5" />
                            {statusConfig.label}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {pedido.cliente?.razao_social || pedido.cliente?.nome_fantasia || "Cliente"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-green-600">
                          R$ {(pedido.valor_liquido || pedido.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(pedido.created_at).toLocaleDateString("pt-BR")}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1 h-7 text-xs"
                        onClick={() => verPedido(pedido)}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        Ver
                      </Button>
                      <Button 
                        variant="default" 
                        size="sm" 
                        className="flex-1 h-7 text-xs bg-green-600 hover:bg-green-700"
                        onClick={() => enviarWhatsApp(pedido)}
                      >
                        <MessageCircle className="h-3 w-3 mr-1" />
                        WhatsApp
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="text-center py-6">
              <ShoppingCart className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground mb-3">Nenhum pedido ainda</p>
              <Link href="/app-vendas/clientes?selecionar=true">
                <Button size="sm">Criar Primeiro Pedido</Button>
              </Link>
            </div>
          )}
        </Card>
      </main>

      {/* Dialog de Detalhes do Pedido */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Pedido {pedidoSelecionado?.codigo}
            </DialogTitle>
          </DialogHeader>

          {pedidoSelecionado && (
            <div className="space-y-4">
              {/* Status e Data */}
              <div className="flex items-center justify-between">
                <Badge className={`${getStatusConfig(pedidoSelecionado.status).color} text-white`}>
                  {getStatusConfig(pedidoSelecionado.status).label}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  {new Date(pedidoSelecionado.created_at).toLocaleDateString("pt-BR")}
                </span>
              </div>

              {/* Cliente */}
              <Card>
                <CardContent className="p-3">
                  <p className="text-xs text-muted-foreground mb-1">Cliente</p>
                  <p className="font-medium">{pedidoSelecionado.cliente?.razao_social || pedidoSelecionado.cliente?.nome_fantasia}</p>
                  {pedidoSelecionado.cliente?.endereco && (
                    <p className="text-sm text-muted-foreground">
                      {pedidoSelecionado.cliente.endereco}, {pedidoSelecionado.cliente.bairro} - {pedidoSelecionado.cliente.cidade}
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Itens do Pedido */}
              <div>
                <p className="text-sm font-medium mb-2">Itens do Pedido</p>
                {carregandoItens ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                  </div>
                ) : pedidoSelecionado.itens && pedidoSelecionado.itens.length > 0 ? (
                  <div className="space-y-2">
                    {pedidoSelecionado.itens.map((item, idx) => (
                      <div key={item.id || idx} className="flex justify-between items-center p-2 bg-muted/50 rounded text-sm">
                        <div className="flex-1">
                          <p className="font-medium truncate">{item.descricao}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.quantidade}x R$ {item.preco_unitario?.toFixed(2)}
                          </p>
                        </div>
                        <p className="font-medium text-green-600">
                          R$ {item.valor_total?.toFixed(2)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Nenhum item encontrado
                  </p>
                )}
              </div>

              {/* Totais */}
              <Card className="bg-primary/5">
                <CardContent className="p-3">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">Total do Pedido</span>
                    <span className="text-xl font-bold text-green-600">
                      R$ {(pedidoSelecionado.valor_liquido || pedidoSelecionado.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  {pedidoSelecionado.prazo_pagamento && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Prazo: {pedidoSelecionado.prazo_pagamento} dias
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Botao WhatsApp */}
              <Button 
                className="w-full bg-green-600 hover:bg-green-700"
                onClick={() => {
                  enviarWhatsApp(pedidoSelecionado)
                  setDialogAberto(false)
                }}
              >
                <MessageCircle className="h-4 w-4 mr-2" />
                Enviar por WhatsApp
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
