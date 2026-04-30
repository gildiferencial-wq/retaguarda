"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Search, Package, Clock, User, Phone, RefreshCw } from "lucide-react"

interface PedidoOnline {
  id: string
  numero_pedido: number
  cliente_nome: string
  cliente_telefone: string
  valor_total: number
  status: string
  created_at: string
  observacoes?: string
  origem?: string
  pedidos_online_itens: {
    id: string
    produto_id: string
    quantidade: number
    preco_unitario: number
    subtotal: number
    produtos: {
      id: string
      codigo: string
      descricao: string
      preco_venda: number
    }
  }[]
}

interface ItemParaImportar {
  produto_id: string
  codigo: string
  descricao: string
  quantidade: number
  preco_unitario: number
  subtotal: number
}

export function ImportarPedidoDialog({
  open,
  onClose,
  empresaId,
  filialId,
  caixaId,
  operadorId,
  onImportarItens,
}: {
  open: boolean
  onClose: () => void
  empresaId: string
  filialId?: string
  caixaId: string
  operadorId: string
  onImportarItens: (itens: ItemParaImportar[], pedidoId: string, observacoes?: string) => Promise<void> | void
}) {
  const [numeroPedido, setNumeroPedido] = useState("")
  const [clienteNome, setClienteNome] = useState("")
  const [pedidos, setPedidos] = useState<PedidoOnline[]>([])
  const [loading, setLoading] = useState(false)
  const [importando, setImportando] = useState<string | null>(null)

  // Buscar pedidos pendentes automaticamente ao abrir
  useEffect(() => {
    if (open) {
      buscarPedidosPendentes()
    }
  }, [open])

  const buscarPedidosPendentes = async () => {
    setLoading(true)
    const supabase = createClient()

    try {
      // IMPORTANTE: Sempre filtrar por filial para garantir isolamento de dados
      // Cada filial deve ver apenas seus próprios pedidos e comandas
      let query = supabase
        .from("pedidos_online")
        .select(`
          *,
          pedidos_online_itens(
            id,
            produto_id,
            quantidade,
            preco_unitario,
            subtotal,
            produtos(id, codigo, descricao, preco_venda)
          )
        `)
        .eq("empresa_id", empresaId)
        .eq("status", "PENDENTE")
        .order("created_at", { ascending: false })

      // OBRIGATORIO: Filtrar por filial - cada filial ve apenas seus pedidos/comandas
      if (filialId) {
        query = query.eq("filial_id", filialId)
      } else {
        // Se não tem filial definida, não mostrar nenhum pedido por segurança
        console.warn("[v0] Nenhuma filial definida - não será possível listar pedidos")
        setPedidos([])
        setLoading(false)
        return
      }

      // Filtrar por número se informado (suporta *XXX para comandas e #XXX para pedidos online)
      if (numeroPedido) {
        const num = numeroPedido.replace(/[*#]/g, "").trim()
        if (num) {
          query = query.eq("numero_pedido", parseInt(num))
          // Se comeca com * busca apenas comandas, se # apenas pedidos online
          if (numeroPedido.startsWith("*")) {
            query = query.eq("origem", "COMANDA")
          } else if (numeroPedido.startsWith("#")) {
            query = query.in("origem", ["STORE_POP", "APP_ONLINE"])
          }
        }
      }

      // Filtrar por nome se informado
      if (clienteNome) {
        query = query.ilike("cliente_nome", `%${clienteNome}%`)
      }

      const { data, error } = await query.limit(20)

      if (error) throw error

      setPedidos(data || [])
    } catch (err) {
      console.error("[v0] Erro ao buscar pedidos online:", err)
      alert("Erro ao buscar pedidos")
    } finally {
      setLoading(false)
    }
  }

const importarPedido = async (pedido: PedidoOnline) => {
    setImportando(pedido.id)
    const supabase = createClient()
    
    try {
      // Preparar itens para importar
      const itensParaImportar: ItemParaImportar[] = pedido.pedidos_online_itens.map(item => ({
        produto_id: item.produto_id,
        codigo: item.produtos?.codigo || "",
        descricao: item.produtos?.descricao || "",
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        subtotal: item.subtotal,
      }))
      
      console.log("[v0] Itens para importar:", itensParaImportar)
      
      // Chamar callback para adicionar itens ao cupom ANTES de marcar como importado
      // Assim se der erro na importacao, o pedido nao é marcado
      await onImportarItens(itensParaImportar, pedido.id, pedido.observacoes)
      
      // Marcar pedido como importado DEPOIS de sucesso
      const { error } = await supabase
        .from("pedidos_online")
        .update({
          status: "IMPORTADO",
          importado_em: getDataBrasil(),
          importado_por: operadorId,
        })
        .eq("id", pedido.id)
      
      if (error) {
        console.error("[v0] Erro ao marcar pedido como importado:", error)
        // Nao impedir se falhar aqui, os itens ja foram importados
      }
      
      // Remover da lista
      setPedidos(prev => prev.filter(p => p.id !== pedido.id))
      
      onClose()
    } catch (err: any) {
      console.error("[v0] Erro ao importar pedido:", err)
      alert("Erro ao importar pedido: " + (err?.message || "Verifique os logs"))
    } finally {
      setImportando(null)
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

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader className="pb-4 border-b">
          <DialogTitle className="text-xl flex items-center gap-2">
            <Package className="h-5 w-5" />
            Importar Pedidos e Comandas
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-4">
          {/* Filtros */}
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Numero do Pedido</Label>
              <Input
                value={numeroPedido}
                onChange={(e) => setNumeroPedido(e.target.value)}
                placeholder="*123 ou #456"
                className="h-10"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Nome do Cliente</Label>
              <Input
                value={clienteNome}
                onChange={(e) => setClienteNome(e.target.value)}
                placeholder="Digite o nome"
                className="h-10"
              />
            </div>
            <div className="flex items-end gap-2">
              <Button onClick={buscarPedidosPendentes} disabled={loading} className="h-10 flex-1">
                <Search className="h-4 w-4 mr-2" />
                {loading ? "Buscando..." : "Buscar"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setNumeroPedido("")
                  setClienteNome("")
                  buscarPedidosPendentes()
                }}
                className="h-10"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Lista de pedidos */}
          <div className="border rounded-lg overflow-hidden">
            <div className="bg-gray-100 px-4 py-2 font-medium text-sm flex items-center justify-between">
              <span>Pedidos Pendentes</span>
              <span className="text-xs text-gray-500">{pedidos.length} pedido(s)</span>
            </div>

            <div className="divide-y max-h-[50vh] overflow-y-auto">
              {pedidos.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  <Package className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                  <p>Nenhum pedido pendente encontrado</p>
                  <p className="text-sm">Os pedidos do Store Pop aparecem aqui</p>
                </div>
              ) : (
                pedidos.map((pedido) => (
                  <div key={pedido.id} className="p-4 hover:bg-gray-50">
                    <div className="flex justify-between items-start gap-4">
                      {/* Info do pedido */}
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={`px-3 py-1.5 rounded text-lg font-bold text-white ${pedido.origem === "COMANDA" ? "bg-amber-600" : "bg-primary"}`}>
                            {pedido.origem === "COMANDA" ? `*${String(pedido.numero_pedido).padStart(3, "0")}` : `#${pedido.numero_pedido}`}
                          </span>
                          {pedido.origem === "COMANDA" && (
                            <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded">Comanda</span>
                          )}
                          <span className="text-green-600 font-bold text-lg">
                            {formatarMoeda(pedido.valor_total)}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 mb-3">
                          <div className="flex items-center gap-1">
                            <User className="h-4 w-4" />
                            {pedido.cliente_nome || "Cliente Balcao"}
                          </div>
                          <div className="flex items-center gap-1">
                            <Phone className="h-4 w-4" />
                            {pedido.cliente_telefone || "-"}
                          </div>
                          <div className="flex items-center gap-1 col-span-2">
                            <Clock className="h-4 w-4" />
                            {formatarData(pedido.created_at)}
                          </div>
                        </div>

                        {/* Itens do pedido */}
                        <div className="bg-gray-50 rounded p-2 text-sm">
                          <p className="font-medium mb-1">
                            {pedido.pedidos_online_itens.length} item(ns):
                          </p>
                          <ul className="space-y-1">
                            {pedido.pedidos_online_itens.slice(0, 3).map((item) => (
                              <li key={item.id} className="flex justify-between">
                                <span>
                                  {item.quantidade}x {item.produtos?.descricao || "Produto"}
                                </span>
                                <span>{formatarMoeda(item.subtotal)}</span>
                              </li>
                            ))}
                            {pedido.pedidos_online_itens.length > 3 && (
                              <li className="text-gray-500 italic">
                                ... e mais {pedido.pedidos_online_itens.length - 3} item(ns)
                              </li>
                            )}
                          </ul>
                        </div>

                        {pedido.observacoes && (
                          <p className="text-sm text-gray-500 mt-2 italic">
                            Obs: {pedido.observacoes}
                          </p>
                        )}
                      </div>

                      {/* Botão importar */}
                      <Button
                        onClick={() => importarPedido(pedido)}
                        disabled={importando === pedido.id}
                        className="h-12 px-6"
                      >
                        {importando === pedido.id ? "Importando..." : "Importar"}
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
