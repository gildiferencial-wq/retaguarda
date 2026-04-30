"use client"

import React from "react"
import { createClient } from "@/lib/supabase/client" // Import createClient function
import { createBrowserClient } from "@/lib/supabase/client" // Declare the createBrowserClient function

import { useState, useEffect, useRef } from "react"
import Link from "next/link"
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
  User,
  Package,
  ShoppingCart,
  Check,
  Plus,
  Minus,
  Printer,
  MessageCircle,
  FileText,
  X,
  Percent,
} from "lucide-react"

type Cliente = {
  id: number
  codigo: string
  nome_razao_social: string
  cpf_cnpj: string
  limite_credito: number
  saldo_disponivel: number
  cliente_especial: boolean
  tipo_cliente_especial: string
  representante_id: number
}

type Representante = {
  id: number
  codigo: string
  nome: string
  comissao_percentual: number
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
  produto_id: number
  codigo: string
  descricao: string
  quantidade: number
  preco_unitario: number
  preco_original: number
  desconto_percentual: number
  valor_total: number
  unidade: string
}

type Step = "selecionar-cliente" | "confirmar-cliente" | "selecionar-produtos" | "finalizar"

export default function NovoPedidoPage() {
  const supabase = createBrowserClient() // Use the imported createClient function
  const inputBuscaClienteRef = useRef<HTMLInputElement>(null)
  const inputBuscaProdutoRef = useRef<HTMLInputElement>(null)
  const inputQuantidadeRef = useRef<HTMLInputElement>(null)

  // Estado do fluxo
  const [step, setStep] = useState<Step>("selecionar-cliente")
  const [loading, setLoading] = useState(false)

  // Dados auxiliares
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [representantes, setRepresentantes] = useState<Representante[]>([])
  const [tabelasPreco, setTabelasPreco] = useState<TabelaPreco[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [filiais, setFiliais] = useState<{ id: string; codigo: string; nome: string }[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [empresaId, setEmpresaId] = useState<string>("")

  // Estado do pedido
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null)
  const [representanteSelecionado, setRepresentanteSelecionado] = useState<Representante | null>(null)
  const [tabelaPrecoSelecionada, setTabelaPrecoSelecionada] = useState<TabelaPreco | null>(null)
  const [comissao, setComissao] = useState<number>(0)
  const [prazoPagamento, setPrazoPagamento] = useState<string>("30")
  const [observacoes, setObservacoes] = useState<string>("")
  const [itensPedido, setItensPedido] = useState<ItemPedido[]>([])

  // Busca
  const [buscaCliente, setBuscaCliente] = useState("")
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])

  // Modal de produto
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(null)
  const [quantidade, setQuantidade] = useState<number>(1)
  const [precoEditado, setPrecoEditado] = useState<number>(0)
  const [showModalPreco, setShowModalPreco] = useState(false)
  const [descontoMaximo] = useState<number>(10)

  // Pedido finalizado
  const [pedidoFinalizado, setPedidoFinalizado] = useState<any>(null)

  // Modal Ver Pedido
  const [showVerPedido, setShowVerPedido] = useState(false)
  
  // Índice do produto focado para navegação por setas
  const [indiceProdutoFocado, setIndiceProdutoFocado] = useState<number>(-1)
  const btnAdicionarRef = useRef<HTMLButtonElement>(null)
  const btnConfirmarRef = useRef<HTMLButtonElement>(null)
  const inputPrecoRef = useRef<HTMLInputElement>(null)

  // Carregar dados iniciais
  useEffect(() => {
    loadDadosIniciais()
  }, [])

  // Focar no campo correto ao mudar de step
  useEffect(() => {
    if (step === "selecionar-cliente") {
      setTimeout(() => inputBuscaClienteRef.current?.focus(), 100)
    }
    if (step === "selecionar-produtos") {
      setTimeout(() => inputBuscaProdutoRef.current?.focus(), 100)
    }
  }, [step])

  // Busca de produtos no servidor com debounce (similar ao cadastro de produtos)
  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  const [buscandoProdutos, setBuscandoProdutos] = useState(false)
  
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
        // Busca por codigo, codigo_barras ou descricao
        query = query.or(
          `descricao.ilike.%${termo}%,codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`
        )
        query = query.range(0, 499) // Mais resultados quando buscar
      } else {
        query = query.range(0, 99) // Menos resultados sem busca
      }
      
      const { data } = await query
      setProdutosFiltrados(data || [])
    } catch (error) {
      console.error("Erro ao buscar produtos:", error)
    }
    setBuscandoProdutos(false)
  }
  
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    
    debounceRef.current = setTimeout(() => {
      buscarProdutosNoServidor(buscaProduto)
    }, 300)
    
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [buscaProduto, empresaId])

  async function loadDadosIniciais() {
    setLoading(true)
    try {
      // Buscar empresa e filiais do usuário
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: companyUser } = await supabase
          .from("company_users")
          .select("empresa_id")
          .eq("user_id", user.id)
          .single()
        
        if (companyUser) {
          setEmpresaId(companyUser.empresa_id)
          
          const { data: filiaisData } = await supabase
            .from("filiais")
            .select("id, codigo, nome")
            .eq("empresa_id", companyUser.empresa_id)
            .eq("ativa", true)
            .order("codigo")
          
          if (filiaisData) {
            setFiliais(filiaisData)
            if (filiaisData.length === 1) {
              setFilialSelecionada(filiaisData[0].id)
            }
          }
          
          // Buscar representantes e tabelas (produtos serao buscados via busca no servidor)
          const [repsRes, tabelasRes] = await Promise.all([
            supabase.from("representantes").select("id, codigo, nome, comissao_percentual").eq("empresa_id", companyUser.empresa_id).eq("ativo", true).order("nome"),
            supabase.from("tabelas_preco").select("*").eq("empresa_id", companyUser.empresa_id).eq("ativo", true).order("nome"),
          ])

          if (repsRes.data) setRepresentantes(repsRes.data)
          if (tabelasRes.data) setTabelasPreco(tabelasRes.data)
          // Produtos serao carregados automaticamente pelo useEffect quando empresaId for setado
        }
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
    }
    setLoading(false)
  }

  async function buscarClientes(termo: string) {
    if (!empresaId) return // Aguardar empresa_id estar disponível
    
    setLoading(true)
    try {
      let query = supabase
        .from("clientes")
        .select("id, codigo, nome_razao_social, cpf_cnpj, limite_credito, cliente_especial, tipo_cliente_especial, vendedor_id")
        .eq("empresa_id", empresaId) // FILTRAR POR EMPRESA
        .eq("ativo", true)
        .order("nome_razao_social")
        .limit(50)
      
      if (termo && termo.length > 0) {
        query = query.or(`nome_razao_social.ilike.%${termo}%,cpf_cnpj.ilike.%${termo}%,fantasia.ilike.%${termo}%`)
      }
      
      const { data } = await query
      if (data) setClientes(data.map(c => ({ ...c, representante_id: c.vendedor_id, saldo_disponivel: c.limite_credito })))
    } finally {
      setLoading(false)
    }
  }
  
  // Carregar clientes iniciais e com debounce na busca
  useEffect(() => {
    if (!empresaId) return // Aguardar empresa_id
    const timer = setTimeout(() => {
      buscarClientes(buscaCliente)
    }, 300)
    return () => clearTimeout(timer)
  }, [buscaCliente, empresaId])

  function selecionarCliente(cliente: Cliente) {
    setClienteSelecionado(cliente)
    if (cliente.representante_id) {
      const rep = representantes.find((r) => r.id === cliente.representante_id)
      if (rep) {
        setRepresentanteSelecionado(rep)
        setComissao(rep.comissao_percentual || 0)
      }
    }
    if (cliente.cliente_especial) {
      const tabelaCusto = tabelasPreco.find((t) => t.tipo === "CUSTO")
      if (tabelaCusto) setTabelaPrecoSelecionada(tabelaCusto)
    } else {
      const tabelaVenda = tabelasPreco.find((t) => t.tipo === "VENDA")
      if (tabelaVenda) setTabelaPrecoSelecionada(tabelaVenda)
    }
    setStep("confirmar-cliente")
  }

  function getPrecoItem(produto: Produto): number {
    // Cliente especial ou Custo + Impostos: usa preço de custo
    if (clienteSelecionado?.cliente_especial || tabelaPrecoSelecionada?.tipo === "CUSTO" || tabelaPrecoSelecionada?.tipo === "CUSTO_IMPOSTOS") {
      // Para custo + impostos, adiciona aproximadamente 20% de impostos ao custo
      if (tabelaPrecoSelecionada?.tipo === "CUSTO_IMPOSTOS") {
        const custoBase = produto.preco_custo || produto.preco_venda
        return Number((custoBase * 1.2).toFixed(2)) // Custo + 20% de impostos aproximados
      }
      return produto.preco_custo || produto.preco_venda
    }
    // Tabela de Venda (Cadastro) ou padrão: usa preço de venda do cadastro do produto
    return produto.preco_venda
  }

  function selecionarProduto(produto: Produto) {
    setProdutoSelecionado(produto)
    setQuantidade(1)
    setPrecoEditado(getPrecoItem(produto))
    setTimeout(() => {
      inputQuantidadeRef.current?.focus()
      inputQuantidadeRef.current?.select()
    }, 100)
  }

  function handleQuantidadeKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && produtoSelecionado) {
      e.preventDefault()
      setShowModalPreco(true)
    }
  }
  
  // Navegação por setas na lista de produtos
  function handleBuscaProdutoKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setIndiceProdutoFocado(prev => Math.min(prev + 1, produtosFiltrados.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setIndiceProdutoFocado(prev => Math.max(prev - 1, 0))
    } else if (e.key === "Enter" && indiceProdutoFocado >= 0 && produtosFiltrados[indiceProdutoFocado]) {
      e.preventDefault()
      selecionarProduto(produtosFiltrados[indiceProdutoFocado])
    }
  }
  
  // Resetar índice ao mudar busca
  useEffect(() => {
    setIndiceProdutoFocado(-1)
  }, [buscaProduto])
  
  // Focar no input de preço ao abrir modal
  useEffect(() => {
    if (showModalPreco && inputPrecoRef.current) {
      setTimeout(() => {
        inputPrecoRef.current?.focus()
        inputPrecoRef.current?.select()
      }, 100)
    }
  }, [showModalPreco])
  
  // Handler para Enter no campo de preço - vai para confirmar
  function handlePrecoKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault()
      btnConfirmarRef.current?.click()
    }
  }

  function confirmarPrecoEAdicionar() {
    if (!produtoSelecionado) return
    const precoOriginal = getPrecoItem(produtoSelecionado)
    const descontoAplicado = precoOriginal > 0 ? ((precoOriginal - precoEditado) / precoOriginal) * 100 : 0

    if (descontoAplicado > descontoMaximo) {
      alert(`Desconto máximo permitido: ${descontoMaximo}%`)
      return
    }

    const novoItem: ItemPedido = {
      produto_id: produtoSelecionado.id,
      codigo: produtoSelecionado.codigo,
      descricao: produtoSelecionado.descricao,
      quantidade: quantidade,
      preco_unitario: precoEditado,
      preco_original: precoOriginal,
      desconto_percentual: descontoAplicado,
      valor_total: quantidade * precoEditado,
      unidade: produtoSelecionado.unidade || "UN",
    }

    const indexExistente = itensPedido.findIndex((i) => i.produto_id === produtoSelecionado.id)
    let novosItens: ItemPedido[]
    if (indexExistente >= 0) {
      novosItens = [...itensPedido]
      novosItens[indexExistente].quantidade += quantidade
      novosItens[indexExistente].valor_total = novosItens[indexExistente].quantidade * novosItens[indexExistente].preco_unitario
    } else {
      novosItens = [...itensPedido, novoItem]
    }
    console.log("[v0] Itens atualizados:", novosItens, "Total:", novosItens.reduce((t, i) => t + i.valor_total, 0))
    setItensPedido(novosItens)

    setProdutoSelecionado(null)
    setShowModalPreco(false)
    setBuscaProduto("")
    setQuantidade(1)
    setPrecoEditado(0)
    // Focar de volta no campo de busca para continuar adicionando
    setTimeout(() => inputBuscaProdutoRef.current?.focus(), 100)
  }

  function removerItem(index: number) {
    setItensPedido(itensPedido.filter((_, i) => i !== index))
  }

  function calcularTotalPedido(): number {
    return itensPedido.reduce((total, item) => total + item.valor_total, 0)
  }

  async function finalizarPedido() {
    if (!clienteSelecionado || itensPedido.length === 0) {
      alert("Selecione um cliente e adicione itens ao pedido")
      return
    }

    setLoading(true)
    try {
      const codigo = `PED${Date.now()}`
      const valorTotal = calcularTotalPedido()
      
      console.log("[v0] Finalizando pedido:", {
        codigo,
        cliente_id: clienteSelecionado.id,
        representante_id: representanteSelecionado?.id,
        valorTotal,
        itens: itensPedido.length
      })
      
      const { data: pedido, error: erroPedido } = await supabase
        .from("pedidos_representantes")
        .insert({
          codigo,
          empresa_id: empresaId || null,
          filial_id: filialSelecionada || null,
          cliente_id: clienteSelecionado.id,
          representante_id: representanteSelecionado?.id || null,
          tabela_preco_id: tabelaPrecoSelecionada?.id || null,
          data_pedido: new Date().toISOString(),
          valor_liquido: valorTotal,
          valor_total: valorTotal,
          prazo_pagamento: Number(prazoPagamento) || 30,
          status: "APROVADO",
          status_liberacao: "BLOQUEADO",
          observacao: observacoes || null,
        })
        .select()
        .single()

      if (erroPedido) {
        console.error("[v0] Erro ao inserir pedido:", erroPedido)
        throw erroPedido
      }
      
      console.log("[v0] Pedido criado:", pedido)

      const itensParaInserir = itensPedido.map((item) => ({
        pedido_id: pedido.id,
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        desconto_percentual: item.desconto_percentual,
        valor_total: item.valor_total,
      }))

      const { error: erroItens } = await supabase.from("pedidos_representantes_itens").insert(itensParaInserir)
      
      if (erroItens) {
        console.error("[v0] Erro ao inserir itens:", erroItens)
      }

      setPedidoFinalizado({ ...pedido, cliente: clienteSelecionado, representante: representanteSelecionado, itens: itensPedido })
      setStep("finalizar")
    } catch (error: any) {
      console.error("[v0] Erro ao finalizar pedido:", error)
      alert(`Erro ao finalizar pedido: ${error?.message || "Tente novamente."}`)
    }
    setLoading(false)
  }

  function novoPedido() {
    setStep("selecionar-cliente")
    setClienteSelecionado(null)
    setRepresentanteSelecionado(null)
    setTabelaPrecoSelecionada(null)
    setComissao(0)
    setObservacoes("")
    setItensPedido([])
    setPedidoFinalizado(null)
    setBuscaCliente("")
    setBuscaProduto("")
    setClientes([])
    // Resetar filial para a primeira (ou vazia se múltiplas)
    if (filiais.length === 1) {
      setFilialSelecionada(filiais[0].id)
    } else {
      setFilialSelecionada("")
    }
  }

  function enviarWhatsApp() {
    if (!pedidoFinalizado || !clienteSelecionado) return
    const texto = `*Pedido ${pedidoFinalizado.codigo}*\n\nCliente: ${clienteSelecionado.nome_razao_social}\nData: ${new Date().toLocaleDateString("pt-BR")}\n\n*Itens:*\n${itensPedido.map((item) => `- ${item.descricao} x${item.quantidade} = R$ ${item.valor_total.toFixed(2)}`).join("\n")}\n\n*Total: R$ ${calcularTotalPedido().toFixed(2)}*`
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank")
  }

  // ============ RENDER ============

  // Step 1: Selecionar Cliente
  if (step === "selecionar-cliente") {
    return (
      <div className="h-screen flex flex-col bg-slate-50">
        <div className="bg-white border-b px-4 py-3 flex items-center gap-4">
          <Link href="/dashboard?module=pedidos">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Selecionar Cliente</h1>
        </div>

        <div className="p-4 bg-white border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              ref={inputBuscaClienteRef}
              placeholder="Digite nome, razão social ou CNPJ..."
              value={buscaCliente}
              onChange={(e) => setBuscaCliente(e.target.value)}
              className="pl-10 h-12 text-lg"
            />
          </div>
          <p className="text-sm text-slate-500 mt-2">{clientes.length > 0 ? `${clientes.length} clientes encontrados` : "Digite para buscar"}</p>
        </div>

        <div className="flex-1 overflow-auto">
          {clientes.map((cliente) => (
            <div key={cliente.id} onClick={() => selecionarCliente(cliente)} className="border-b bg-white hover:bg-slate-50 cursor-pointer p-4 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{cliente.nome_razao_social}</p>
                <p className="text-sm text-slate-500">{cliente.cpf_cnpj}</p>
                {cliente.cliente_especial && <Badge className="mt-1 bg-amber-100 text-amber-800">Cliente Especial</Badge>}
              </div>
              <ArrowLeft className="h-5 w-5 text-slate-400 rotate-180" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Step 2: Confirmar Cliente
  if (step === "confirmar-cliente" && clienteSelecionado) {
    return (
      <div className="h-screen flex flex-col bg-slate-50">
        <div className="bg-white border-b px-4 py-3 flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setStep("selecionar-cliente")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-xl font-bold text-slate-900">Confirmar Cliente</h1>
        </div>

        <div className="flex-1 p-4 flex flex-col gap-4">
          {/* Card do Cliente */}
          <Card className="bg-emerald-50 border-emerald-200">
            <CardContent className="p-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center">
                  <User className="h-6 w-6 text-emerald-600" />
                </div>
                <div className="flex-1">
                  <h2 className="font-bold text-lg text-slate-900">{clienteSelecionado.nome_razao_social}</h2>
                  <p className="text-sm text-slate-600">CNPJ/CPF: {clienteSelecionado.cpf_cnpj}</p>
                  {clienteSelecionado.cliente_especial && <Badge className="mt-2 bg-amber-500">Cliente Especial - Preço de Custo</Badge>}
                </div>
              </div>
              <div className="mt-4 flex gap-6">
                <div><p className="text-sm text-slate-500">Limite:</p><p className="font-bold">R$ {(clienteSelecionado.limite_credito || 0).toFixed(2)}</p></div>
                <div><p className="text-sm text-slate-500">Disponível:</p><p className="font-bold text-emerald-600">R$ {(clienteSelecionado.saldo_disponivel || 0).toFixed(2)}</p></div>
              </div>
            </CardContent>
          </Card>

          {/* Grid de campos - 2 colunas */}
          <div className="grid grid-cols-2 gap-4">
            {/* Filial - obrigatório */}
            <div>
              <Label className="flex items-center gap-2 mb-2"><Package className="h-4 w-4" />Filial *</Label>
              <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Selecione a filial" /></SelectTrigger>
                <SelectContent>{filiais.map((f) => <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div>
              <Label className="flex items-center gap-2 mb-2"><Package className="h-4 w-4" />Tabela de Preço</Label>
              <Select 
                value={tabelaPrecoSelecionada?.tipo || tabelaPrecoSelecionada?.id?.toString() || ""} 
                onValueChange={(v) => {
                  if (v === "CUSTO_IMPOSTOS") {
                    setTabelaPrecoSelecionada({ id: 0, codigo: "CUSTO", nome: "Custo + Impostos", tipo: "CUSTO_IMPOSTOS" })
                  } else if (v === "TABELA_VENDA") {
                    setTabelaPrecoSelecionada({ id: 0, codigo: "VENDA", nome: "Tabela de Venda", tipo: "TABELA_VENDA" })
                  } else {
                    const tabela = tabelasPreco.find((t) => t.id.toString() === v)
                    if (tabela) setTabelaPrecoSelecionada({ ...tabela, tipo: tabela.id.toString() })
                  }
                }}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Selecione">
                    {tabelaPrecoSelecionada?.nome || "Selecione"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CUSTO_IMPOSTOS">Custo + Impostos</SelectItem>
                  <SelectItem value="TABELA_VENDA">Tabela de Venda (Cadastro)</SelectItem>
                  {tabelasPreco.map((t) => <SelectItem key={t.id} value={t.id.toString()}>{t.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="flex items-center gap-2 mb-2"><User className="h-4 w-4" />Representante</Label>
              <Select value={representanteSelecionado?.id?.toString()} onValueChange={(v) => { const r = representantes.find((x) => x.id.toString() === v); if (r) { setRepresentanteSelecionado(r); setComissao(r.comissao_percentual || 0) } }}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>{representantes.map((r) => <SelectItem key={r.id} value={r.id.toString()}>{r.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div>
              <Label className="flex items-center gap-2 mb-2"><Percent className="h-4 w-4" />Comissão (%)</Label>
              <Input type="number" value={comissao} onChange={(e) => setComissao(Number(e.target.value))} className="h-10" step="0.01" />
            </div>

            <div>
              <Label className="mb-2 block">Prazo de Pagamento</Label>
              <Select value={prazoPagamento} onValueChange={setPrazoPagamento}>
                <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["0", "7", "14", "21", "28", "30", "45", "60", "90"].map((d) => <SelectItem key={d} value={d}>{d === "0" ? "À Vista" : `${d} Dias`}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Observações ocupa largura total */}
          <div>
            <Label className="mb-2 block">Observações</Label>
            <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Observações (opcional)..." rows={2} />
          </div>
        </div>

        <div className="p-4 bg-white border-t">
          <Button onClick={() => setStep("selecionar-produtos")} className="w-full h-14 text-lg bg-emerald-600 hover:bg-emerald-700">
            <Package className="h-5 w-5 mr-2" />Selecionar Produtos
          </Button>
        </div>
      </div>
    )
  }

  // Step 3: Selecionar Produtos
  if (step === "selecionar-produtos") {
    return (
      <div className="h-screen flex flex-col bg-slate-50">
        <div className="bg-white border-b px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setStep("confirmar-cliente")}><ArrowLeft className="h-5 w-5" /></Button>
            <div>
              <h1 className="font-bold text-slate-900 truncate max-w-[200px]">{clienteSelecionado?.nome_razao_social}</h1>
              <p className="text-xs text-slate-500">{prazoPagamento === "0" ? "À Vista" : `${prazoPagamento} Dias`}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setShowVerPedido(true)}>
            <FileText className="h-5 w-5 text-slate-400" />
            <span className="font-bold">{itensPedido.length}</span>
          </div>
        </div>

        <div className="p-4 bg-white border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input ref={inputBuscaProdutoRef} placeholder="Buscar por nome, código ou EAN... (setas para navegar, Enter para selecionar)" value={buscaProduto} onChange={(e) => setBuscaProduto(e.target.value)} onKeyDown={handleBuscaProdutoKeyDown} className="pl-10 h-12 text-lg" />
          </div>
          <p className="text-sm text-slate-500 mt-2">
                  {buscandoProdutos ? "Buscando..." : `${produtosFiltrados.length} produtos${buscaProduto ? " encontrados" : ""}`}
                </p>
        </div>

        <div className="flex-1 overflow-auto">
          {produtosFiltrados.map((produto, index) => (
            <div key={produto.id} onClick={() => selecionarProduto(produto)} className={`border-b bg-white hover:bg-slate-50 cursor-pointer p-4 ${produtoSelecionado?.id === produto.id ? "bg-blue-50 border-l-4 border-l-blue-500" : ""} ${indiceProdutoFocado === index ? "bg-blue-100 border-l-4 border-l-blue-600" : ""}`}>
              <div className="flex justify-between items-start">
  <div className="flex-1">
  <p className="font-semibold text-slate-900">{produto.descricao}</p>
  <p className="text-sm text-slate-500">Cód: {produto.codigo}{produto.codigo_barras ? ` | EAN: ${produto.codigo_barras}` : ""}</p>
  </div>
                <div className="text-right">
                  <p className="font-bold text-emerald-600">R$ {getPrecoItem(produto).toFixed(2)}</p>
                  <p className="text-xs text-slate-500">Est: {produto.estoque_atual || 0}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {produtoSelecionado && (
          <div className="bg-white border-t p-4 shadow-lg">
  <div className="flex items-center justify-between mb-2">
  <div className="flex-1">
  <p className="text-sm text-slate-500">Cód: {produtoSelecionado.codigo}{produtoSelecionado.codigo_barras ? ` | EAN: ${produtoSelecionado.codigo_barras}` : ""}</p>
  <p className="font-semibold">{produtoSelecionado.descricao}</p>
                <p className="text-lg font-bold text-emerald-600">R$ {getPrecoItem(produtoSelecionado).toFixed(2)}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setProdutoSelecionado(null)}><X className="h-5 w-5" /></Button>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center border rounded-lg">
                <Button variant="ghost" size="icon" onClick={() => setQuantidade(Math.max(1, quantidade - 1))}><Minus className="h-4 w-4" /></Button>
                <Input ref={inputQuantidadeRef} type="number" value={quantidade} onChange={(e) => setQuantidade(Math.max(1, Number(e.target.value)))} onKeyDown={handleQuantidadeKeyDown} className="w-20 text-center border-0 text-lg font-bold" />
                <Button variant="ghost" size="icon" onClick={() => setQuantidade(quantidade + 1)}><Plus className="h-4 w-4" /></Button>
              </div>
              <Button onClick={() => setShowModalPreco(true)} className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700">
                <ShoppingCart className="h-5 w-5 mr-2" />Adicionar
              </Button>
            </div>
          </div>
        )}

        <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
          <Button variant="outline" onClick={() => setShowVerPedido(true)} className="bg-transparent text-white border-white hover:bg-slate-800 hover:text-white">
            <FileText className="h-4 w-4 mr-2" />Ver Pedido
          </Button>
          <div className="text-right">
            <p className="text-sm text-slate-400">{itensPedido.length} itens</p>
            <p className="text-2xl font-bold">R$ {calcularTotalPedido().toFixed(2)}</p>
          </div>
          <Button onClick={finalizarPedido} disabled={itensPedido.length === 0 || loading} className="h-12 px-6 bg-emerald-500 hover:bg-emerald-600">
            <Check className="h-5 w-5 mr-2" />Finalizar
          </Button>
        </div>

        {/* Modal Preço */}
        <Dialog open={showModalPreco} onOpenChange={setShowModalPreco}>
          <DialogContent>
            <DialogHeader><DialogTitle>Confirmar Preço</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><p className="text-sm text-slate-500">Produto:</p><p className="font-semibold">{produtoSelecionado?.descricao}</p></div>
              <div><p className="text-sm text-slate-500">Preço Original:</p><p className="font-bold text-lg">R$ {produtoSelecionado ? getPrecoItem(produtoSelecionado).toFixed(2) : "0.00"}</p></div>
              <div>
                <Label>Preço de Venda:</Label>
                <Input 
                  ref={inputPrecoRef}
                  type="number" 
                  value={precoEditado} 
                  onChange={(e) => setPrecoEditado(Number(e.target.value))} 
                  onKeyDown={handlePrecoKeyDown}
                  step="0.01" 
                  className="mt-1" 
                />
                <p className="text-xs text-slate-500 mt-1">Desconto máximo: {descontoMaximo}%</p>
              </div>
              <div><p className="text-sm text-slate-500">Qtd: {quantidade}</p><p className="text-lg font-bold">Total: R$ {(quantidade * precoEditado).toFixed(2)}</p></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowModalPreco(false)} className="bg-transparent">Cancelar</Button>
              <Button ref={btnConfirmarRef} onClick={confirmarPrecoEAdicionar} className="bg-emerald-600 hover:bg-emerald-700">Confirmar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal Ver Pedido */}
        <Dialog open={showVerPedido} onOpenChange={setShowVerPedido}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-auto">
            <DialogHeader><DialogTitle>Itens do Pedido ({itensPedido.length})</DialogTitle></DialogHeader>
            <div className="space-y-2">
              {itensPedido.length === 0 ? <p className="text-center text-slate-500 py-8">Nenhum item adicionado</p> : itensPedido.map((item, index) => (
                <div key={index} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                  <div className="flex-1">
                    <p className="font-medium text-sm">{item.descricao}</p>
                    <p className="text-xs text-slate-500">{item.quantidade}x R$ {item.preco_unitario.toFixed(2)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">R$ {item.valor_total.toFixed(2)}</span>
                    <Button variant="ghost" size="icon" onClick={() => removerItem(index)} className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"><X className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t pt-4 flex justify-between items-center">
              <span className="font-semibold">Total:</span>
              <span className="text-xl font-bold text-emerald-600">R$ {calcularTotalPedido().toFixed(2)}</span>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    )
  }

  // Step 4: Finalizado
  if (step === "finalizar" && pedidoFinalizado) {
    return (
      <div className="h-screen flex flex-col bg-slate-50">
        <div className="bg-emerald-600 text-white px-4 py-6 text-center">
          <div className="w-16 h-16 mx-auto bg-white rounded-full flex items-center justify-center mb-4">
            <Check className="h-8 w-8 text-emerald-600" />
          </div>
          <h1 className="text-2xl font-bold">Pedido Enviado!</h1>
          <p className="text-emerald-100">{pedidoFinalizado.codigo}</p>
        </div>

        <div className="flex-1 overflow-auto p-4">
          <Card>
            <CardHeader><CardTitle className="text-lg">Resumo</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div><p className="text-sm text-slate-500">Cliente:</p><p className="font-semibold">{clienteSelecionado?.nome_razao_social}</p></div>
              <div><p className="text-sm text-slate-500">Representante:</p><p className="font-semibold">{representanteSelecionado?.nome || "-"}</p></div>
              <div><p className="text-sm text-slate-500">Prazo:</p><p className="font-semibold">{prazoPagamento === "0" ? "À Vista" : `${prazoPagamento} Dias`}</p></div>
              <div className="border-t pt-4">
                <p className="text-sm text-slate-500 mb-2">Itens ({itensPedido.length}):</p>
                {itensPedido.map((item, i) => (
                  <div key={i} className="flex justify-between py-2 border-b">
                    <div><p className="font-medium">{item.descricao}</p><p className="text-sm text-slate-500">{item.quantidade}x R$ {item.preco_unitario.toFixed(2)}</p></div>
                    <p className="font-bold">R$ {item.valor_total.toFixed(2)}</p>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-lg font-bold pt-4">
                <span>Total:</span><span className="text-emerald-600">R$ {calcularTotalPedido().toFixed(2)}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="p-4 bg-white border-t space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => window.print()} className="h-12 bg-transparent"><Printer className="h-5 w-5 mr-2" />Imprimir</Button>
            <Button variant="outline" onClick={enviarWhatsApp} className="h-12 bg-transparent text-emerald-600 border-emerald-600 hover:bg-emerald-50"><MessageCircle className="h-5 w-5 mr-2" />WhatsApp</Button>
          </div>
          <Button onClick={novoPedido} className="w-full h-14 text-lg bg-blue-600 hover:bg-blue-700">
            <Plus className="h-5 w-5 mr-2" />Novo Pedido
          </Button>
        </div>
      </div>
    )
  }

  return null
}
