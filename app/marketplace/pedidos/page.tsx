"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { 
  ArrowLeft, Search, RefreshCw, Filter, MoreVertical, Eye, FileText, 
  Truck, Package, CheckCircle2, XCircle, Clock, AlertTriangle,
  ShoppingCart, Store, Printer, Download, Tag, MapPin
} from "lucide-react"
import { createBrowserClient } from "@supabase/ssr"
import { useToast } from "@/hooks/use-toast"
import Link from "next/link"

interface MarketplacePedido {
  id: string
  empresa_id: string
  filial_id: string | null
  marketplace_config_id: string
  marketplace: string
  marketplace_order_id: string
  marketplace_order_number: string | null
  comprador_nome: string | null
  comprador_cpf_cnpj: string | null
  comprador_email: string | null
  comprador_telefone: string | null
  endereco_cep: string | null
  endereco_logradouro: string | null
  endereco_numero: string | null
  endereco_complemento: string | null
  endereco_bairro: string | null
  endereco_cidade: string | null
  endereco_uf: string | null
  valor_produtos: number
  valor_frete: number
  valor_desconto: number
  valor_total: number
  data_pedido: string | null
  data_aprovacao: string | null
  data_envio: string | null
  data_entrega: string | null
  prazo_envio: string | null
  tipo_frete: string | null
  codigo_rastreio: string | null
  etiqueta_url: string | null
  status_marketplace: string | null
  status_interno: string
  cliente_id: number | null
  venda_id: string | null
  nfe_id: number | null
  romaneio_id: string | null
  observacao: string | null
  observacao_interna: string | null
  created_at: string
  updated_at: string
  itens?: MarketplacePedidoItem[]
}

interface MarketplacePedidoItem {
  id: string
  marketplace_pedido_id: string
  marketplace_item_id: string | null
  marketplace_sku: string | null
  produto_id: string | null
  descricao: string | null
  quantidade: number
  valor_unitario: number
  valor_total: number
}

const STATUS_CORES: Record<string, { cor: string; label: string; icone: React.ReactNode }> = {
  NOVO: { cor: "bg-blue-500", label: "Novo", icone: <Clock className="h-4 w-4" /> },
  SEPARACAO: { cor: "bg-yellow-500", label: "Em Separação", icone: <Package className="h-4 w-4" /> },
  FATURADO: { cor: "bg-purple-500", label: "Faturado", icone: <FileText className="h-4 w-4" /> },
  ENVIADO: { cor: "bg-orange-500", label: "Enviado", icone: <Truck className="h-4 w-4" /> },
  ENTREGUE: { cor: "bg-green-500", label: "Entregue", icone: <CheckCircle2 className="h-4 w-4" /> },
  CANCELADO: { cor: "bg-red-500", label: "Cancelado", icone: <XCircle className="h-4 w-4" /> },
}

const MARKETPLACE_CORES: Record<string, string> = {
  MERCADO_LIVRE: "#FFE600",
  SHOPEE: "#EE4D2D",
  TIKTOK: "#000000",
  AMAZON: "#FF9900",
  IFOOD: "#EA1D2C",
  MAGALU: "#0086FF",
}

const MARKETPLACE_NOMES: Record<string, string> = {
  MERCADO_LIVRE: "Mercado Livre",
  SHOPEE: "Shopee",
  TIKTOK: "TikTok Shop",
  AMAZON: "Amazon",
  IFOOD: "iFood",
  MAGALU: "Magalu",
}

