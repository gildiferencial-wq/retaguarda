"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { createBrowserClient } from "@/lib/supabase/client"
import { ArrowLeft, Plus, Trash2, Search, Package, Edit, ChevronLeft, ChevronRight, Loader2, Save } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  imagem_url?: string
  estoque_atual?: number
}

interface ComboItem {
  id?: string
  produto_id: string
  produto?: Produto
  quantidade: number
  preco_unitario: number
}

interface Combo {
  id?: number
  nome: string
  descricao?: string
  preco_original: number
  preco_combo: number
  desconto_percentual: number
  ativo: boolean
  data_inicio?: string
  data_fim?: string
  itens: ComboItem[]
}

const Loading = () => null

export default function GerenciarCombosPage() {
  const searchParams = useSearchParams()
  const [combos, setCombos] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showDialog, setShowDialog] = useState(false)
  const [showProdutoDialog, setShowProdutoDialog] = useState(false)
  const [editingCombo, setEditingCombo] = useState<Combo | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  
  // Busca de produtos
  const [searchTerm, setSearchTerm] = useState("")
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [searchingProdutos, setSearchingProdutos] = useState(false)
  
  // Dialog para definir preco do produto no combo
  const [showPrecoDialog, setShowPrecoDialog] = useState(false)
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState<Produto | null>(null)
  const [precoComboInput, setPrecoComboInput] = useState("")
  const [quantidadeInput, setQuantidadeInput] = useState("1")
  
  // Form do combo
  const [comboNome, setComboNome] = useState("")
  const [comboDescricao, setComboDescricao] = useState("")
  const [comboPreco, setComboPreco] = useState("")
  const [comboDesconto, setComboDesconto] = useState("")
  const [comboDataInicio, setComboDataInicio] = useState("")
  const [comboDataFim, setComboDataFim] = useState("")
  const [comboItens, setComboItens] = useState<ComboItem[]>([])
  
  const supabase = createBrowserClient()

  useEffect(() => {
    loadEmpresaAndCombos()
  }, [])

  async function loadEmpresaAndCombos() {
    try {
      // Buscar empresa_id do representante logado (localStorage)
      const repData = localStorage.getItem("representante_app")
      if (!repData) {
        console.error("Representante não logado")
        setLoading(false)
        return
      }
      
      const representante = JSON.parse(repData)
      const empId = representante.empresa_id
      
      if (!empId) {
        console.error("Representante sem empresa_id - faça logout e login novamente")
        setLoading(false)
        return
      }
      
      setEmpresaId(empId)
      await loadCombos(empId)
    } catch (error) {
      console.error("Erro ao carregar:", error)
    } finally {
      setLoading(false)
    }
  }

  async function loadCombos(empId: string) {
    // A tabela composicoes não tem empresa_id, buscar todos os combos
    const { data: combosData, error } = await supabase
      .from("composicoes")
      .select(`
        *,
        composicoes_itens (
          *,
          produto:produtos (id, codigo, descricao, preco_venda, imagem_url)
        )
      `)
      .order("created_at", { ascending: false })

    if (combosData) {
      setCombos(combosData)
    }
  }

  async function searchProdutos(term: string) {
    if (!term || term.length < 2) {
      setProdutos([])
      return
    }

    setSearchingProdutos(true)
    try {
      const { data } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda, imagem_url, estoque_atual")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`descricao.ilike.%${term}%,codigo.ilike.%${term}%,codigo_barras.ilike.%${term}%`)
        .limit(20)

      setProdutos(data || [])
    } catch (error) {
      console.error("Erro ao buscar produtos:", error)
    } finally {
      setSearchingProdutos(false)
    }
  }

  // Abre dialog para definir preco do produto no combo
  function abrirDialogPreco(produto: Produto) {
    setProdutoParaAdicionar(produto)
    setPrecoComboInput(produto.preco_venda?.toString() || "0")
    setQuantidadeInput("1")
    setShowPrecoDialog(true)
  }

  // Confirma adicao do produto com preco definido
  function confirmarAdicionarProduto() {
    if (!produtoParaAdicionar) return
    
    const precoFinal = Number(precoComboInput) || 0
    const quantidade = Number(quantidadeInput) || 1
    
    // Verifica se ja esta no combo
    const exists = comboItens.find(item => item.produto_id === produtoParaAdicionar.id)
    if (exists) {
      // Atualiza quantidade e preco
      setComboItens(comboItens.map(item => 
        item.produto_id === produtoParaAdicionar.id 
          ? { ...item, quantidade: item.quantidade + quantidade, preco_unitario: precoFinal }
          : item
      ))
    } else {
      // Adiciona novo item com preco definido pelo usuario
      setComboItens([...comboItens, {
        produto_id: produtoParaAdicionar.id,
        produto: produtoParaAdicionar,
        quantidade: quantidade,
        preco_unitario: precoFinal
      }])
    }
    
    // Limpar estados
    setShowPrecoDialog(false)
    setProdutoParaAdicionar(null)
    setPrecoComboInput("")
    setQuantidadeInput("1")
    setShowProdutoDialog(false)
    setSearchTerm("")
    setProdutos([])
  }

  function addProdutoToCombo(produto: Produto) {
    // Agora abre dialog para perguntar o preco
    abrirDialogPreco(produto)
  }

  function removeProdutoFromCombo(produtoId: string) {
    setComboItens(comboItens.filter(item => item.produto_id !== produtoId))
  }

  function updateQuantidade(produtoId: string, quantidade: number) {
    if (quantidade < 1) return
    setComboItens(comboItens.map(item => 
      item.produto_id === produtoId 
        ? { ...item, quantidade }
        : item
    ))
  }

  function updatePrecoUnitario(produtoId: string, preco: number) {
    if (preco < 0) return
    setComboItens(comboItens.map(item => 
      item.produto_id === produtoId 
        ? { ...item, preco_unitario: preco }
        : item
    ))
  }

  // Calcula economia total (diferenca entre preco normal e preco combo)
  const economiaTotal = comboItens.reduce((total, item) => {
    const precoNormal = item.produto?.preco_venda || 0
    const desconto = (precoNormal - item.preco_unitario) * item.quantidade
    return total + desconto
  }, 0)

  // Calcula o preço original somando todos os itens
  const precoOriginal = comboItens.reduce((total, item) => {
    return total + (item.preco_unitario * item.quantidade)
  }, 0)

  // Calcula o preço do combo baseado no desconto ou preço fixo
  const precoComboCalculado = comboPreco 
    ? Number(comboPreco) 
    : comboDesconto 
      ? precoOriginal * (1 - Number(comboDesconto) / 100)
      : precoOriginal

  // Calcula economia
  const economia = precoOriginal - precoComboCalculado
  const economiaPercent = precoOriginal > 0 ? (economia / precoOriginal) * 100 : 0

  function openNewCombo() {
    setEditingCombo(null)
    setComboNome("")
    setComboDescricao("")
    setComboPreco("")
    setComboDesconto("")
    setComboDataInicio("")
    setComboDataFim("")
    setComboItens([])
    setShowDialog(true)
  }

  async function openEditCombo(combo: any) {
    setEditingCombo(combo)
    setComboNome(combo.nome || "")
    setComboDescricao(combo.descricao || "")
    setComboPreco(combo.preco_combo?.toString() || "")
    setComboDesconto(combo.desconto_percentual?.toString() || "")
    setComboDataInicio(combo.data_inicio?.split("T")[0] || "")
    setComboDataFim(combo.data_fim?.split("T")[0] || "")
    
    // Mapear itens existentes
    const itens = combo.composicoes_itens?.map((item: any) => ({
      id: item.id,
      produto_id: item.produto_id,
      produto: item.produto,
      quantidade: item.quantidade,
      preco_unitario: item.preco_unitario || item.produto?.preco_venda || 0
    })) || []
    
    setComboItens(itens)
    setShowDialog(true)
  }

  async function saveCombo() {
    if (!comboNome || comboItens.length === 0) {
      alert("Preencha o nome do combo e adicione pelo menos um produto")
      return
    }

    setSaving(true)
    try {
      // A tabela composicoes não tem empresa_id
      const comboData = {
        nome: comboNome,
        descricao: comboDescricao || null,
        valor_total_original: precoOriginal,
        valor_final: precoComboCalculado,
        desconto_percentual: comboDesconto ? Number(comboDesconto) : economiaPercent,
        ativa: true,
        data_inicio: comboDataInicio || null,
        data_fim: comboDataFim || null
      }

      let comboId: number

      if (editingCombo?.id) {
        // Atualizar combo existente
        const { error } = await supabase
          .from("composicoes")
          .update(comboData)
          .eq("id", editingCombo.id)

        if (error) throw error
        comboId = editingCombo.id

        // Remover itens antigos
        await supabase
          .from("composicoes_itens")
          .delete()
          .eq("composicao_id", comboId)
      } else {
        // Criar novo combo
        const { data, error } = await supabase
          .from("composicoes")
          .insert(comboData)
          .select("id")
          .single()

        if (error) throw error
        comboId = data.id
      }

      // Inserir itens do combo
      const itensData = comboItens.map((item, index) => ({
        composicao_id: comboId,
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        valor_item: item.preco_unitario * item.quantidade,
        ordem: index + 1
      }))

      const { error: itensError } = await supabase
        .from("composicoes_itens")
        .insert(itensData)

      if (itensError) throw itensError

      setShowDialog(false)
      await loadCombos(empresaId!)
      alert("Combo salvo com sucesso!")
    } catch (error: any) {
      console.error("Erro ao salvar combo:", error)
      alert("Erro ao salvar combo: " + error.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteCombo(comboId: number) {
    if (!confirm("Deseja realmente excluir este combo?")) return

    try {
      await supabase.from("composicoes_itens").delete().eq("composicao_id", comboId)
      await supabase.from("composicoes").delete().eq("id", comboId)
      await loadCombos(empresaId!)
    } catch (error) {
      console.error("Erro ao excluir combo:", error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Link href="/app-vendas/ofertas">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Gerenciar Combos</h1>
            <p className="text-muted-foreground">Crie e gerencie combos de produtos</p>
          </div>
        </div>
        <Button onClick={openNewCombo}>
          <Plus className="h-4 w-4 mr-2" />
          Novo Combo
        </Button>
      </div>

      {/* Lista de Combos */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {combos.map((combo) => (
          <ComboCard 
            key={combo.id} 
            combo={combo} 
            onEdit={() => openEditCombo(combo)}
            onDelete={() => deleteCombo(combo.id)}
          />
        ))}

        {combos.length === 0 && (
          <Card className="col-span-full">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Package className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Nenhum combo cadastrado</p>
              <Button className="mt-4" onClick={openNewCombo}>
                <Plus className="h-4 w-4 mr-2" />
                Criar Primeiro Combo
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Dialog Criar/Editar Combo */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCombo ? "Editar Combo" : "Novo Combo"}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Informações básicas */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome do Combo *</Label>
                <Input 
                  value={comboNome}
                  onChange={(e) => setComboNome(e.target.value)}
                  placeholder="Ex: Combo Família"
                />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Input 
                  value={comboDescricao}
                  onChange={(e) => setComboDescricao(e.target.value)}
                  placeholder="Ex: Ideal para 4 pessoas"
                />
              </div>
            </div>

            {/* Datas de validade */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Data Início</Label>
                <Input 
                  type="date"
                  value={comboDataInicio}
                  onChange={(e) => setComboDataInicio(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Data Fim</Label>
                <Input 
                  type="date"
                  value={comboDataFim}
                  onChange={(e) => setComboDataFim(e.target.value)}
                />
              </div>
            </div>

            {/* Produtos do Combo */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Produtos do Combo</Label>
                <Button variant="outline" size="sm" onClick={() => setShowProdutoDialog(true)}>
                  <Plus className="h-4 w-4 mr-1" />
                  Adicionar Produto
                </Button>
              </div>

              {comboItens.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Produto</TableHead>
                      <TableHead className="w-24 text-center">Qtd</TableHead>
                      <TableHead className="w-28 text-right">Preço Unit.</TableHead>
                      <TableHead className="w-28 text-right">Subtotal</TableHead>
                      <TableHead className="w-12"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {comboItens.map((item) => (
                      <TableRow key={item.produto_id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {item.produto?.imagem_url && (
                              <img 
                                src={item.produto.imagem_url || "/placeholder.svg"} 
                                alt="" 
                                className="w-10 h-10 object-cover rounded"
                              />
                            )}
  <div>
  <p className="font-medium text-sm">{item.produto?.descricao}</p>
  <p className="text-xs text-muted-foreground">Cód: {item.produto?.codigo}{(item.produto as any)?.codigo_barras ? ` | EAN: ${(item.produto as any).codigo_barras}` : ""}</p>
  </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-1">
                            <Button 
                              variant="outline" 
                              size="icon" 
                              className="h-7 w-7 bg-transparent"
                              onClick={() => updateQuantidade(item.produto_id, item.quantidade - 1)}
                            >
                              -
                            </Button>
                            <span className="w-8 text-center">{item.quantidade}</span>
                            <Button 
                              variant="outline" 
                              size="icon" 
                              className="h-7 w-7 bg-transparent"
                              onClick={() => updateQuantidade(item.produto_id, item.quantidade + 1)}
                            >
                              +
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="space-y-1">
                            {item.produto?.preco_venda && item.produto.preco_venda !== item.preco_unitario && (
                              <p className="text-xs text-muted-foreground line-through">
                                R$ {item.produto.preco_venda.toFixed(2)}
                              </p>
                            )}
                            <Input 
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.preco_unitario}
                              onChange={(e) => updatePrecoUnitario(item.produto_id, Number(e.target.value))}
                              className="w-24 h-7 text-right text-sm"
                            />
                            {item.produto?.preco_venda && item.preco_unitario < item.produto.preco_venda && (
                              <p className="text-xs text-green-600">
                                -{(((item.produto.preco_venda - item.preco_unitario) / item.produto.preco_venda) * 100).toFixed(0)}%
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          <p>R$ {(item.preco_unitario * item.quantidade).toFixed(2)}</p>
                          {item.produto?.preco_venda && item.preco_unitario < item.produto.preco_venda && (
                            <p className="text-xs text-green-600">
                              Economia: R$ {((item.produto.preco_venda - item.preco_unitario) * item.quantidade).toFixed(2)}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => removeProdutoFromCombo(item.produto_id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="border rounded-lg p-8 text-center text-muted-foreground">
                  Nenhum produto adicionado ao combo
                </div>
              )}
            </div>

            {/* Preços */}
            {comboItens.length > 0 && (
              <Card className="bg-muted/50">
                <CardContent className="pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Desconto (%)</Label>
                      <Input 
                        type="number"
                        value={comboDesconto}
                        onChange={(e) => {
                          setComboDesconto(e.target.value)
                          setComboPreco("") // Limpa preço fixo
                        }}
                        placeholder="Ex: 10"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Ou Preço Fixo (R$)</Label>
                      <Input 
                        type="number"
                        step="0.01"
                        value={comboPreco}
                        onChange={(e) => {
                          setComboPreco(e.target.value)
                          setComboDesconto("") // Limpa desconto
                        }}
                        placeholder="Ex: 99.90"
                      />
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t space-y-2">
                    {economiaTotal > 0 && (
                      <div className="flex justify-between text-sm bg-green-50 p-2 rounded border border-green-200">
                        <span className="text-green-700 font-medium">Economia total dos produtos:</span>
                        <span className="text-green-700 font-bold">R$ {economiaTotal.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Valor Total (precos combo):</span>
                      <span>R$ {precoOriginal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-lg font-bold text-primary">
                      <span>Preço do Combo:</span>
                      <span>R$ {precoComboCalculado.toFixed(2)}</span>
                    </div>
                    {economia > 0 && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>Economia:</span>
                        <span>R$ {economia.toFixed(2)} ({economiaPercent.toFixed(0)}%)</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={saveCombo} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Salvar Combo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Buscar Produto */}
      <Dialog open={showProdutoDialog} onOpenChange={setShowProdutoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Produto ao Combo</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Buscar por nome, codigo ou codigo de barras..."
                className="pl-10"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  searchProdutos(e.target.value)
                }}
              />
            </div>

            {searchingProdutos && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            )}

            {produtos.length > 0 && (
              <div className="max-h-64 overflow-y-auto space-y-2">
                {produtos.map((produto) => (
                  <div 
                    key={produto.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted cursor-pointer"
                    onClick={() => addProdutoToCombo(produto)}
                  >
                    <div className="flex items-center gap-3">
                      {produto.imagem_url ? (
                        <img src={produto.imagem_url || "/placeholder.svg"} alt="" className="w-12 h-12 object-cover rounded" />
                      ) : (
                        <div className="w-12 h-12 bg-muted rounded flex items-center justify-center">
                          <Package className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                      <div>
                        <p className="font-medium">{produto.descricao}</p>
                        <p className="text-sm text-muted-foreground">Cod: {produto.codigo}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-primary">R$ {produto.preco_venda.toFixed(2)}</p>
                      <p className="text-xs text-muted-foreground">Est: {produto.estoque_atual || 0}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {searchTerm.length >= 2 && produtos.length === 0 && !searchingProdutos && (
              <p className="text-center text-muted-foreground py-4">
                Nenhum produto encontrado
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Definir Preco do Produto no Combo */}
      <Dialog open={showPrecoDialog} onOpenChange={setShowPrecoDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Definir Preco no Combo</DialogTitle>
          </DialogHeader>

          {produtoParaAdicionar && (
            <div className="space-y-4">
              {/* Info do produto */}
              <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                {produtoParaAdicionar.imagem_url ? (
                  <img src={produtoParaAdicionar.imagem_url} alt="" className="w-16 h-16 object-cover rounded" />
                ) : (
                  <div className="w-16 h-16 bg-background rounded flex items-center justify-center">
                    <Package className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <p className="font-medium">{produtoParaAdicionar.descricao}</p>
                  <p className="text-sm text-muted-foreground">Cod: {produtoParaAdicionar.codigo}</p>
                  <p className="text-sm font-semibold text-primary">
                    Preco normal: R$ {produtoParaAdicionar.preco_venda?.toFixed(2)}
                  </p>
                </div>
              </div>

              {/* Quantidade */}
              <div>
                <Label>Quantidade</Label>
                <Input 
                  type="number"
                  min="1"
                  value={quantidadeInput}
                  onChange={(e) => setQuantidadeInput(e.target.value)}
                  className="mt-1"
                />
              </div>

              {/* Preco no combo */}
              <div>
                <Label>Preco a ser praticado no Combo (R$)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  min="0"
                  value={precoComboInput}
                  onChange={(e) => setPrecoComboInput(e.target.value)}
                  className="mt-1 text-lg font-bold"
                  placeholder="Digite o preco para o combo"
                />
                {Number(precoComboInput) < produtoParaAdicionar.preco_venda && Number(precoComboInput) > 0 && (
                  <p className="text-sm text-green-600 mt-1">
                    Desconto de R$ {(produtoParaAdicionar.preco_venda - Number(precoComboInput)).toFixed(2)} por unidade
                    ({(((produtoParaAdicionar.preco_venda - Number(precoComboInput)) / produtoParaAdicionar.preco_venda) * 100).toFixed(1)}%)
                  </p>
                )}
              </div>

              {/* Resumo */}
              <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-800">
                  <strong>Resumo:</strong> {quantidadeInput}x a R$ {Number(precoComboInput).toFixed(2)} = 
                  <span className="font-bold"> R$ {(Number(quantidadeInput) * Number(precoComboInput)).toFixed(2)}</span>
                </p>
                {Number(precoComboInput) < produtoParaAdicionar.preco_venda && (
                  <p className="text-sm text-green-700 mt-1">
                    Economia total: R$ {((produtoParaAdicionar.preco_venda - Number(precoComboInput)) * Number(quantidadeInput)).toFixed(2)}
                  </p>
                )}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPrecoDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmarAdicionarProduto}>
              Adicionar ao Combo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Componente Card do Combo com Carrossel de Fotos
function ComboCard({ combo, onEdit, onDelete }: { combo: any; onEdit: () => void; onDelete: () => void }) {
  const [currentImage, setCurrentImage] = useState(0)
  
  // Pegar todas as imagens dos produtos do combo
  const imagens = combo.composicoes_itens
    ?.filter((item: any) => item.produto?.imagem_url)
    .map((item: any) => ({
      url: item.produto.imagem_url,
      nome: item.produto.descricao
    })) || []

  const nextImage = () => {
    setCurrentImage((prev) => (prev + 1) % imagens.length)
  }

  const prevImage = () => {
    setCurrentImage((prev) => (prev - 1 + imagens.length) % imagens.length)
  }

  const economia = (combo.preco_original || 0) - (combo.preco_combo || 0)
  const economiaPercent = combo.preco_original > 0 
    ? ((economia / combo.preco_original) * 100).toFixed(0) 
    : 0

  return (
    <Card className="overflow-hidden">
      {/* Carrossel de Imagens */}
      <div className="relative h-48 bg-muted">
        {imagens.length > 0 ? (
          <>
            <img 
              src={imagens[currentImage]?.url || "/placeholder.svg"} 
              alt={imagens[currentImage]?.nome}
              className="w-full h-full object-cover"
            />
            {imagens.length > 1 && (
              <>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 text-white hover:bg-black/70"
                  onClick={prevImage}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 text-white hover:bg-black/70"
                  onClick={nextImage}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
                {/* Indicadores */}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                  {imagens.map((_: any, i: number) => (
                    <div 
                      key={i}
                      className={`w-2 h-2 rounded-full ${i === currentImage ? 'bg-white' : 'bg-white/50'}`}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Package className="h-16 w-16 text-muted-foreground" />
          </div>
        )}
        
        {/* Badge de economia */}
        {economia > 0 && (
          <Badge className="absolute top-2 right-2 bg-red-500">
            -{economiaPercent}%
          </Badge>
        )}
      </div>

      <CardContent className="p-4">
        <h3 className="font-bold text-lg mb-1">{combo.nome}</h3>
        {combo.descricao && (
          <p className="text-sm text-muted-foreground mb-2">{combo.descricao}</p>
        )}

        {/* Itens do combo */}
        <div className="text-xs text-muted-foreground mb-3">
          {combo.composicoes_itens?.map((item: any, i: number) => (
            <span key={item.id}>
              {item.quantidade}x {item.produto?.descricao?.substring(0, 20)}
              {i < combo.composicoes_itens.length - 1 ? " + " : ""}
            </span>
          ))}
        </div>

        {/* Preços */}
        <div className="flex items-center gap-2 mb-3">
          {combo.preco_original > combo.preco_combo && (
            <span className="text-sm text-muted-foreground line-through">
              R$ {combo.preco_original?.toFixed(2)}
            </span>
          )}
          <span className="text-xl font-bold text-primary">
            R$ {combo.preco_combo?.toFixed(2)}
          </span>
        </div>

        {/* Ações */}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 bg-transparent" onClick={onEdit}>
            <Edit className="h-4 w-4 mr-1" />
            Editar
          </Button>
          <Button variant="outline" size="icon" className="text-destructive bg-transparent" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export { Loading }
