"use client"

import { useState, useEffect, useRef, use } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  ArrowLeft,
  Search,
  Package,
  ShoppingCart,
  Save,
  Plus,
  Trash2,
  X,
  Loader2,
} from "lucide-react"

type Cliente = {
  id: number
  codigo: string
  nome_razao_social: string
  cpf_cnpj: string
}

type Representante = {
  id: number
  codigo: string
  nome: string
}

type TabelaPreco = {
  id: number
  codigo: string
  nome: string
  tipo: string
}

type Produto = {
  id: number
  codigo: string
  codigo_barras?: string
  descricao: string
  preco_venda: number
  preco_custo: number
  estoque_atual: number
  unidade: string
}

type ItemPedido = {
  id?: number
  produto_id: number
  codigo: string
  descricao: string
  quantidade: number
  preco_unitario: number
  desconto_percentual: number
  valor_total: number
  unidade: string
}

export default function EditarPedidoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: pedidoId } = use(params)
  const supabase = createClient()
  const router = useRouter()
  const inputBuscaProdutoRef = useRef<HTMLInputElement>(null)

  // Estados
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [pedido, setPedido] = useState<any>(null)
  const [itensPedido, setItensPedido] = useState<ItemPedido[]>([])
  const [itensRemovidos, setItensRemovidos] = useState<number[]>([])
  
  // Dados auxiliares
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [representantes, setRepresentantes] = useState<Representante[]>([])
  const [tabelasPreco, setTabelasPreco] = useState<TabelaPreco[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [empresaId, setEmpresaId] = useState<string>("")
  
  // Edição do pedido
  const [clienteId, setClienteId] = useState<string>("")
  const [representanteId, setRepresentanteId] = useState<string>("")
  const [tabelaPrecoId, setTabelaPrecoId] = useState<string>("")
  const [prazoPagamento, setPrazoPagamento] = useState<string>("30")
  const [observacoes, setObservacoes] = useState<string>("")
  const [status, setStatus] = useState<string>("APROVADO")
  const [statusLiberacao, setStatusLiberacao] = useState<string>("BLOQUEADO")
  
  // Adicionar produto
  const [showAdicionarProduto, setShowAdicionarProduto] = useState(false)
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])
  const [buscandoProdutos, setBuscandoProdutos] = useState(false)
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(null)
  const [quantidade, setQuantidade] = useState<number>(1)
  const [precoUnitario, setPrecoUnitario] = useState<number>(0)
  
  // Editar item
  const [editandoItem, setEditandoItem] = useState<number | null>(null)

  // Carregar pedido
  useEffect(() => {
    if (pedidoId) {
      carregarPedido()
    }
  }, [pedidoId])

  async function carregarPedido() {
    setLoading(true)
    try {
      // Buscar empresa_id
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/login")
        return
      }
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .single()
      
      if (!companyUser) {
        alert("Empresa não encontrada")
        return
      }
      
      setEmpresaId(companyUser.empresa_id)
      
      // Carregar dados auxiliares em paralelo
      const [pedidoRes, itensRes, clientesRes, repsRes, tabelasRes] = await Promise.all([
        supabase
          .from("pedidos_representantes")
          .select(`*, clientes:cliente_id (id, codigo, nome_razao_social, cpf_cnpj), representantes:representante_id (id, codigo, nome)`)
          .eq("id", pedidoId)
          .single(),
        supabase
          .from("pedidos_representantes_itens")
          .select(`*, produtos:produto_id (id, codigo, descricao, unidade)`)
          .eq("pedido_id", pedidoId),
        supabase.from("clientes").select("id, codigo, nome_razao_social, cpf_cnpj").eq("empresa_id", companyUser.empresa_id).eq("ativo", true).order("nome_razao_social").limit(500),
        supabase.from("representantes").select("id, codigo, nome").eq("empresa_id", companyUser.empresa_id).eq("ativo", true).order("nome"),
        supabase.from("tabelas_preco").select("*").eq("empresa_id", companyUser.empresa_id).eq("ativo", true).order("nome"),
      ])
      
      if (pedidoRes.error) throw pedidoRes.error
      
      const pedidoData = pedidoRes.data
      setPedido(pedidoData)
      setClienteId(pedidoData.cliente_id?.toString() || "")
      setRepresentanteId(pedidoData.representante_id?.toString() || "")
      setTabelaPrecoId(pedidoData.tabela_preco_id?.toString() || "")
      setPrazoPagamento(pedidoData.prazo_pagamento?.toString() || "30")
      setObservacoes(pedidoData.observacao || "")
      setStatus(pedidoData.status || "APROVADO")
      setStatusLiberacao(pedidoData.status_liberacao || "BLOQUEADO")
      
      // Mapear itens
      const itens = (itensRes.data || []).map(item => ({
        id: item.id,
        produto_id: item.produto_id,
        codigo: item.produtos?.codigo || "-",
        descricao: item.produtos?.descricao || "-",
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        desconto_percentual: item.desconto_percentual || 0,
        valor_total: item.valor_total,
        unidade: item.produtos?.unidade || "UN",
      }))
      setItensPedido(itens)
      
      if (clientesRes.data) setClientes(clientesRes.data)
      if (repsRes.data) setRepresentantes(repsRes.data)
      if (tabelasRes.data) setTabelasPreco(tabelasRes.data)
      
    } catch (error: any) {
      console.error("Erro ao carregar pedido:", error)
      alert("Erro ao carregar pedido: " + error.message)
    }
    setLoading(false)
  }

  // Buscar produtos
  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  
  async function buscarProdutosNoServidor(termo: string) {
    if (!empresaId) return
    setBuscandoProdutos(true)
    try {
      let query = supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, estoque_atual, unidade")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("descricao")
      
      if (termo.trim()) {
        query = query.or(`descricao.ilike.%${termo}%,codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`)
        query = query.range(0, 99)
      } else {
        query = query.range(0, 49)
      }
      
      const { data } = await query
      setProdutosFiltrados(data || [])
    } catch (error) {
      console.error("Erro ao buscar produtos:", error)
    }
    setBuscandoProdutos(false)
  }
  
  useEffect(() => {
    if (!showAdicionarProduto) return
    
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      buscarProdutosNoServidor(buscaProduto)
    }, 300)
    
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [buscaProduto, empresaId, showAdicionarProduto])

  function selecionarProduto(produto: Produto) {
    setProdutoSelecionado(produto)
    setQuantidade(1)
    setPrecoUnitario(produto.preco_venda)
  }

  function adicionarProduto() {
    if (!produtoSelecionado) return
    
    const novoItem: ItemPedido = {
      produto_id: produtoSelecionado.id,
      codigo: produtoSelecionado.codigo,
      descricao: produtoSelecionado.descricao,
      quantidade: quantidade,
      preco_unitario: precoUnitario,
      desconto_percentual: 0,
      valor_total: quantidade * precoUnitario,
      unidade: produtoSelecionado.unidade || "UN",
    }
    
    setItensPedido([...itensPedido, novoItem])
    setShowAdicionarProduto(false)
    setProdutoSelecionado(null)
    setBuscaProduto("")
    setQuantidade(1)
    setPrecoUnitario(0)
  }

  function removerItem(index: number) {
    const item = itensPedido[index]
    if (item.id) {
      setItensRemovidos([...itensRemovidos, item.id])
    }
    setItensPedido(itensPedido.filter((_, i) => i !== index))
  }

  function atualizarItem(index: number, campo: string, valor: any) {
    const novosItens = [...itensPedido]
    novosItens[index] = { ...novosItens[index], [campo]: valor }
    
    // Recalcular valor total
    novosItens[index].valor_total = novosItens[index].quantidade * novosItens[index].preco_unitario
    
    setItensPedido(novosItens)
  }

  function calcularTotalPedido(): number {
    return itensPedido.reduce((total, item) => total + item.valor_total, 0)
  }

  async function salvarPedido() {
    if (itensPedido.length === 0) {
      alert("Adicione pelo menos um item ao pedido")
      return
    }
    
    setSalvando(true)
    try {
      const valorTotal = calcularTotalPedido()
      
      // Atualizar pedido
      const { error: erroPedido } = await supabase
        .from("pedidos_representantes")
        .update({
          cliente_id: clienteId ? parseInt(clienteId) : null,
          representante_id: representanteId ? parseInt(representanteId) : null,
          tabela_preco_id: tabelaPrecoId ? parseInt(tabelaPrecoId) : null,
          prazo_pagamento: parseInt(prazoPagamento) || 30,
          observacao: observacoes || null,
          status: status,
          status_liberacao: statusLiberacao,
          valor_liquido: valorTotal,
          valor_total: valorTotal,
        })
        .eq("id", pedidoId)
      
      if (erroPedido) throw erroPedido
      
      // Remover itens deletados
      if (itensRemovidos.length > 0) {
        await supabase
          .from("pedidos_representantes_itens")
          .delete()
          .in("id", itensRemovidos)
      }
      
      // Atualizar/inserir itens
      for (const item of itensPedido) {
        if (item.id) {
          // Atualizar item existente
          await supabase
            .from("pedidos_representantes_itens")
            .update({
              quantidade: item.quantidade,
              preco_unitario: item.preco_unitario,
              desconto_percentual: item.desconto_percentual,
              valor_total: item.valor_total,
            })
            .eq("id", item.id)
        } else {
          // Inserir novo item
          await supabase
            .from("pedidos_representantes_itens")
            .insert({
              pedido_id: pedidoId,
              produto_id: item.produto_id,
              quantidade: item.quantidade,
              preco_unitario: item.preco_unitario,
              desconto_percentual: item.desconto_percentual,
              valor_total: item.valor_total,
            })
        }
      }
      
      alert("Pedido salvo com sucesso!")
      router.push("/pedidos/manutencao?pedidoSelecionado=" + pedidoId)
      
    } catch (error: any) {
      console.error("Erro ao salvar pedido:", error)
      alert("Erro ao salvar pedido: " + error.message)
    }
    setSalvando(false)
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        <span className="ml-2 text-lg">Carregando pedido...</span>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="sticky top-0 z-10 border-b bg-white shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/pedidos/manutencao">
              <Button variant="outline" size="icon" className="h-9 w-9">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Editar Pedido</h1>
              <p className="text-sm text-slate-500">{pedido?.codigo}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Link href="/pedidos/manutencao">
              <Button variant="outline">Cancelar</Button>
            </Link>
            <Button onClick={salvarPedido} disabled={salvando} className="gap-2 bg-green-600 hover:bg-green-700">
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Salvar Alteracoes
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl p-4">
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Coluna 1: Dados do Pedido */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Dados do Pedido</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Cliente</Label>
                <Select value={clienteId} onValueChange={setClienteId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientes.map(c => (
                      <SelectItem key={c.id} value={c.id.toString()}>
                        {c.codigo} - {c.nome_razao_social}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Representante</Label>
                <Select value={representanteId} onValueChange={setRepresentanteId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o representante" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Nenhum</SelectItem>
                    {representantes.map(r => (
                      <SelectItem key={r.id} value={r.id.toString()}>
                        {r.codigo} - {r.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Tabela de Preço</Label>
                <Select value={tabelaPrecoId} onValueChange={setTabelaPrecoId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a tabela" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Nenhuma</SelectItem>
                    {tabelasPreco.map(t => (
                      <SelectItem key={t.id} value={t.id.toString()}>
                        {t.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Prazo de Pagamento (dias)</Label>
                <Input 
                  type="number" 
                  value={prazoPagamento} 
                  onChange={(e) => setPrazoPagamento(e.target.value)} 
                />
              </div>
              
              <div>
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AGUARDANDO">Aguardando</SelectItem>
                    <SelectItem value="APROVADO">Aprovado</SelectItem>
                    <SelectItem value="REJEITADO">Rejeitado</SelectItem>
                    <SelectItem value="SEPARACAO">Separação</SelectItem>
                    <SelectItem value="FATURADO">Faturado</SelectItem>
                    <SelectItem value="CANCELADO">Cancelado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Liberação</Label>
                <Select value={statusLiberacao} onValueChange={setStatusLiberacao}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BLOQUEADO">Bloqueado</SelectItem>
                    <SelectItem value="LIBERADO">Liberado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div>
                <Label>Observações</Label>
                <Textarea 
                  value={observacoes} 
                  onChange={(e) => setObservacoes(e.target.value)}
                  rows={3}
                  placeholder="Observações do pedido..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Coluna 2-3: Itens do Pedido */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Itens do Pedido</CardTitle>
              <Button 
                size="sm" 
                onClick={() => setShowAdicionarProduto(true)}
                className="gap-1"
              >
                <Plus className="h-4 w-4" />
                Adicionar Produto
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-slate-50">
                    <tr>
                      <th className="px-2 py-2 text-left">Código</th>
                      <th className="px-2 py-2 text-left">Descrição</th>
                      <th className="px-2 py-2 text-right">Qtde</th>
                      <th className="px-2 py-2 text-right">Preço Unit.</th>
                      <th className="px-2 py-2 text-right">Total</th>
                      <th className="px-2 py-2 text-center">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {itensPedido.map((item, index) => (
                      <tr key={index} className="hover:bg-slate-50">
                        <td className="px-2 py-2 font-medium">{item.codigo}</td>
                        <td className="px-2 py-2">{item.descricao}</td>
                        <td className="px-2 py-2 text-right">
                          {editandoItem === index ? (
                            <Input 
                              type="number"
                              className="h-7 w-20 text-right"
                              value={item.quantidade}
                              onChange={(e) => atualizarItem(index, "quantidade", parseFloat(e.target.value) || 0)}
                              onBlur={() => setEditandoItem(null)}
                              autoFocus
                            />
                          ) : (
                            <span 
                              onClick={() => setEditandoItem(index)}
                              className="cursor-pointer hover:text-blue-600"
                            >
                              {item.quantidade.toFixed(2)}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right">
                          {editandoItem === index ? (
                            <Input 
                              type="number"
                              className="h-7 w-24 text-right"
                              value={item.preco_unitario}
                              onChange={(e) => atualizarItem(index, "preco_unitario", parseFloat(e.target.value) || 0)}
                              onBlur={() => setEditandoItem(null)}
                            />
                          ) : (
                            <span 
                              onClick={() => setEditandoItem(index)}
                              className="cursor-pointer hover:text-blue-600"
                            >
                              {item.preco_unitario.toFixed(2)}
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2 text-right font-medium">
                          {item.valor_total.toFixed(2)}
                        </td>
                        <td className="px-2 py-2 text-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removerItem(index)}
                            className="h-7 w-7 p-0 text-red-600 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                    {itensPedido.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-2 py-8 text-center text-slate-500">
                          Nenhum item no pedido. Clique em "Adicionar Produto" para incluir itens.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              
              {/* Total */}
              <div className="mt-4 flex justify-end border-t pt-4">
                <div className="text-right">
                  <p className="text-sm text-slate-500">Total do Pedido</p>
                  <p className="text-2xl font-bold text-slate-900">
                    R$ {calcularTotalPedido().toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal Adicionar Produto */}
      <Dialog open={showAdicionarProduto} onOpenChange={setShowAdicionarProduto}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Adicionar Produto</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                ref={inputBuscaProdutoRef}
                placeholder="Buscar por código, descrição ou código de barras..."
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                className="pl-10"
              />
            </div>
            
            {produtoSelecionado ? (
              <Card className="bg-blue-50">
                <CardContent className="p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="font-semibold">{produtoSelecionado.descricao}</p>
                      <p className="text-sm text-slate-500">Código: {produtoSelecionado.codigo}</p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setProdutoSelecionado(null)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <Label>Quantidade</Label>
                      <Input
                        type="number"
                        value={quantidade}
                        onChange={(e) => setQuantidade(parseFloat(e.target.value) || 0)}
                        min={0.01}
                        step={0.01}
                      />
                    </div>
                    <div>
                      <Label>Preço Unitário</Label>
                      <Input
                        type="number"
                        value={precoUnitario}
                        onChange={(e) => setPrecoUnitario(parseFloat(e.target.value) || 0)}
                        min={0}
                        step={0.01}
                      />
                    </div>
                    <div>
                      <Label>Total</Label>
                      <Input
                        readOnly
                        value={(quantidade * precoUnitario).toFixed(2)}
                        className="bg-slate-100"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="max-h-64 overflow-auto rounded border">
                {buscandoProdutos ? (
                  <div className="flex items-center justify-center p-4">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                    <span className="ml-2 text-sm">Buscando produtos...</span>
                  </div>
                ) : produtosFiltrados.length > 0 ? (
                  produtosFiltrados.map((produto) => (
                    <div
                      key={produto.id}
                      onClick={() => selecionarProduto(produto)}
                      className="flex cursor-pointer items-center justify-between border-b p-3 hover:bg-slate-50"
                    >
                      <div>
                        <p className="font-medium">{produto.descricao}</p>
                        <p className="text-sm text-slate-500">Código: {produto.codigo}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-green-600">R$ {produto.preco_venda.toFixed(2)}</p>
                        <p className="text-xs text-slate-500">Estoque: {produto.estoque_atual}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-slate-500">
                    {buscaProduto ? "Nenhum produto encontrado" : "Digite para buscar produtos"}
                  </div>
                )}
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdicionarProduto(false)}>
              Cancelar
            </Button>
            <Button onClick={adicionarProduto} disabled={!produtoSelecionado}>
              Adicionar ao Pedido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
