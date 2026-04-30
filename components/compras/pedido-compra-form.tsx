"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowUpDown, Loader2, Trash2, Info, ShoppingCart, Package, X, Printer, MessageCircle, Search, CheckCircle, Plus } from "lucide-react"
import { toast } from "sonner"
import { PedidoCompraPrint } from "./pedido-compra-print"
import { useReactToPrint } from "react-to-print"

interface Fornecedor {
  id: string
  razao_social: string
  telefone?: string
}

interface Subgrupo {
  id: number
  descricao: string
  grupo_id: number | null
}

interface Grupo {
  id: number
  descricao: string
}

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface ProdutoDisponivel {
  id: string
  codigo: string
  codigo_barras: string
  descricao: string
  estoque_atual: number
  preco_custo: number
  preco_venda: number
  unidade: string
  subgrupo_id: number | null
  referencia?: string
  qtd_pedido_pendente?: number
  em_oferta?: boolean
}

interface ItemPedido {
  produto_id: string
  codigo: string
  codigo_barras: string
  descricao: string
  quantidade: number
  qtde_bonificacao: number
  unidade: string
  preco_unitario: number
  desconto: number
  total: number
  referencia?: string
  estoque_atual?: number
}

interface HistoricoEntrada {
  data: string
  quantidade: number
  preco_custo: number
}

interface HistoricoVenda {
  data: string
  quantidade: number
  preco_venda: number
}

interface Props {
  fornecedores: Fornecedor[]
  subgrupos: Subgrupo[]
  grupos: Grupo[]
  filiais: Filial[]
  empresaId: string
  empresaNome?: string
}

