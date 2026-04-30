"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { 
  ArrowLeft, 
  Truck, 
  Package, 
  MapPin, 
  Weight, 
  Plus, 
  Save, 
  Printer, 
  Tag,
  FileText,
  Search,
  Loader2,
  CheckCircle2
} from "lucide-react"

interface Pedido {
  id: number
  numero_pedido: number
  valor_total: number
  situacao: string
  clientes: {
    id: number
    codigo: number
    nome_razao_social: string
    cep_entrega: string
    endereco_entrega: string
    bairro_entrega: string
    cidade_entrega: string
    uf_entrega: string
  } | null
  peso_total?: number
}

interface Motorista {
  id: number
  nome: string
  categoria_cnh?: string
}

export default function RomaneioPage() {
  const router = useRouter()
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [motoristas, setMotoristas] = useState<Motorista[]>([])
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  
  // Estado de seleção
  const [pedidosSelecionados, setPedidosSelecionados] = useState<number[]>([])
  const [motoristaId, setMotoristaId] = useState<string>("")
  
  // Filtros
  const [busca, setBusca] = useState("")
  const [ordenacao, setOrdenacao] = useState<"cep" | "alfabetico" | "valor">("cep")
  
  // Dialogs
  const [dialogSeparacao, setDialogSeparacao] = useState(false)
  const [tipoSeparacao, setTipoSeparacao] = useState<"por_endereco" | "por_produto" | "por_pedido">("por_pedido")
  const [gerandoRomaneio, setGerandoRomaneio] = useState(false)
  const [romaneioGerado, setRomaneioGerado] = useState<number | null>(null)
  
  // Dialog Etiquetas
  const [dialogEtiquetas, setDialogEtiquetas] = useState(false)
  const [tipoEtiqueta, setTipoEtiqueta] = useState<"produto" | "endereco" | "volume">("endereco")

  // Carregar dados
  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const supabase = createClient()
    
    // Buscar empresa do usuario
    const { data: userData } = await supabase.auth.getUser()
    if (userData?.user) {
      const { data: usuario } = await supabase
        .from("usuarios")
        .select("empresa_id")
        .eq("id", userData.user.id)
        .single()
      
      if (usuario?.empresa_id) {
        setEmpresaId(usuario.empresa_id)
      }
    }
    
    // Buscar pedidos liberados
    const { data: pedidosData } = await supabase
      .from("pedidos")
      .select(`
        id,
        numero_pedido,
        valor_total,
        situacao,
        clientes (
          id,
          codigo,
          nome_razao_social,
          cep_entrega,
          endereco_entrega,
          bairro_entrega,
          cidade_entrega,
          uf_entrega
        )
      `)
      .in("situacao", ["LIBERADO_NORMAL", "LIBERADO_PARCIAL", "LIBERADO"])
      .order("numero_pedido", { ascending: false })

    if (pedidosData) {
      // Calcular peso de cada pedido baseado nos itens
      const pedidosComPeso = await Promise.all(
        pedidosData.map(async (pedido) => {
          const { data: itens } = await supabase
            .from("pedido_itens")
            .select(`
              quantidade,
              produtos (peso_kg)
            `)
            .eq("pedido_id", pedido.id)
          
          const pesoTotal = itens?.reduce((sum, item: any) => {
            return sum + (item.quantidade * (item.produtos?.peso_kg || 0))
          }, 0) || 0
          
          return { ...pedido, peso_total: pesoTotal }
        })
      )
      setPedidos(pedidosComPeso as Pedido[])
    }

    // Buscar motoristas
    const { data: motoristasData } = await supabase
      .from("motoristas")
      .select("id, nome, categoria_cnh")
      .eq("ativo", true)
      .order("nome")

    if (motoristasData) {
      setMotoristas(motoristasData)
    }

    setLoading(false)
  }

  // Calcular totais dos pedidos selecionados
  const totais = useMemo(() => {
    const selecionados = pedidos.filter(p => pedidosSelecionados.includes(p.id))
    return {
      paradas: selecionados.length,
      peso: selecionados.reduce((sum, p) => sum + (p.peso_total || 0), 0),
      valor: selecionados.reduce((sum, p) => sum + (p.valor_total || 0), 0)
    }
  }, [pedidos, pedidosSelecionados])

  // Filtrar e ordenar pedidos
  const pedidosFiltrados = useMemo(() => {
    let lista = [...pedidos]
    
    // Filtro de busca
    if (busca) {
      const termo = busca.toLowerCase()
      lista = lista.filter(p => 
        p.numero_pedido.toString().includes(termo) ||
        p.clientes?.nome_razao_social?.toLowerCase().includes(termo) ||
        p.clientes?.cep_entrega?.includes(termo) ||
        p.clientes?.cidade_entrega?.toLowerCase().includes(termo)
      )
    }
    
    // Ordenação
    lista.sort((a, b) => {
      switch (ordenacao) {
        case "cep":
          return (a.clientes?.cep_entrega || "").localeCompare(b.clientes?.cep_entrega || "")
        case "alfabetico":
          return (a.clientes?.nome_razao_social || "").localeCompare(b.clientes?.nome_razao_social || "")
        case "valor":
          return (b.valor_total || 0) - (a.valor_total || 0)
        default:
          return 0
      }
    })
    
    return lista
  }, [pedidos, busca, ordenacao])

  // Toggle seleção de pedido
  const togglePedido = (pedidoId: number) => {
    setPedidosSelecionados(prev => 
      prev.includes(pedidoId)
        ? prev.filter(id => id !== pedidoId)
        : [...prev, pedidoId]
    )
  }

  // Selecionar todos
  const toggleTodos = () => {
    if (pedidosSelecionados.length === pedidosFiltrados.length) {
      setPedidosSelecionados([])
    } else {
      setPedidosSelecionados(pedidosFiltrados.map(p => p.id))
    }
  }

  // Gerar romaneio
  async function gerarRomaneio() {
    if (pedidosSelecionados.length === 0) return
    
    setGerandoRomaneio(true)
    const supabase = createClient()
    
    try {
      // Criar o romaneio
      const { data: romaneio, error: errorRomaneio } = await supabase
        .from("romaneios")
        .insert({
          empresa_id: empresaId,
          motorista_id: motoristaId ? parseInt(motoristaId) : null,
          status: "MONTAGEM",
          total_paradas: totais.paradas,
          peso_total: totais.peso,
          valor_total: totais.valor,
          total_pedidos: totais.paradas,
          tipo_separacao: tipoSeparacao
        })
        .select("id, numero_romaneio")
        .single()
      
      if (errorRomaneio) throw errorRomaneio
      
      // Adicionar pedidos ao romaneio
      const pedidosParaInserir = pedidosSelecionados.map((pedidoId, index) => {
        const pedido = pedidos.find(p => p.id === pedidoId)
        return {
          romaneio_id: romaneio.id,
          pedido_id: pedidoId,
          cliente_nome: pedido?.clientes?.nome_razao_social || "",
          cliente_endereco: `${pedido?.clientes?.endereco_entrega}, ${pedido?.clientes?.bairro_entrega}`,
          cliente_cidade: pedido?.clientes?.cidade_entrega || "",
          cliente_cep: pedido?.clientes?.cep_entrega || "",
          peso_kg: pedido?.peso_total || 0,
          valor_total: pedido?.valor_total || 0,
          ordem_entrega: index + 1
        }
      })
      
      const { error: errorPedidos } = await supabase
        .from("romaneios_pedidos")
        .insert(pedidosParaInserir)
      
      if (errorPedidos) throw errorPedidos
      
      // Atualizar situação dos pedidos
      await supabase
        .from("pedidos")
        .update({ situacao: "EM_ROMANEIO" })
        .in("id", pedidosSelecionados)
      
      setRomaneioGerado(romaneio.numero_romaneio)
      setDialogSeparacao(false)
      
      // Recarregar dados
      loadData()
      setPedidosSelecionados([])
      
    } catch (error) {
      console.error("Erro ao gerar romaneio:", error)
      alert("Erro ao gerar romaneio. Tente novamente.")
    } finally {
      setGerandoRomaneio(false)
    }
  }

  // Imprimir romaneio
  function imprimirRomaneio() {
    if (romaneioGerado) {
      router.push(`/notas-fiscais/romaneio/imprimir/${romaneioGerado}?tipo=${tipoSeparacao}`)
    }
  }

  // Imprimir etiquetas
  function imprimirEtiquetas() {
    if (pedidosSelecionados.length === 0) return
    const ids = pedidosSelecionados.join(",")
    window.open(`/notas-fiscais/romaneio/etiquetas?tipo=${tipoEtiqueta}&pedidos=${ids}`, "_blank")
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
            onClick={() => router.push("/notas-fiscais")}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">Montagem de Romaneio</h1>
            <p className="text-sm text-muted-foreground">
              Selecione os pedidos liberados para montar a carga
            </p>
          </div>
          <Button variant="outline" onClick={() => setDialogEtiquetas(true)} disabled={pedidosSelecionados.length === 0}>
            <Tag className="mr-2 h-4 w-4" />
            Imprimir Etiquetas
          </Button>
        </div>
      </header>

      {/* Conteúdo com Scroll */}
      <main className="flex-1 overflow-auto p-6">
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Coluna da Esquerda - Pedidos Liberados (2 colunas) */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="h-5 w-5 text-blue-600" />
                      Pedidos Liberados ({pedidos.length})
                    </CardTitle>
                    <CardDescription>
                      Selecione os pedidos para incluir no romaneio
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox 
                      id="select-all"
                      checked={pedidosSelecionados.length === pedidosFiltrados.length && pedidosFiltrados.length > 0}
                      onCheckedChange={toggleTodos}
                    />
                    <Label htmlFor="select-all" className="text-sm">Selecionar todos</Label>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {/* Filtros */}
                <div className="flex gap-3 mb-4">
                  <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input 
                      placeholder="Buscar por pedido, cliente, CEP ou cidade..." 
                      className="pl-10"
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                    />
                  </div>
                  <Select value={ordenacao} onValueChange={(v: any) => setOrdenacao(v)}>
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cep">Ordenar por CEP</SelectItem>
                      <SelectItem value="alfabetico">Ordem Alfabética</SelectItem>
                      <SelectItem value="valor">Maior Valor</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Lista de Pedidos */}
                <div className="space-y-2 max-h-[calc(100vh-380px)] overflow-auto">
                  {pedidosFiltrados.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Package className="h-12 w-12 mx-auto mb-3 opacity-50" />
                      <p>Nenhum pedido liberado encontrado</p>
                    </div>
                  ) : (
                    pedidosFiltrados.map((pedido) => {
                      const selecionado = pedidosSelecionados.includes(pedido.id)
                      return (
                        <div 
                          key={pedido.id}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                            selecionado 
                              ? "bg-blue-50 border-blue-200 dark:bg-blue-950/30 dark:border-blue-800" 
                              : "hover:bg-muted/50"
                          }`}
                          onClick={() => togglePedido(pedido.id)}
                        >
                          <Checkbox 
                            checked={selecionado}
                            onCheckedChange={() => togglePedido(pedido.id)}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">#{pedido.numero_pedido}</span>
                              <Badge variant="outline" className="font-mono text-xs">
                                {pedido.clientes?.cep_entrega || "Sem CEP"}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground truncate">
                              {pedido.clientes?.nome_razao_social || "Cliente não identificado"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {pedido.clientes?.cidade_entrega} - {pedido.clientes?.uf_entrega}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-green-600">
                              R$ {pedido.valor_total?.toFixed(2) || "0,00"}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {(pedido.peso_total || 0).toFixed(2)} kg
                            </p>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Coluna da Direita - Resumo do Romaneio */}
          <div>
            <Card className="sticky top-6">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Truck className="h-5 w-5 text-green-600" />
                  Romaneio em Montagem
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Seleção de Motorista */}
                <div className="space-y-2">
                  <Label>Motorista</Label>
                  <Select value={motoristaId} onValueChange={setMotoristaId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o motorista" />
                    </SelectTrigger>
                    <SelectContent>
                      {motoristas.map((motorista) => (
                        <SelectItem key={motorista.id} value={motorista.id.toString()}>
                          {motorista.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Cards de Resumo */}
                <div className="grid grid-cols-3 gap-2">
                  <Card className="bg-blue-50 dark:bg-blue-950/30">
                    <CardContent className="pt-4 pb-3">
                      <div className="text-center">
                        <MapPin className="mx-auto h-6 w-6 text-blue-600 mb-1" />
                        <div className="text-xl font-bold">{totais.paradas}</div>
                        <div className="text-xs text-muted-foreground">Paradas</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-green-50 dark:bg-green-950/30">
                    <CardContent className="pt-4 pb-3">
                      <div className="text-center">
                        <Weight className="mx-auto h-6 w-6 text-green-600 mb-1" />
                        <div className="text-xl font-bold">{totais.peso.toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">Kg</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="bg-purple-50 dark:bg-purple-950/30">
                    <CardContent className="pt-4 pb-3">
                      <div className="text-center">
                        <Package className="mx-auto h-6 w-6 text-purple-600 mb-1" />
                        <div className="text-lg font-bold">
                          R$ {totais.valor.toFixed(0)}
                        </div>
                        <div className="text-xs text-muted-foreground">Valor</div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Lista de Pedidos Selecionados */}
                <div>
                  <Label className="mb-2 block">
                    Pedidos Selecionados ({pedidosSelecionados.length})
                  </Label>
                  <div className="rounded-lg border bg-muted/30 p-3 max-h-[200px] overflow-auto">
                    {pedidosSelecionados.length === 0 ? (
                      <p className="text-center text-sm text-muted-foreground py-4">
                        Selecione os pedidos na lista ao lado
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {pedidosSelecionados.map(id => {
                          const pedido = pedidos.find(p => p.id === id)
                          if (!pedido) return null
                          return (
                            <div key={id} className="flex items-center justify-between text-sm py-1 border-b border-dashed last:border-0">
                              <span>#{pedido.numero_pedido}</span>
                              <span className="text-muted-foreground">
                                R$ {pedido.valor_total?.toFixed(2)}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* Romaneio Gerado */}
                {romaneioGerado && (
                  <div className="bg-green-100 dark:bg-green-900/30 rounded-lg p-4 text-center">
                    <CheckCircle2 className="h-8 w-8 text-green-600 mx-auto mb-2" />
                    <p className="font-semibold">Romaneio #{romaneioGerado} Gerado!</p>
                    <Button 
                      className="mt-2 w-full" 
                      variant="outline"
                      onClick={imprimirRomaneio}
                    >
                      <Printer className="mr-2 h-4 w-4" />
                      Imprimir Romaneio
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Rodapé Fixo */}
      <footer className="flex-shrink-0 border-t bg-background px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {pedidosSelecionados.length} pedido(s) selecionado(s) | 
            Total: <span className="font-semibold text-foreground">R$ {totais.valor.toFixed(2)}</span> | 
            Peso: <span className="font-semibold text-foreground">{totais.peso.toFixed(2)} kg</span>
          </div>
          <div className="flex gap-3">
            <Button 
              variant="outline"
              onClick={() => router.push("/notas-fiscais/romaneio/manutencao")}
            >
              <FileText className="mr-2 h-4 w-4" />
              Manutenção de Romaneios
            </Button>
            <Button 
              onClick={() => setDialogSeparacao(true)}
              disabled={pedidosSelecionados.length === 0}
            >
              <Save className="mr-2 h-4 w-4" />
              Gerar Romaneio
            </Button>
          </div>
        </div>
      </footer>

      {/* Dialog de Tipo de Separação */}
      <Dialog open={dialogSeparacao} onOpenChange={setDialogSeparacao}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gerar Romaneio</DialogTitle>
            <DialogDescription>
              Escolha como deseja organizar a separação dos produtos
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Label className="mb-3 block">Tipo de Separação para Impressão</Label>
            <RadioGroup value={tipoSeparacao} onValueChange={(v: any) => setTipoSeparacao(v)}>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="por_pedido" id="por_pedido" />
                <div className="flex-1">
                  <Label htmlFor="por_pedido" className="font-medium cursor-pointer">
                    Por Pedido
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Imprime um pedido por folha, facilitando a separação individual
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="por_produto" id="por_produto" />
                <div className="flex-1">
                  <Label htmlFor="por_produto" className="font-medium cursor-pointer">
                    Por Produto
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Agrupa produtos iguais de todos os pedidos, otimizando a coleta
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="por_endereco" id="por_endereco" />
                <div className="flex-1">
                  <Label htmlFor="por_endereco" className="font-medium cursor-pointer">
                    Por Endereço (Rota)
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Organiza por localização/endereço do estoque
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogSeparacao(false)}>
              Cancelar
            </Button>
            <Button onClick={gerarRomaneio} disabled={gerandoRomaneio}>
              {gerandoRomaneio ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Gerando...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Confirmar e Gerar
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Etiquetas */}
      <Dialog open={dialogEtiquetas} onOpenChange={setDialogEtiquetas}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Imprimir Etiquetas</DialogTitle>
            <DialogDescription>
              Escolha o tipo de etiqueta para imprimir
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <RadioGroup value={tipoEtiqueta} onValueChange={(v: any) => setTipoEtiqueta(v)}>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="endereco" id="etiq_endereco" />
                <div className="flex-1">
                  <Label htmlFor="etiq_endereco" className="font-medium cursor-pointer">
                    Etiqueta de Entrega
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Com nome, endereço e dados do cliente para identificar os volumes
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="produto" id="etiq_produto" />
                <div className="flex-1">
                  <Label htmlFor="etiq_produto" className="font-medium cursor-pointer">
                    Etiqueta de Produto
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Com código de barras e informações do produto
                  </p>
                </div>
              </div>
              <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 cursor-pointer">
                <RadioGroupItem value="volume" id="etiq_volume" />
                <div className="flex-1">
                  <Label htmlFor="etiq_volume" className="font-medium cursor-pointer">
                    Etiqueta de Volume
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Para identificar caixas e volumes (ex: 1/3, 2/3, 3/3)
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogEtiquetas(false)}>
              Cancelar
            </Button>
            <Button onClick={imprimirEtiquetas}>
              <Printer className="mr-2 h-4 w-4" />
              Imprimir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
