"use client"

import React from "react"
import { Suspense } from "react"
import Loading from "./loading"

import { useEffect, useState, useRef } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Search, Plus, Minus, Trash2, Package, Loader2, Layers, ChevronDown, ChevronUp, GripVertical } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"
import { useRouter, useParams } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  preco_custo: number
  imagem_url?: string
}

interface ItemCombo {
  produto: Produto
  quantidade: number
}

interface SlotProduto {
  produto: Produto
  isDefault: boolean
  precoCombo: number
}

interface Slot {
  id?: string
  posicao: number
  nome: string
  quantidade: number
  produtos: SlotProduto[]
  expanded: boolean
}

export default function EditarComposicaoPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Dados do combo
  const [codigo, setCodigo] = useState("")
  const [nome, setNome] = useState("")
  const [descricao, setDescricao] = useState("")
  const [descontoPercentual, setDescontoPercentual] = useState(0)
  const [descontoValor, setDescontoValor] = useState(0)
  const [destaque, setDestaque] = useState(false)
  const [ativa, setAtiva] = useState(true)
  const [dataInicio, setDataInicio] = useState("")
  const [dataFim, setDataFim] = useState("")
  
  // Slots/Familias
  const [usaSlots, setUsaSlots] = useState(false)
  const [numeroSlots, setNumeroSlots] = useState(0)
  const [slots, setSlots] = useState<Slot[]>([])
  const [slotAtivo, setSlotAtivo] = useState<number | null>(null)
  const [buscaSlot, setBuscaSlot] = useState("")
  const [produtosFiltradosSlot, setProdutosFiltradosSlot] = useState<Produto[]>([])
  
  // Produtos
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])
  const [busca, setBusca] = useState("")
  const [itensCombo, setItensCombo] = useState<ItemCombo[]>([])
  const [produtoSelecionado, setProdutoSelecionado] = useState<number>(-1)
  const [modalQuantidade, setModalQuantidade] = useState(false)
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState<Produto | null>(null)
  const [quantidade, setQuantidade] = useState("1")
  
  const inputBuscaRef = useRef<HTMLInputElement>(null)
  const inputQuantidadeRef = useRef<HTMLInputElement>(null)
  const supabase = createBrowserClient()

  // Carregar dados da composição
  useEffect(() => {
    async function carregarDados() {
      try {
        // Carregar composição
        const { data: composicao, error: errorComposicao } = await supabase
          .from("composicoes")
          .select("*")
          .eq("id", id)
          .single()
        
        if (errorComposicao || !composicao) {
          setError("Composição não encontrada")
          setLoading(false)
          return
        }
        
        setCodigo(composicao.codigo || "")
        setNome(composicao.nome || "")
        setDescricao(composicao.descricao || "")
        setDescontoPercentual(composicao.desconto_percentual || 0)
        setDescontoValor(composicao.desconto_valor || 0)
        setDestaque(composicao.destaque || false)
        setAtiva(composicao.ativa !== false)
        setDataInicio(composicao.data_inicio ? composicao.data_inicio.split("T")[0] : "")
        setDataFim(composicao.data_fim ? composicao.data_fim.split("T")[0] : "")
        setUsaSlots(composicao.usa_slots || false)
        setNumeroSlots(composicao.numero_slots || 0)
        
        // Carregar slots se existirem
        if (composicao.usa_slots) {
          const { data: slotsData } = await supabase
            .from("composicoes_slots")
            .select(`
              id,
              posicao,
              nome,
              quantidade,
              composicoes_slots_produtos (
                id,
                produto_id,
                is_default,
                preco_original,
                preco_combo,
                produtos (
                  id, codigo, descricao, preco_venda, preco_custo, imagem_url
                )
              )
            `)
            .eq("composicao_id", id)
            .order("posicao")
          
          if (slotsData && slotsData.length > 0) {
            const slotsFormatados: Slot[] = slotsData.map((s: any) => ({
              id: s.id,
              posicao: s.posicao,
              nome: s.nome || `Familia ${s.posicao}`,
              quantidade: s.quantidade,
              expanded: false,
              produtos: (s.composicoes_slots_produtos || [])
                .filter((sp: any) => sp.produtos)
                .map((sp: any) => ({
                  produto: sp.produtos as Produto,
                  isDefault: sp.is_default,
                  precoCombo: sp.preco_combo || sp.produtos.preco_venda
                }))
            }))
            setSlots(slotsFormatados)
          }
        }
        
        // Carregar itens da composição
        const { data: itens } = await supabase
          .from("composicoes_itens")
          .select(`
            quantidade,
            produto_id,
            produtos (
              id,
              codigo,
              descricao,
              preco_venda,
              preco_custo,
              imagem_url
            )
          `)
          .eq("composicao_id", id)
        
        if (itens) {
          const itensFormatados = itens
            .filter((item: any) => item.produtos)
            .map((item: any) => ({
              produto: item.produtos as Produto,
              quantidade: item.quantidade
            }))
          setItensCombo(itensFormatados)
        }
        
        // Obter empresa_id do localStorage
        let empresaId: string | null = null
        const licencaStr = localStorage.getItem("licenca")
        if (licencaStr) {
          try {
            const licenca = JSON.parse(licencaStr)
            empresaId = licenca.empresa_id
          } catch (e) {}
        }
        if (!empresaId) {
          const operadorStr = localStorage.getItem("operador")
          if (operadorStr) {
            try {
              const operador = JSON.parse(operadorStr)
              empresaId = operador.empresa_id
            } catch (e) {}
          }
        }

        // Carregar todos os produtos da empresa logada
        let query = supabase
          .from("produtos")
          .select("id, codigo, descricao, preco_venda, preco_custo, imagem_url")
          .eq("ativo", true)
          .order("descricao")
          .limit(500)
        
        if (empresaId) {
          query = query.eq("empresa_id", empresaId)
        }
        
        const { data: produtosData } = await query
        
        if (produtosData) {
          setProdutos(produtosData)
          setProdutosFiltrados(produtosData.slice(0, 10))
        }
        
        setLoading(false)
      } catch (err) {
        console.error("[v0] Erro ao carregar:", err)
        setError("Erro ao carregar dados")
        setLoading(false)
      }
    }
    
    carregarDados()
  }, [id, supabase])

  // Filtrar produtos
  useEffect(() => {
    if (!busca.trim()) {
      setProdutosFiltrados(produtos.slice(0, 10))
      setProdutoSelecionado(-1)
      return
    }
    
    const termo = busca.toLowerCase()
    const filtrados = produtos.filter(p => 
      p.descricao.toLowerCase().includes(termo) ||
      p.codigo.toLowerCase().includes(termo)
    ).slice(0, 10)
    
    setProdutosFiltrados(filtrados)
    setProdutoSelecionado(filtrados.length > 0 ? 0 : -1)
  }, [busca, produtos])

  // Focar no input de quantidade quando modal abrir
  useEffect(() => {
    if (modalQuantidade && inputQuantidadeRef.current) {
      setTimeout(() => {
        inputQuantidadeRef.current?.focus()
        inputQuantidadeRef.current?.select()
      }, 100)
    }
  }, [modalQuantidade])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setProdutoSelecionado(prev => Math.min(prev + 1, produtosFiltrados.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setProdutoSelecionado(prev => Math.max(prev - 1, 0))
    } else if (e.key === "Enter" && produtoSelecionado >= 0) {
      e.preventDefault()
      const produto = produtosFiltrados[produtoSelecionado]
      if (produto) {
        setProdutoParaAdicionar(produto)
        setQuantidade("1")
        setModalQuantidade(true)
      }
    }
  }

  const confirmarAdicao = () => {
    if (!produtoParaAdicionar) return
    
    const qtd = Number.parseFloat(quantidade) || 1
    
    // Verificar se produto já está no combo
    const existente = itensCombo.find(i => i.produto.id === produtoParaAdicionar.id)
    if (existente) {
      setItensCombo(prev => prev.map(i => 
        i.produto.id === produtoParaAdicionar.id 
          ? { ...i, quantidade: i.quantidade + qtd }
          : i
      ))
    } else {
      setItensCombo(prev => [...prev, { produto: produtoParaAdicionar, quantidade: qtd }])
    }
    
    setModalQuantidade(false)
    setProdutoParaAdicionar(null)
    setBusca("")
    inputBuscaRef.current?.focus()
  }

  const alterarQuantidade = (produtoId: string, delta: number) => {
    setItensCombo(prev => prev.map(i => {
      if (i.produto.id === produtoId) {
        const novaQtd = Math.max(1, i.quantidade + delta)
        return { ...i, quantidade: novaQtd }
      }
      return i
    }))
  }

  const removerItem = (produtoId: string) => {
    setItensCombo(prev => prev.filter(i => i.produto.id !== produtoId))
  }

  // Funcoes para gerenciar slots
  const criarSlots = (num: number) => {
    const novosSlots: Slot[] = []
    for (let i = 1; i <= num; i++) {
      // Manter slot existente se houver
      const slotExistente = slots.find(s => s.posicao === i)
      if (slotExistente) {
        novosSlots.push(slotExistente)
      } else {
        novosSlots.push({
          posicao: i,
          nome: `Familia ${i}`,
          quantidade: 1,
          produtos: [],
          expanded: i === 1
        })
      }
    }
    setSlots(novosSlots)
  }

  const toggleSlotExpanded = (posicao: number) => {
    setSlots(prev => prev.map(s => 
      s.posicao === posicao ? { ...s, expanded: !s.expanded } : s
    ))
  }

  const atualizarSlot = (posicao: number, campo: keyof Slot, valor: any) => {
    setSlots(prev => prev.map(s => 
      s.posicao === posicao ? { ...s, [campo]: valor } : s
    ))
  }

  const adicionarProdutoAoSlot = (posicao: number, produto: Produto) => {
    setSlots(prev => prev.map(s => {
      if (s.posicao === posicao) {
        // Verificar se produto ja esta no slot
        if (s.produtos.some(p => p.produto.id === produto.id)) {
          return s
        }
        const isFirst = s.produtos.length === 0
        return {
          ...s,
          produtos: [...s.produtos, { 
            produto, 
            isDefault: isFirst,
            precoCombo: produto.preco_venda // Inicia com preco original
          }]
        }
      }
      return s
    }))
    setBuscaSlot("")
    setSlotAtivo(null)
  }

  const atualizarPrecoCombo = (posicao: number, produtoId: string, novoPreco: number) => {
    setSlots(prev => prev.map(s => {
      if (s.posicao === posicao) {
        return {
          ...s,
          produtos: s.produtos.map(p => 
            p.produto.id === produtoId 
              ? { ...p, precoCombo: novoPreco }
              : p
          )
        }
      }
      return s
    }))
  }

  const removerProdutoDoSlot = (posicao: number, produtoId: string) => {
    setSlots(prev => prev.map(s => {
      if (s.posicao === posicao) {
        const novosProdutos = s.produtos.filter(p => p.produto.id !== produtoId)
        // Se removeu o default, definir o primeiro como default
        if (novosProdutos.length > 0 && !novosProdutos.some(p => p.isDefault)) {
          novosProdutos[0].isDefault = true
        }
        return { ...s, produtos: novosProdutos }
      }
      return s
    }))
  }

  const definirProdutoPadrao = (posicao: number, produtoId: string) => {
    setSlots(prev => prev.map(s => {
      if (s.posicao === posicao) {
        return {
          ...s,
          produtos: s.produtos.map(p => ({
            ...p,
            isDefault: p.produto.id === produtoId
          }))
        }
      }
      return s
    }))
  }

  // Filtrar produtos para slot
  useEffect(() => {
    if (!buscaSlot.trim() || slotAtivo === null) {
      setProdutosFiltradosSlot([])
      return
    }
    const termo = buscaSlot.toLowerCase()
    const filtrados = produtos.filter(p => 
      p.descricao.toLowerCase().includes(termo) ||
      p.codigo.toLowerCase().includes(termo)
    ).slice(0, 8)
    setProdutosFiltradosSlot(filtrados)
  }, [buscaSlot, produtos, slotAtivo])

  // Cálculos
  const totalCusto = itensCombo.reduce((acc, item) => acc + (item.produto.preco_custo || 0) * item.quantidade, 0)
  const totalVenda = itensCombo.reduce((acc, item) => acc + item.produto.preco_venda * item.quantidade, 0)
  const lucroOriginal = totalVenda - totalCusto
  const margemOriginal = totalVenda > 0 ? (lucroOriginal / totalVenda) * 100 : 0
  
  let valorCombo = totalVenda
  if (descontoPercentual > 0) {
    valorCombo = totalVenda * (1 - descontoPercentual / 100)
  } else if (descontoValor > 0) {
    valorCombo = totalVenda - descontoValor
  }
  
  const lucroCombo = valorCombo - totalCusto
  const margemCombo = valorCombo > 0 ? (lucroCombo / valorCombo) * 100 : 0
  const economia = totalVenda - valorCombo

  const salvar = async () => {
    if (!nome.trim()) {
      setError("Nome do combo e obrigatorio")
      return
    }

    // Validar slots se estiver usando
    if (usaSlots && numeroSlots > 0) {
      for (const slot of slots) {
        if (slot.produtos.length === 0) {
          setError(`A familia "${slot.nome}" precisa ter pelo menos um produto`)
          return
        }
      }
    }
    
    setSaving(true)
    setError(null)
    
    try {
      // Atualizar composicao
      const { error: errorUpdate } = await supabase
        .from("composicoes")
        .update({
          codigo,
          nome,
          descricao,
          desconto_percentual: descontoPercentual,
          desconto_valor: descontoValor,
          destaque,
          ativa,
          data_inicio: dataInicio || null,
          data_fim: dataFim || null,
          valor_original: totalVenda,
          valor_combo: valorCombo,
          usa_slots: usaSlots,
          numero_slots: usaSlots ? numeroSlots : 0,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
      
      if (errorUpdate) throw errorUpdate
      
      // Deletar itens antigos (modo tradicional)
      await supabase
        .from("composicoes_itens")
        .delete()
        .eq("composicao_id", id)
      
      // Deletar slots antigos
      await supabase
        .from("composicoes_slots")
        .delete()
        .eq("composicao_id", id)
      
      if (usaSlots && numeroSlots > 0) {
        // Modo Slots/Familias - inserir slots e seus produtos
        for (const slot of slots) {
          const { data: slotInserido, error: errorSlot } = await supabase
            .from("composicoes_slots")
            .insert({
              composicao_id: Number(id),
              posicao: slot.posicao,
              nome: slot.nome,
              quantidade: slot.quantidade,
            })
            .select()
            .single()
          
          if (errorSlot) throw errorSlot
          
          // Inserir produtos do slot
          if (slot.produtos.length > 0 && slotInserido) {
            const produtosSlot = slot.produtos.map(p => ({
              slot_id: slotInserido.id,
              produto_id: p.produto.id,
              is_default: p.isDefault,
              preco_original: p.produto.preco_venda,
              preco_combo: p.precoCombo,
            }))
            
            const { error: errorProdutos } = await supabase
              .from("composicoes_slots_produtos")
              .insert(produtosSlot)
            
            if (errorProdutos) throw errorProdutos
          }
        }
      } else {
        // Modo tradicional - inserir itens fixos
        if (itensCombo.length > 0) {
          const itensParaInserir = itensCombo.map((item, idx) => ({
            composicao_id: Number(id),
            produto_id: item.produto.id,
            quantidade: item.quantidade,
            preco_unitario: item.produto.preco_venda,
            valor_item: item.produto.preco_venda * item.quantidade,
            ordem: idx + 1,
          }))
          
          const { error: errorItens } = await supabase
            .from("composicoes_itens")
            .insert(itensParaInserir)
          
          if (errorItens) throw errorItens
        }
      }
      
      router.push("/cadastros/composicoes")
    } catch (err: any) {
      console.error("[v0] Erro ao salvar:", err)
      setError(err.message || "Erro ao salvar composicao")
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <Suspense fallback={<Loading />}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Suspense>
    )
  }

  if (error && !nome) {
    return (
      <div className="container mx-auto p-6">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-6 text-center">
            <p className="text-destructive mb-4">{error}</p>
            <Link href="/cadastros/composicoes">
              <Button>Voltar</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/cadastros/composicoes">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Editar Composição (Combo)</h1>
          <p className="text-muted-foreground">Edite o combo promocional de produtos</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Formulário Principal */}
        <div className="lg:col-span-2 space-y-6">
          {/* Informações Básicas */}
          <Card>
            <CardHeader>
              <CardTitle>Informações Básicas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="codigo">Código</Label>
                  <Input
                    id="codigo"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="COMBO001"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="nome">Nome do Combo *</Label>
                  <Input
                    id="nome"
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Combo Família"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="descricao">Descrição</Label>
                <Textarea
                  id="descricao"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Descreva o combo..."
                  rows={2}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="data_inicio">Data Início</Label>
                  <Input
                    id="data_inicio"
                    type="date"
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="data_fim">Data Fim</Label>
                  <Input
                    id="data_fim"
                    type="date"
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                  />
                </div>
              </div>
              
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={destaque}
                    onChange={(e) => setDestaque(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm">Combo em destaque</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ativa}
                    onChange={(e) => setAtiva(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm">Ativo</span>
                </label>
              </div>

              {/* Configuracao de Slots/Familias */}
              <div className="border-t pt-4 mt-4">
                <label className="flex items-center gap-2 cursor-pointer mb-3">
                  <input
                    type="checkbox"
                    checked={usaSlots}
                    onChange={(e) => {
                      setUsaSlots(e.target.checked)
                      if (!e.target.checked) {
                        setNumeroSlots(0)
                        setSlots([])
                      }
                    }}
                    className="rounded"
                  />
                  <Layers className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">Usar Familias (itens intercambiaveis)</span>
                </label>
                
                {usaSlots && (
                  <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 space-y-3">
                    <p className="text-sm text-muted-foreground">
                      Familias permitem que o cliente escolha entre produtos similares (mesma faixa de preco, cores diferentes).
                    </p>
                    <div className="flex items-center gap-3">
                      <Label className="whitespace-nowrap">Numero de Familias:</Label>
                      <Select
                        value={String(numeroSlots)}
                        onValueChange={(val) => {
                          const num = Number(val)
                          setNumeroSlots(num)
                          criarSlots(num)
                        }}
                      >
                        <SelectTrigger className="w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                            <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Slots/Familias do Combo */}
          {usaSlots && numeroSlots > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-5 w-5" />
                  Configurar Familias ({slots.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {slots.map((slot) => (
                  <div key={slot.posicao} className="border rounded-lg overflow-hidden">
                    {/* Header do Slot */}
                    <div 
                      className="flex items-center justify-between p-3 bg-muted cursor-pointer"
                      onClick={() => toggleSlotExpanded(slot.posicao)}
                    >
                      <div className="flex items-center gap-3">
                        <GripVertical className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <Input
                            value={slot.nome}
                            onChange={(e) => atualizarSlot(slot.posicao, "nome", e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-7 w-48 font-medium"
                            placeholder={`Familia ${slot.posicao}`}
                          />
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {slot.produtos.length} produto(s)
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <Label className="text-xs">Qtd:</Label>
                          <Input
                            type="number"
                            min="1"
                            value={slot.quantidade}
                            onChange={(e) => atualizarSlot(slot.posicao, "quantidade", Number(e.target.value) || 1)}
                            className="h-7 w-16 text-center"
                          />
                        </div>
                        {slot.expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </div>
                    </div>
                    
                    {/* Conteudo expandido */}
                    {slot.expanded && (
                      <div className="p-3 space-y-3">
                        {/* Busca de produtos para este slot */}
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            value={slotAtivo === slot.posicao ? buscaSlot : ""}
                            onChange={(e) => {
                              setSlotAtivo(slot.posicao)
                              setBuscaSlot(e.target.value)
                            }}
                            onFocus={() => setSlotAtivo(slot.posicao)}
                            placeholder="Buscar produto para adicionar..."
                            className="pl-10"
                          />
                        </div>
                        
                        {/* Lista de resultados da busca */}
                        {slotAtivo === slot.posicao && produtosFiltradosSlot.length > 0 && (
                          <div className="border rounded-lg max-h-40 overflow-y-auto">
                            {produtosFiltradosSlot.map((produto) => (
                              <div
                                key={produto.id}
                                className="flex items-center justify-between p-2 hover:bg-muted cursor-pointer border-b last:border-b-0"
                                onClick={() => adicionarProdutoAoSlot(slot.posicao, produto)}
                              >
                                <div>
                                  <div className="font-medium text-sm">{produto.descricao}</div>
                                  <div className="text-xs text-muted-foreground">{produto.codigo}</div>
                                </div>
                                <div className="text-sm font-medium text-green-600">
                                  {produto.preco_venda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {/* Produtos adicionados ao slot */}
                        {slot.produtos.length > 0 ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-12 gap-2 text-xs font-medium text-muted-foreground px-2">
                              <div className="col-span-1"></div>
                              <div className="col-span-4">Produto</div>
                              <div className="col-span-2 text-right">Preco Atual</div>
                              <div className="col-span-2 text-center">Preco Combo</div>
                              <div className="col-span-2 text-right">Economia</div>
                              <div className="col-span-1"></div>
                            </div>
                            {slot.produtos.map((sp) => {
                              const economia = sp.produto.preco_venda - sp.precoCombo
                              const economiaPercent = sp.produto.preco_venda > 0 
                                ? (economia / sp.produto.preco_venda * 100).toFixed(1)
                                : "0"
                              return (
                                <div 
                                  key={sp.produto.id} 
                                  className={`grid grid-cols-12 gap-2 items-center p-2 rounded-lg border ${sp.isDefault ? "bg-green-50 dark:bg-green-950/20 border-green-200" : ""}`}
                                >
                                  <div className="col-span-1">
                                    <input
                                      type="radio"
                                      name={`slot-${slot.posicao}-default`}
                                      checked={sp.isDefault}
                                      onChange={() => definirProdutoPadrao(slot.posicao, sp.produto.id)}
                                      className="rounded-full"
                                    />
                                  </div>
                                  <div className="col-span-4">
                                    <div className="font-medium text-sm truncate">{sp.produto.descricao}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {sp.produto.codigo}
                                      {sp.isDefault && <span className="ml-1 text-green-600 font-medium">(Padrao)</span>}
                                    </div>
                                  </div>
                                  <div className="col-span-2 text-right">
                                    <span className="text-sm text-muted-foreground">
                                      {sp.produto.preco_venda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                    </span>
                                  </div>
                                  <div className="col-span-2">
                                    <Input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={sp.precoCombo}
                                      onChange={(e) => atualizarPrecoCombo(slot.posicao, sp.produto.id, Number(e.target.value) || 0)}
                                      className="h-8 text-center text-sm font-medium"
                                    />
                                  </div>
                                  <div className="col-span-2 text-right">
                                    {economia > 0 ? (
                                      <div>
                                        <span className="text-sm font-medium text-green-600">
                                          -{economia.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                        </span>
                                        <div className="text-xs text-green-500">
                                          ({economiaPercent}%)
                                        </div>
                                      </div>
                                    ) : economia < 0 ? (
                                      <span className="text-sm text-red-500">
                                        +{Math.abs(economia).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                      </span>
                                    ) : (
                                      <span className="text-sm text-muted-foreground">-</span>
                                    )}
                                  </div>
                                  <div className="col-span-1 flex justify-end">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-destructive"
                                      onClick={() => removerProdutoDoSlot(slot.posicao, sp.produto.id)}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            Nenhum produto adicionado. Busque e clique para adicionar.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Produtos do Combo (modo tradicional - só aparece se NÃO usar slots) */}
          {!usaSlots && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Produtos do Combo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Busca de Produtos */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  ref={inputBuscaRef}
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Buscar produto por nome ou código..."
                  className="pl-10"
                />
              </div>
              
              {/* Lista de Produtos para Selecionar */}
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-2 font-medium">Código</th>
                      <th className="text-left p-2 font-medium">Descrição</th>
                      <th className="text-right p-2 font-medium">Custo</th>
                      <th className="text-right p-2 font-medium">Venda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {produtosFiltrados.map((produto, idx) => (
                      <tr 
                        key={produto.id}
                        className={`border-t cursor-pointer hover:bg-muted/50 ${
                          idx === produtoSelecionado ? "bg-primary/10" : ""
                        }`}
                        onClick={() => {
                          setProdutoParaAdicionar(produto)
                          setQuantidade("1")
                          setModalQuantidade(true)
                        }}
                      >
                        <td className="p-2 font-mono text-xs">{produto.codigo}</td>
                        <td className="p-2">{produto.descricao}</td>
                        <td className="p-2 text-right">
                          {(produto.preco_custo || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </td>
                        <td className="p-2 text-right">
                          {produto.preco_venda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-xs text-muted-foreground p-2 bg-muted">
                  Use setas para navegar e Enter para selecionar
                </p>
              </div>

              {/* Itens Adicionados */}
              {itensCombo.length > 0 && (
                <div className="mt-6">
                  <h4 className="font-medium mb-3">Itens no Combo ({itensCombo.length})</h4>
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="text-left p-2 font-medium">Produto</th>
                          <th className="text-center p-2 font-medium">Qtd</th>
                          <th className="text-right p-2 font-medium">Custo</th>
                          <th className="text-right p-2 font-medium">Subtotal</th>
                          <th className="p-2"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {itensCombo.map((item) => (
                          <tr key={item.produto.id} className="border-t">
                            <td className="p-2">
                              <div className="font-medium">{item.produto.descricao}</div>
                              <div className="text-xs text-muted-foreground">{item.produto.codigo}</div>
                            </td>
                            <td className="p-2">
                              <div className="flex items-center justify-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="h-7 w-7 bg-transparent"
                                  onClick={() => alterarQuantidade(item.produto.id, -1)}
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="w-8 text-center font-medium">{item.quantidade}</span>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="h-7 w-7 bg-transparent"
                                  onClick={() => alterarQuantidade(item.produto.id, 1)}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>
                            </td>
                            <td className="p-2 text-right text-muted-foreground">
                              {((item.produto.preco_custo || 0) * item.quantidade).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </td>
                            <td className="p-2 text-right font-medium">
                              {(item.produto.preco_venda * item.quantidade).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </td>
                            <td className="p-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive"
                                onClick={() => removerItem(item.produto.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
          )}

          {/* Desconto */}
          <Card>
            <CardHeader>
              <CardTitle>Desconto</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="desconto_percentual">Desconto (%)</Label>
                  <Input
                    id="desconto_percentual"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={descontoPercentual}
                    onChange={(e) => {
                      setDescontoPercentual(Number(e.target.value))
                      if (Number(e.target.value) > 0) setDescontoValor(0)
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="desconto_valor">Desconto (R$)</Label>
                  <Input
                    id="desconto_valor"
                    type="number"
                    min="0"
                    step="0.01"
                    value={descontoValor}
                    onChange={(e) => {
                      setDescontoValor(Number(e.target.value))
                      if (Number(e.target.value) > 0) setDescontoPercentual(0)
                    }}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Card de Resumo */}
        <div className="space-y-6">
          <Card className="sticky top-6">
            <CardHeader>
              <CardTitle>Resumo do Combo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Produtos</span>
                <span className="font-medium">{itensCombo.length} item(ns)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Quantidade total</span>
                <span className="font-medium">
                  {itensCombo.reduce((acc, i) => acc + i.quantidade, 0)} un.
                </span>
              </div>
              
              <hr />
              
              <div className="flex justify-between">
                <span className="text-muted-foreground">Custo total</span>
                <span className="font-medium">
                  {totalCusto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Valor original</span>
                <span className="font-medium line-through text-muted-foreground">
                  {totalVenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Lucro original</span>
                <span className="font-medium">
                  {lucroOriginal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Margem original</span>
                <span className="font-medium">{margemOriginal.toFixed(2)}%</span>
              </div>
              
              <hr />
              
              <div className="flex justify-between text-lg">
                <span className="font-medium">Valor do Combo</span>
                <span className="font-bold text-primary">
                  {valorCombo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Lucro com combo</span>
                <span className="font-medium text-green-600">
                  {lucroCombo.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Margem com combo</span>
                <span className={`font-medium ${margemCombo < margemOriginal ? "text-amber-600" : "text-green-600"}`}>
                  {margemCombo.toFixed(2)}%
                </span>
              </div>
              
              {economia > 0 && (
                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="text-sm text-green-700">Economia para o cliente</div>
                  <div className="text-lg font-bold text-green-700">
                    {economia.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </div>
                </div>
              )}
              
              <hr />
              
              <Button 
                onClick={salvar} 
                className="w-full"
                disabled={saving || !nome.trim()}
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Salvar Composição"
                )}
              </Button>
              <Link href="/cadastros/composicoes">
                <Button variant="outline" className="w-full bg-transparent">
                  Cancelar
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal de Quantidade */}
      <Dialog open={modalQuantidade} onOpenChange={setModalQuantidade}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar ao Combo</DialogTitle>
          </DialogHeader>
          {produtoParaAdicionar && (
            <div className="space-y-4">
              <div>
                <p className="font-medium">{produtoParaAdicionar.descricao}</p>
                <p className="text-sm text-muted-foreground">Código: {produtoParaAdicionar.codigo}</p>
                <p className="text-sm">
                  Preço: {produtoParaAdicionar.preco_venda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="quantidade">Quantidade</Label>
                <Input
                  ref={inputQuantidadeRef}
                  id="quantidade"
                  type="number"
                  min="1"
                  step="1"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      confirmarAdicao()
                    }
                  }}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalQuantidade(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button onClick={confirmarAdicao}>Adicionar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