export function PedidoCompraForm({ fornecedores, subgrupos, grupos, filiais, empresaId, empresaNome }: Props) {
  const [fornecedorId, setFornecedorId] = useState("")
  const [fornecedorFone, setFornecedorFone] = useState("")
  const [condicaoPagamento, setCondicaoPagamento] = useState("")
  const [filialId, setFilialId] = useState("")
  const [condPagto, setCondPagto] = useState("")
  const [observacoes, setObservacoes] = useState("")
  const [ordem, setOrdem] = useState("descricao")
  const [subgrupoId, setSubgrupoId] = useState("")
  const [grupoId, setGrupoId] = useState("")
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtos, setProdutos] = useState<ProdutoDisponivel[]>([])
  const [itensPedido, setItensPedido] = useState<ItemPedido[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [numeroPedido, setNumeroPedido] = useState<number | null>(null)
  
  // Seleção e navegação
  const [produtoSelecionadoIndex, setProdutoSelecionadoIndex] = useState(0)
  const listaProdutosRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLTableRowElement | null)[]>([])
  
  // Dialogs F1, F2, F3, F4
  const [showF1Dialog, setShowF1Dialog] = useState(false)
  const [showF2Dialog, setShowF2Dialog] = useState(false)
  const [showF3Dialog, setShowF3Dialog] = useState(false)
  const [showF4Dialog, setShowF4Dialog] = useState(false)
  const [showSucessoDialog, setShowSucessoDialog] = useState(false)
  const [pedidoSalvo, setPedidoSalvo] = useState<{ id: number; numero_pedido: number } | null>(null)
  const printRef = useRef<HTMLDivElement>(null)
  
  // Função de impressão profissional
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Pedido_Compra_${pedidoSalvo?.numero_pedido || numeroPedido}`,
  })
  const [historicoEntradas, setHistoricoEntradas] = useState<HistoricoEntrada[]>([])
  const [historicoVendas, setHistoricoVendas] = useState<HistoricoVenda[]>([])
  const [estoqueFiliais, setEstoqueFiliais] = useState<{ filial: string; quantidade: number }[]>([])
  const [saldoAtual, setSaldoAtual] = useState(0)
  const [produtoF3, setProdutoF3] = useState<ProdutoDisponivel | null>(null)
  const [qtdCompra, setQtdCompra] = useState(1)
  const [descontoCompra, setDescontoCompra] = useState(0)

  const supabase = createClient()

  // Carregar próximo número do pedido ao iniciar
  useEffect(() => {
    const carregarNumeroPedido = async () => {
      const { data } = await supabase
        .from("pedidos_compra")
        .select("numero_pedido")
        .order("numero_pedido", { ascending: false })
        .limit(1)
      
      const ultimoNumero = data?.[0]?.numero_pedido || 0
      setNumeroPedido(ultimoNumero + 1)
    }
    carregarNumeroPedido()
  }, [])

  // Atualizar telefone do fornecedor
  useEffect(() => {
    if (fornecedorId) {
      const f = fornecedores.find(f => f.id === fornecedorId)
      setFornecedorFone(f?.telefone || "")
    } else {
      setFornecedorFone("")
    }
  }, [fornecedorId, fornecedores])

  // Subgrupos filtrados pelo grupo selecionado
  // Se o grupo_id for null, o subgrupo não tem vínculo com grupo
  // Se não houver subgrupos vinculados ao grupo selecionado, mostrar todos
  const subgruposVinculadosAoGrupo = grupoId
    ? subgrupos.filter(s => s.grupo_id && String(s.grupo_id) === grupoId)
    : []
  const subgruposFiltrados = grupoId
    ? (subgruposVinculadosAoGrupo.length > 0 ? subgruposVinculadosAoGrupo : subgrupos)
    : subgrupos

  // Buscar produtos quando subgrupo ou grupo mudar
  useEffect(() => {
    if (!subgrupoId && !grupoId) {
      setProdutos([])
      return
    }

    const fetchProdutos = async () => {
      setLoading(true)
      try {
        const params = new URLSearchParams()
        params.set("ordem", ordem)
        params.set("empresaId", empresaId)

        if (subgrupoId) {
          params.set("subgrupoId", subgrupoId)
        } else if (grupoId) {
          // Buscar subgrupos vinculados ao grupo
          const subIds = subgrupos
            .filter(s => s.grupo_id && String(s.grupo_id) === grupoId)
            .map(s => s.id)
          
          // Se não houver subgrupos vinculados ao grupo, buscar produtos pelo grupo diretamente
          if (subIds.length === 0) {
            params.set("grupoId", grupoId)
          } else {
            params.set("subIds", subIds.join(","))
          }
        }

        const res = await fetch(`/api/compras/produtos?${params.toString()}`)
        const data = await res.json()
        setProdutos(data as ProdutoDisponivel[])
        setProdutoSelecionadoIndex(0)
      } catch (err) {
        console.error("Erro fetch produtos:", err)
        setProdutos([])
      } finally {
        setLoading(false)
      }
    }

    fetchProdutos()
  }, [subgrupoId, grupoId, ordem, subgrupos, empresaId])

  // Scroll para item selecionado
  useEffect(() => {
    const row = itemRefs.current[produtoSelecionadoIndex]
    if (row) {
      row.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }
  }, [produtoSelecionadoIndex])

  // Teclas de atalho globais
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Navegação com setas
      if (e.key === "ArrowDown" && produtos.length > 0) {
        e.preventDefault()
        setProdutoSelecionadoIndex(prev => Math.min(prev + 1, produtos.length - 1))
      } else if (e.key === "ArrowUp" && produtos.length > 0) {
        e.preventDefault()
        setProdutoSelecionadoIndex(prev => Math.max(prev - 1, 0))
      }
      // F1 - Histórico Entradas/Vendas
      else if (e.key === "F1" && produtos.length > 0) {
        e.preventDefault()
        abrirF1(produtos[produtoSelecionadoIndex])
      }
      // F2 - Vendas Diárias
      else if (e.key === "F2" && produtos.length > 0) {
        e.preventDefault()
        abrirF2(produtos[produtoSelecionadoIndex])
      }
      // F3 - Confirmar Compra
      else if (e.key === "F3" && produtos.length > 0) {
        e.preventDefault()
        abrirF3(produtos[produtoSelecionadoIndex])
      }
      // F4 - Estoque por Filial
      else if (e.key === "F4" && produtos.length > 0) {
        e.preventDefault()
        abrirF4(produtos[produtoSelecionadoIndex])
      }
      // Enter - Adicionar produto
      else if (e.key === "Enter" && produtos.length > 0 && !showF1Dialog && !showF2Dialog && !showF3Dialog && !showF4Dialog) {
        e.preventDefault()
        abrirF3(produtos[produtoSelecionadoIndex])
      }
      // F5 - Novo Pedido
      else if (e.key === "F5") {
        e.preventDefault()
        novoPedido()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [produtos, produtoSelecionadoIndex, showF1Dialog, showF2Dialog, showF3Dialog, showF4Dialog])

  // F1 - Buscar histórico de entradas (últimas 3) usando estoque_historico
  const abrirF1 = async (produto: ProdutoDisponivel) => {
    setShowF1Dialog(true)
    setProdutoF3(produto)
    
    // Buscar estoque da filial selecionada
    const { data: estoqueFilial } = await supabase
      .from("estoque_filiais")
      .select("quantidade")
      .eq("produto_id", produto.id)
      .eq("filial_id", filialId)
      .single()
    
    setSaldoAtual(estoqueFilial?.quantidade || 0)
    
    // Buscar últimas 3 entradas via estoque_historico (tipo = ENTRADA)
    const { data: entradas } = await supabase
      .from("estoque_historico")
      .select("quantidade, created_at, tipo")
      .eq("produto_id", produto.id)
      .eq("filial_id", filialId)
      .eq("tipo", "ENTRADA")
      .order("created_at", { ascending: false })
      .limit(3)

    // Usar o preco_custo do produto
    const precoCusto = produto.preco_custo || 0
    
    setHistoricoEntradas(entradas?.map((e: any) => ({
      data: e.created_at,
      quantidade: e.quantidade,
      preco_custo: precoCusto
    })) || [])
  }

  // F2 - Buscar vendas diárias após última entrada
  const abrirF2 = async (produto: ProdutoDisponivel) => {
    setShowF2Dialog(true)
    setProdutoF3(produto)

    // Buscar última entrada da filial
    const { data: ultimaEntrada } = await supabase
      .from("estoque_historico")
      .select("created_at")
      .eq("produto_id", produto.id)
      .eq("filial_id", filialId)
      .eq("tipo", "ENTRADA")
      .order("created_at", { ascending: false })
      .limit(1)

    const dataBase = ultimaEntrada?.[0]?.created_at || "2000-01-01"

    // Buscar vendas da tabela vendas_itens para ter valor
    const { data: vendasItens } = await supabase
      .from("vendas_itens")
      .select(`
        quantidade,
        preco_unitario,
        preco_final,
        venda:vendas!inner(
          created_at,
          filial_id
        )
      `)
      .eq("produto_id", produto.id)
      .eq("venda.filial_id", filialId)
      .gte("venda.created_at", dataBase)
      .order("venda(created_at)", { ascending: false })

    // Agrupar por data
    const vendasAgrupadas: { [key: string]: { quantidade: number; valor_total: number } } = {}
    vendasItens?.forEach((v: any) => {
      const data = v.venda?.created_at?.split("T")[0]
      if (data) {
        if (!vendasAgrupadas[data]) {
          vendasAgrupadas[data] = { quantidade: 0, valor_total: 0 }
        }
        vendasAgrupadas[data].quantidade += Number(v.quantidade) || 0
        vendasAgrupadas[data].valor_total += Number(v.preco_final) || Number(v.preco_unitario) * Number(v.quantidade) || 0
      }
    })

    setHistoricoVendas(Object.entries(vendasAgrupadas).map(([data, v]) => ({
      data,
      quantidade: v.quantidade,
      preco_venda: v.quantidade > 0 ? v.valor_total / v.quantidade : 0
    })))
  }

  // F4 - Buscar estoque por filial
  const abrirF4 = async (produto: ProdutoDisponivel) => {
    setShowF4Dialog(true)
    setProdutoF3(produto)
    
    // Buscar estoque de todas as filiais
    const { data } = await supabase
      .from("estoque_filiais")
      .select(`
        quantidade,
        filial:filiais(
          id,
          codigo,
          nome
        )
      `)
      .eq("produto_id", produto.id)
    
    setEstoqueFiliais(data?.map((ef: any) => ({
      filial: `${ef.filial?.codigo} - ${ef.filial?.nome}`,
      quantidade: ef.quantidade || 0
    })) || [])
  }

  // F3 - Abrir dialog de compra
  const abrirF3 = (produto: ProdutoDisponivel) => {
    setProdutoF3(produto)
    setQtdCompra(1)
    setDescontoCompra(0)
    setShowF3Dialog(true)
  }

  // Confirmar compra (F3)
  const confirmarCompra = () => {
    if (!produtoF3) return
    
    const precoFinal = produtoF3.preco_custo * (1 - descontoCompra / 100)
    const total = qtdCompra * precoFinal

    const novoItem: ItemPedido = {
      produto_id: produtoF3.id,
      codigo: produtoF3.codigo,
      codigo_barras: produtoF3.codigo_barras || "",
      descricao: produtoF3.descricao,
      quantidade: qtdCompra,
      qtde_bonificacao: 0,
      unidade: produtoF3.unidade || "UN",
      preco_unitario: precoFinal,
      desconto: descontoCompra,
      total,
      referencia: produtoF3.referencia || "",
      estoque_atual: produtoF3.estoque_atual || 0,
    }

    setItensPedido(prev => {
      const existe = prev.find(i => i.produto_id === produtoF3.id)
      if (existe) {
        return prev.map(i => i.produto_id === produtoF3.id 
          ? { ...i, quantidade: i.quantidade + qtdCompra, total: (i.quantidade + qtdCompra) * precoFinal }
          : i
        )
      }
      return [...prev, novoItem]
    })

    setShowF3Dialog(false)
    toast.success(`${produtoF3.descricao} adicionado ao pedido`)
    
    // Voltar foco para a área de busca de produtos
    setTimeout(() => {
      const buscaInput = document.querySelector('input[placeholder*="Codigo, barras"]') as HTMLInputElement
      if (buscaInput) buscaInput.focus()
    }, 100)
  }

  const removerItem = (index: number) => {
    setItensPedido(prev => prev.filter((_, i) => i !== index))
  }

  const atualizarQtd = (index: number, qtd: number) => {
    setItensPedido(prev => prev.map((item, i) => {
      if (i === index) {
        return { ...item, quantidade: qtd, total: qtd * item.preco_unitario }
      }
      return item
    }))
  }

  const atualizarPreco = (index: number, preco: number) => {
    setItensPedido(prev => prev.map((item, i) => {
      if (i === index) {
        return { ...item, preco_unitario: preco, total: item.quantidade * preco }
      }
      return item
    }))
  }

  const limparFiltros = () => {
    setSubgrupoId("")
    setGrupoId("")
    setBuscaProduto("")
    setProdutos([])
  }

  // Buscar produtos - funciona com busca texto OU subgrupo/grupo selecionado
  const buscarProdutoIndividual = async () => {
    // Precisa ter pelo menos um filtro: busca, subgrupo ou grupo
    if (!buscaProduto.trim() && !subgrupoId && !grupoId) {
      toast.error("Selecione um SubGrupo, Grupo ou digite algo na busca")
      return
    }
    
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("empresaId", empresaId)
      params.set("ordem", ordem)
      
      // Prioridade: busca texto > subgrupo > grupo
      if (buscaProduto.trim()) {
        params.set("busca", buscaProduto.trim())
      } else if (subgrupoId) {
        params.set("subgrupoId", subgrupoId)
      } else if (grupoId) {
        params.set("grupoId", grupoId)
      }
      
      const res = await fetch(`/api/compras/produtos?${params.toString()}`)
      const data = await res.json()
      setProdutos(data as ProdutoDisponivel[])
      setProdutoSelecionadoIndex(0)
    } catch (err) {
      console.error("Erro busca produto:", err)
      setProdutos([])
    } finally {
      setLoading(false)
    }
  }

  const totalPedido = itensPedido.reduce((acc, item) => acc + item.total, 0)

  // Salvar pedido
  const salvarPedido = async (enviarWhats: boolean = false) => {
    if (!filialId) {
      toast.error("Selecione uma filial")
      return
    }
    if (!fornecedorId) {
      toast.error("Selecione um fornecedor")
      return
    }
    if (itensPedido.length === 0) {
      toast.error("Adicione pelo menos um item ao pedido")
      return
    }
    if (!numeroPedido) {
      toast.error("Aguarde carregar o número do pedido")
      return
    }

    setSaving(true)
    try {
      // Preparar dados do pedido
      const dadosPedido = {
        empresa_id: empresaId,
        filial_id: filialId,
        fornecedor_id: Number(fornecedorId),
        numero_pedido: numeroPedido,
        data_pedido: new Date().toISOString().split("T")[0],
        observacoes: observacoes || null,
        valor_total: totalPedido,
        situacao: "EM_ANALISE",
      }
      
      // Criar pedido usando numeroPedido já carregado
      const { data: pedido, error: errPedido } = await supabase
        .from("pedidos_compra")
        .insert(dadosPedido)
        .select("id, numero_pedido")
        .single()

      if (errPedido) throw errPedido

      // Inserir itens
      const itens = itensPedido.map((item, idx) => ({
        pedido_compra_id: pedido.id,
        produto_codigo: item.codigo,
        produto_descricao: item.descricao,
        produto_referencia: item.referencia || "",
        quantidade: item.quantidade,
        quantidade_bonificada: item.qtde_bonificacao || 0,
        preco_unitario: item.preco_unitario,
        desconto_percentual: item.desconto || 0,
        valor_total: item.total,
        estoque_atual: item.estoque_atual || 0,
        ordem: idx + 1,
      }))

      const { error: errItens } = await supabase
        .from("pedidos_compra_itens")
        .insert(itens)

      if (errItens) throw errItens

      // Salvar dados do pedido para o dialog de sucesso
      setPedidoSalvo({ id: pedido.id, numero_pedido: pedido.numero_pedido })
      setShowSucessoDialog(true)

      if (enviarWhats && fornecedorFone) {
        enviarPedidoWhatsApp(pedido.numero_pedido)
      }
    } catch (err: any) {
      toast.error("Erro ao salvar pedido: " + err.message)
    } finally {
      setSaving(false)
    }
  }
  
  // Enviar pedido por WhatsApp
  const enviarPedidoWhatsApp = (numPedido?: number) => {
    if (!fornecedorFone) {
      toast.error("Fornecedor não tem telefone cadastrado")
      return
    }
    
    const mensagem = `*Pedido de Compra #${numPedido || pedidoSalvo?.numero_pedido}*\n\n` +
      itensPedido.map(i => `${i.quantidade}x ${i.descricao} - ${i.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`).join("\n") +
      `\n\n*Total: ${totalPedido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}*`
    
    const url = `https://wa.me/55${fornecedorFone.replace(/\D/g, "")}?text=${encodeURIComponent(mensagem)}`
    window.open(url, "_blank")
  }
  
  // Novo pedido (F5)
  const novoPedido = async () => {
    setShowSucessoDialog(false)
    setItensPedido([])
    setFornecedorId("")
    setObservacoes("")
    setPedidoSalvo(null)
    
    // Carregar próximo número
    const { data } = await supabase
      .from("pedidos_compra")
      .select("numero_pedido")
      .order("numero_pedido", { ascending: false })
      .limit(1)
    
    setNumeroPedido((data?.[0]?.numero_pedido || 0) + 1)
  }

  return (
    <div className="flex flex-col h-[calc(100vh-180px)] overflow-hidden">
      {/* Cabecalho compacto */}
      <div className="shrink-0 space-y-2 px-1 pb-2">
        {/* Linha 1: Pedido + Data + Filial + Fornecedor + Fone */}
        <div className="grid gap-2 grid-cols-12 items-end">
          <div className="col-span-1">
            <Label className="text-[11px] text-slate-500">Pedido</Label>
            <Input value={numeroPedido || ""} disabled className="h-7 text-xs" />
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">Data Pedido</Label>
            <Input type="date" defaultValue={new Date().toISOString().split("T")[0]} className="h-7 text-xs" />
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">Filial *</Label>
            <select
              className="flex h-7 w-full rounded-md border border-slate-400 bg-white px-2 py-1 text-xs"
              value={filialId}
              onChange={(e) => setFilialId(e.target.value)}
            >
              <option value="">Selecione a filial</option>
              {filiais.map((f) => (
                <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
              ))}
            </select>
          </div>
          <div className="col-span-5">
            <Label className="text-[11px] text-slate-500">Fornecedor</Label>
            <select
              className="flex h-7 w-full rounded-md border border-slate-400 bg-white px-2 py-1 text-xs"
              value={fornecedorId}
              onChange={(e) => setFornecedorId(e.target.value)}
            >
              <option value="">Selecione o fornecedor</option>
              {fornecedores.map((f) => (
                <option key={f.id} value={f.id}>{f.razao_social}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">Fone</Label>
            <Input value={fornecedorFone} disabled className="h-7 text-xs" />
          </div>
        </div>

        {/* Linha 2: Cond.Pagto + Obs + Busca + SubGrupo + Grupo + Ordem + Botões */}
        <div className="grid gap-2 grid-cols-12 items-end">
          <div className="col-span-1">
            <Label className="text-[11px] text-slate-500">Cond.Pagto</Label>
            <select
              className="flex h-7 w-full rounded-md border border-slate-400 bg-white px-2 py-1 text-xs"
              value={condPagto}
              onChange={(e) => setCondPagto(e.target.value)}
            >
              <option value="">Selecione</option>
              <option value="avista">A Vista</option>
              <option value="30">30 dias</option>
              <option value="30_60">30/60 dias</option>
            </select>
          </div>
          <div className="col-span-1">
            <Label className="text-[11px] text-slate-500">Observacoes</Label>
            <Input value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="h-7 text-xs" />
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">Busca Produto</Label>
            <div className="flex gap-1">
              <Input 
                value={buscaProduto} 
                onChange={(e) => setBuscaProduto(e.target.value)} 
                placeholder="Codigo, barras ou nome..."
                className="h-7 text-xs"
                onKeyDown={(e) => e.key === "Enter" && buscarProdutoIndividual()}
              />
            </div>
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">SubGrupo</Label>
            <select
              className="flex h-7 w-full rounded-md border border-slate-400 bg-white px-2 py-1 text-xs"
              value={subgrupoId}
              onChange={(e) => setSubgrupoId(e.target.value)}
            >
              <option value="">Todos</option>
              {subgruposFiltrados.map((s) => (
                <option key={s.id} value={String(s.id)}>{s.descricao}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">Grupo</Label>
            <select
              className="flex h-7 w-full rounded-md border border-slate-400 bg-white px-2 py-1 text-xs"
              value={grupoId}
              onChange={(e) => { setGrupoId(e.target.value); setSubgrupoId("") }}
            >
              <option value="">Todos</option>
              {grupos.map((g) => (
                <option key={g.id} value={String(g.id)}>{g.descricao}</option>
              ))}
            </select>
          </div>
          <div className="col-span-2">
            <Label className="text-[11px] text-slate-500">Ordem</Label>
            <div className="flex items-center gap-2 h-7">
              {[
                { v: "codigo", l: "Barras" },
                { v: "referencia", l: "Ref" },
                { v: "descricao", l: "Desc" }
              ].map(o => (
                <label key={o.v} className="flex items-center gap-1">
                  <input type="radio" name="ordem" value={o.v} checked={ordem === o.v} onChange={() => setOrdem(o.v)} className="w-3 h-3" />
                  <span className="text-[10px]">{o.l}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="col-span-2 flex gap-1">
            <Button size="sm" className="h-7 flex-1 text-[10px] gap-1" onClick={buscarProdutoIndividual}>
              <Search className="h-3 w-3" />
              Filtrar
            </Button>
            <Button size="sm" variant="outline" className="h-7 flex-1 text-[10px] gap-1" onClick={limparFiltros}>
              <ArrowUpDown className="h-3 w-3" />
              Limpar
            </Button>
          </div>
        </div>
      </div>

      {/* Area principal - Cards lado a lado */}
      <div className="flex-1 min-h-0 flex gap-2">
        {/* Card Produtos Disponiveis */}
        <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="py-2 px-3 border-b shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-semibold flex items-center gap-2">
                <Package className="h-4 w-4 text-blue-600" />
                Produtos Disponiveis ({produtos.length})
              </CardTitle>
              <div className="flex gap-1 text-[10px] text-slate-500">
                <span className="px-1.5 py-0.5 bg-slate-100 rounded">F1=Entradas</span>
                <span className="px-1.5 py-0.5 bg-slate-100 rounded">F2=Vendas</span>
                <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded">F3=Comprar</span>
                <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded">F4=Estoques</span>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-0 min-h-0 overflow-hidden">
            {/* Tarja de selecao fixa */}
            {produtos.length > 0 && produtos[produtoSelecionadoIndex] && (
              <div className="sticky top-0 z-20 bg-blue-600 text-white px-3 py-1.5 text-xs flex items-center justify-between">
                <span className="font-medium">{produtos[produtoSelecionadoIndex].descricao}</span>
                <span>Est: {produtos[produtoSelecionadoIndex].estoque_atual} | Custo: {Number(produtos[produtoSelecionadoIndex].preco_custo).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              </div>
            )}
            <div ref={listaProdutosRef} className="overflow-auto h-full">
              <table className="w-full">
                <thead className="bg-slate-50 sticky top-0 z-10">
                  <tr>
                    <th className="px-2 py-1 text-left text-[10px] font-medium text-slate-600">Cod.Barras</th>
                    <th className="px-2 py-1 text-left text-[10px] font-medium text-slate-600">Ref</th>
                    <th className="px-2 py-1 text-left text-[10px] font-medium text-slate-600">Descricao</th>
                    <th className="px-2 py-1 text-right text-[10px] font-medium text-slate-600">Estq</th>
                    <th className="px-2 py-1 text-right text-[10px] font-medium text-slate-600">Pedido</th>
                    <th className="px-2 py-1 text-right text-[10px] font-medium text-slate-600">Custo</th>
                    <th className="px-2 py-1 text-center text-[10px] font-medium text-slate-600">Un</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center">
                        <Loader2 className="h-4 w-4 animate-spin mx-auto text-slate-400" />
                      </td>
                    </tr>
                  ) : produtos.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-[10px] text-slate-400">
                        {!subgrupoId && !grupoId
                          ? "Selecione um SubGrupo ou Grupo para listar produtos"
                          : "Nenhum produto encontrado"}
                      </td>
                    </tr>
                  ) : (
                    produtos.map((p, idx) => {
                      const jaAdicionado = itensPedido.some(i => i.produto_id === p.id)
                      const isSelecionado = idx === produtoSelecionadoIndex
                      return (
                        <tr
                          key={p.id}
                          ref={el => { itemRefs.current[idx] = el }}
                          className={`cursor-pointer text-[10px] transition-colors ${
                            isSelecionado ? "bg-blue-100" : jaAdicionado ? "bg-green-50" : "hover:bg-slate-50"
                          } ${p.em_oferta ? "border-l-2 border-l-orange-500" : ""}`}
                          onClick={() => {
                            setProdutoSelecionadoIndex(idx)
                            abrirF3(p)
                          }}
                        >
                          <td className="px-2 py-0.5 text-slate-600">{p.codigo_barras || "-"}</td>
                          <td className="px-2 py-0.5 text-slate-600">{p.codigo}</td>
                          <td className="px-2 py-0.5 text-slate-900 font-bold">
                            {p.descricao}
                            {p.em_oferta && <span className="ml-1 text-[8px] bg-orange-500 text-white px-1 rounded">OFERTA</span>}
                          </td>
                          <td className="px-2 py-0.5 text-right text-slate-600">{Number(p.estoque_atual || 0).toFixed(0)}</td>
                          <td className="px-2 py-0.5 text-right text-amber-600 font-medium">{p.qtd_pedido_pendente || "-"}</td>
                          <td className="px-2 py-0.5 text-right text-slate-600">
                            {Number(p.preco_custo || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </td>
                          <td className="px-2 py-0.5 text-center text-slate-600">{p.unidade || "UN"}</td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Card Itens do Pedido */}
        <Card className="w-[350px] flex flex-col min-h-0 overflow-hidden">
          <CardHeader className="py-2 px-3 border-b shrink-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-xs font-semibold flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-green-600" />
                Itens do Pedido ({itensPedido.length})
              </CardTitle>
              <span className="text-sm font-bold text-green-700">
                {totalPedido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex-1 p-0 min-h-0 overflow-auto">
            {itensPedido.length === 0 ? (
              <div className="flex items-center justify-center h-full text-[10px] text-slate-400">
                Nenhum item adicionado
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {itensPedido.map((item, index) => (
                  <div key={item.produto_id} className="px-2 py-1.5 hover:bg-slate-50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-medium text-slate-900 truncate">{item.descricao}</p>
                        <p className="text-[9px] text-slate-500">{item.codigo_barras || item.codigo}</p>
                      </div>
                      <button onClick={() => removerItem(index)} className="text-red-500 hover:text-red-700 shrink-0">
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <Input
                        type="number"
                        min={1}
                        className="h-5 text-[10px] text-right w-20"
                        value={item.quantidade}
                        onChange={(e) => atualizarQtd(index, Number(e.target.value) || 1)}
                      />
                      <span className="text-[9px] text-slate-500">{item.unidade}</span>
                      <span className="text-[9px] text-slate-500">x</span>
                      <Input
                        type="number"
                        step="0.01"
                        className="h-5 text-[10px] text-right w-16"
                        value={item.preco_unitario}
                        onChange={(e) => atualizarPreco(index, Number(e.target.value) || 0)}
                      />
                      <span className="text-[10px] font-medium text-slate-900 ml-auto">
                        {item.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
          {/* Botoes de Acao */}
          <div className="shrink-0 p-2 border-t bg-slate-50 flex gap-1">
            <Button 
              size="sm" 
              variant="outline"
              className="text-[10px] h-7" 
              onClick={() => window.print()}
            >
              <Printer className="h-3 w-3 mr-1" />
              Imprimir
            </Button>
            <Button 
              size="sm" 
              className="flex-1 text-[10px] h-7" 
              onClick={() => salvarPedido(false)}
              disabled={saving}
            >
              {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <ShoppingCart className="h-3 w-3 mr-1" />}
              Salvar
            </Button>
            <Button 
              size="sm" 
              variant="secondary" 
              className="flex-1 text-[10px] h-7"
              onClick={() => salvarPedido(true)}
              disabled={saving || !fornecedorFone}
            >
              <MessageCircle className="h-3 w-3 mr-1" />
              WhatsApp
            </Button>
          </div>
        </Card>
      </div>

      {/* Dialog F1 - Historico Entradas/Vendas */}
      <Dialog open={showF1Dialog} onOpenChange={setShowF1Dialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600" />
              Historico - {produtoF3?.descricao}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-2">Ultimas 3 Entradas</h4>
              {historicoEntradas.length === 0 ? (
                <p className="text-xs text-slate-400">Nenhuma entrada encontrada</p>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="px-2 py-1 text-left">Data</th>
                      <th className="px-2 py-1 text-right">Qtd</th>
                      <th className="px-2 py-1 text-right">Custo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {historicoEntradas.map((e, i) => (
                      <tr key={i}>
                        <td className="px-2 py-1">{e.data.split("T")[0].split("-").reverse().join("/")}</td>
                        <td className="px-2 py-1 text-right">{e.quantidade}</td>
                        <td className="px-2 py-1 text-right">{Number(e.preco_custo).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="flex justify-between items-center p-2 bg-blue-50 rounded">
              <span className="text-xs font-medium">Saldo Atual:</span>
              <span className="text-sm font-bold text-blue-700">{saldoAtual}</span>
            </div>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setShowF1Dialog(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog F2 - Vendas Diarias */}
      <Dialog open={showF2Dialog} onOpenChange={setShowF2Dialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <Info className="h-4 w-4 text-green-600" />
              Vendas Diarias - {produtoF3?.descricao}
            </DialogTitle>
          </DialogHeader>
          <div className="max-h-[300px] overflow-auto">
            {historicoVendas.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">Nenhuma venda encontrada apos ultima entrada</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-slate-50 sticky top-0">
                  <tr>
                    <th className="px-2 py-1 text-left">Data</th>
                    <th className="px-2 py-1 text-right">Qtd</th>
                    <th className="px-2 py-1 text-right">Vlr Venda</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {historicoVendas.map((v, i) => (
                    <tr key={i}>
                      <td className="px-2 py-1">{v.data.split("-").reverse().join("/")}</td>
                      <td className="px-2 py-1 text-right">{v.quantidade}</td>
                      <td className="px-2 py-1 text-right">{Number(v.preco_venda).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setShowF2Dialog(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog F4 - Estoque por Filial */}
      <Dialog open={showF4Dialog} onOpenChange={setShowF4Dialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">Estoque por Filial</DialogTitle>
          </DialogHeader>
          <div className="p-3 bg-slate-50 rounded-lg mb-3">
            <p className="text-sm font-semibold text-slate-900">{produtoF3?.descricao}</p>
            <p className="text-xs text-slate-500">Codigo: {produtoF3?.codigo} | Barras: {produtoF3?.codigo_barras}</p>
          </div>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-100">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Filial</th>
                  <th className="px-3 py-2 text-right font-medium">Estoque</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {estoqueFiliais.map((ef, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3 py-2">{ef.filial}</td>
                    <td className="px-3 py-2 text-right font-medium">{Number(ef.quantidade).toLocaleString("pt-BR", { minimumFractionDigits: 3 })}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-blue-50">
                <tr>
                  <td className="px-3 py-2 font-semibold">Total Geral</td>
                  <td className="px-3 py-2 text-right font-bold text-blue-700">
                    {estoqueFiliais.reduce((acc, ef) => acc + ef.quantidade, 0).toLocaleString("pt-BR", { minimumFractionDigits: 3 })}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <DialogFooter>
            <Button size="sm" variant="outline" onClick={() => setShowF4Dialog(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog F3 - Confirmar Compra */}
      <Dialog open={showF3Dialog} onOpenChange={setShowF3Dialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-green-600" />
              Adicionar ao Pedido
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="p-2 bg-slate-50 rounded">
              <p className="text-xs font-medium text-slate-900">{produtoF3?.descricao}</p>
              <p className="text-[10px] text-slate-500">{produtoF3?.codigo_barras || produtoF3?.codigo}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Quantidade</Label>
                <Input
                  type="number"
                  min={1}
                  value={qtdCompra}
                  onChange={(e) => setQtdCompra(Number(e.target.value) || 1)}
                  className="h-8"
                  autoFocus
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      e.stopPropagation()
                      confirmarCompra()
                    }
                  }}
                />
              </div>
              <div>
                <Label className="text-xs">Desconto %</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={descontoCompra}
                  onChange={(e) => setDescontoCompra(Number(e.target.value) || 0)}
                  className="h-8"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      confirmarCompra()
                    }
                  }}
                />
              </div>
            </div>
            <div className="flex justify-between items-center p-2 bg-green-50 rounded">
              <div>
                <p className="text-[10px] text-slate-500">Preco Original: {Number(produtoF3?.preco_custo || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
                <p className="text-xs font-medium">Preco Final: {((produtoF3?.preco_custo || 0) * (1 - descontoCompra / 100)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-500">Total:</p>
                <p className="text-lg font-bold text-green-700">
                  {(qtdCompra * (produtoF3?.preco_custo || 0) * (1 - descontoCompra / 100)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </p>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button size="sm" variant="outline" onClick={() => setShowF3Dialog(false)}>Cancelar</Button>
            <Button size="sm" onClick={confirmarCompra}>Confirmar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Sucesso - Pedido Salvo */}
      <Dialog open={showSucessoDialog} onOpenChange={setShowSucessoDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle className="h-6 w-6" />
              Pedido Salvo com Sucesso!
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4 text-center">
            <p className="text-lg font-semibold">Pedido #{pedidoSalvo?.numero_pedido}</p>
            <p className="text-sm text-muted-foreground mt-2">
              Total: {totalPedido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </p>
            <p className="text-xs text-amber-600 mt-2">
              Aguardando aprovação da diretoria
            </p>
          </div>
          
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => enviarPedidoWhatsApp()} className="w-full sm:w-auto">
              <MessageCircle className="h-4 w-4 mr-2" />
              Enviar WhatsApp
            </Button>
            <Button variant="outline" onClick={() => handlePrint()} className="w-full sm:w-auto">
              <Printer className="h-4 w-4 mr-2" />
              Imprimir
            </Button>
            <Button onClick={novoPedido} className="w-full sm:w-auto">
              <Plus className="h-4 w-4 mr-2" />
              Novo Pedido (F5)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Componente de Impressão (invisível) */}
      <div className="hidden">
        <PedidoCompraPrint
          ref={printRef}
          numeroPedido={pedidoSalvo?.numero_pedido || numeroPedido || 0}
          dataPedido={new Date().toISOString().split("T")[0]}
          fornecedor={fornecedores.find(f => f.id === fornecedorId)?.razao_social || ""}
          condicaoPagamento={condicaoPagamento}
          itens={itensPedido.map(i => ({
            codigo: i.codigo,
            descricao: i.descricao,
            quantidade: i.quantidade,
            preco_unitario: i.preco_unitario,
            total: i.total,
          }))}
          total={totalPedido}
          observacoes={observacoes}
          empresa={empresaNome || "Empresa"}
        />
      </div>
    </div>
  )
}
