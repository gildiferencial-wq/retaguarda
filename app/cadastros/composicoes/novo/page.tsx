"use client"

import React from "react"

import { useState, useEffect, useRef } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Search, Plus, Minus, Trash2, Package, Loader2, Check, Upload, ImageIcon, X, Layers, ChevronDown, ChevronUp, GripVertical } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Image from "next/image"
import Link from "next/link"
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
  precoCombo: number // Preco que sera usado no combo
}

interface Slot {
  posicao: number
  nome: string
  quantidade: number
  produtos: SlotProduto[]
  expanded: boolean
}

export default function NovaComposicaoPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const inputBuscaRef = useRef<HTMLInputElement>(null)
  const inputQtdRef = useRef<HTMLInputElement>(null)

  const [codigo, setCodigo] = useState("")
  const [nome, setNome] = useState("")
  const [descricao, setDescricao] = useState("")
  const [dataInicio, setDataInicio] = useState("")
  const [dataFim, setDataFim] = useState("")
  const [descontoPercentual, setDescontoPercentual] = useState(0)
  const [descontoValor, setDescontoValor] = useState(0)
  const [destaque, setDestaque] = useState(false)
  const [ativo, setAtivo] = useState(true)
  const [imagemPrincipal, setImagemPrincipal] = useState<string | null>(null)
  const [uploadingImagem, setUploadingImagem] = useState(false)
  
  // Slots/Familias
  const [usaSlots, setUsaSlots] = useState(false)
  const [numeroSlots, setNumeroSlots] = useState(0)
  const [slots, setSlots] = useState<Slot[]>([])
  const [slotAtivo, setSlotAtivo] = useState<number | null>(null)
  const [buscaSlot, setBuscaSlot] = useState("")
  const [produtosFiltradosSlot, setProdutosFiltradosSlot] = useState<Produto[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  
  const [itens, setItens] = useState<ItemCombo[]>([])
  const [buscaProduto, setBuscaProduto] = useState("")
  const [todosProdutos, setTodosProdutos] = useState<Produto[]>([])
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])
  const [carregandoProdutos, setCarregandoProdutos] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [produtoSelecionadoIndex, setProdutoSelecionadoIndex] = useState(0)
  
  // Modal de quantidade
  const [modalQuantidade, setModalQuantidade] = useState(false)
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState<Produto | null>(null)
  const [quantidadeInput, setQuantidadeInput] = useState(1)

  // Carregar todos os produtos da empresa logada ao iniciar
  useEffect(() => {
    const carregarProdutos = async () => {
      setCarregandoProdutos(true)
      
      // Obter empresa_id do localStorage
      let empresaId: string | null = null
      
      // Tentar obter da licença
      const licencaStr = localStorage.getItem("licenca")
      if (licencaStr) {
        try {
          const licenca = JSON.parse(licencaStr)
          empresaId = licenca.empresa_id
        } catch (e) {
          console.error("Erro ao parsear licença:", e)
        }
      }
      
      if (!empresaId) {
        // Fallback: tentar do operador
        const operadorStr = localStorage.getItem("operador")
        if (operadorStr) {
          try {
            const operador = JSON.parse(operadorStr)
            empresaId = operador.empresa_id
          } catch (e) {
            console.error("Erro ao parsear operador:", e)
          }
        }
      }
      
      if (!empresaId) {
        console.error("Empresa nao encontrada no localStorage")
        setCarregandoProdutos(false)
        return
      }
      
      setEmpresaId(empresaId)

      const { data } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda, preco_custo, imagem_url")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("descricao", { ascending: true })
        .limit(500)

      setTodosProdutos(data || [])
      setProdutosFiltrados((data || []).slice(0, 10))
      setCarregandoProdutos(false)
    }

    carregarProdutos()
  }, [supabase])

  // Filtrar produtos em tempo real
  useEffect(() => {
    if (!buscaProduto.trim()) {
      setProdutosFiltrados(todosProdutos.slice(0, 10))
      setProdutoSelecionadoIndex(0)
      return
    }

    const termo = buscaProduto.toLowerCase()
    const filtrados = todosProdutos.filter(p => 
      p.descricao.toLowerCase().includes(termo) ||
      p.codigo.toLowerCase().includes(termo)
    ).slice(0, 10)
    
    setProdutosFiltrados(filtrados)
    setProdutoSelecionadoIndex(0)
  }, [buscaProduto, todosProdutos])

  // Calcular valores para modo tradicional
  const valorOriginalVendaItens = itens.reduce((sum, item) => sum + (Number(item.produto.preco_venda) * item.quantidade), 0)
  const valorTotalCustoItens = itens.reduce((sum, item) => sum + (Number(item.produto.preco_custo || 0) * item.quantidade), 0)
  
  // Calcular valores para modo slots/familias (usando produtos padrao)
  const valorOriginalSlots = slots.reduce((sum, slot) => {
    const produtoPadrao = slot.produtos.find(p => p.isDefault)
    if (produtoPadrao) {
      return sum + (produtoPadrao.produto.preco_venda * slot.quantidade)
    }
    return sum
  }, 0)
  
  const valorComboSlots = slots.reduce((sum, slot) => {
    const produtoPadrao = slot.produtos.find(p => p.isDefault)
    if (produtoPadrao) {
      return sum + (produtoPadrao.precoCombo * slot.quantidade)
    }
    return sum
  }, 0)
  
  const valorCustoSlots = slots.reduce((sum, slot) => {
    const produtoPadrao = slot.produtos.find(p => p.isDefault)
    if (produtoPadrao) {
      return sum + ((produtoPadrao.produto.preco_custo || 0) * slot.quantidade)
    }
    return sum
  }, 0)
  
  // Usar valores de slots ou itens dependendo do modo
  const valorOriginalVenda = usaSlots ? valorOriginalSlots : valorOriginalVendaItens
  const valorTotalCusto = usaSlots ? valorCustoSlots : valorTotalCustoItens
  
  // Para slots, o desconto é a diferença entre original e combo
  const descontoTotal = usaSlots 
    ? (valorOriginalSlots - valorComboSlots)
    : (descontoPercentual > 0 ? valorOriginalVenda * (descontoPercentual / 100) : descontoValor)
  
  const valorFinal = usaSlots ? valorComboSlots : Math.max(0, valorOriginalVenda - descontoTotal)
  const economiaPercentual = valorOriginalVenda > 0 ? ((descontoTotal / valorOriginalVenda) * 100) : 0
  
  // Margem original (sem desconto)
  const margemOriginal = valorOriginalVenda > 0 ? ((valorOriginalVenda - valorTotalCusto) / valorOriginalVenda * 100) : 0
  // Margem final (com desconto aplicado)
  const margemFinal = valorFinal > 0 ? ((valorFinal - valorTotalCusto) / valorFinal * 100) : 0
  // Lucro em reais
  const lucroOriginal = valorOriginalVenda - valorTotalCusto
  const lucroFinal = valorFinal - valorTotalCusto

  // Navegação por teclado na lista de produtos
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setProdutoSelecionadoIndex(prev => 
        prev < produtosFiltrados.length - 1 ? prev + 1 : prev
      )
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setProdutoSelecionadoIndex(prev => prev > 0 ? prev - 1 : 0)
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (produtosFiltrados[produtoSelecionadoIndex]) {
        abrirModalQuantidade(produtosFiltrados[produtoSelecionadoIndex])
      }
    }
  }

  // Abrir modal de quantidade
  const abrirModalQuantidade = (produto: Produto) => {
    setProdutoParaAdicionar(produto)
    setQuantidadeInput(1)
    setModalQuantidade(true)
    setTimeout(() => {
      inputQtdRef.current?.focus()
      inputQtdRef.current?.select()
    }, 100)
  }

  // Confirmar adição do produto
  const confirmarAdicao = () => {
    if (!produtoParaAdicionar || quantidadeInput <= 0) return

    const existe = itens.find(i => i.produto.id === produtoParaAdicionar.id)
    if (existe) {
      setItens(itens.map(i => 
        i.produto.id === produtoParaAdicionar.id 
          ? { ...i, quantidade: i.quantidade + quantidadeInput }
          : i
      ))
    } else {
      setItens([...itens, { produto: produtoParaAdicionar, quantidade: quantidadeInput }])
    }

    setModalQuantidade(false)
    setProdutoParaAdicionar(null)
    setBuscaProduto("")
    setTimeout(() => inputBuscaRef.current?.focus(), 100)
  }

  // Alterar quantidade
  const alterarQuantidade = (produtoId: string, delta: number) => {
    setItens(itens.map(i => {
      if (i.produto.id === produtoId) {
        const novaQtd = Math.max(1, i.quantidade + delta)
        return { ...i, quantidade: novaQtd }
      }
      return i
    }))
  }

  // Remover produto
  const removerProduto = (produtoId: string) => {
    setItens(itens.filter(i => i.produto.id !== produtoId))
  }

  // Funcoes para gerenciar slots
  const criarSlots = (num: number) => {
    const novosSlots: Slot[] = []
    for (let i = 1; i <= num; i++) {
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
        if (s.produtos.some(p => p.produto.id === produto.id)) {
          return s
        }
        const isFirst = s.produtos.length === 0
        return {
          ...s,
          produtos: [...s.produtos, { 
            produto, 
            isDefault: isFirst,
            precoCombo: produto.preco_venda // Inicia com o preco original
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
    const filtrados = todosProdutos.filter(p => 
      p.descricao.toLowerCase().includes(termo) ||
      p.codigo.toLowerCase().includes(termo)
    ).slice(0, 8)
    setProdutosFiltradosSlot(filtrados)
  }, [buscaSlot, todosProdutos, slotAtivo])

  // Salvar composicao
  const salvarComposicao = async () => {
    if (!codigo || !nome) {
      alert("Preencha o codigo e nome do combo")
      return
    }

    // Validar: precisa ter itens OU slots com produtos
    if (!usaSlots && itens.length === 0) {
      alert("Adicione pelo menos um produto ao combo")
      return
    }

    if (usaSlots && numeroSlots > 0) {
      for (const slot of slots) {
        if (slot.produtos.length === 0) {
          alert(`A familia "${slot.nome}" precisa ter pelo menos um produto`)
          return
        }
      }
    }

    setSalvando(true)

    try {
      const { data: composicao, error } = await supabase
        .from("composicoes")
        .insert({
          codigo,
          nome,
          descricao,
          desconto_percentual: descontoPercentual,
          desconto_valor: descontoValor,
          destaque,
          data_inicio: dataInicio || null,
          data_fim: dataFim || null,
          valor_total_original: valorOriginalVenda,
          valor_final: valorFinal,
          valor_original: valorOriginalVenda,
          valor_combo: valorFinal,
          ativa: ativo,
          usa_slots: usaSlots,
          numero_slots: usaSlots ? numeroSlots : 0,
          imagem_principal: imagemPrincipal || null,
          empresa_id: empresaId,
        })
        .select()
        .single()

      if (error) throw error

      if (usaSlots && numeroSlots > 0) {
        // Modo Slots/Familias
        for (const slot of slots) {
          const { data: slotInserido, error: errorSlot } = await supabase
            .from("composicoes_slots")
            .insert({
              composicao_id: composicao.id,
              posicao: slot.posicao,
              nome: slot.nome,
              quantidade: slot.quantidade,
            })
            .select()
            .single()
          
          if (errorSlot) throw errorSlot
          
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
        // Modo tradicional
        const itensParaInserir = itens.map((item, index) => ({
          composicao_id: composicao.id,
          produto_id: item.produto.id,
          quantidade: item.quantidade,
          preco_unitario: item.produto.preco_venda,
          valor_item: Number(item.produto.preco_venda) * item.quantidade,
          ordem: index + 1
        }))

        const { error: erroItens } = await supabase
          .from("composicoes_itens")
          .insert(itensParaInserir)

        if (erroItens) throw erroItens
      }

      router.push("/cadastros/composicoes")
    } catch (err: any) {
      alert("Erro ao salvar: " + err.message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/cadastros/composicoes">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Nova Composição (Combo)</h1>
          <p className="text-muted-foreground">Crie um combo promocional de produtos</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Informações Básicas */}
          <Card>
            <CardHeader>
              <CardTitle>Informações Básicas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="codigo">Código *</Label>
                  <Input 
                    id="codigo" 
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="COMBO001" 
                    required 
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nome">Nome do Combo *</Label>
                  <Input 
                    id="nome" 
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Kit Promocional" 
                    required 
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descricao">Descrição</Label>
                <Textarea
                  id="descricao"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Descreva o combo e seus benefícios..."
                  rows={2}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="data_inicio">Data Início</Label>
                  <Input 
                    type="date" 
                    id="data_inicio" 
                    value={dataInicio}
                    onChange={(e) => setDataInicio(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="data_fim">Data Fim</Label>
                  <Input 
                    type="date" 
                    id="data_fim" 
                    value={dataFim}
                    onChange={(e) => setDataFim(e.target.value)}
                  />
                </div>
              </div>

              {/* Imagem de Propaganda do Combo */}
              <div className="space-y-2">
                <Label>Imagem de Propaganda do Combo</Label>
                <div className="border-2 border-dashed rounded-lg p-4">
                  {imagemPrincipal ? (
                    <div className="relative">
                      <Image
                        src={imagemPrincipal}
                        alt="Imagem do combo"
                        width={300}
                        height={200}
                        className="rounded-lg object-cover mx-auto"
                      />
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="absolute top-2 right-2"
                        onClick={() => setImagemPrincipal(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center cursor-pointer py-4">
                      <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                      <span className="text-sm text-muted-foreground">
                        {uploadingImagem ? "Enviando..." : "Clique para enviar imagem de propaganda"}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return
                          
                          setUploadingImagem(true)
                          try {
                            // Upload direto para Supabase Storage
                            const fileExt = file.name.split('.').pop()
                            const fileName = `combo_${Date.now()}.${fileExt}`
                            const filePath = `composicoes/${fileName}`
                            
                            const { data, error } = await supabase.storage
                              .from("produtos")
                              .upload(filePath, file, {
                                cacheControl: "3600",
                                upsert: true
                              })
                            
                            if (error) {
                              alert("Erro ao enviar imagem: " + error.message)
                              return
                            }
                            
                            // Obter URL pública
                            const { data: urlData } = supabase.storage
                              .from("produtos")
                              .getPublicUrl(filePath)
                            
                            setImagemPrincipal(urlData.publicUrl)
                          } catch (err: any) {
                            alert("Erro ao enviar imagem: " + (err.message || "Erro desconhecido"))
                          } finally {
                            setUploadingImagem(false)
                          }
                        }}
                        disabled={uploadingImagem}
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Fotos dos Produtos do Combo */}
              {itens.length > 0 && (
                <div className="space-y-2">
                  <Label>Fotos dos Produtos da Composicao</Label>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {itens.map((item) => (
                      <div key={item.produto.id} className="relative aspect-square bg-muted rounded-lg overflow-hidden">
                        {item.produto.imagem_url ? (
                          <Image
                            src={item.produto.imagem_url}
                            alt={item.produto.descricao}
                            fill
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex items-center justify-center h-full">
                            <ImageIcon className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                        <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs p-1 text-center truncate">
                          {item.produto.codigo}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Checkboxes de Destaque e Ativo */}
              <div className="flex items-center gap-6 pt-4 border-t">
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
                    checked={ativo}
                    onChange={(e) => setAtivo(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm">Ativo</span>
                </label>
              </div>

              {/* Configuracao de Slots/Familias */}
              <div className="border-t pt-4">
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
                    
                    {slot.expanded && (
                      <div className="p-3 space-y-3">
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

          {/* Produtos do Combo (modo tradicional) */}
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
                  placeholder="Digite para filtrar produtos... (Enter para adicionar)"
                  value={buscaProduto}
                  onChange={(e) => setBuscaProduto(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-10"
                />
              </div>

              {/* Lista de Produtos para selecionar (sempre visível) */}
              <Card className="border-dashed">
                <CardContent className="p-0">
                  <div className="max-h-[300px] overflow-auto">
                    {carregandoProdutos ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        <span className="ml-2 text-muted-foreground">Carregando produtos...</span>
                      </div>
                    ) : produtosFiltrados.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        Nenhum produto encontrado
                      </div>
                    ) : (
                      <table className="w-full">
                        <thead className="bg-muted sticky top-0">
                          <tr className="text-left text-sm">
                            <th className="px-3 py-2 font-medium">Código</th>
                            <th className="px-3 py-2 font-medium">Descrição</th>
                            <th className="px-3 py-2 font-medium text-right">Custo</th>
                            <th className="px-3 py-2 font-medium text-right">Venda</th>
                            <th className="px-3 py-2 font-medium text-center w-20">Ação</th>
                          </tr>
                        </thead>
                        <tbody>
                          {produtosFiltrados.map((produto, index) => {
                            const jaAdicionado = itens.some(i => i.produto.id === produto.id)
                            return (
                              <tr 
                                key={produto.id}
                                className={`border-b last:border-0 cursor-pointer transition-colors ${
                                  index === produtoSelecionadoIndex 
                                    ? "bg-primary/10" 
                                    : "hover:bg-muted/50"
                                } ${jaAdicionado ? "bg-green-50" : ""}`}
                                onClick={() => abrirModalQuantidade(produto)}
                              >
                                <td className="px-3 py-2 text-sm font-mono">{produto.codigo}</td>
                                <td className="px-3 py-2 text-sm">
                                  <div className="flex items-center gap-2">
                                    {produto.descricao}
                                    {jaAdicionado && (
                                      <Check className="h-4 w-4 text-green-600" />
                                    )}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-sm text-right text-muted-foreground">
                                  R$ {Number(produto.preco_custo || 0).toFixed(2)}
                                </td>
                                <td className="px-3 py-2 text-sm text-right font-medium">
                                  R$ {Number(produto.preco_venda).toFixed(2)}
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="h-7 bg-transparent"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      abrirModalQuantidade(produto)
                                    }}
                                  >
                                    <Plus className="h-3 w-3" />
                                  </Button>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <div className="px-3 py-2 bg-muted/50 text-xs text-muted-foreground border-t">
                    Use as setas para navegar e Enter para adicionar. Mostrando {produtosFiltrados.length} de {todosProdutos.length} produtos.
                  </div>
                </CardContent>
              </Card>

              {/* Lista de itens adicionados ao combo */}
              {itens.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-medium text-sm text-muted-foreground">Itens do Combo ({itens.length})</h4>
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-muted">
                        <tr className="text-left text-sm">
                          <th className="px-3 py-2 font-medium">Produto</th>
                          <th className="px-3 py-2 font-medium text-center w-32">Quantidade</th>
                          <th className="px-3 py-2 font-medium text-right">Unit.</th>
                          <th className="px-3 py-2 font-medium text-right">Subtotal</th>
                          <th className="px-3 py-2 w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {itens.map((item) => (
                          <tr key={item.produto.id} className="border-b last:border-0">
                            <td className="px-3 py-2">
                              <div className="font-medium text-sm">{item.produto.descricao}</div>
                              <div className="text-xs text-muted-foreground">{item.produto.codigo}</div>
                            </td>
                            <td className="px-3 py-2">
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
                                <span className="w-10 text-center font-medium">{item.quantidade}</span>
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
                            <td className="px-3 py-2 text-right text-sm">
                              R$ {Number(item.produto.preco_venda).toFixed(2)}
                            </td>
                            <td className="px-3 py-2 text-right font-medium text-sm">
                              R$ {(Number(item.produto.preco_venda) * item.quantidade).toFixed(2)}
                            </td>
                            <td className="px-3 py-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => removerProduto(item.produto.id)}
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
              <CardTitle>Desconto do Combo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="desconto_percentual">Desconto (%)</Label>
                  <Input
                    type="number"
                    id="desconto_percentual"
                    value={descontoPercentual}
                    onChange={(e) => {
                      setDescontoPercentual(Number(e.target.value))
                      if (Number(e.target.value) > 0) setDescontoValor(0)
                    }}
                    placeholder="0"
                    step="0.01"
                    min="0"
                    max="100"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="desconto_valor">Desconto (R$)</Label>
                  <Input
                    type="number"
                    id="desconto_valor"
                    value={descontoValor}
                    onChange={(e) => {
                      setDescontoValor(Number(e.target.value))
                      if (Number(e.target.value) > 0) setDescontoPercentual(0)
                    }}
                    placeholder="0.00"
                    step="0.01"
                    min="0"
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <input 
                  type="checkbox" 
                  id="destaque" 
                  checked={destaque}
                  onChange={(e) => setDestaque(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300" 
                />
                <Label htmlFor="destaque" className="cursor-pointer">
                  Marcar como combo em destaque
                </Label>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Ações</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                type="button" 
                className="w-full"
                onClick={salvarComposicao}
                disabled={salvando}
              >
                {salvando ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Salvar Composição"
                )}
              </Button>
              <Button type="button" variant="outline" className="w-full bg-transparent" asChild>
                <Link href="/cadastros/composicoes">Cancelar</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Resumo do Combo */}
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader>
              <CardTitle>Resumo do Combo</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Produtos</span>
                  <span className="font-medium">{itens.length} item(ns)</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Quantidade total</span>
                  <span className="font-medium">{itens.reduce((s, i) => s + i.quantidade, 0)} un.</span>
                </div>
              </div>

              <div className="border-t pt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Custo total:</span>
                  <span className="font-medium text-red-600">R$ {valorTotalCusto.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Valor original:</span>
                  <span className="line-through text-muted-foreground">R$ {valorOriginalVenda.toFixed(2)}</span>
                </div>
                {descontoTotal > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>Desconto:</span>
                    <span>- R$ {descontoTotal.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold border-t pt-2">
                  <span>Valor final:</span>
                  <span className="text-primary">R$ {valorFinal.toFixed(2)}</span>
                </div>
              </div>

              {/* Margens */}
              <div className="border-t pt-4 space-y-2">
                <h4 className="text-sm font-medium">Análise de Margem</h4>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Lucro original:</span>
                  <span className={lucroOriginal >= 0 ? "text-green-600" : "text-red-600"}>
                    R$ {lucroOriginal.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Margem original:</span>
                  <span className={margemOriginal >= 0 ? "text-green-600" : "text-red-600"}>
                    {margemOriginal.toFixed(1)}%
                  </span>
                </div>
                {descontoTotal > 0 && (
                  <>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Lucro c/ combo:</span>
                      <span className={lucroFinal >= 0 ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                        R$ {lucroFinal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Margem c/ combo:</span>
                      <span className={margemFinal >= 0 ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                        {margemFinal.toFixed(1)}%
                      </span>
                    </div>
                  </>
                )}
              </div>

              {economiaPercentual > 0 && (
                <div className="bg-green-100 text-green-800 rounded-lg p-3 text-center">
                  <span className="font-bold text-lg">{economiaPercentual.toFixed(0)}% de economia</span>
                  <p className="text-xs mt-1">para o cliente</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal de Quantidade */}
      <Dialog open={modalQuantidade} onOpenChange={setModalQuantidade}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar ao Combo</DialogTitle>
          </DialogHeader>
          {produtoParaAdicionar && (
            <div className="space-y-4">
              <div className="bg-muted p-3 rounded-lg">
                <p className="font-medium">{produtoParaAdicionar.descricao}</p>
                <p className="text-sm text-muted-foreground">Código: {produtoParaAdicionar.codigo}</p>
                <p className="text-sm font-medium text-primary mt-1">
                  R$ {Number(produtoParaAdicionar.preco_venda).toFixed(2)} / un.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="quantidade">Quantidade</Label>
                <Input
                  ref={inputQtdRef}
                  id="quantidade"
                  type="number"
                  value={quantidadeInput}
                  onChange={(e) => setQuantidadeInput(Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      confirmarAdicao()
                    }
                  }}
                  min={1}
                  className="text-center text-lg font-medium"
                />
              </div>

              <div className="flex justify-between items-center p-3 bg-primary/10 rounded-lg">
                <span>Subtotal:</span>
                <span className="text-lg font-bold text-primary">
                  R$ {(Number(produtoParaAdicionar.preco_venda) * quantidadeInput).toFixed(2)}
                </span>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setModalQuantidade(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button onClick={confirmarAdicao}>
              <Plus className="h-4 w-4 mr-2" />
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export const dynamic = "force-dynamic"
