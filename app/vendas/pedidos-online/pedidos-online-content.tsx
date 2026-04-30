"use client"

import React from "react"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  Search, Filter, Eye, XCircle, RefreshCw, 
  Clock, Package, CheckCircle, User, Phone, MapPin 
} from "lucide-react"
import { getDataBrasil } from "@/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface PedidoOnline {
  id: string
  numero_pedido: number
  cliente_nome: string
  cliente_telefone: string
  valor_total: number
  status: string
  created_at: string
  observacoes?: string
  filiais?: { codigo: string; nome: string }
  pedidos_online_itens: {
    id: string
    quantidade: number
    preco_unitario: number
    subtotal: number
    produtos: { codigo: string; descricao: string }
  }[]
}

interface Props {
  pedidosIniciais: PedidoOnline[]
  filiais: Filial[]
  empresaId: string
}

export function PedidosOnlineContent({ pedidosIniciais, filiais, empresaId }: Props) {
  const [pedidos, setPedidos] = useState<PedidoOnline[]>(pedidosIniciais)
  const [filtroStatus, setFiltroStatus] = useState<string>("TODOS")
  const [filtroFilial, setFiltroFilial] = useState<string>("")
  const [busca, setBusca] = useState("")
  const [loading, setLoading] = useState(false)
  const [pedidoDetalhe, setPedidoDetalhe] = useState<PedidoOnline | null>(null)

  const supabase = createClient()

  const recarregarPedidos = async () => {
    setLoading(true)
    try {
      let query = supabase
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
        .eq("empresa_id", empresaId)
        .order("created_at", { ascending: false })
        .limit(100)

      if (filtroStatus !== "TODOS") {
        query = query.eq("status", filtroStatus)
      }

      if (filtroFilial) {
        query = query.eq("filial_id", filtroFilial)
      }

      if (busca) {
        query = query.or(`cliente_nome.ilike.%${busca}%,cliente_telefone.ilike.%${busca}%`)
      }

      const { data, error } = await query

      if (error) throw error
      setPedidos(data || [])
    } catch (err) {
      console.error("Erro ao recarregar pedidos:", err)
    } finally {
      setLoading(false)
    }
  }

  const cancelarPedido = async (pedidoId: string) => {
    if (!confirm("Tem certeza que deseja cancelar este pedido?")) return

    try {
      const { error } = await supabase
        .from("pedidos_online")
        .update({ status: "CANCELADO", updated_at: getDataBrasil() })
        .eq("id", pedidoId)

      if (error) throw error

      setPedidos(prev => prev.map(p => 
        p.id === pedidoId ? { ...p, status: "CANCELADO" } : p
      ))
    } catch (err) {
      console.error("Erro ao cancelar pedido:", err)
      alert("Erro ao cancelar pedido")
    }
  }

  const formatarData = (data: string) => {
    return new Date(data).toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const formatarMoeda = (valor: number) => {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  const getStatusBadge = (status: string) => {
    const configs: Record<string, { bg: string; text: string; icon: React.ReactNode; label: string }> = {
      PENDENTE: { bg: "bg-yellow-100", text: "text-yellow-800", icon: <Clock className="h-3 w-3" />, label: "Pendente" },
      IMPORTADO: { bg: "bg-blue-100", text: "text-blue-800", icon: <Package className="h-3 w-3" />, label: "Importado" },
      FINALIZADO: { bg: "bg-green-100", text: "text-green-800", icon: <CheckCircle className="h-3 w-3" />, label: "Finalizado" },
      CANCELADO: { bg: "bg-red-100", text: "text-red-800", icon: <XCircle className="h-3 w-3" />, label: "Cancelado" },
    }
    const config = configs[status] || configs.PENDENTE
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
        {config.icon}
        {config.label}
      </span>
    )
  }

  const pedidosFiltrados = pedidos.filter(p => {
    if (filtroStatus !== "TODOS" && p.status !== filtroStatus) return false
    if (filtroFilial && p.filiais?.codigo !== filtroFilial) return false
    if (busca) {
      const termoBusca = busca.toLowerCase()
      return (
        p.cliente_nome.toLowerCase().includes(termoBusca) ||
        p.cliente_telefone.includes(termoBusca) ||
        p.numero_pedido.toString().includes(termoBusca)
      )
    }
    return true
  })

  return (
    <>
      {/* Filtros */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-sm font-medium mb-1">Buscar</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Nome, telefone ou número..."
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                value={filtroStatus}
                onChange={e => setFiltroStatus(e.target.value)}
                className="h-10 px-3 border rounded-md"
              >
                <option value="TODOS">Todos</option>
                <option value="PENDENTE">Pendentes</option>
                <option value="IMPORTADO">Importados</option>
                <option value="FINALIZADO">Finalizados</option>
                <option value="CANCELADO">Cancelados</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Filial</label>
              <select
                value={filtroFilial}
                onChange={e => setFiltroFilial(e.target.value)}
                className="h-10 px-3 border rounded-md"
              >
                <option value="">Todas</option>
                {filiais.map(f => (
                  <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                ))}
              </select>
            </div>

            <Button onClick={recarregarPedidos} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
              Atualizar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabela de pedidos */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium">#</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Cliente</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Filial</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Itens</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Valor</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Data</th>
                  <th className="px-4 py-3 text-left text-sm font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {pedidosFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                      Nenhum pedido encontrado
                    </td>
                  </tr>
                ) : (
                  pedidosFiltrados.map(pedido => (
                    <tr key={pedido.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-bold">#{pedido.numero_pedido}</td>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium">{pedido.cliente_nome}</p>
                          <p className="text-sm text-muted-foreground">{pedido.cliente_telefone}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {pedido.filiais?.codigo} - {pedido.filiais?.nome}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {pedido.pedidos_online_itens?.length || 0} item(ns)
                      </td>
                      <td className="px-4 py-3 font-bold text-green-600">
                        {formatarMoeda(pedido.valor_total)}
                      </td>
                      <td className="px-4 py-3">{getStatusBadge(pedido.status)}</td>
                      <td className="px-4 py-3 text-sm">{formatarData(pedido.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPedidoDetalhe(pedido)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {pedido.status === "PENDENTE" && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => cancelarPedido(pedido.id)}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog de detalhes */}
      <Dialog open={!!pedidoDetalhe} onOpenChange={() => setPedidoDetalhe(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Pedido #{pedidoDetalhe?.numero_pedido}</DialogTitle>
          </DialogHeader>

          {pedidoDetalhe && (
            <div className="space-y-4">
              {/* Info do cliente */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span>{pedidoDetalhe.cliente_nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span>{pedidoDetalhe.cliente_telefone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>{pedidoDetalhe.filiais?.codigo} - {pedidoDetalhe.filiais?.nome}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span>{formatarData(pedidoDetalhe.created_at)}</span>
                </div>
              </div>

              {/* Itens */}
              <div>
                <h4 className="font-medium mb-2">Itens do Pedido</h4>
                <div className="border rounded-lg divide-y">
                  {pedidoDetalhe.pedidos_online_itens?.map(item => (
                    <div key={item.id} className="p-3 flex justify-between">
                      <div>
                        <p className="font-medium">{item.produtos?.descricao}</p>
                        <p className="text-sm text-muted-foreground">
                          {item.quantidade}x {formatarMoeda(item.preco_unitario)}
                        </p>
                      </div>
                      <p className="font-bold">{formatarMoeda(item.subtotal)}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Observações */}
              {pedidoDetalhe.observacoes && (
                <div>
                  <h4 className="font-medium mb-2">Observações</h4>
                  <p className="p-3 bg-yellow-50 rounded-lg text-sm">{pedidoDetalhe.observacoes}</p>
                </div>
              )}

              {/* Total */}
              <div className="flex justify-between items-center p-4 bg-primary/10 rounded-lg">
                <span className="font-medium">Total do Pedido</span>
                <span className="text-2xl font-bold text-primary">
                  {formatarMoeda(pedidoDetalhe.valor_total)}
                </span>
              </div>

              {/* Status */}
              <div className="flex justify-center">
                {getStatusBadge(pedidoDetalhe.status)}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