export default function MarketplacePedidosPage() {
  const [pedidos, setPedidos] = useState<MarketplacePedido[]>([])
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filtroStatus, setFiltroStatus] = useState<string>("TODOS")
  const [filtroMarketplace, setFiltroMarketplace] = useState<string>("TODOS")
  const [busca, setBusca] = useState("")
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [showDetalheModal, setShowDetalheModal] = useState(false)
  const [pedidoSelecionado, setPedidoSelecionado] = useState<MarketplacePedido | null>(null)
  const [syncing, setSyncing] = useState(false)
  
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { toast } = useToast()

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    setLoading(true)
    
    // Buscar empresa
    const { data: empresa } = await supabase
      .from("empresas")
      .select("id")
      .limit(1)
      .maybeSingle()
    
    if (empresa) {
      setEmpresaId(empresa.id)
      
      // Buscar pedidos com itens
      const { data: pedidosData, error } = await supabase
        .from("marketplace_pedidos")
        .select(`
          *,
          itens:marketplace_pedido_itens(*)
        `)
        .eq("empresa_id", empresa.id)
        .order("data_pedido", { ascending: false })
      
      if (pedidosData) {
        setPedidos(pedidosData)
      }
    }
    
    setLoading(false)
  }

  async function sincronizarPedidos() {
    setSyncing(true)
    
    // Simular sincronização (a ser implementado com APIs reais)
    await new Promise(resolve => setTimeout(resolve, 2000))
    
    toast({ title: "Sucesso", description: "Pedidos sincronizados!" })
    carregarDados()
    setSyncing(false)
  }

  async function atualizarStatus(pedidoId: string, novoStatus: string) {
    const { error } = await supabase
      .from("marketplace_pedidos")
      .update({ 
        status_interno: novoStatus,
        updated_at: new Date().toISOString()
      })
      .eq("id", pedidoId)
    
    if (error) {
      toast({ title: "Erro", description: "Erro ao atualizar status", variant: "destructive" })
    } else {
      toast({ title: "Sucesso", description: "Status atualizado!" })
      carregarDados()
    }
  }

  function abrirDetalhes(pedido: MarketplacePedido) {
    setPedidoSelecionado(pedido)
    setShowDetalheModal(true)
  }

  function toggleSelecao(pedidoId: string) {
    setSelecionados(prev => 
      prev.includes(pedidoId) 
        ? prev.filter(id => id !== pedidoId)
        : [...prev, pedidoId]
    )
  }

  function selecionarTodos() {
    if (selecionados.length === pedidosFiltrados.length) {
      setSelecionados([])
    } else {
      setSelecionados(pedidosFiltrados.map(p => p.id))
    }
  }

  const pedidosFiltrados = pedidos.filter(pedido => {
    const matchStatus = filtroStatus === "TODOS" || pedido.status_interno === filtroStatus
    const matchMarketplace = filtroMarketplace === "TODOS" || pedido.marketplace === filtroMarketplace
    const matchBusca = !busca || 
      pedido.marketplace_order_id?.toLowerCase().includes(busca.toLowerCase()) ||
      pedido.comprador_nome?.toLowerCase().includes(busca.toLowerCase()) ||
      pedido.marketplace_order_number?.toLowerCase().includes(busca.toLowerCase())
    
    return matchStatus && matchMarketplace && matchBusca
  })

  const contadorStatus = {
    NOVO: pedidos.filter(p => p.status_interno === "NOVO").length,
    SEPARACAO: pedidos.filter(p => p.status_interno === "SEPARACAO").length,
    FATURADO: pedidos.filter(p => p.status_interno === "FATURADO").length,
    ENVIADO: pedidos.filter(p => p.status_interno === "ENVIADO").length,
    ENTREGUE: pedidos.filter(p => p.status_interno === "ENTREGUE").length,
    CANCELADO: pedidos.filter(p => p.status_interno === "CANCELADO").length,
  }

  const marketplacesUnicos = [...new Set(pedidos.map(p => p.marketplace))]

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="border-b">
        <div className="flex h-16 items-center justify-between px-6">
          <div className="flex items-center">
            <Link href="/vendas">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar
              </Button>
            </Link>
            <div className="ml-4 flex items-center gap-3">
              <ShoppingCart className="h-6 w-6 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Pedidos Marketplace</h1>
                <p className="text-sm text-muted-foreground">Central de pedidos de todos os marketplaces</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={sincronizarPedidos} disabled={syncing}>
              <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
              Sincronizar
            </Button>
            <Link href="/configuracoes/marketplaces">
              <Button variant="outline">
                <Store className="mr-2 h-4 w-4" />
                Configurar
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-4 p-6">
        {/* Cards de Status */}
        <div className="grid gap-3 md:grid-cols-6">
          {Object.entries(STATUS_CORES).map(([status, { cor, label, icone }]) => (
            <Card 
              key={status}
              className={`cursor-pointer transition-all ${filtroStatus === status ? "ring-2 ring-primary" : ""}`}
              onClick={() => setFiltroStatus(filtroStatus === status ? "TODOS" : status)}
            >
              <CardContent className="flex items-center gap-3 p-4">
                <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${cor} text-white`}>
                  {icone}
                </div>
                <div>
                  <p className="text-2xl font-bold">{contadorStatus[status as keyof typeof contadorStatus]}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Filtros e Busca */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input 
                    placeholder="Buscar por pedido, cliente..."
                    className="pl-9"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                  />
                </div>
              </div>
              
              <Select value={filtroMarketplace} onValueChange={setFiltroMarketplace}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Marketplace" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos os Marketplaces</SelectItem>
                  {marketplacesUnicos.map(mp => (
                    <SelectItem key={mp} value={mp}>{MARKETPLACE_NOMES[mp] || mp}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos os Status</SelectItem>
                  {Object.entries(STATUS_CORES).map(([status, { label }]) => (
                    <SelectItem key={status} value={status}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selecionados.length > 0 && (
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{selecionados.length} selecionados</Badge>
                  <Button size="sm" variant="outline">
                    <Printer className="mr-2 h-4 w-4" />
                    Imprimir Etiquetas
                  </Button>
                  <Button size="sm" variant="outline">
                    <FileText className="mr-2 h-4 w-4" />
                    Gerar NF-e
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Tabela de Pedidos */}
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox 
                      checked={selecionados.length === pedidosFiltrados.length && pedidosFiltrados.length > 0}
                      onCheckedChange={() => selecionarTodos()}
                    />
                  </TableHead>
                  <TableHead>Marketplace</TableHead>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead>Cidade/UF</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Prazo</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-8">
                      <RefreshCw className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                      <p className="mt-2 text-muted-foreground">Carregando pedidos...</p>
                    </TableCell>
                  </TableRow>
                ) : pedidosFiltrados.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-8">
                      <ShoppingCart className="mx-auto h-12 w-12 text-muted-foreground/50" />
                      <p className="mt-2 text-muted-foreground">Nenhum pedido encontrado</p>
                      <p className="text-xs text-muted-foreground">Configure os marketplaces para começar a receber pedidos</p>
                    </TableCell>
                  </TableRow>
                ) : pedidosFiltrados.map((pedido) => {
                  const statusInfo = STATUS_CORES[pedido.status_interno] || STATUS_CORES.NOVO
                  const marketplaceCor = MARKETPLACE_CORES[pedido.marketplace] || "#666"
                  const prazoVencido = pedido.prazo_envio && new Date(pedido.prazo_envio) < new Date()
                  
                  return (
                    <TableRow key={pedido.id} className="cursor-pointer hover:bg-muted/50">
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox 
                          checked={selecionados.includes(pedido.id)}
                          onCheckedChange={() => toggleSelecao(pedido.id)}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div 
                            className="flex h-8 w-8 items-center justify-center rounded text-xs font-bold text-white"
                            style={{ backgroundColor: marketplaceCor }}
                          >
                            {pedido.marketplace.charAt(0)}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {MARKETPLACE_NOMES[pedido.marketplace] || pedido.marketplace}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">#{pedido.marketplace_order_number || pedido.marketplace_order_id}</p>
                          <p className="text-xs text-muted-foreground">{pedido.itens?.length || 0} itens</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        {pedido.data_pedido && (
                          <div>
                            <p>{new Date(pedido.data_pedido).toLocaleDateString("pt-BR")}</p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(pedido.data_pedido).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{pedido.comprador_nome || "-"}</p>
                          <p className="text-xs text-muted-foreground">{pedido.comprador_telefone || ""}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm">
                            {pedido.endereco_cidade ? `${pedido.endereco_cidade}/${pedido.endereco_uf}` : "-"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        R$ {pedido.valor_total.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${statusInfo.cor} text-white`}>
                          {statusInfo.icone}
                          <span className="ml-1">{statusInfo.label}</span>
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {pedido.prazo_envio && (
                          <div className={`flex items-center gap-1 ${prazoVencido ? "text-red-500" : ""}`}>
                            {prazoVencido && <AlertTriangle className="h-3 w-3" />}
                            <span className="text-sm">
                              {new Date(pedido.prazo_envio).toLocaleDateString("pt-BR")}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Ações</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => abrirDetalhes(pedido)}>
                              <Eye className="mr-2 h-4 w-4" />
                              Ver Detalhes
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <FileText className="mr-2 h-4 w-4" />
                              Gerar NF-e
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Tag className="mr-2 h-4 w-4" />
                              Imprimir Etiqueta
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel>Alterar Status</DropdownMenuLabel>
                            {Object.entries(STATUS_CORES).map(([status, { label }]) => (
                              <DropdownMenuItem 
                                key={status}
                                onClick={() => atualizarStatus(pedido.id, status)}
                                disabled={pedido.status_interno === status}
                              >
                                {label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Modal de Detalhes */}
      <Dialog open={showDetalheModal} onOpenChange={setShowDetalheModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Pedido #{pedidoSelecionado?.marketplace_order_number || pedidoSelecionado?.marketplace_order_id}
              {pedidoSelecionado && (
                <Badge 
                  className="text-white"
                  style={{ backgroundColor: MARKETPLACE_CORES[pedidoSelecionado.marketplace] }}
                >
                  {MARKETPLACE_NOMES[pedidoSelecionado.marketplace]}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {pedidoSelecionado && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Comprador</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-1">
                    <p><strong>Nome:</strong> {pedidoSelecionado.comprador_nome || "-"}</p>
                    <p><strong>CPF/CNPJ:</strong> {pedidoSelecionado.comprador_cpf_cnpj || "-"}</p>
                    <p><strong>Email:</strong> {pedidoSelecionado.comprador_email || "-"}</p>
                    <p><strong>Telefone:</strong> {pedidoSelecionado.comprador_telefone || "-"}</p>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Endereço de Entrega</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm space-y-1">
                    <p>{pedidoSelecionado.endereco_logradouro}, {pedidoSelecionado.endereco_numero}</p>
                    {pedidoSelecionado.endereco_complemento && <p>{pedidoSelecionado.endereco_complemento}</p>}
                    <p>{pedidoSelecionado.endereco_bairro}</p>
                    <p>{pedidoSelecionado.endereco_cidade}/{pedidoSelecionado.endereco_uf} - {pedidoSelecionado.endereco_cep}</p>
                  </CardContent>
                </Card>
              </div>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Itens do Pedido</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>SKU</TableHead>
                        <TableHead>Descrição</TableHead>
                        <TableHead className="text-right">Qtd</TableHead>
                        <TableHead className="text-right">Valor Unit.</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pedidoSelecionado.itens?.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-mono text-xs">{item.marketplace_sku || "-"}</TableCell>
                          <TableCell>{item.descricao || "-"}</TableCell>
                          <TableCell className="text-right">{item.quantidade}</TableCell>
                          <TableCell className="text-right">R$ {item.valor_unitario.toFixed(2)}</TableCell>
                          <TableCell className="text-right font-medium">R$ {item.valor_total.toFixed(2)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
              
              <div className="flex justify-between items-center p-4 bg-muted rounded-lg">
                <div className="text-sm">
                  <p>Produtos: R$ {pedidoSelecionado.valor_produtos.toFixed(2)}</p>
                  <p>Frete: R$ {pedidoSelecionado.valor_frete.toFixed(2)}</p>
                  {pedidoSelecionado.valor_desconto > 0 && (
                    <p className="text-red-500">Desconto: -R$ {pedidoSelecionado.valor_desconto.toFixed(2)}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Total</p>
                  <p className="text-2xl font-bold">R$ {pedidoSelecionado.valor_total.toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDetalheModal(false)}>
              Fechar
            </Button>
            <Button>
              <FileText className="mr-2 h-4 w-4" />
              Gerar NF-e
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
