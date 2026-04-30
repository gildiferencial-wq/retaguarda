"use client"

import { useEffect, useState, useRef } from "react"
import { useRouter, useParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Save, Zap, Plus, Search, Trash2, Package } from "lucide-react"
import Link from "next/link"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

interface TabelaPreco {
  id: string
  codigo: number
  nome: string
  descricao: string
  percentual_acrescimo: number
  ativo: boolean
  empresa_id: string
  filial_id: string
  app_online: boolean
  pdv_caixa: boolean
  app_vendas: boolean
  balcao_vendas: boolean
  tela_touch_comanda: boolean
  usar_periodo: boolean
  data_inicio: string | null
  data_fim: string | null
  tipo_alteracao_preco: string
}

interface ItemTabela {
  id?: string
  tabela_preco_id?: string
  produto_id: string
  produto_codigo: string
  produto_descricao: string
  preco_original: number
  percentual_desconto: number
  preco_oferta: number
  tela_touch_comanda?: boolean
  _percentualTemp?: string
  _precoTemp?: string
}

interface Produto {
  id: string
  codigo: string
  codigo_barras?: string
  descricao: string
  preco_venda: number
  preco_custo?: number
  estoque_atual?: number
  categoria?: string
}

export default function EditarTabelaPrecoPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tabela, setTabela] = useState<TabelaPreco | null>(null)
  const [itens, setItens] = useState<ItemTabela[]>([])
  const [percentualGlobal, setPercentualGlobal] = useState("")
  const [showProdutoDialog, setShowProdutoDialog] = useState(false)
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [buscandoProdutos, setBuscandoProdutos] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filialId, setFilialId] = useState<string | null>(null)
  const [itemFocado, setItemFocado] = useState<number | null>(null)
  const precoOfertaRefs = useRef<(HTMLInputElement | null)[]>([])

  // Buscar empresa_id do usuario logado (igual ao cadastro de produtos)
  useEffect(() => {
    async function getEmpresa() {
      const supabase = createClient()
      const { data: { session } } = await supabase.auth.getSession()
      console.log("[v0] Session:", session)
      if (!session?.user) {
        console.log("[v0] Sem sessao de usuario")
        return
      }

      // Tentar buscar de company_users primeiro (igual cadastro de produtos)
      const { data: companyUser, error: errCompany } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", session.user.id)
        .maybeSingle()

      console.log("[v0] company_users resultado:", companyUser, "erro:", errCompany)

      if (companyUser?.empresa_id) {
        console.log("[v0] Empresa encontrada em company_users:", companyUser.empresa_id)
        setEmpresaId(companyUser.empresa_id)
        return
      }

      // Fallback para operadores
      const { data: operador, error: errOp } = await supabase
        .from("operadores")
        .select("empresa_id, filial_id")
        .eq("id", session.user.id)
        .maybeSingle()

      console.log("[v0] operadores resultado:", operador, "erro:", errOp)

      if (operador?.empresa_id) {
        console.log("[v0] Empresa encontrada em operadores:", operador.empresa_id)
        setEmpresaId(operador.empresa_id)
        if (operador.filial_id) setFilialId(operador.filial_id)
      } else {
        console.log("[v0] ERRO: Nenhuma empresa encontrada para o usuario")
      }
    }
    getEmpresa()
  }, [])

  useEffect(() => {
    carregarDados()
  }, [id])

  async function carregarDados() {
    const supabase = createClient()
    
    // Carregar tabela
    const { data: tabelaData, error: erroTabela } = await supabase
      .from("tabelas_precos")
      .select("*")
      .eq("id", id)
      .single()
    
    if (erroTabela || !tabelaData) {
      alert("Tabela de precos nao encontrada")
      router.push("/cadastros/tabelas-precos")
      return
    }
    
    setTabela(tabelaData)
    
    // Carregar itens da tabela
    const { data: itensData } = await supabase
      .from("tabelas_precos_itens")
      .select("*")
      .eq("tabela_preco_id", id)
      .order("produto_codigo")
    
    setItens(itensData || [])
    setLoading(false)
  }

  async function buscarProdutos() {
    setBuscandoProdutos(true)
    
    try {
      // Usar API route para buscar produtos - SEMPRE passar empresa_id
      const params = new URLSearchParams()
      if (buscaProduto.trim()) {
        params.set("q", buscaProduto)
      }
      if (empresaId) {
        params.set("empresa_id", empresaId)
      }
      
      const url = `/api/produtos/buscar?${params.toString()}`
      const response = await fetch(url)
      const data = await response.json()
      
      setProdutos(data || [])
    } catch (error) {
      console.error("Erro ao buscar produtos:", error)
      setProdutos([])
    }
    
    setBuscandoProdutos(false)
  }
  
  // Carregar produtos quando abrir o dialog
  useEffect(() => {
    if (showProdutoDialog && produtos.length === 0) {
      buscarProdutos()
    }
  }, [showProdutoDialog])

  function adicionarProduto(produto: Produto) {
    // Verificar se ja existe
    if (itens.some(i => i.produto_id === produto.id)) {
      alert("Produto ja esta na lista")
      return
    }
    
    const novoItem: ItemTabela = {
      produto_id: produto.id,
      produto_codigo: produto.codigo,
      produto_descricao: produto.descricao,
      preco_original: produto.preco_venda,
      percentual_desconto: 0,
      preco_oferta: produto.preco_venda
    }
    
  const novaLista = [...itens, novoItem]
  setItens(novaLista)
  setItemFocado(novaLista.length - 1) // Focar no ultimo item adicionado
  setShowProdutoDialog(false)
  setBuscaProduto("")
  setProdutos([])
  }
  
  // Focar no campo preco oferta quando um item for adicionado
  useEffect(() => {
    if (itemFocado !== null && precoOfertaRefs.current[itemFocado]) {
      setTimeout(() => {
        precoOfertaRefs.current[itemFocado]?.focus()
        precoOfertaRefs.current[itemFocado]?.select()
        setItemFocado(null)
      }, 100)
    }
  }, [itemFocado, itens])

  async function adicionarTodosProdutos() {
    if (!empresaId) {
      alert("Empresa nao identificada")
      return
    }
    if (!confirm("Deseja adicionar todos os produtos ativos da empresa a lista?")) return
    
    setSaving(true)
    const supabase = createClient()
    
    // Produtos sao compartilhados entre filiais - filtrar apenas por empresa
    const { data: todosProdutos } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_venda")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("codigo")
    
    if (todosProdutos) {
      const novosItens = todosProdutos
        .filter(p => !itens.some(i => i.produto_id === p.id))
        .map(p => ({
          produto_id: p.id,
          produto_codigo: p.codigo,
          produto_descricao: p.descricao,
          preco_original: p.preco_venda,
          percentual_desconto: 0,
          preco_oferta: p.preco_venda
        }))
      
      setItens([...itens, ...novosItens])
    }
    
    setSaving(false)
  }

  function limparLista() {
    if (!confirm("Deseja remover todos os produtos da lista?")) return
    setItens([])
  }

  function removerItem(index: number) {
    const novosItens = [...itens]
    novosItens.splice(index, 1)
    setItens(novosItens)
  }

  function aplicarPercentualGlobal() {
    const percentual = parseFloat(percentualGlobal.replace(",", "."))
    if (isNaN(percentual)) {
      alert("Informe um percentual valido")
      return
    }
    
    const novosItens = itens.map(item => {
      const precoOferta = item.preco_original * (1 - percentual / 100)
      return {
        ...item,
        percentual_desconto: percentual,
        preco_oferta: Math.max(0, precoOferta)
      }
    })
    
    setItens(novosItens)
  }

  function atualizarItem(index: number, campo: string, valor: any, finalizar = false) {
    const novosItens = [...itens]
    const item = novosItens[index]
    
    if (campo === "percentual_desconto") {
      // Guardar valor digitado como string temporaria
      item._percentualTemp = valor
      if (finalizar || valor === "") {
        const percentual = parseFloat(valor.replace(",", ".")) || 0
        item.percentual_desconto = percentual
        item.preco_oferta = item.preco_original * (1 - percentual / 100)
        delete item._percentualTemp
      }
    } else if (campo === "preco_oferta") {
      // Guardar valor digitado como string temporaria
      item._precoTemp = valor
      if (finalizar || valor === "") {
        const preco = parseFloat(valor.replace(",", ".")) || 0
        item.preco_oferta = preco
        item.percentual_desconto = item.preco_original > 0 
          ? ((item.preco_original - preco) / item.preco_original) * 100 
          : 0
        delete item._precoTemp
      }
    }
    
    setItens(novosItens)
  }

  async function salvar() {
    if (!tabela) return
    
    setSaving(true)
    const supabase = createClient()
    
    try {
      // Atualizar tabela
      const { error: erroTabela } = await supabase
        .from("tabelas_precos")
        .update({
          nome: tabela.nome,
          descricao: tabela.descricao,
          percentual_acrescimo: tabela.percentual_acrescimo,
          ativo: tabela.ativo,
  app_online: tabela.app_online,
  pdv_caixa: tabela.pdv_caixa,
  app_vendas: tabela.app_vendas,
  balcao_vendas: tabela.balcao_vendas,
  tela_touch_comanda: tabela.tela_touch_comanda,
          usar_periodo: tabela.usar_periodo,
          data_inicio: tabela.usar_periodo ? tabela.data_inicio : null,
          data_fim: tabela.usar_periodo ? tabela.data_fim : null,
          tipo_alteracao_preco: tabela.tipo_alteracao_preco
        })
        .eq("id", id)
      
      if (erroTabela) throw erroTabela
      
      // Deletar itens antigos
      await supabase
        .from("tabelas_precos_itens")
        .delete()
        .eq("tabela_preco_id", id)
      
      // Inserir novos itens
      if (itens.length > 0) {
        const itensParaSalvar = itens.map(item => ({
          tabela_preco_id: id,
          produto_id: item.produto_id,
          produto_codigo: item.produto_codigo,
          produto_descricao: item.produto_descricao,
          preco_original: item.preco_original,
          percentual_desconto: item.percentual_desconto,
          preco_oferta: item.preco_oferta,
          preco: item.preco_oferta, // Campo obrigatório na tabela
          tela_touch_comanda: item.tela_touch_comanda || false
        }))
        
        const { error: erroItens } = await supabase
          .from("tabelas_precos_itens")
          .insert(itensParaSalvar)
        
        if (erroItens) throw erroItens
      }
      
      alert("Tabela salva com sucesso!")
      router.push("/cadastros/tabelas-precos")
    } catch (err: any) {
      console.error("Erro ao salvar:", err)
      alert("Erro ao salvar: " + err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p>Carregando...</p>
      </div>
    )
  }

  if (!tabela) return null

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/cadastros/tabelas-precos">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Editar Tabela de Precos</h1>
              <p className="text-muted-foreground">
                {tabela.codigo} - {tabela.nome}
              </p>
            </div>
          </div>
          <Button onClick={salvar} disabled={saving}>
            <Save className="mr-2 h-4 w-4" />
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </div>

        {/* Informacoes Basicas */}
        <Card>
          <CardHeader>
            <CardTitle>Informacoes Basicas</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Codigo</Label>
              <Input value={tabela.codigo} disabled />
            </div>
            <div>
              <Label>Nome *</Label>
              <Input 
                value={tabela.nome} 
                onChange={(e) => setTabela({ ...tabela, nome: e.target.value })}
              />
            </div>
            <div>
              <Label>Descricao</Label>
              <Input 
                value={tabela.descricao || ""} 
                onChange={(e) => setTabela({ ...tabela, descricao: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Integracao com Apps */}
        <Card>
          <CardHeader>
            <CardTitle>Incluir a lista em</CardTitle>
            <CardDescription>Selecione onde esta lista de precos deve ser utilizada</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-6">
  <div className="flex items-center space-x-2">
  <Checkbox
  id="app_online"
  checked={tabela.app_online}
  onCheckedChange={(checked) => setTabela({ ...tabela, app_online: checked as boolean })}
  />
  <Label htmlFor="app_online" className="cursor-pointer">App Online (Store Pop)</Label>
  </div>
  <div className="flex items-center space-x-2">
  <Checkbox
  id="pdv_caixa"
  checked={tabela.pdv_caixa}
  onCheckedChange={(checked) => setTabela({ ...tabela, pdv_caixa: checked as boolean })}
  />
  <Label htmlFor="pdv_caixa" className="cursor-pointer">PDV / Caixa</Label>
  </div>
  <div className="flex items-center space-x-2">
  <Checkbox
  id="app_vendas"
  checked={tabela.app_vendas}
  onCheckedChange={(checked) => setTabela({ ...tabela, app_vendas: checked as boolean })}
  />
  <Label htmlFor="app_vendas" className="cursor-pointer">App de Vendas</Label>
  </div>
  <div className="flex items-center space-x-2">
  <Checkbox
  id="balcao_vendas"
  checked={tabela.balcao_vendas}
  onCheckedChange={(checked) => setTabela({ ...tabela, balcao_vendas: checked as boolean })}
  />
  <Label htmlFor="balcao_vendas" className="cursor-pointer">Balcao de Vendas</Label>
  </div>
  <div className="flex items-center space-x-2">
  <Checkbox
  id="tela_touch_comanda"
  checked={tabela.tela_touch_comanda}
  onCheckedChange={(checked) => setTabela({ ...tabela, tela_touch_comanda: checked as boolean })}
  />
  <Label htmlFor="tela_touch_comanda" className="cursor-pointer">Tela Touch Screen (Comanda)</Label>
  </div>
  </div>
  
  {tabela.pdv_caixa && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800">
                  <strong>Importante:</strong> Quando marcado para PDV/Caixa, os produtos desta lista serao vendidos pelo preco da oferta enquanto a lista estiver vigente.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Periodo de Validade */}
        <Card>
          <CardHeader>
            <CardTitle>Periodo de Validade</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="usar_periodo" 
                checked={tabela.usar_periodo}
                onCheckedChange={(checked) => setTabela({ ...tabela, usar_periodo: checked as boolean })}
              />
              <Label htmlFor="usar_periodo" className="cursor-pointer">Definir periodo de validade</Label>
            </div>

            {tabela.usar_periodo && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label>Data Inicio</Label>
                  <Input 
                    type="date" 
                    value={tabela.data_inicio || ""} 
                    onChange={(e) => setTabela({ ...tabela, data_inicio: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Data Fim</Label>
                  <Input 
                    type="date" 
                    value={tabela.data_fim || ""} 
                    onChange={(e) => setTabela({ ...tabela, data_fim: e.target.value })}
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Alteracao de Precos */}
        <Card>
          <CardHeader>
            <CardTitle>Tipo de Alteracao de Preco</CardTitle>
          </CardHeader>
          <CardContent>
            <Select 
              value={tabela.tipo_alteracao_preco || "percentual"} 
              onValueChange={(v) => setTabela({ ...tabela, tipo_alteracao_preco: v })}
            >
              <SelectTrigger className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="percentual">Por Percentual de Desconto</SelectItem>
                <SelectItem value="valor">Por Valor Fixo</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Produtos da Lista */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Produtos da Lista</CardTitle>
              <CardDescription>{itens.length} produto(s) na lista</CardDescription>
            </div>
            <div className="flex gap-2">
              {itens.length > 0 && (
                <Button variant="destructive" onClick={limparLista}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Limpar Lista
                </Button>
              )}
              <Dialog open={showProdutoDialog} onOpenChange={setShowProdutoDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Search className="mr-2 h-4 w-4" />
                    Buscar Produto
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Buscar Produto</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Digite o codigo ou descricao do produto..."
                        value={buscaProduto}
                        onChange={(e) => setBuscaProduto(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && buscarProdutos()}
                      />
                      <Button onClick={buscarProdutos} disabled={buscandoProdutos}>
                        {buscandoProdutos ? "..." : <Search className="h-4 w-4" />}
                      </Button>
                    </div>
                    
                    {/* Resultados da busca */}
                    {produtos.length === 0 && buscaProduto && !buscandoProdutos && (
                      <div className="text-center py-4 text-muted-foreground">
                        Nenhum produto encontrado. Tente outro codigo ou descricao.
                      </div>
                    )}
                    
                    {produtos.length > 0 && (
                      <div className="space-y-3 max-h-96 overflow-auto">
                        {produtos.map((produto) => (
                          <Card key={produto.id} className="border-2 hover:border-primary transition-colors">
                            <CardContent className="p-4">
                              <div className="flex justify-between items-start mb-3">
                                <div>
                                  <p className="font-bold text-lg">{produto.codigo}</p>
                                  {produto.codigo_barras && (
                                    <p className="text-xs text-muted-foreground">Cod. Barras: {produto.codigo_barras}</p>
                                  )}
                                  <p className="text-muted-foreground">{produto.descricao}</p>
                                </div>
                                <Badge variant="outline">
                                  Estoque: {produto.estoque_atual || 0}
                                </Badge>
                              </div>
                              
                              <div className="grid grid-cols-3 gap-4 mb-4">
                                <div className="bg-muted p-2 rounded text-center">
                                  <p className="text-xs text-muted-foreground">Preco Custo</p>
                                  <p className="font-medium">
                                    R$ {(produto.preco_custo || 0).toFixed(2).replace(".", ",")}
                                  </p>
                                </div>
                                <div className="bg-muted p-2 rounded text-center">
                                  <p className="text-xs text-muted-foreground">Preco Venda</p>
                                  <p className="font-bold text-primary">
                                    R$ {(produto.preco_venda || 0).toFixed(2).replace(".", ",")}
                                  </p>
                                </div>
                                <div className="bg-muted p-2 rounded text-center">
                                  <p className="text-xs text-muted-foreground">Margem</p>
                                  <p className="font-medium text-sm text-green-600">
                                    {produto.preco_custo && produto.preco_custo > 0 
                                      ? `${(((produto.preco_venda - produto.preco_custo) / produto.preco_custo) * 100).toFixed(1)}%`
                                      : "-"
                                    }
                                  </p>
                                </div>
                              </div>
                              
                              <Button 
                                className="w-full"
                                onClick={() => {
                                  adicionarProduto(produto)
                                  setProdutos([])
                                  setBuscaProduto("")
                                }}
                              >
                                <Plus className="mr-2 h-4 w-4" />
                                Adicionar a Lista de Oferta
                              </Button>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>
              <Button variant="outline" onClick={adicionarTodosProdutos} disabled={saving}>
                <Package className="mr-2 h-4 w-4" />
                Adicionar Todos
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Aplicar Desconto Global */}
            {itens.length > 0 && tabela.tipo_alteracao_preco === "percentual" && (
              <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex items-center gap-4">
                <div className="flex-1">
                  <Label>Aplicar % de desconto em todos os produtos:</Label>
                  <div className="flex gap-2 mt-1">
                    <Input 
                      placeholder="Ex: 10"
                      value={percentualGlobal}
                      onChange={(e) => setPercentualGlobal(e.target.value)}
                      className="w-32"
                    />
                    <span className="flex items-center">%</span>
                  </div>
                </div>
                <Button onClick={aplicarPercentualGlobal} className="bg-yellow-500 hover:bg-yellow-600">
                  <Zap className="mr-2 h-4 w-4" />
                  Aplicar a Todos
                </Button>
              </div>
            )}

            {/* Tabela de Itens */}
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-24">Codigo</TableHead>
                    <TableHead>Descricao</TableHead>
                    <TableHead className="text-right w-32">Preco Original</TableHead>
                    <TableHead className="text-center w-32">% Desconto</TableHead>
                    <TableHead className="text-right w-32">Preco Oferta</TableHead>
                    <TableHead className="text-center w-16">Touch</TableHead>
                    <TableHead className="w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itens.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        Nenhum produto adicionado. Use os botoes acima para adicionar produtos.
                      </TableCell>
                    </TableRow>
                  ) : (
                    itens.map((item, index) => (
                      <TableRow key={item.produto_id}>
                        <TableCell className="font-mono">{item.produto_codigo}</TableCell>
                        <TableCell>{item.produto_descricao}</TableCell>
                        <TableCell className="text-right">
                          R$ {(item.preco_original || 0).toFixed(2).replace(".", ",")}
                        </TableCell>
                        <TableCell>
                          <Input 
                            className="w-full text-center"
                            type="text"
                            inputMode="decimal"
                            value={(item as any)._percentualTemp ?? item.percentual_desconto.toFixed(2).replace(".", ",")}
                            onChange={(e) => atualizarItem(index, "percentual_desconto", e.target.value)}
                            onBlur={(e) => atualizarItem(index, "percentual_desconto", e.target.value, true)}
                          />
                        </TableCell>
                        <TableCell>
                          <Input 
                            ref={(el) => { precoOfertaRefs.current[index] = el }}
                            className="w-full text-right"
                            type="text"
                            inputMode="decimal"
                            value={(item as any)._precoTemp ?? item.preco_oferta.toFixed(2).replace(".", ",")}
                            onChange={(e) => atualizarItem(index, "preco_oferta", e.target.value)}
                            onBlur={(e) => atualizarItem(index, "preco_oferta", e.target.value, true)}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Checkbox
                            checked={item.tela_touch_comanda || false}
                            onCheckedChange={(checked) => {
                              const novosItens = [...itens]
                              novosItens[index] = { ...novosItens[index], tela_touch_comanda: checked as boolean }
                              setItens(novosItens)
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => removerItem(index)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Status */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="ativo" 
                checked={tabela.ativo}
                onCheckedChange={(checked) => setTabela({ ...tabela, ativo: checked as boolean })}
              />
              <Label htmlFor="ativo" className="cursor-pointer">Lista Ativa</Label>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
