"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Plus, ShoppingCart, Calendar, DollarSign, User, Eye, MessageCircle, Clock, CheckCircle, Package, Truck, FileText, RefreshCw } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface PedidoItem {
  id: number
  produto_id: string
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
  observacao: string
  prazo_pagamento: string
  cliente: {
    nome_fantasia: string
    razao_social: string
    nome_razao_social: string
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

export default function PedidosPage() {
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [loading, setLoading] = useState(true)
  const [pedidoSelecionado, setPedidoSelecionado] = useState<Pedido | null>(null)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [carregandoItens, setCarregandoItens] = useState(false)
  const [empresaData, setEmpresaData] = useState<any>(null)
  const router = useRouter()

  useEffect(() => {
    loadPedidos()
    loadEmpresa()
  }, [])

  async function loadEmpresa() {
    const repData = localStorage.getItem("representante_app")
    if (!repData) return
    const representante = JSON.parse(repData)
    
    const supabase = createClient()
    const { data } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", representante.empresa_id)
      .single()
    
    if (data) setEmpresaData(data)
  }

  async function loadPedidos() {
    setLoading(true)
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    const representante = JSON.parse(repData)
    const supabase = createClient()
    
    // Converter ID para numero para comparacao com bigint
    const repId = typeof representante.id === 'string' ? parseInt(representante.id, 10) : representante.id

    // Filtrar ultimos 7 dias
    const seteDiasAtras = new Date()
    seteDiasAtras.setDate(seteDiasAtras.getDate() - 7)

    console.log("[v0] Carregando pedidos para representante ID:", repId, "tipo:", typeof repId)
    console.log("[v0] Data filtro:", seteDiasAtras.toISOString())

    // Buscar pedidos pelo representante_id
    const { data, error } = await supabase
      .from("pedidos_representantes")
      .select(`
        id,
        codigo,
        created_at,
        status,
        valor_total,
        valor_liquido,
        observacao,
        prazo_pagamento,
        representante_id,
        clientes:cliente_id (
          nome_fantasia,
          razao_social,
          nome_razao_social,
          telefone,
          endereco,
          bairro,
          cidade
        )
      `)
      .eq("representante_id", repId)
      .gte("created_at", seteDiasAtras.toISOString())
      .order("created_at", { ascending: false })

    console.log("[v0] Resultado pedidos:", data?.length || 0, "erro:", error, "repId usado:", repId)

    if (error) {
      console.error("[v0] Erro ao carregar pedidos:", error)
    }

    if (data) {
      setPedidos(data.map((p: any) => ({
        ...p,
        cliente: p.clientes
      })))
    }

    setLoading(false)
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

  function getStatusConfig(status: string) {
    const key = status?.toUpperCase() || "AGUARDANDO"
    return STATUS_CONFIG[key] || STATUS_CONFIG["AGUARDANDO"]
  }

  function getStatusTimeline(statusAtual: string) {
    const config = getStatusConfig(statusAtual)
    const ordemAtual = config.ordem
    
    return Object.entries(STATUS_CONFIG)
      .filter(([key]) => key !== "CANCELADO" && key !== "PENDENTE")
      .sort(([, a], [, b]) => a.ordem - b.ordem)
      .map(([key, value]) => ({
        key,
        ...value,
        atingido: value.ordem <= ordemAtual,
        atual: value.ordem === ordemAtual
      }))
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b sticky top-0 z-10">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Link href="/app-vendas/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="font-semibold">Meus Pedidos</h1>
              <p className="text-xs text-muted-foreground">{pedidos.length} pedido(s) (ultimos 7 dias)</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={loadPedidos}>
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Link href="/app-vendas/pedidos/novo">
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1" />
                Novo Pedido
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Lista de Pedidos */}
      <div className="p-4 space-y-3">
        {pedidos.length === 0 ? (
          <Card className="p-8 text-center">
            <ShoppingCart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground mb-4">Nenhum pedido nos ultimos 7 dias</p>
            <Link href="/app-vendas/pedidos/novo">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Criar Primeiro Pedido
              </Button>
            </Link>
          </Card>
        ) : (
          pedidos.map((pedido) => {
            const statusConfig = getStatusConfig(pedido.status)
            const StatusIcon = statusConfig.icon

            return (
              <Card key={pedido.id} className="overflow-hidden">
                <CardContent className="p-4">
                  {/* Cabecalho do Pedido */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-lg">{pedido.codigo}</span>
                        <Badge className={`${statusConfig.color} text-white text-xs`}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusConfig.label}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                        <Calendar className="h-3 w-3" />
                        {new Date(pedido.created_at).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-green-600">
                        R$ {(pedido.valor_liquido || pedido.valor_total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>

                  {/* Cliente */}
                  <div className="flex items-center gap-2 mb-3 p-2 bg-muted/50 rounded-lg">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium truncate">
                      {pedido.cliente?.razao_social || pedido.cliente?.nome_fantasia || "Cliente"}
                    </span>
                  </div>

                  {/* Timeline de Status */}
                  <div className="mb-3">
                    <p className="text-xs text-muted-foreground mb-2">Posicao do Pedido:</p>
                    <div className="flex items-center gap-1">
                      {getStatusTimeline(pedido.status).map((step, idx) => (
                        <div key={step.key} className="flex items-center">
                          <div 
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                              step.atingido 
                                ? step.atual 
                                  ? `${step.color} text-white` 
                                  : "bg-green-500 text-white"
                                : "bg-gray-200 text-gray-500"
                            }`}
                            title={step.label}
                          >
                            {step.atingido ? <CheckCircle className="h-3 w-3" /> : idx + 1}
                          </div>
                          {idx < 6 && (
                            <div className={`w-4 h-0.5 ${step.atingido ? "bg-green-500" : "bg-gray-200"}`} />
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-[10px] text-muted-foreground">Aguard.</span>
                      <span className="text-[10px] text-muted-foreground">Entregue</span>
                    </div>
                  </div>

                  {/* Botoes de Acao */}
                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1"
                      onClick={() => verPedido(pedido)}
                    >
                      <Eye className="h-4 w-4 mr-1" />
                      Ver Detalhes
                    </Button>
                    <Button 
                      variant="default" 
                      size="sm" 
                      className="flex-1 bg-green-600 hover:bg-green-700"
                      onClick={() => enviarWhatsApp(pedido)}
                    >
                      <MessageCircle className="h-4 w-4 mr-1" />
                      WhatsApp
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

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

              {/* Observacao */}
              {pedidoSelecionado.observacao && (
                <div>
                  <p className="text-sm font-medium mb-1">Observacao</p>
                  <p className="text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                    {pedidoSelecionado.observacao}
                  </p>
                </div>
              )}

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
