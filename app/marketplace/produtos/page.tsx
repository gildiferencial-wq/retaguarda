"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { ArrowLeft, Plus, Search, RefreshCw, Link2, Unlink, Package, Edit, Trash2, ExternalLink, Upload, ChevronLeft, ChevronRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"

interface MarketplaceConfig {
  id: string
  marketplace: string
  nome_loja: string
  ativo: boolean
}

interface ProdutoVinculo {
  id: string
  produto_id: string
  marketplace_config_id: string
  produto_marketplace_id: string | null
  titulo_marketplace: string | null
  categoria_marketplace_id: string | null
  markup_percentual: number
  sincronizar_estoque: boolean
  sincronizar_preco: boolean
  ativo: boolean
  ultima_sincronizacao: string | null
  url_produto: string | null
  produto?: {
    id: string
    codigo: string
    codigo_barras: string | null
    descricao: string
    preco_venda: number
    estoque_atual: number
  }
  marketplace_config?: {
    marketplace: string
    nome_loja: string
  }
}

interface Produto {
  id: string
  codigo: string
  codigo_barras: string | null
  descricao: string
  preco_venda: number
  estoque_atual: number
}

const MARKETPLACE_CORES: Record<string, string> = {
  mercado_livre: "bg-yellow-100 text-yellow-800",
  shopee: "bg-orange-100 text-orange-800",
  tiktok: "bg-gray-100 text-gray-800",
  amazon: "bg-amber-100 text-amber-800",
  ifood: "bg-red-100 text-red-800",
  magalu: "bg-blue-100 text-blue-800",
  americanas: "bg-red-100 text-red-800"
}

const MARKETPLACE_NOMES: Record<string, string> = {
  mercado_livre: "Mercado Livre",
  shopee: "Shopee",
  tiktok: "TikTok Shop",
  amazon: "Amazon",
  ifood: "iFood",
  magalu: "Magalu",
  americanas: "Americanas"
}

