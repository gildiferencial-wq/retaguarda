"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Plus, Eye, Trash2, CheckCircle, Package, Clock, XCircle, Search, Printer, FileText, Send, MessageCircle, FileCheck, Truck, Unlock, Calendar, DollarSign } from "lucide-react"
import { toast } from "sonner"

interface PedidoCompra {
  id: number
  numero_pedido: number
  data_pedido: string
  data_entrega: string | null
  data_previsao_entrega: string | null
  data_recebimento: string | null
  fornecedor_id: number | null
  fornecedor_nome?: string
  situacao: string
  valor_total: number
  observacoes: string | null
  motivo_cancelamento: string | null
}

interface PedidoCompraItem {
  id: number
  produto_codigo: string
  produto_descricao: string
  quantidade: number
  quantidade_bonificada: number
  preco_unitario: number
  desconto: number
  valor_total: number
}

interface Props {
  pedidos: PedidoCompra[]
  empresaId: string
}

type FilterStatus = "EM_ANALISE" | "LIBERADO" | "TRANSMITIDO" | "RECEBIDO" | "CANCELADO" | "TODOS"

export function PedidosCompraList({ pedidos: pedidosIniciais, empresaId }: Props) {
  const supabase = createClient()
  const router = useRouter()
  
  const [pedidos, setPedidos] = useState<PedidoCompra[]>(pedidosIniciais)
  const [filtroStatus, setFiltroStatus] = useState<FilterStatus>("TODOS")
  const [busca, setBusca] = useState("")
  const [dataInicio, setDataInicio] = useState("")
  const [dataFim, setDataFim] = useState("")
  const [pedidoSelecionado, setPedidoSelecionado] = useState<PedidoCompra & { itens?: PedidoCompraItem[], fornecedor_telefone?: string } | null>(null)
  const [showDetalhe, setShowDetalhe] = useState(false)
  const [showCancelar, setShowCancelar] = useState(false)
  const [motivoCancelamento, setMotivoCancelamento] = useState("")
  
  const abrirDetalhe = async (pedido: PedidoCompra) => {
    const { data: itens } = await supabase
      .from("pedidos_compra_itens")
      .select("*")
      .eq("pedido_compra_id", pedido.id)
    
    // Buscar telefone do fornecedor
    let fornecedor_telefone = ""
    if (pedido.fornecedor_id) {
      const { data: fornecedor } = await supabase
        .from("fornecedores")
        .select("telefone")
        .eq("id", pedido.fornecedor_id)
        .single()
      fornecedor_telefone = fornecedor?.telefone || ""
    }
    
    setPedidoSelecionado({ ...pedido, itens: itens || [], fornecedor_telefone })
    setShowDetalhe(true)
  }
  
  const enviarWhatsApp = (pedido: PedidoCompra & { itens?: PedidoCompraItem[], fornecedor_telefone?: string }) => {
    if (!pedido.fornecedor_telefone) {
      toast.error("Fornecedor não tem telefone cadastrado")
      return
    }
    
    const mensagem = `*Pedido de Compra #${pedido.numero_pedido}*\n\n` +
      (pedido.itens?.map(i => `${i.quantidade}x ${i.produto_descricao} - R$ ${i.valor_total.toFixed(2)}`).join("\n") || "") +
      `\n\n*Total: R$ ${pedido.valor_total.toFixed(2)}*`
    
    const url = `https://wa.me/55${pedido.fornecedor_telefone.replace(/\D/g, "")}?text=${encodeURIComponent(mensagem)}`
    window.open(url, "_blank")
  }
  
  const confirmarRecebimento = async (pedido: PedidoCompra) => {
    if (!confirm("Confirmar recebimento deste pedido?")) return
    
    try {
      const { error } = await supabase
        .from("pedidos_compra")
        .update({
          situacao: "RECEBIDO",
          data_recebimento: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" })
        })
        .eq("id", pedido.id)
      
      if (error) throw error
      
      setPedidos(prev => prev.map(p => 
        p.id === pedido.id ? { ...p, situacao: "RECEBIDO", data_recebimento: new Date().toISOString() } : p
      ))
      toast.success("Pedido marcado como recebido!")
    } catch (error) {
      console.error("Erro ao confirmar recebimento:", error)
      toast.error("Erro ao confirmar recebimento")
    }
  }
  
  const abrirCancelar = (pedido: PedidoCompra) => {
    setPedidoSelecionado(pedido)
    setMotivoCancelamento("")
    setShowCancelar(true)
  }
  
  const [showLiberar, setShowLiberar] = useState(false)
  const [dataFaturamento, setDataFaturamento] = useState("")
  const [vencimentos, setVencimentos] = useState("")
  
  const abrirLiberar = (pedido: PedidoCompra) => {
    setPedidoSelecionado(pedido)
    setDataFaturamento("")
    setVencimentos("")
    setShowLiberar(true)
  }
  
  const confirmarLiberacao = async () => {
    if (!pedidoSelecionado || !dataFaturamento) {
      toast.error("Informe a data de faturamento")
      return
    }
    
    try {
      const { error } = await supabase
        .from("pedidos_compra")
        .update({
          situacao: "LIBERADO",
          data_liberacao: new Date().toISOString(),
          data_faturamento: dataFaturamento,
          vencimentos: vencimentos || null
        })
        .eq("id", pedidoSelecionado.id)
      
      if (error) throw error
      
      setPedidos(prev => prev.map(p => 
        p.id === pedidoSelecionado.id ? { ...p, situacao: "LIBERADO" } : p
      ))
      
      // Enviar WhatsApp para o fornecedor com a liberação
      if (pedidoSelecionado.fornecedor_telefone) {
        const mensagem = `*PEDIDO LIBERADO - #${pedidoSelecionado.numero_pedido}*\n\n` +
          `Prezado fornecedor, informamos que o pedido foi LIBERADO pela diretoria.\n\n` +
          `*Data para Faturamento:* ${new Date(dataFaturamento).toLocaleDateString("pt-BR")}\n` +
          (vencimentos ? `*Vencimentos:* ${vencimentos}\n` : "") +
          `\n*Total: ${formatarMoeda(pedidoSelecionado.valor_total)}*\n\n` +
          `Favor seguir as condições acordadas.`
        
        const url = `https://wa.me/55${pedidoSelecionado.fornecedor_telefone.replace(/\D/g, "")}?text=${encodeURIComponent(mensagem)}`
        window.open(url, "_blank")
      }
      
      toast.success("Pedido liberado com sucesso!")
      setShowLiberar(false)
    } catch (error) {
      console.error("Erro ao liberar pedido:", error)
      toast.error("Erro ao liberar pedido")
    }
  }
  
  const confirmarCancelamento = async () => {
    if (!pedidoSelecionado || !motivoCancelamento.trim()) {
      toast.error("Informe o motivo do cancelamento")
      return
    }
    
    try {
      const { error } = await supabase
        .from("pedidos_compra")
        .update({
          situacao: "CANCELADO",
          motivo_cancelamento: motivoCancelamento
        })
        .eq("id", pedidoSelecionado.id)
      
      if (error) throw error
      
      setPedidos(prev => prev.map(p => 
        p.id === pedidoSelecionado.id ? { ...p, situacao: "CANCELADO", motivo_cancelamento: motivoCancelamento } : p
      ))
      toast.success("Pedido cancelado!")
      setShowCancelar(false)
    } catch (error) {
      console.error("Erro ao cancelar pedido:", error)
      toast.error("Erro ao cancelar pedido")
    }
  }
  
  const formatarData = (d: string | null) => {
    if (!d) return "-"
    try {
      return new Date(d).toLocaleDateString("pt-BR")
    } catch {
      return d
    }
  }
  
  const formatarMoeda = (v: number) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v || 0)
  }
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "EM_ANALISE":
        return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100"><Clock className="h-3 w-3 mr-1" />Em Análise</Badge>
      case "LIBERADO":
        return <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100"><FileCheck className="h-3 w-3 mr-1" />Liberado</Badge>
      case "TRANSMITIDO":
        return <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100"><Send className="h-3 w-3 mr-1" />Transmitido</Badge>
      case "RECEBIDO":
        return <Badge className="bg-green-100 text-green-700 hover:bg-green-100"><CheckCircle className="h-3 w-3 mr-1" />Recebido</Badge>
      case "CANCELADO":
        return <Badge className="bg-red-100 text-red-700 hover:bg-red-100"><XCircle className="h-3 w-3 mr-1" />Cancelado</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }
  
  const pedidosFiltrados = pedidos.filter(p => {
    // Filtro por status
    if (filtroStatus !== "TODOS" && p.situacao !== filtroStatus) return false
    
    // Filtro por período
    if (dataInicio && p.data_pedido < dataInicio) return false
    if (dataFim && p.data_pedido > dataFim) return false
    
    // Filtro por busca
    if (busca.trim()) {
      const termo = busca.toLowerCase()
      return (
        String(p.numero_pedido).includes(termo) ||
        p.fornecedor_nome?.toLowerCase().includes(termo)
      )
    }
    return true
  })
  
  const contadores = {
    em_analise: pedidos.filter(p => p.situacao === "EM_ANALISE").length,
    liberado: pedidos.filter(p => p.situacao === "LIBERADO").length,
    transmitido: pedidos.filter(p => p.situacao === "TRANSMITIDO").length,
    recebido: pedidos.filter(p => p.situacao === "RECEBIDO").length,
    cancelado: pedidos.filter(p => p.situacao === "CANCELADO").length,
  }
  
  return (
    <div className="space-y-4">
      {/* Ações */}
      <div className="flex justify-end">
        <Button onClick={() => router.push("/compras/pedidos/novo")} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="h-4 w-4 mr-2" />
          Novo Pedido
        </Button>
      </div>
      
      {/* Filtros por Status */}
      <div className="flex flex-wrap gap-2">
        <Button
          variant={filtroStatus === "TODOS" ? "default" : "outline"}
          onClick={() => setFiltroStatus("TODOS")}
          size="sm"
        >
          Todos ({pedidos.length})
        </Button>
        <Button
          variant={filtroStatus === "EM_ANALISE" ? "default" : "outline"}
          onClick={() => setFiltroStatus("EM_ANALISE")}
          size="sm"
          className={filtroStatus === "EM_ANALISE" ? "bg-amber-600 hover:bg-amber-700" : ""}
        >
          <Clock className="h-4 w-4 mr-2" />
          Em Análise ({contadores.em_analise})
        </Button>
        <Button
          variant={filtroStatus === "LIBERADO" ? "default" : "outline"}
          onClick={() => setFiltroStatus("LIBERADO")}
          size="sm"
          className={filtroStatus === "LIBERADO" ? "bg-blue-600 hover:bg-blue-700" : ""}
        >
          <FileCheck className="h-4 w-4 mr-2" />
          Liberado ({contadores.liberado})
        </Button>
        <Button
          variant={filtroStatus === "TRANSMITIDO" ? "default" : "outline"}
          onClick={() => setFiltroStatus("TRANSMITIDO")}
          size="sm"
          className={filtroStatus === "TRANSMITIDO" ? "bg-purple-600 hover:bg-purple-700" : ""}
        >
          <Send className="h-4 w-4 mr-2" />
          Transmitido ({contadores.transmitido})
        </Button>
        <Button
          variant={filtroStatus === "RECEBIDO" ? "default" : "outline"}
          onClick={() => setFiltroStatus("RECEBIDO")}
          size="sm"
          className={filtroStatus === "RECEBIDO" ? "bg-green-600 hover:bg-green-700" : ""}
        >
          <CheckCircle className="h-4 w-4 mr-2" />
          Recebido ({contadores.recebido})
        </Button>
        <Button
          variant={filtroStatus === "CANCELADO" ? "default" : "outline"}
          onClick={() => setFiltroStatus("CANCELADO")}
          size="sm"
          className={filtroStatus === "CANCELADO" ? "bg-red-600 hover:bg-red-700" : ""}
        >
          <XCircle className="h-4 w-4 mr-2" />
          Cancelado ({contadores.cancelado})
        </Button>
      </div>
      
      {/* Busca e Filtro por Período */}
      <div className="flex flex-wrap gap-4 items-end">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por número ou fornecedor..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2 items-center">
          <Label className="text-xs text-muted-foreground whitespace-nowrap">Período:</Label>
          <Input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="w-36 h-9"
          />
          <span className="text-muted-foreground">até</span>
          <Input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="w-36 h-9"
          />
          {(dataInicio || dataFim) && (
            <Button variant="ghost" size="sm" onClick={() => { setDataInicio(""); setDataFim("") }}>
              Limpar
            </Button>
          )}
        </div>
      </div>
      
      {/* Tabela de Pedidos */}
      <Card>
        <CardContent className="p-0">
          {pedidosFiltrados.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nenhum pedido encontrado</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Pedido</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead className="w-28">Data</TableHead>
                  <TableHead className="w-28">Entrega</TableHead>
                  <TableHead className="w-32 text-right">Valor</TableHead>
                  <TableHead className="w-32">Status</TableHead>
                  <TableHead className="w-36 text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pedidosFiltrados.map((pedido) => (
                  <TableRow key={pedido.id}>
                    <TableCell className="font-mono font-medium">#{pedido.numero_pedido}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{pedido.fornecedor_nome}</TableCell>
                    <TableCell>{formatarData(pedido.data_pedido)}</TableCell>
                    <TableCell>{formatarData(pedido.data_entrega || pedido.data_previsao_entrega)}</TableCell>
                    <TableCell className="text-right font-medium">{formatarMoeda(pedido.valor_total)}</TableCell>
                    <TableCell>{getStatusBadge(pedido.situacao)}</TableCell>
                    <TableCell>
                      <div className="flex items-center justify-center gap-1">
                        <Button variant="ghost" size="icon" onClick={() => abrirDetalhe(pedido)} title="Ver detalhes">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => window.print()} title="Imprimir">
                          <Printer className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => {
                            abrirDetalhe(pedido)
                            setTimeout(() => pedidoSelecionado && enviarWhatsApp(pedidoSelecionado), 500)
                          }}
                          title="Enviar WhatsApp"
                          className="text-green-600 hover:text-green-700"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                        {pedido.situacao === "EM_ANALISE" && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => abrirLiberar(pedido)}
                            title="Liberar pedido (Financeiro)"
                            className="text-blue-600 hover:text-blue-700"
                          >
                            <Unlock className="h-4 w-4" />
                          </Button>
                        )}
                        {["EM_ANALISE", "LIBERADO", "TRANSMITIDO"].includes(pedido.situacao) && (
                          <>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => confirmarRecebimento(pedido)}
                              title="Confirmar recebimento"
                              className="text-green-600 hover:text-green-700"
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              onClick={() => abrirCancelar(pedido)}
                              title="Cancelar pedido"
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      
      {/* Modal Detalhes */}
      <Dialog open={showDetalhe} onOpenChange={setShowDetalhe}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Pedido #{pedidoSelecionado?.numero_pedido}
            </DialogTitle>
          </DialogHeader>
          
          {pedidoSelecionado && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <Label className="text-xs text-muted-foreground">Fornecedor</Label>
                  <p className="font-medium">{pedidoSelecionado.fornecedor_nome}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Data Pedido</Label>
                  <p className="font-medium">{formatarData(pedidoSelecionado.data_pedido)}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Previsão Entrega</Label>
                  <p className="font-medium">{formatarData(pedidoSelecionado.data_entrega || pedidoSelecionado.data_previsao_entrega)}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Status</Label>
                  <p>{getStatusBadge(pedidoSelecionado.situacao)}</p>
                </div>
              </div>
              
              {pedidoSelecionado.observacoes && (
                <div>
                  <Label className="text-xs text-muted-foreground">Observações</Label>
                  <p className="text-sm">{pedidoSelecionado.observacoes}</p>
                </div>
              )}
              
              {pedidoSelecionado.motivo_cancelamento && (
                <div className="bg-red-50 p-3 rounded-lg">
                  <Label className="text-xs text-red-600">Motivo Cancelamento</Label>
                  <p className="text-sm text-red-700">{pedidoSelecionado.motivo_cancelamento}</p>
                </div>
              )}
              
              <div>
                <Label className="text-xs text-muted-foreground mb-2 block">Itens do Pedido</Label>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Código</TableHead>
                      <TableHead>Descrição</TableHead>
                      <TableHead className="text-right">Qtd</TableHead>
                      <TableHead className="text-right">Bonif.</TableHead>
                      <TableHead className="text-right">Preço</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pedidoSelecionado.itens?.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs">{item.produto_codigo}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{item.produto_descricao}</TableCell>
                        <TableCell className="text-right">{item.quantidade}</TableCell>
                        <TableCell className="text-right">{item.quantidade_bonificada || 0}</TableCell>
                        <TableCell className="text-right">{formatarMoeda(item.preco_unitario)}</TableCell>
                        <TableCell className="text-right font-medium">{formatarMoeda(item.valor_total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              
              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Total do Pedido:</span>
                <span className="text-xl font-bold text-blue-600">{formatarMoeda(pedidoSelecionado.valor_total)}</span>
              </div>
            </div>
          )}
          
          <DialogFooter className="flex-wrap gap-2">
            <Button variant="outline" onClick={() => setShowDetalhe(false)}>Fechar</Button>
            <Button variant="outline" onClick={() => pedidoSelecionado && enviarWhatsApp(pedidoSelecionado)}>
              <MessageCircle className="h-4 w-4 mr-2" />
              WhatsApp
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" />
              Imprimir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Modal Cancelar */}
      <Dialog open={showCancelar} onOpenChange={setShowCancelar}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <XCircle className="h-5 w-5" />
              Cancelar Pedido #{pedidoSelecionado?.numero_pedido}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Esta ação não pode ser desfeita. Informe o motivo do cancelamento:
            </p>
            <Textarea
              placeholder="Motivo do cancelamento..."
              value={motivoCancelamento}
              onChange={(e) => setMotivoCancelamento(e.target.value)}
              rows={4}
            />
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelar(false)}>Voltar</Button>
            <Button variant="destructive" onClick={confirmarCancelamento}>
              Confirmar Cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Modal Liberar Pedido */}
      <Dialog open={showLiberar} onOpenChange={setShowLiberar}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-blue-600">
              <Unlock className="h-5 w-5" />
              Liberar Pedido #{pedidoSelecionado?.numero_pedido}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 rounded-lg flex justify-between items-start">
              <div>
                <p className="text-sm font-medium">Fornecedor: {pedidoSelecionado?.fornecedor_nome}</p>
                <p className="text-lg font-bold text-blue-700">{formatarMoeda(pedidoSelecionado?.valor_total || 0)}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.open("/financeiro/fluxo-caixa", "_blank")}
                className="text-xs"
              >
                <DollarSign className="h-3 w-3 mr-1" />
                Ver Fluxo de Caixa
              </Button>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="dataFaturamento" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Data para Faturamento *
              </Label>
              <Input
                id="dataFaturamento"
                type="date"
                value={dataFaturamento}
                onChange={(e) => setDataFaturamento(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Defina a data que o fornecedor poderá faturar o pedido
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="vencimentos" className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                Vencimentos
              </Label>
              <Input
                id="vencimentos"
                placeholder="Ex: 30/60/90 dias ou 15/03, 15/04, 15/05"
                value={vencimentos}
                onChange={(e) => setVencimentos(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Informe as condições de vencimento acordadas
              </p>
            </div>
            
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-xs text-amber-800">
                <strong>Atenção:</strong> Ao liberar, será enviada uma mensagem WhatsApp para o fornecedor 
                com a data de faturamento e vencimentos estabelecidos.
              </p>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowLiberar(false)}>Cancelar</Button>
            <Button onClick={confirmarLiberacao} className="bg-blue-600 hover:bg-blue-700">
              <Unlock className="h-4 w-4 mr-2" />
              Confirmar Liberação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
