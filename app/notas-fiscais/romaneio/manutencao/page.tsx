"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { 
  ArrowLeft, 
  Truck, 
  Package, 
  MapPin, 
  Weight,
  Search,
  Loader2,
  Edit,
  Trash2,
  RefreshCw,
  Printer,
  FileText,
  CheckCircle,
  AlertTriangle,
  Minus,
  Plus
} from "lucide-react"

interface Romaneio {
  id: number
  numero_romaneio: number
  status: string
  total_paradas: number
  peso_total: number
  valor_total: number
  total_pedidos: number
  tipo_separacao: string
  motorista_nome: string | null
  data_romaneio: string
  created_at: string
}

interface RomaneioPedido {
  id: number
  pedido_id: number
  cliente_nome: string
  cliente_endereco: string
  cliente_cidade: string
  cliente_cep: string
  peso_kg: number
  valor_total: number
  ordem_entrega: number
  status: string
  pedidos?: {
    numero_pedido: number
  }
}

interface PedidoItem {
  id: number
  produto_id: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  produtos: {
    id: string
    codigo: string
    descricao: string
    peso_kg: number
  }
}

interface ProdutoSubstituto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  peso_kg: number
}

export default function ManutencaoRomaneiosPage() {
  const router = useRouter()
  const [romaneios, setRomaneios] = useState<Romaneio[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [filtroStatus, setFiltroStatus] = useState<string>("todos")
  
  // Romaneio selecionado
  const [romaneioSelecionado, setRomaneioSelecionado] = useState<Romaneio | null>(null)
  const [pedidosRomaneio, setPedidosRomaneio] = useState<RomaneioPedido[]>([])
  const [loadingPedidos, setLoadingPedidos] = useState(false)
  
  // Dialog de ajuste de produto
  const [dialogAjuste, setDialogAjuste] = useState(false)
  const [pedidoParaAjuste, setPedidoParaAjuste] = useState<RomaneioPedido | null>(null)
  const [itensParaAjuste, setItensParaAjuste] = useState<PedidoItem[]>([])
  const [itemSelecionado, setItemSelecionado] = useState<PedidoItem | null>(null)
  const [tipoAjuste, setTipoAjuste] = useState<"remocao" | "substituicao" | "reducao">("remocao")
  const [novaQuantidade, setNovaQuantidade] = useState<number>(0)
  const [motivoAjuste, setMotivoAjuste] = useState("")
  const [loadingAjuste, setLoadingAjuste] = useState(false)
  
  // Produtos para substituição
  const [produtosSubstitutos, setProdutosSubstitutos] = useState<ProdutoSubstituto[]>([])
  const [produtoSubstitutoId, setProdutoSubstitutoId] = useState<string>("")
  const [buscaProduto, setBuscaProduto] = useState("")

  // Dialog de confirmação de separação
  const [dialogConfirmarSeparacao, setDialogConfirmarSeparacao] = useState(false)
  const [confirmandoSeparacao, setConfirmandoSeparacao] = useState(false)

  useEffect(() => {
    loadRomaneios()
  }, [])

  async function loadRomaneios() {
    setLoading(true)
    const supabase = createClient()
    
    const { data } = await supabase
      .from("romaneios")
      .select("*")
      .order("numero_romaneio", { ascending: false })
    
    if (data) {
      setRomaneios(data)
    }
    setLoading(false)
  }

  async function loadPedidosRomaneio(romaneioId: number) {
    setLoadingPedidos(true)
    const supabase = createClient()
    
    const { data } = await supabase
      .from("romaneios_pedidos")
      .select(`
        *,
        pedidos (numero_pedido)
      `)
      .eq("romaneio_id", romaneioId)
      .order("ordem_entrega")
    
    if (data) {
      setPedidosRomaneio(data)
    }
    setLoadingPedidos(false)
  }

  async function loadItensPedido(pedidoId: number) {
    const supabase = createClient()
    
    const { data } = await supabase
      .from("pedido_itens")
      .select(`
        id,
        produto_id,
        quantidade,
        valor_unitario,
        valor_total,
        produtos (
          id,
          codigo,
          descricao,
          peso_kg
        )
      `)
      .eq("pedido_id", pedidoId)
    
    if (data) {
      setItensParaAjuste(data as PedidoItem[])
    }
  }

  async function buscarProdutosSubstitutos(termo: string) {
    if (termo.length < 2) return
    
    const supabase = createClient()
    const { data } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, peso_kg")
      .or(`codigo.ilike.%${termo}%,descricao.ilike.%${termo}%`)
      .eq("ativo", true)
      .limit(20)
    
    if (data) {
      setProdutosSubstitutos(data)
    }
  }

  // Filtrar romaneios
  const romaneiosFiltrados = romaneios.filter(r => {
    const matchBusca = !busca || 
      r.numero_romaneio.toString().includes(busca) ||
      r.motorista_nome?.toLowerCase().includes(busca.toLowerCase())
    
    const matchStatus = filtroStatus === "todos" || r.status === filtroStatus
    
    return matchBusca && matchStatus
  })

  // Selecionar romaneio
  function selecionarRomaneio(romaneio: Romaneio) {
    setRomaneioSelecionado(romaneio)
    loadPedidosRomaneio(romaneio.id)
  }

  // Abrir dialog de ajuste
  function abrirAjuste(pedido: RomaneioPedido) {
    setPedidoParaAjuste(pedido)
    loadItensPedido(pedido.pedido_id)
    setDialogAjuste(true)
  }

  // Selecionar item para ajuste
  function selecionarItemAjuste(item: PedidoItem) {
    setItemSelecionado(item)
    setNovaQuantidade(item.quantidade)
  }

  // Realizar ajuste
  async function realizarAjuste() {
    if (!itemSelecionado || !pedidoParaAjuste || !romaneioSelecionado) return
    
    setLoadingAjuste(true)
    const supabase = createClient()
    
    try {
      // Registrar o ajuste
      await supabase.from("romaneio_ajustes").insert({
        romaneio_id: romaneioSelecionado.id,
        pedido_id: pedidoParaAjuste.pedido_id,
        tipo_ajuste: tipoAjuste,
        produto_original_id: itemSelecionado.produto_id,
        produto_original_nome: itemSelecionado.produtos.descricao,
        quantidade_original: itemSelecionado.quantidade,
        produto_substituto_id: tipoAjuste === "substituicao" ? produtoSubstitutoId : null,
        quantidade_nova: tipoAjuste === "remocao" ? 0 : novaQuantidade,
        motivo: motivoAjuste
      })
      
      // Atualizar o item do pedido conforme o tipo de ajuste
      if (tipoAjuste === "remocao") {
        // Remover o item
        await supabase
          .from("pedido_itens")
          .delete()
          .eq("id", itemSelecionado.id)
      } else if (tipoAjuste === "reducao") {
        // Reduzir quantidade
        await supabase
          .from("pedido_itens")
          .update({
            quantidade: novaQuantidade,
            valor_total: novaQuantidade * itemSelecionado.valor_unitario
          })
          .eq("id", itemSelecionado.id)
      } else if (tipoAjuste === "substituicao" && produtoSubstitutoId) {
        // Substituir produto
        const produtoNovo = produtosSubstitutos.find(p => p.id === produtoSubstitutoId)
        if (produtoNovo) {
          await supabase
            .from("pedido_itens")
            .update({
              produto_id: produtoSubstitutoId,
              valor_unitario: produtoNovo.preco_venda,
              valor_total: novaQuantidade * produtoNovo.preco_venda
            })
            .eq("id", itemSelecionado.id)
        }
      }
      
      // Recalcular totais do romaneio
      await recalcularTotaisRomaneio(romaneioSelecionado.id)
      
      // Resetar estado
      setDialogAjuste(false)
      setItemSelecionado(null)
      setTipoAjuste("remocao")
      setNovaQuantidade(0)
      setMotivoAjuste("")
      setProdutoSubstitutoId("")
      
      // Recarregar dados
      loadPedidosRomaneio(romaneioSelecionado.id)
      loadRomaneios()
      
      alert("Ajuste realizado com sucesso!")
      
    } catch (error) {
      console.error("Erro ao realizar ajuste:", error)
      alert("Erro ao realizar ajuste. Tente novamente.")
    } finally {
      setLoadingAjuste(false)
    }
  }

  async function recalcularTotaisRomaneio(romaneioId: number) {
    const supabase = createClient()
    
    // Buscar todos os pedidos do romaneio
    const { data: pedidos } = await supabase
      .from("romaneios_pedidos")
      .select("pedido_id")
      .eq("romaneio_id", romaneioId)
    
    if (!pedidos) return
    
    let pesoTotal = 0
    let valorTotal = 0
    
    for (const p of pedidos) {
      // Buscar itens de cada pedido
      const { data: itens } = await supabase
        .from("pedido_itens")
        .select(`
          quantidade,
          valor_total,
          produtos (peso_kg)
        `)
        .eq("pedido_id", p.pedido_id)
      
      if (itens) {
        for (const item of itens as any[]) {
          valorTotal += item.valor_total || 0
          pesoTotal += (item.quantidade * (item.produtos?.peso_kg || 0))
        }
      }
    }
    
    // Atualizar romaneio
    await supabase
      .from("romaneios")
      .update({
        peso_total: pesoTotal,
        valor_total: valorTotal
      })
      .eq("id", romaneioId)
  }

  // Confirmar separação
  async function confirmarSeparacao() {
    if (!romaneioSelecionado) return
    
    setConfirmandoSeparacao(true)
    const supabase = createClient()
    
    try {
      await supabase
        .from("romaneios")
        .update({
          status: "SEPARADO",
          data_separacao: new Date().toISOString()
        })
        .eq("id", romaneioSelecionado.id)
      
      setDialogConfirmarSeparacao(false)
      loadRomaneios()
      
      // Atualizar o romaneio selecionado
      setRomaneioSelecionado({
        ...romaneioSelecionado,
        status: "SEPARADO"
      })
      
      alert("Separação confirmada com sucesso! O romaneio está pronto para faturamento.")
      
    } catch (error) {
      console.error("Erro ao confirmar separação:", error)
      alert("Erro ao confirmar separação. Tente novamente.")
    } finally {
      setConfirmandoSeparacao(false)
    }
  }

  // Imprimir romaneio
  function imprimirRomaneio() {
    if (!romaneioSelecionado) return
    window.open(`/notas-fiscais/romaneio/imprimir/${romaneioSelecionado.numero_romaneio}?tipo=${romaneioSelecionado.tipo_separacao || "por_pedido"}`, "_blank")
  }

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
      "MONTAGEM": { label: "Em Montagem", variant: "secondary" },
      "SEPARADO": { label: "Separado", variant: "default" },
      "CARREGADO": { label: "Carregado", variant: "default" },
      "EM_ROTA": { label: "Em Rota", variant: "outline" },
      "FINALIZADO": { label: "Finalizado", variant: "default" },
      "FATURADO": { label: "Faturado", variant: "default" }
    }
    const s = statusMap[status] || { label: status, variant: "outline" as const }
    return <Badge variant={s.variant}>{s.label}</Badge>
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen">
      {/* Header Fixo */}
      <header className="flex-shrink-0 border-b bg-background px-6 py-4">
        <div className="flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => router.push("/notas-fiscais/romaneio")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Manutenção de Romaneios</h1>
            <p className="text-sm text-muted-foreground">
              Gerencie romaneios, ajuste produtos e confirme a separação
            </p>
          </div>
          <Button variant="outline" onClick={loadRomaneios}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Atualizar
          </Button>
        </div>
      </header>

      {/* Conteúdo com Scroll */}
      <main className="flex-1 overflow-auto p-6">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Lista de Romaneios */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-blue-600" />
                  Romaneios
                </CardTitle>
                <CardDescription>
                  Selecione um romaneio para gerenciar
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Filtros */}
                <div className="space-y-3 mb-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                      placeholder="Buscar por número..." 
                      className="pl-10"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                    />
                  </div>
                  <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos os Status</SelectItem>
                      <SelectItem value="MONTAGEM">Em Montagem</SelectItem>
                      <SelectItem value="SEPARADO">Separado</SelectItem>
                      <SelectItem value="CARREGADO">Carregado</SelectItem>
                      <SelectItem value="FATURADO">Faturado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Lista */}
                <div className="space-y-2 max-h-[calc(100vh-400px)] overflow-auto">
                  {romaneiosFiltrados.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Truck className="h-10 w-10 mx-auto mb-2 opacity-50" />
                      <p>Nenhum romaneio encontrado</p>
                    </div>
                  ) : (
                    romaneiosFiltrados.map((romaneio) => (
                      <div 
                        key={romaneio.id}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          romaneioSelecionado?.id === romaneio.id 
                            ? "bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800" 
                            : "hover:bg-muted/50"
                        }`}
                        onClick={() => selecionarRomaneio(romaneio)}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold">Romaneio #{romaneio.numero_romaneio}</span>
                          {getStatusBadge(romaneio.status)}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          <p>{romaneio.total_paradas} paradas | {romaneio.peso_total?.toFixed(1)} kg</p>
                          <p className="font-medium text-green-600">R$ {romaneio.valor_total?.toFixed(2)}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Detalhes do Romaneio */}
          <div className="lg:col-span-2">
            {!romaneioSelecionado ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16">
                  <Truck className="h-16 w-16 text-muted-foreground/30 mb-4" />
                  <p className="text-muted-foreground">Selecione um romaneio para ver os detalhes</p>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        Romaneio #{romaneioSelecionado.numero_romaneio}
                        {getStatusBadge(romaneioSelecionado.status)}
                      </CardTitle>
                      <CardDescription>
                        {romaneioSelecionado.motorista_nome || "Sem motorista definido"} | 
                        Tipo: {romaneioSelecionado.tipo_separacao || "Por Pedido"}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={imprimirRomaneio}>
                        <Printer className="mr-2 h-4 w-4" />
                        Imprimir
                      </Button>
                      {romaneioSelecionado.status === "MONTAGEM" && (
                        <Button size="sm" onClick={() => setDialogConfirmarSeparacao(true)}>
                          <CheckCircle className="mr-2 h-4 w-4" />
                          Confirmar Separação
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Resumo */}
                  <div className="grid grid-cols-4 gap-3 mb-4">
                    <Card className="bg-blue-50 dark:bg-blue-950/30">
                      <CardContent className="py-3 text-center">
                        <MapPin className="h-5 w-5 mx-auto text-blue-600 mb-1" />
                        <div className="text-lg font-bold">{romaneioSelecionado.total_paradas}</div>
                        <div className="text-xs text-muted-foreground">Paradas</div>
                      </CardContent>
                    </Card>
                    <Card className="bg-green-50 dark:bg-green-950/30">
                      <CardContent className="py-3 text-center">
                        <Weight className="h-5 w-5 mx-auto text-green-600 mb-1" />
                        <div className="text-lg font-bold">{romaneioSelecionado.peso_total?.toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">Kg</div>
                      </CardContent>
                    </Card>
                    <Card className="bg-purple-50 dark:bg-purple-950/30">
                      <CardContent className="py-3 text-center">
                        <Package className="h-5 w-5 mx-auto text-purple-600 mb-1" />
                        <div className="text-lg font-bold">{romaneioSelecionado.total_pedidos}</div>
                        <div className="text-xs text-muted-foreground">Pedidos</div>
                      </CardContent>
                    </Card>
                    <Card className="bg-orange-50 dark:bg-orange-950/30">
                      <CardContent className="py-3 text-center">
                        <FileText className="h-5 w-5 mx-auto text-orange-600 mb-1" />
                        <div className="text-lg font-bold">R$ {(romaneioSelecionado.valor_total || 0).toFixed(0)}</div>
                        <div className="text-xs text-muted-foreground">Valor</div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Lista de Pedidos */}
                  <Label className="mb-2 block">Pedidos do Romaneio</Label>
                  {loadingPedidos ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                  ) : (
                    <div className="rounded-lg border overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[50px]">#</TableHead>
                            <TableHead>Pedido</TableHead>
                            <TableHead>Cliente</TableHead>
                            <TableHead>Cidade</TableHead>
                            <TableHead className="text-right">Valor</TableHead>
                            <TableHead className="w-[80px]">Ações</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pedidosRomaneio.map((pedido) => (
                            <TableRow key={pedido.id}>
                              <TableCell className="font-medium">{pedido.ordem_entrega}</TableCell>
                              <TableCell>#{pedido.pedidos?.numero_pedido}</TableCell>
                              <TableCell className="max-w-[200px] truncate">{pedido.cliente_nome}</TableCell>
                              <TableCell>{pedido.cliente_cidade}</TableCell>
                              <TableCell className="text-right">R$ {pedido.valor_total?.toFixed(2)}</TableCell>
                              <TableCell>
                                {romaneioSelecionado.status === "MONTAGEM" && (
                                  <Button 
                                    variant="ghost" 
                                    size="icon"
                                    onClick={() => abrirAjuste(pedido)}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      {/* Rodapé Fixo */}
      <footer className="flex-shrink-0 border-t bg-background px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {romaneiosFiltrados.length} romaneio(s) encontrado(s)
          </div>
          <div className="flex gap-3">
            <Button 
              variant="outline"
              onClick={() => router.push("/notas-fiscais/romaneio")}
            >
              <Plus className="mr-2 h-4 w-4" />
              Novo Romaneio
            </Button>
          </div>
        </div>
      </footer>

      {/* Dialog de Ajuste de Produto */}
      <Dialog open={dialogAjuste} onOpenChange={setDialogAjuste}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Ajustar Produtos - Pedido #{pedidoParaAjuste?.pedidos?.numero_pedido}</DialogTitle>
            <DialogDescription>
              {pedidoParaAjuste?.cliente_nome}
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4 lg:grid-cols-2">
            {/* Lista de Itens */}
            <div>
              <Label className="mb-2 block">Produtos do Pedido</Label>
              <div className="space-y-2 max-h-[300px] overflow-auto border rounded-lg p-2">
                {itensParaAjuste.map((item) => (
                  <div 
                    key={item.id}
                    className={`p-2 rounded border cursor-pointer transition-colors ${
                      itemSelecionado?.id === item.id 
                        ? "bg-blue-50 border-blue-200" 
                        : "hover:bg-muted/50"
                    }`}
                    onClick={() => selecionarItemAjuste(item)}
                  >
                    <div className="font-medium text-sm">{item.produtos.descricao}</div>
                    <div className="text-xs text-muted-foreground">
                      Código: {item.produtos.codigo} | Qtd: {item.quantidade} | 
                      R$ {item.valor_total?.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Formulário de Ajuste */}
            <div className="space-y-4">
              {itemSelecionado ? (
                <>
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
                    <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 mb-1">
                      <AlertTriangle className="h-4 w-4" />
                      <span className="font-medium">Produto Selecionado</span>
                    </div>
                    <p className="text-sm">{itemSelecionado.produtos.descricao}</p>
                    <p className="text-xs text-muted-foreground">
                      Quantidade atual: {itemSelecionado.quantidade}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Tipo de Ajuste</Label>
                    <Select value={tipoAjuste} onValueChange={(v: any) => setTipoAjuste(v)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="remocao">Remover do Pedido</SelectItem>
                        <SelectItem value="reducao">Reduzir Quantidade</SelectItem>
                        <SelectItem value="substituicao">Substituir Produto</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {tipoAjuste === "reducao" && (
                    <div className="space-y-2">
                      <Label>Nova Quantidade</Label>
                      <div className="flex items-center gap-2">
                        <Button 
                          variant="outline" 
                          size="icon"
                          onClick={() => setNovaQuantidade(Math.max(1, novaQuantidade - 1))}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <Input 
                          type="number" 
                          value={novaQuantidade}
                          onChange={(e) => setNovaQuantidade(parseInt(e.target.value) || 0)}
                          className="w-20 text-center"
                          min={1}
                          max={itemSelecionado.quantidade - 1}
                        />
                        <Button 
                          variant="outline" 
                          size="icon"
                          onClick={() => setNovaQuantidade(Math.min(itemSelecionado.quantidade - 1, novaQuantidade + 1))}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}

                  {tipoAjuste === "substituicao" && (
                    <div className="space-y-2">
                      <Label>Buscar Produto Substituto</Label>
                      <Input 
                        placeholder="Digite código ou descrição..."
                        value={buscaProduto}
                        onChange={(e) => {
                          setBuscaProduto(e.target.value)
                          buscarProdutosSubstitutos(e.target.value)
                        }}
                      />
                      {produtosSubstitutos.length > 0 && (
                        <div className="max-h-[150px] overflow-auto border rounded p-1 space-y-1">
                          {produtosSubstitutos.map((prod) => (
                            <div 
                              key={prod.id}
                              className={`p-2 text-sm rounded cursor-pointer ${
                                produtoSubstitutoId === prod.id ? "bg-blue-100" : "hover:bg-muted"
                              }`}
                              onClick={() => setProdutoSubstitutoId(prod.id)}
                            >
                              <div className="font-medium">{prod.descricao}</div>
                              <div className="text-xs text-muted-foreground">
                                Código: {prod.codigo} | R$ {prod.preco_venda?.toFixed(2)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Motivo do Ajuste</Label>
                    <Textarea 
                      placeholder="Descreva o motivo do ajuste..."
                      value={motivoAjuste}
                      onChange={(e) => setMotivoAjuste(e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  <p>Selecione um produto para ajustar</p>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAjuste(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={realizarAjuste}
              disabled={!itemSelecionado || loadingAjuste || (tipoAjuste === "substituicao" && !produtoSubstitutoId)}
            >
              {loadingAjuste ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                "Confirmar Ajuste"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Confirmação de Separação */}
      <Dialog open={dialogConfirmarSeparacao} onOpenChange={setDialogConfirmarSeparacao}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Separação</DialogTitle>
            <DialogDescription>
              Ao confirmar, o romaneio #{romaneioSelecionado?.numero_romaneio} ficará pronto para faturamento.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-950/30 rounded-lg">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div>
                <p className="font-medium">Todos os produtos foram separados?</p>
                <p className="text-sm text-muted-foreground">
                  Esta ação não pode ser desfeita. Certifique-se de que todos os ajustes necessários foram realizados.
                </p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogConfirmarSeparacao(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmarSeparacao} disabled={confirmandoSeparacao}>
              {confirmandoSeparacao ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Confirmando...
                </>
              ) : (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Confirmar Separação
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