export default function MarketplaceProdutosPage() {
  const router = useRouter()
  const supabase = createClient()
  const { toast } = useToast()

  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [marketplaces, setMarketplaces] = useState<MarketplaceConfig[]>([])
  const [vinculos, setVinculos] = useState<ProdutoVinculo[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])
  
  // Filtros
  const [marketplaceFiltro, setMarketplaceFiltro] = useState<string>("todos")
  const [statusFiltro, setStatusFiltro] = useState<string>("todos")
  const [busca, setBusca] = useState("")
  
  // Modal vincular
  const [showModalVincular, setShowModalVincular] = useState(false)
  const [produtosSelecionados, setProdutosSelecionados] = useState<string[]>([])
  const [marketplaceSelecionado, setMarketplaceSelecionado] = useState<string>("")
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosDisponiveis, setProdutosDisponiveis] = useState<Produto[]>([])
  const [loadingProdutos, setLoadingProdutos] = useState(false)
  
  // Modal editar vínculo
  const [showModalEditar, setShowModalEditar] = useState(false)
  const [vinculoEditando, setVinculoEditando] = useState<ProdutoVinculo | null>(null)
  const [formEditar, setFormEditar] = useState({
    titulo_marketplace: "",
    markup_percentual: 0,
    sincronizar_estoque: true,
    sincronizar_preco: true,
    ativo: true
  })

  // Paginação
  const [pagina, setPagina] = useState(1)
  const [totalPaginas, setTotalPaginas] = useState(1)
  const itensPorPagina = 20

  useEffect(() => {
    const operadorStr = localStorage.getItem("operador")
    if (operadorStr) {
      const operador = JSON.parse(operadorStr)
      setEmpresaId(operador.empresa_id)
    }
  }, [])

  useEffect(() => {
    if (empresaId) {
      carregarDados()
    }
  }, [empresaId, marketplaceFiltro, statusFiltro, busca, pagina])

  async function carregarDados() {
    setLoading(true)
    try {
      // Carregar marketplaces configurados
      const { data: mktData } = await supabase
        .from("marketplace_config")
        .select("id, marketplace, nome_loja, ativo")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
      
      setMarketplaces(mktData || [])

      // Carregar vínculos com filtros
      let query = supabase
        .from("marketplace_produtos")
        .select(`
          *,
          produto:produto_id(id, codigo, codigo_barras, descricao, preco_venda, estoque_atual),
          marketplace_config:marketplace_config_id(marketplace, nome_loja)
        `, { count: 'exact' })
        .eq("empresa_id", empresaId)
        .order("created_at", { ascending: false })

      if (marketplaceFiltro !== "todos") {
        query = query.eq("marketplace_config_id", marketplaceFiltro)
      }

      if (statusFiltro === "ativo") {
        query = query.eq("ativo", true)
      } else if (statusFiltro === "inativo") {
        query = query.eq("ativo", false)
      } else if (statusFiltro === "vinculado") {
        query = query.not("produto_marketplace_id", "is", null)
      } else if (statusFiltro === "pendente") {
        query = query.is("produto_marketplace_id", null)
      }

      // Paginação
      const inicio = (pagina - 1) * itensPorPagina
      query = query.range(inicio, inicio + itensPorPagina - 1)

      const { data: vinculosData, count } = await query

      // Filtrar por busca se necessário
      let vinculosFiltrados = vinculosData || []
      if (busca) {
        const buscaLower = busca.toLowerCase()
        vinculosFiltrados = vinculosFiltrados.filter(v => 
          v.produto?.descricao?.toLowerCase().includes(buscaLower) ||
          v.produto?.codigo?.toLowerCase().includes(buscaLower) ||
          v.produto?.codigo_barras?.includes(busca)
        )
      }

      setVinculos(vinculosFiltrados)
      setTotalPaginas(Math.ceil((count || 0) / itensPorPagina))

    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      toast({ title: "Erro", description: "Erro ao carregar dados", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  async function buscarProdutosDisponiveis() {
    if (!marketplaceSelecionado || !buscaProduto || buscaProduto.length < 2) {
      setProdutosDisponiveis([])
      return
    }

    setLoadingProdutos(true)
    try {
      // Buscar produtos que ainda não estão vinculados a este marketplace
      const { data: vinculosExistentes } = await supabase
        .from("marketplace_produtos")
        .select("produto_id")
        .eq("marketplace_config_id", marketplaceSelecionado)

      const produtosVinculados = vinculosExistentes?.map(v => v.produto_id) || []

      let query = supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_venda, estoque_atual")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`descricao.ilike.%${buscaProduto}%,codigo.ilike.%${buscaProduto}%,codigo_barras.ilike.%${buscaProduto}%`)
        .limit(50)

      if (produtosVinculados.length > 0) {
        query = query.not("id", "in", `(${produtosVinculados.join(",")})`)
      }

      const { data } = await query
      setProdutosDisponiveis(data || [])

    } catch (error) {
      console.error("Erro ao buscar produtos:", error)
    } finally {
      setLoadingProdutos(false)
    }
  }

  async function vincularProdutos() {
    if (!marketplaceSelecionado || produtosSelecionados.length === 0) {
      toast({ title: "Atenção", description: "Selecione o marketplace e ao menos um produto", variant: "destructive" })
      return
    }

    setLoading(true)
    try {
      const registros = produtosSelecionados.map(produtoId => ({
        empresa_id: empresaId,
        marketplace_config_id: marketplaceSelecionado,
        produto_id: produtoId,
        markup_percentual: 0,
        sincronizar_estoque: true,
        sincronizar_preco: true,
        ativo: true
      }))

      const { error } = await supabase.from("marketplace_produtos").insert(registros)
      
      if (error) throw error

      toast({ title: "Sucesso", description: `${produtosSelecionados.length} produto(s) vinculado(s)` })
      setShowModalVincular(false)
      setProdutosSelecionados([])
      setBuscaProduto("")
      setProdutosDisponiveis([])
      carregarDados()

    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  async function salvarEdicaoVinculo() {
    if (!vinculoEditando) return

    setLoading(true)
    try {
      const { error } = await supabase
        .from("marketplace_produtos")
        .update({
          titulo_marketplace: formEditar.titulo_marketplace || null,
          markup_percentual: formEditar.markup_percentual,
          sincronizar_estoque: formEditar.sincronizar_estoque,
          sincronizar_preco: formEditar.sincronizar_preco,
          ativo: formEditar.ativo
        })
        .eq("id", vinculoEditando.id)

      if (error) throw error

      toast({ title: "Sucesso", description: "Vínculo atualizado" })
      setShowModalEditar(false)
      setVinculoEditando(null)
      carregarDados()

    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  async function excluirVinculo(id: string) {
    if (!confirm("Deseja excluir este vínculo?")) return

    try {
      const { error } = await supabase
        .from("marketplace_produtos")
        .delete()
        .eq("id", id)

      if (error) throw error

      toast({ title: "Sucesso", description: "Vínculo excluído" })
      carregarDados()

    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }
  }

  async function sincronizarProduto(vinculo: ProdutoVinculo) {
    toast({ title: "Sincronizando...", description: "Aguarde" })
    
    try {
      const response = await fetch("/api/marketplace/sync-produtos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaId,
          marketplace_config_id: vinculo.marketplace_config_id,
          produtos_ids: [vinculo.produto_id]
        })
      })

      const result = await response.json()
      
      if (result.sucesso) {
        toast({ title: "Sucesso", description: "Produto sincronizado" })
        carregarDados()
      } else {
        throw new Error(result.error || "Erro na sincronização")
      }

    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }
  }

  function abrirModalEditar(vinculo: ProdutoVinculo) {
    setVinculoEditando(vinculo)
    setFormEditar({
      titulo_marketplace: vinculo.titulo_marketplace || "",
      markup_percentual: vinculo.markup_percentual || 0,
      sincronizar_estoque: vinculo.sincronizar_estoque,
      sincronizar_preco: vinculo.sincronizar_preco,
      ativo: vinculo.ativo
    })
    setShowModalEditar(true)
  }

  function formatarPreco(valor: number): string {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Link2 className="h-6 w-6 text-primary" />
              Produtos Vinculados
            </h1>
            <p className="text-muted-foreground">Gerencie os produtos vinculados aos marketplaces</p>
          </div>
        </div>
        <Button onClick={() => setShowModalVincular(true)} disabled={marketplaces.length === 0}>
          <Plus className="h-4 w-4 mr-2" />
          Vincular Produtos
        </Button>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Marketplace</Label>
              <Select value={marketplaceFiltro} onValueChange={setMarketplaceFiltro}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  {marketplaces.map(mkt => (
                    <SelectItem key={mkt.id} value={mkt.id}>
                      {MARKETPLACE_NOMES[mkt.marketplace] || mkt.marketplace} - {mkt.nome_loja}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={statusFiltro} onValueChange={setStatusFiltro}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="ativo">Ativos</SelectItem>
                  <SelectItem value="inativo">Inativos</SelectItem>
                  <SelectItem value="vinculado">Vinculados no Marketplace</SelectItem>
                  <SelectItem value="pendente">Pendentes de Envio</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label>Buscar</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Código, descrição ou código de barras..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
                <Button variant="outline" onClick={carregarDados}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lista de Vínculos */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead>Marketplace</TableHead>
                <TableHead className="text-right">Preço Base</TableHead>
                <TableHead className="text-right">Markup</TableHead>
                <TableHead className="text-right">Preço Final</TableHead>
                <TableHead className="text-center">Estoque</TableHead>
                <TableHead className="text-center">Sync</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8">
                    Carregando...
                  </TableCell>
                </TableRow>
              ) : vinculos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Nenhum produto vinculado encontrado
                  </TableCell>
                </TableRow>
              ) : (
                vinculos.map(vinculo => {
                  const precoBase = vinculo.produto?.preco_venda || 0
                  const precoFinal = precoBase * (1 + (vinculo.markup_percentual || 0) / 100)
                  
                  return (
                    <TableRow key={vinculo.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">{vinculo.produto?.descricao}</div>
                          <div className="text-xs text-muted-foreground">
                            {vinculo.produto?.codigo} | {vinculo.produto?.codigo_barras}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={MARKETPLACE_CORES[vinculo.marketplace_config?.marketplace || ""] || "bg-gray-100"}>
                          {MARKETPLACE_NOMES[vinculo.marketplace_config?.marketplace || ""] || vinculo.marketplace_config?.marketplace}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{formatarPreco(precoBase)}</TableCell>
                      <TableCell className="text-right">{vinculo.markup_percentual}%</TableCell>
                      <TableCell className="text-right font-medium">{formatarPreco(precoFinal)}</TableCell>
                      <TableCell className="text-center">{vinculo.produto?.estoque_atual || 0}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex gap-1 justify-center">
                          {vinculo.sincronizar_estoque && <Badge variant="outline" className="text-xs">Est</Badge>}
                          {vinculo.sincronizar_preco && <Badge variant="outline" className="text-xs">Prc</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {vinculo.produto_marketplace_id ? (
                          <Badge className="bg-green-100 text-green-800">Vinculado</Badge>
                        ) : (
                          <Badge variant="outline">Pendente</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1 justify-center">
                          <Button size="sm" variant="ghost" onClick={() => abrirModalEditar(vinculo)}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => sincronizarProduto(vinculo)}>
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                          {vinculo.url_produto && (
                            <Button size="sm" variant="ghost" asChild>
                              <a href={vinculo.url_produto} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="text-red-600" onClick={() => excluirVinculo(vinculo.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>

          {/* Paginação */}
          {totalPaginas > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <div className="text-sm text-muted-foreground">
                Página {pagina} de {totalPaginas}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagina(p => Math.max(1, p - 1))}
                  disabled={pagina === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))}
                  disabled={pagina === totalPaginas}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Vincular Produtos */}
      <Dialog open={showModalVincular} onOpenChange={setShowModalVincular}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Vincular Produtos ao Marketplace</DialogTitle>
            <DialogDescription>
              Selecione o marketplace e os produtos que deseja vincular
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Marketplace</Label>
              <Select value={marketplaceSelecionado} onValueChange={setMarketplaceSelecionado}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o marketplace" />
                </SelectTrigger>
                <SelectContent>
                  {marketplaces.map(mkt => (
                    <SelectItem key={mkt.id} value={mkt.id}>
                      {MARKETPLACE_NOMES[mkt.marketplace] || mkt.marketplace} - {mkt.nome_loja}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {marketplaceSelecionado && (
              <>
                <div className="space-y-2">
                  <Label>Buscar Produtos</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Digite para buscar..."
                      value={buscaProduto}
                      onChange={(e) => setBuscaProduto(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && buscarProdutosDisponiveis()}
                    />
                    <Button variant="outline" onClick={buscarProdutosDisponiveis} disabled={loadingProdutos}>
                      <Search className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg max-h-60 overflow-y-auto">
                  {loadingProdutos ? (
                    <div className="p-4 text-center text-muted-foreground">Buscando...</div>
                  ) : produtosDisponiveis.length === 0 ? (
                    <div className="p-4 text-center text-muted-foreground">
                      {buscaProduto ? "Nenhum produto encontrado" : "Digite para buscar produtos"}
                    </div>
                  ) : (
                    <div className="divide-y">
                      {produtosDisponiveis.map(produto => (
                        <div
                          key={produto.id}
                          className="flex items-center gap-3 p-3 hover:bg-muted/50 cursor-pointer"
                          onClick={() => {
                            if (produtosSelecionados.includes(produto.id)) {
                              setProdutosSelecionados(prev => prev.filter(id => id !== produto.id))
                            } else {
                              setProdutosSelecionados(prev => [...prev, produto.id])
                            }
                          }}
                        >
                          <Checkbox
                            checked={produtosSelecionados.includes(produto.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setProdutosSelecionados(prev => [...prev, produto.id])
                              } else {
                                setProdutosSelecionados(prev => prev.filter(id => id !== produto.id))
                              }
                            }}
                          />
                          <div className="flex-1">
                            <div className="font-medium">{produto.descricao}</div>
                            <div className="text-xs text-muted-foreground">
                              {produto.codigo} | Est: {produto.estoque_atual} | {formatarPreco(produto.preco_venda)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {produtosSelecionados.length > 0 && (
                  <div className="text-sm text-muted-foreground">
                    {produtosSelecionados.length} produto(s) selecionado(s)
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalVincular(false)}>Cancelar</Button>
            <Button onClick={vincularProdutos} disabled={loading || produtosSelecionados.length === 0}>
              <Link2 className="h-4 w-4 mr-2" />
              Vincular {produtosSelecionados.length > 0 ? `(${produtosSelecionados.length})` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Vínculo */}
      <Dialog open={showModalEditar} onOpenChange={setShowModalEditar}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar Vínculo</DialogTitle>
            <DialogDescription>
              {vinculoEditando?.produto?.descricao}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Título no Marketplace (opcional)</Label>
              <Input
                value={formEditar.titulo_marketplace}
                onChange={(e) => setFormEditar(prev => ({ ...prev, titulo_marketplace: e.target.value }))}
                placeholder="Deixe vazio para usar a descrição do produto"
              />
            </div>

            <div className="space-y-2">
              <Label>Markup (%)</Label>
              <Input
                type="number"
                value={formEditar.markup_percentual}
                onChange={(e) => setFormEditar(prev => ({ ...prev, markup_percentual: Number(e.target.value) }))}
              />
              <p className="text-xs text-muted-foreground">
                Preço final: {formatarPreco((vinculoEditando?.produto?.preco_venda || 0) * (1 + formEditar.markup_percentual / 100))}
              </p>
            </div>

            <div className="flex items-center justify-between">
              <Label>Sincronizar Estoque</Label>
              <Switch
                checked={formEditar.sincronizar_estoque}
                onCheckedChange={(checked) => setFormEditar(prev => ({ ...prev, sincronizar_estoque: checked }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label>Sincronizar Preço</Label>
              <Switch
                checked={formEditar.sincronizar_preco}
                onCheckedChange={(checked) => setFormEditar(prev => ({ ...prev, sincronizar_preco: checked }))}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label>Ativo</Label>
              <Switch
                checked={formEditar.ativo}
                onCheckedChange={(checked) => setFormEditar(prev => ({ ...prev, ativo: checked }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalEditar(false)}>Cancelar</Button>
            <Button onClick={salvarEdicaoVinculo} disabled={loading}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
