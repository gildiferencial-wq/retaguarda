"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { 
  Package, FileText, Search, ArrowLeft, Info, Printer, Download, 
  Filter, Calendar, Building2, Boxes, BarChart3, X, Check, Plus,
  AlertTriangle, Trash2, RefreshCw, ClipboardList
} from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { toast } from "sonner"
import Link from "next/link"

interface Produto {
  id: string
  codigo: string
  descricao: string
  codigo_barras?: string
  estoque_atual?: number
  preco_custo?: number
  preco_venda?: number
}

interface ItemFiltro {
  id: string | number
  codigo: string
  descricao?: string
  nome?: string
}

interface Movimentacao {
  id: string
  produto_id: string
  produto_codigo: string
  produto_descricao: string
  data: string
  hora: string
  tipo: string
  quantidade: number
  saldo_anterior: number
  saldo_posterior: number
  origem: string
  numero_documento: string
  observacao?: string
  numero_pdv?: string
  valor_custo?: number
  valor_venda?: number
}

const TIPOS_RELATORIO = [
  { value: "por_produtos", label: "Por Produto", desc: "Código, Nome, Estoque, Custo, Venda" },
  { value: "entrada_saida_saldo", label: "Entrada/Saída/Saldo", desc: "Saldo inicial + entradas - saídas" },
  { value: "estoque_valorizado", label: "Estoque Valorizado", desc: "Margem %, custo e venda total" },
  { value: "inventario", label: "Listagem Inventário", desc: "Formulário para contagem" },
]

export default function PosicaoEstoquesPage() {
  const searchParams = useSearchParams()
  const returnModule = searchParams.get("returnModule")
  const returnSubmenu = searchParams.get("returnSubmenu")
  const returnUrl = returnModule ? `/?module=${returnModule}${returnSubmenu ? `&submenu=${returnSubmenu}` : ""}` : "/"
  
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [subgrupos, setSubgrupos] = useState<ItemFiltro[]>([])
  const [filiais, setFiliais] = useState<ItemFiltro[]>([])
  const [loading, setLoading] = useState(true)
  const [tipoRelatorio, setTipoRelatorio] = useState("por_produtos")
  
  // Filtros principais
  const [dataInicio, setDataInicio] = useState(new Date().toISOString().split("T")[0])
  const [dataFim, setDataFim] = useState(new Date().toISOString().split("T")[0])
  const [subgrupoSelecionado, setSubgrupoSelecionado] = useState<string>("")
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [filtroEstoque, setFiltroEstoque] = useState<string>("todos") // todos, positivo, zero, negativo
  
  // Busca e seleção de produtos (MÚLTIPLOS)
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosBusca, setProdutosBusca] = useState<Produto[]>([])
  const [produtosSelecionados, setProdutosSelecionados] = useState<Produto[]>([])
  
  // Movimentações do produto
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [loadingMov, setLoadingMov] = useState(false)
  const [modoVisualizacao, setModoVisualizacao] = useState<"sintetica" | "analitica" | "auditoria">("sintetica")
  
  // Checkbox "Listar todos"
  const [listarTodos, setListarTodos] = useState(false)
  const [todosProdutos, setTodosProdutos] = useState<Produto[]>([])
  const [loadingTodos, setLoadingTodos] = useState(false)
  
  // Produtos gerados para exibição no card direito
  const [produtosGerados, setProdutosGerados] = useState<any[]>([])
  const [loadingGerados, setLoadingGerados] = useState(false)
  
  // Opções
  const [opcoesAberto, setOpcoesAberto] = useState(false)
  const [ordenacao, setOrdenacao] = useState("codigo")
  const [formatoSaida, setFormatoSaida] = useState("tela")
  
  // Estados para modal de zerar estoque para inventário
  const [modalInventarioAberto, setModalInventarioAberto] = useState(false)
  const [zerarLoading, setZerarLoading] = useState(false)
  const [nomeConferencia, setNomeConferencia] = useState("")
  const [filialZerar, setFilialZerar] = useState<string>("todas")
  const [confirmarZerar, setConfirmarZerar] = useState(false)

  useEffect(() => {
    async function carregarDados() {
      const supabase = createClient()

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        window.location.href = "/auth/login"
        return
      }

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .single()

      if (!companyUser) {
        window.location.href = "/auth/login"
        return
      }

      setEmpresaId(companyUser.empresa_id)

      // Buscar subgrupos através das seções da empresa (subgrupos.secao_id -> secoes.empresa_id)
      const { data: secoesData } = await supabase
        .from("secoes")
        .select("id")
        .eq("empresa_id", companyUser.empresa_id)
      
      const secaoIds = secoesData?.map(s => s.id) || []
      
      const [subgruposRes, filiaisRes] = await Promise.all([
        secaoIds.length > 0 
          ? supabase.from("subgrupos").select("id, codigo, descricao").in("secao_id", secaoIds).order("descricao")
          : Promise.resolve({ data: [] }),
        supabase.from("filiais").select("id, codigo, nome").eq("empresa_id", companyUser.empresa_id).eq("ativa", true).order("codigo"),
      ])

      if (subgruposRes.data) setSubgrupos(subgruposRes.data)
      if (filiaisRes.data) setFiliais(filiaisRes.data)

      setLoading(false)
    }

    carregarDados()
  }, [])

  // Buscar produto na digitação
  useEffect(() => {
    if (!buscaProduto || buscaProduto.length < 2 || !empresaId) {
      setProdutosBusca([])
      return
    }
    const timeout = setTimeout(async () => {
      const supabase = createClient()
      const termo = buscaProduto.trim()
      
      let query = supabase
        .from("produtos")
        .select("id, codigo, descricao, codigo_barras, estoque_atual")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`codigo_barras.ilike.%${termo}%,descricao.ilike.%${termo}%,codigo.ilike.%${termo}%`)
        .order("descricao")
        .limit(20)
      
      // Se tem subgrupo selecionado, filtrar por ele
      if (subgrupoSelecionado) {
        query = query.eq("subgrupo_id", Number(subgrupoSelecionado))
      }
      
      const { data } = await query
      if (data) setProdutosBusca(data as Produto[])
    }, 300)
    return () => clearTimeout(timeout)
  }, [buscaProduto, empresaId, subgrupoSelecionado])

  // Carregar todos os produtos quando "Listar todos" estiver marcado
  useEffect(() => {
    if (!listarTodos || !empresaId) {
      setTodosProdutos([])
      return
    }
    
    async function carregarTodosProdutos() {
      setLoadingTodos(true)
      const supabase = createClient()
      
      // Para Estoque Valorizado, carregar TODOS os produtos usando paginação
      if (tipoRelatorio === "estoque_valorizado") {
        let todosDados: any[] = []
        let currentOffset = 0
        const pageSize = 1000
        const maxPages = 20 // Limite de segurança (máximo 20.000 produtos)
        let pagesLoaded = 0
        
        while (pagesLoaded < maxPages) {
          let query = supabase
            .from("produtos")
            .select("id, codigo, descricao, codigo_barras, estoque_atual, preco_custo, preco_venda")
            .eq("empresa_id", empresaId)
            .eq("ativo", true)
            .order("descricao")
            .range(currentOffset, currentOffset + pageSize - 1)
          
          if (subgrupoSelecionado) {
            query = query.eq("subgrupo_id", Number(subgrupoSelecionado))
          }
          if (filtroEstoque === "positivo") {
            query = query.gt("estoque_atual", 0)
          } else if (filtroEstoque === "zero") {
            query = query.eq("estoque_atual", 0)
          } else if (filtroEstoque === "negativo") {
            query = query.lt("estoque_atual", 0)
          }
          
          const { data, error } = await query
          if (error || !data || data.length === 0) {
            break
          }
          todosDados = [...todosDados, ...data]
          currentOffset += pageSize
          pagesLoaded++
          if (data.length < pageSize) {
            break
          }
        }
        
        setTodosProdutos(todosDados)
        setLoadingTodos(false)
        return
      }
      
      // Para outros tipos de relatório, limitar a 500
      let query = supabase
        .from("produtos")
        .select("id, codigo, descricao, codigo_barras, estoque_atual, preco_custo, preco_venda")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("descricao")
        .limit(500)
      
      // Se tem subgrupo selecionado, filtrar
      if (subgrupoSelecionado) {
        query = query.eq("subgrupo_id", Number(subgrupoSelecionado))
      }
      
      // Filtrar por estoque
      if (filtroEstoque === "positivo") {
        query = query.gt("estoque_atual", 0)
      } else if (filtroEstoque === "zero") {
        query = query.eq("estoque_atual", 0)
      } else if (filtroEstoque === "negativo") {
        query = query.lt("estoque_atual", 0)
      }
      
      const { data } = await query
      
      if (data) {
        setTodosProdutos(data)
      } else {
        setTodosProdutos([])
      }
      setLoadingTodos(false)
    }
    
    carregarTodosProdutos()
  }, [listarTodos, empresaId, subgrupoSelecionado, filtroEstoque, tipoRelatorio])
  
  // Carregar movimentações quando selecionar produtos ou usar "Listar todos"
  useEffect(() => {
    // Determinar quais produtos usar: todosProdutos se listarTodos, senão produtosSelecionados
    const produtosParaMovimentacao = listarTodos ? todosProdutos : produtosSelecionados
    
    if (produtosParaMovimentacao.length === 0 || !empresaId) {
      setMovimentacoes([])
      return
    }
    
    async function carregarMovimentacoes() {
      setLoadingMov(true)
      const supabase = createClient()
      
      const produtoIds = produtosParaMovimentacao.map(p => p.id)
      
      // Buscar movimentações em lotes para evitar limite
      const batchSize = 50
      let todasMovimentacoes: any[] = []
      
      for (let i = 0; i < produtoIds.length; i += batchSize) {
        const batchIds = produtoIds.slice(i, i + batchSize)
        
        let query = supabase
          .from("estoque_historico")
          .select("*, produtos:produto_id(codigo, descricao)")
          .in("produto_id", batchIds)
          .eq("empresa_id", empresaId)
          .gte("created_at", dataInicio + "T00:00:00")
          .lte("created_at", dataFim + "T23:59:59")
          .order("created_at", { ascending: false })
          .limit(500)
        
        if (filialSelecionada) {
          query = query.eq("filial_id", filialSelecionada)
        }
        
        const { data } = await query
        if (data) todasMovimentacoes = [...todasMovimentacoes, ...data]
      }
      
      setMovimentacoes(todasMovimentacoes.map(m => ({
        id: m.id,
        produto_id: m.produto_id,
        produto_codigo: m.produtos?.codigo || "-",
        produto_descricao: m.produtos?.descricao || "-",
        data: m.created_at,
        hora: new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        tipo: m.tipo,
        quantidade: m.quantidade,
        saldo_anterior: m.saldo_anterior,
        saldo_posterior: m.saldo_posterior,
        origem: m.origem,
        numero_documento: m.numero_documento || "-",
        observacao: m.observacao,
        numero_pdv: m.numero_pdv || "-",
        valor_custo: m.valor_custo || 0,
        valor_venda: m.valor_venda || 0,
      })))
      setLoadingMov(false)
    }
    
    carregarMovimentacoes()
  }, [produtosSelecionados, todosProdutos, listarTodos, dataInicio, dataFim, filialSelecionada, empresaId])

  // Adicionar produto à lista de selecionados
  const adicionarProduto = (produto: Produto) => {
    // Verificar se já está na lista
    if (!produtosSelecionados.find(p => p.id === produto.id)) {
      setProdutosSelecionados([...produtosSelecionados, produto])
    }
    setBuscaProduto("")
    setProdutosBusca([])
  }
  
  // Remover produto da lista
  const removerProduto = (produtoId: string) => {
    setProdutosSelecionados(produtosSelecionados.filter(p => p.id !== produtoId))
  }

  const limparFiltros = () => {
    setSubgrupoSelecionado("")
    setFilialSelecionada("")
    setFiltroEstoque("todos")
    setProdutosSelecionados([])
    setBuscaProduto("")
    setMovimentacoes([])
    setListarTodos(false)
    setTodosProdutos([])
    setProdutosGerados([])
    const hoje = new Date().toISOString().split("T")[0]
    setDataInicio(hoje)
    setDataFim(hoje)
  }

  // Executar zeramento de estoque para inventário
  async function executarZeramento() {
    if (!confirmarZerar) {
      toast.error("Você deve marcar a caixa de confirmação")
      return
    }

    if (!nomeConferencia.trim()) {
      toast.error("Informe o nome da conferência")
      return
    }

    setZerarLoading(true)
    console.log("[v0] Iniciando zeramento de estoque:", { empresaId, filialZerar, nomeConferencia })
    
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      
      console.log("[v0] Enviando requisição para API...")
      const response = await fetch("/api/estoque/zerar-inventario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaId,
          filial_id: filialZerar === "todas" ? null : filialZerar,
          nome_conferencia: nomeConferencia,
          operador_nome: user?.email || "Sistema"
        })
      })

      const result = await response.json()
      console.log("[v0] Resposta da API:", response.status, result)

      if (!response.ok) {
        throw new Error(result.error || "Erro ao zerar estoque")
      }

      toast.success(result.message || "Estoque zerado com sucesso!")
      setModalInventarioAberto(false)
      setNomeConferencia("")
      setConfirmarZerar(false)
      setFilialZerar("todas")
    } catch (error: any) {
      console.error("[v0] Erro ao zerar estoque:", error)
      toast.error(error.message || "Erro ao executar zeramento")
    } finally {
      setZerarLoading(false)
    }
  }

  // Gerar dados para exibir no card "Movimentação do Período"
  const gerarDadosCard = async () => {
    let produtos: Produto[] = []
    
    // Se "Listar todos" está marcado, usar os produtos carregados
    if (listarTodos && todosProdutos.length > 0) {
      produtos = todosProdutos
    } else if (produtosSelecionados.length > 0) {
      produtos = produtosSelecionados
    } else if (tipoRelatorio === "por_produtos" || tipoRelatorio === "estoque_valorizado") {
      // Para esses tipos, carregar TODOS os produtos automaticamente se nenhum selecionado
      setLoadingGerados(true)
      const supabase = createClient()
      
      // Se filial selecionada, buscar estoque por filial
      if (filialSelecionada) {
        // Buscar estoque da filial específica - paginado para pegar todos
        let todosEstoqueFilial: any[] = []
        let from = 0
        const pageSize = 1000
        let hasMore = true
        
        while (hasMore) {
          const { data: estoqueFilial } = await supabase
            .from("estoque_filiais")
            .select(`
              produto_id,
              quantidade,
              produtos:produto_id(id, codigo, descricao, codigo_barras, preco_custo, preco_venda, margem_lucro, subgrupo_id)
            `)
            .eq("empresa_id", empresaId)
            .eq("filial_id", filialSelecionada)
            .range(from, from + pageSize - 1)
          
          if (estoqueFilial && estoqueFilial.length > 0) {
            todosEstoqueFilial = [...todosEstoqueFilial, ...estoqueFilial]
            from += pageSize
            hasMore = estoqueFilial.length === pageSize
          } else {
            hasMore = false
          }
        }
        
        if (todosEstoqueFilial.length > 0) {
          // Mapear para formato esperado
          const produtosFilial = todosEstoqueFilial
            .filter((ef: any) => ef.produtos)
            .map((ef: any) => ({
              ...ef.produtos,
              estoque_atual: ef.quantidade || 0,
              subgrupos: null
            }))
            .sort((a: any, b: any) => (a.descricao || "").localeCompare(b.descricao || ""))
          
          setProdutosGerados(produtosFilial)
        } else {
          setProdutosGerados([])
        }
      } else {
        // Todas as filiais - buscar TODOS os produtos paginado
        let todosProdutos: any[] = []
        let from = 0
        const pageSize = 1000
        let hasMore = true
        
        while (hasMore) {
          const { data } = await supabase
            .from("produtos")
            .select(`id, codigo, descricao, codigo_barras, estoque_atual, estoque_minimo, preco_custo, preco_venda, margem_lucro, subgrupo_id, subgrupos:subgrupo_id(descricao)`)
            .eq("empresa_id", empresaId)
            .eq("ativo", true)
            .order("descricao")
            .range(from, from + pageSize - 1)
          
          if (data && data.length > 0) {
            todosProdutos = [...todosProdutos, ...data]
            from += pageSize
            hasMore = data.length === pageSize
          } else {
            hasMore = false
          }
        }
        
        if (todosProdutos.length > 0) {
          setProdutosGerados(todosProdutos)
        }
      }
      setLoadingGerados(false)
      return
    } else {
      alert("Selecione pelo menos um produto ou marque 'Listar todos'.")
      return
    }
    
    setLoadingGerados(true)
    const supabase = createClient()
    
    // Buscar dados completos dos produtos
    const batchSize = 100
    let produtosCompletos: any[] = []
    
    // Se filial selecionada, buscar estoque por filial
    if (filialSelecionada) {
      const ids = produtos.map(p => p.id)
      const { data: estoqueFilial } = await supabase
        .from("estoque_filiais")
        .select(`
          produto_id,
          quantidade,
          produtos:produto_id(id, codigo, descricao, codigo_barras, preco_custo, preco_venda, margem_lucro, subgrupo_id)
        `)
        .eq("empresa_id", empresaId)
        .eq("filial_id", filialSelecionada)
        .in("produto_id", ids)
      
      if (estoqueFilial) {
        produtosCompletos = estoqueFilial
          .filter((ef: any) => ef.produtos)
          .map((ef: any) => ({
            ...ef.produtos,
            estoque_atual: ef.quantidade || 0,
            subgrupos: null
          }))
      }
    } else {
      // Todas as filiais - buscar estoque_atual do produto
      for (let i = 0; i < produtos.length; i += batchSize) {
        const batch = produtos.slice(i, i + batchSize)
        const ids = batch.map(p => p.id)
        
        const { data } = await supabase
          .from("produtos")
          .select(`id, codigo, descricao, codigo_barras, estoque_atual, estoque_minimo, preco_custo, preco_venda, margem_lucro, subgrupo_id, subgrupos:subgrupo_id(descricao)`)
          .in("id", ids)
          .order("descricao")
        
        if (data) {
          produtosCompletos = [...produtosCompletos, ...data]
        }
      }
    }
    
    // Ordenar alfabeticamente
    produtosCompletos.sort((a, b) => (a.descricao || "").localeCompare(b.descricao || ""))
    
    setProdutosGerados(produtosCompletos)
    setLoadingGerados(false)
  }
  
  // Gerar Relatório para impressão
  const gerarRelatorio = async () => {
    let produtos: Produto[] = []
    
    // Se "Listar todos" está marcado, usar os produtos carregados
    if (listarTodos && todosProdutos.length > 0) {
      produtos = todosProdutos
    } else if (produtosSelecionados.length > 0) {
      // Usar os produtos selecionados manualmente
      produtos = produtosSelecionados
    } else {
      alert("Selecione pelo menos um produto ou marque 'Listar todos'.")
      return
    }
    
    // Gerar HTML do relatório
    const tipoRelatorioLabel = TIPOS_RELATORIO.find(t => t.value === tipoRelatorio)?.label || tipoRelatorio
    const filialLabel = filialSelecionada 
      ? filiais.find(f => String(f.id) === filialSelecionada)?.nome || "Todas"
      : "Todas"
    
    // Usar os dados que já temos nos produtos selecionados ou listar todos
    // Apenas buscar dados adicionais se necessário
    const supabase = createClient()
    let produtosParaRelatorio: any[] = []
    
    // Se já temos estoque_atual nos produtos, usá-los diretamente
    if (produtos.length > 0 && produtos[0].estoque_atual !== undefined) {
      // Buscar dados completos em lote (máximo 100 por vez)
      const batchSize = 100
      for (let i = 0; i < produtos.length; i += batchSize) {
        const batch = produtos.slice(i, i + batchSize)
        const ids = batch.map(p => p.id)
        
        const { data, error } = await supabase
          .from("produtos")
          .select(`id, codigo, descricao, codigo_barras, estoque_atual, estoque_minimo, preco_custo, preco_venda, margem_lucro, subgrupos:subgrupo_id(descricao), grupos:grupo_id(descricao)`)
          .in("id", ids)
        
        if (data) {
          produtosParaRelatorio = [...produtosParaRelatorio, ...data]
        }
      }
    }
    
    // Se não conseguiu carregar, usar os dados básicos que já temos (podem incluir preco_custo e preco_venda)
    if (produtosParaRelatorio.length === 0) {
      produtosParaRelatorio = produtos.map(p => ({
        ...p,
        preco_custo: p.preco_custo || 0,
        preco_venda: p.preco_venda || 0,
        margem_lucro: 0,
        subgrupos: null,
        grupos: null
      }))
    }
    
    let conteudoHTML = ""
    let totais = { quantidade: 0, custo: 0, venda: 0, entradas: 0, saidas: 0 }
    
    // Gerar HTML conforme o tipo de relatório
    if (tipoRelatorio === "entrada_saida_saldo") {
      // Relatório de Entrada/Saída/Saldo - buscar movimentações
      const produtoIds = produtosParaRelatorio.map(p => p.id)
      const { data: movs } = await supabase
        .from("estoque_movimentacoes")
        .select("produto_id, tipo, quantidade")
        .in("produto_id", produtoIds)
        .gte("data_movimentacao", dataInicio + "T00:00:00")
        .lte("data_movimentacao", dataFim + "T23:59:59")
        .eq("empresa_id", empresaId)
      
      // Agrupar movimentações por produto
      const movPorProduto: Record<string, { entradas: number, saidas: number }> = {}
      movs?.forEach(m => {
        if (!movPorProduto[m.produto_id]) {
          movPorProduto[m.produto_id] = { entradas: 0, saidas: 0 }
        }
        if (m.tipo === "ENTRADA") {
          movPorProduto[m.produto_id].entradas += Math.abs(m.quantidade || 0)
        } else if (m.tipo === "SAIDA") {
          movPorProduto[m.produto_id].saidas += Math.abs(m.quantidade || 0)
        }
      })
      
      conteudoHTML = `
        <table>
          <thead>
            <tr>
              <th style="width: 80px">Código</th>
              <th>Descrição</th>
              <th style="width: 90px; text-align: right">Saldo Ant.</th>
              <th style="width: 90px; text-align: right; color: green">Entradas</th>
              <th style="width: 90px; text-align: right; color: red">Saídas</th>
              <th style="width: 90px; text-align: right">Saldo Atual</th>
            </tr>
          </thead>
          <tbody>
            ${produtosParaRelatorio.map(p => {
              const mov = movPorProduto[p.id] || { entradas: 0, saidas: 0 }
              const saldoAtual = p.estoque_atual || 0
              const saldoAnterior = saldoAtual - mov.entradas + mov.saidas
              totais.entradas += mov.entradas
              totais.saidas += mov.saidas
              totais.quantidade += saldoAtual
              return `
                <tr>
                  <td>${p.codigo}</td>
                  <td>${p.descricao}</td>
                  <td style="text-align: right">${saldoAnterior.toLocaleString('pt-BR')}</td>
                  <td style="text-align: right; color: green">${mov.entradas > 0 ? '+' : ''}${mov.entradas.toLocaleString('pt-BR')}</td>
                  <td style="text-align: right; color: red">${mov.saidas > 0 ? '-' : ''}${mov.saidas.toLocaleString('pt-BR')}</td>
                  <td style="text-align: right; font-weight: bold">${saldoAtual.toLocaleString('pt-BR')}</td>
                </tr>
              `
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background-color: #f1f5f9">
              <td colspan="3">TOTAIS (${produtosParaRelatorio.length} produtos)</td>
              <td style="text-align: right; color: green">+${totais.entradas.toLocaleString('pt-BR')}</td>
              <td style="text-align: right; color: red">-${totais.saidas.toLocaleString('pt-BR')}</td>
              <td style="text-align: right">${totais.quantidade.toLocaleString('pt-BR')}</td>
            </tr>
          </tfoot>
        </table>
      `
    } else if (tipoRelatorio === "estoque_valorizado") {
      // Relatório de Estoque Valorizado
      conteudoHTML = `
        <table>
          <thead>
            <tr>
              <th style="width: 70px">Código</th>
              <th>Descrição</th>
              <th style="width: 70px; text-align: right">Qtde</th>
              <th style="width: 90px; text-align: right">Custo Un.</th>
              <th style="width: 90px; text-align: right">Venda Un.</th>
              <th style="width: 100px; text-align: right">Total Custo</th>
              <th style="width: 100px; text-align: right">Total Venda</th>
              <th style="width: 70px; text-align: right">Margem</th>
            </tr>
          </thead>
          <tbody>
            ${produtosParaRelatorio.map(p => {
              const qtde = p.estoque_atual || 0
              const custoUn = p.preco_custo || 0
              const vendaUn = p.preco_venda || 0
              const totalCusto = qtde * custoUn
              const totalVenda = qtde * vendaUn
              const margem = custoUn > 0 ? ((vendaUn - custoUn) / custoUn * 100) : 0
              totais.quantidade += qtde
              totais.custo += totalCusto
              totais.venda += totalVenda
              return `
                <tr>
                  <td>${p.codigo}</td>
                  <td>${p.descricao}</td>
                  <td style="text-align: right">${qtde.toLocaleString('pt-BR')}</td>
                  <td style="text-align: right">${custoUn.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td style="text-align: right">${vendaUn.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td style="text-align: right">${totalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td style="text-align: right">${totalVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td style="text-align: right">${margem.toFixed(1)}%</td>
                </tr>
              `
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background-color: #f1f5f9">
              <td colspan="2">TOTAIS (${produtosParaRelatorio.length} produtos)</td>
              <td style="text-align: right">${totais.quantidade.toLocaleString('pt-BR')}</td>
              <td colspan="2"></td>
              <td style="text-align: right">${totais.custo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
              <td style="text-align: right">${totais.venda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
              <td style="text-align: right">${totais.custo > 0 ? ((totais.venda - totais.custo) / totais.custo * 100).toFixed(1) : 0}%</td>
            </tr>
          </tfoot>
        </table>
      `
    } else if (tipoRelatorio === "inventario") {
      // Listagem para Inventário
      conteudoHTML = `
        <table>
          <thead>
            <tr>
              <th style="width: 80px">Código</th>
              <th>Descrição</th>
              <th style="width: 100px; text-align: right">Est. Sistema</th>
              <th style="width: 100px; text-align: center">Contagem</th>
              <th style="width: 100px; text-align: center">Diferença</th>
            </tr>
          </thead>
          <tbody>
            ${produtosParaRelatorio.map(p => {
              totais.quantidade += p.estoque_atual || 0
              return `
                <tr>
                  <td>${p.codigo}</td>
                  <td>${p.descricao}</td>
                  <td style="text-align: right">${(p.estoque_atual || 0).toLocaleString('pt-BR')}</td>
                  <td style="text-align: center; border-bottom: 1px solid #000">&nbsp;</td>
                  <td style="text-align: center; border-bottom: 1px solid #000">&nbsp;</td>
                </tr>
              `
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background-color: #f1f5f9">
              <td colspan="2">TOTAL (${produtosParaRelatorio.length} produtos)</td>
              <td style="text-align: right">${totais.quantidade.toLocaleString('pt-BR')}</td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      `
    } else {
      // Relatório Por Produto (padrão)
      conteudoHTML = `
        <table>
          <thead>
            <tr>
              <th style="width: 80px">Código</th>
              <th>Descrição</th>
              <th style="width: 100px; text-align: right">Estoque</th>
              <th style="width: 100px; text-align: right">Custo</th>
              <th style="width: 100px; text-align: right">Venda</th>
            </tr>
          </thead>
          <tbody>
            ${produtosParaRelatorio.map(p => {
              totais.quantidade += p.estoque_atual || 0
              totais.custo += (p.estoque_atual || 0) * (p.preco_custo || 0)
              totais.venda += (p.estoque_atual || 0) * (p.preco_venda || 0)
              return `
                <tr>
                  <td>${p.codigo}</td>
                  <td>${p.descricao}</td>
                  <td style="text-align: right">${(p.estoque_atual || 0).toLocaleString('pt-BR')}</td>
                  <td style="text-align: right">${(p.preco_custo || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td style="text-align: right">${(p.preco_venda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                </tr>
              `
            }).join('')}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background-color: #f1f5f9">
              <td colspan="2">TOTAIS (${produtosParaRelatorio.length} produtos)</td>
              <td style="text-align: right">${totais.quantidade.toLocaleString('pt-BR')}</td>
              <td style="text-align: right">${totais.custo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
              <td style="text-align: right">${totais.venda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            </tr>
          </tfoot>
        </table>
      `
    }
    
    // Criar janela do relatório
    const janela = window.open("", "_blank")
    if (janela) {
      janela.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>${tipoRelatorioLabel}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
            h1 { font-size: 18px; margin-bottom: 5px; }
            h2 { font-size: 14px; color: #666; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
            th { background-color: #f1f5f9; font-weight: bold; }
            .info { display: flex; gap: 30px; margin-bottom: 15px; }
            .info-item { font-size: 11px; }
            .info-label { color: #666; }
            @media print {
              body { padding: 0; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <div>
              <h1>${tipoRelatorioLabel}</h1>
              <h2>Posição de Estoques</h2>
            </div>
            <button onclick="window.print()" style="padding: 8px 16px; cursor: pointer;">Imprimir</button>
          </div>
          <div class="info">
            <div class="info-item"><span class="info-label">Período:</span> ${dataInicio.split('-').reverse().join('/')} a ${dataFim.split('-').reverse().join('/')}</div>
            <div class="info-item"><span class="info-label">Filial:</span> ${filialLabel}</div>
            <div class="info-item"><span class="info-label">SubGrupo:</span> ${subgrupoSelecionado ? subgrupos.find(s => String(s.id) === subgrupoSelecionado)?.descricao || "Todos" : "Todos"}</div>
          </div>
          ${conteudoHTML}
          <div style="margin-top: 20px; font-size: 10px; color: #666;">
            Gerado em ${new Date().toLocaleString('pt-BR')}
          </div>
        </body>
        </html>
      `)
      janela.document.close()
    }
  }
  
  // Contagem de filtros ativos
  const filtrosAtivos = [
    subgrupoSelecionado,
    filialSelecionada,
    produtosSelecionados.length > 0 ? "produto" : "",
  ].filter(Boolean).length

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto mb-2"></div>
          <p className="text-sm text-slate-500">Carregando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <Link href={returnUrl} className="rounded-lg p-2 hover:bg-slate-100">
            <ArrowLeft className="h-5 w-5 text-slate-600" />
          </Link>
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
            <BarChart3 className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-800">Posição de Estoques</h1>
            <p className="text-xs text-slate-500">Relatórios de movimentação e posição</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <Info className="h-4 w-4" />
                Ajuda
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Como usar este relatório</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm text-slate-600">
                <p>1. Selecione o SubGrupo para filtrar produtos (opcional)</p>
                <p>2. Busque e adicione produtos individualmente ou marque "Listar todos"</p>
                <p>3. Clique em "Gerar" para visualizar o relatório</p>
              </div>
            </DialogContent>
          </Dialog>
          
          {/* Botão Inventário - Zerar Estoque */}
          <Dialog open={modalInventarioAberto} onOpenChange={setModalInventarioAberto}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 border-orange-300 text-orange-600 hover:bg-orange-50">
                <ClipboardList className="h-4 w-4" />
                Inventário
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-red-600">
                  <AlertTriangle className="h-5 w-5" />
                  Zerar Estoque para Inventário
                </DialogTitle>
              </DialogHeader>
              
              <Alert variant="destructive" className="border-red-300 bg-red-50">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle className="text-red-800">Atenção - Operação Crítica</AlertTitle>
                <AlertDescription className="text-red-700 text-sm">
                  <p className="mb-2">Esta operação irá <strong>ZERAR</strong> o estoque de todos os produtos.</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Os valores atuais serão salvos para conferência posterior</li>
                    <li>Após zerar, lance as quantidades reais encontradas na contagem</li>
                    <li>O sistema gerará relatório de discrepância</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <div className="space-y-4 py-2">
                <div>
                  <Label htmlFor="nomeConf">Nome da Conferência *</Label>
                  <Input
                    id="nomeConf"
                    placeholder="Ex: Inventário Abril 2026"
                    value={nomeConferencia}
                    onChange={(e) => setNomeConferencia(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Filial</Label>
                  <Select value={filialZerar} onValueChange={setFilialZerar}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione a filial" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">
                        <span className="text-red-600 font-medium">Todas as Filiais (CUIDADO!)</span>
                      </SelectItem>
                      {filiais.map((f) => (
                        <SelectItem key={f.id} value={String(f.id)}>
                          {f.codigo} - {f.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-yellow-600 mt-0.5" />
                    <div className="text-sm text-yellow-800">
                      <p className="font-medium mb-1">Antes de continuar, confirme:</p>
                      <ul className="list-disc list-inside space-y-0.5 text-xs">
                        <li>Não há vendas em andamento</li>
                        <li>Todos os caixas estão fechados</li>
                        <li>Você tem autorização para esta operação</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="flex items-start space-x-3 bg-red-50 p-3 rounded-lg border border-red-200">
                  <Checkbox
                    id="confirmar"
                    checked={confirmarZerar}
                    onCheckedChange={(checked) => setConfirmarZerar(checked as boolean)}
                  />
                  <label htmlFor="confirmar" className="text-sm text-red-800 cursor-pointer">
                    <strong>Eu entendo que esta operação irá ZERAR todo o estoque</strong> da filial selecionada 
                    e que os valores atuais serão salvos para conferência de discrepância.
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setModalInventarioAberto(false)}>
                  Cancelar
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={executarZeramento}
                  disabled={zerarLoading || !confirmarZerar || !nomeConferencia.trim()}
                >
                  {zerarLoading ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-4 w-4 mr-2" />
                      Zerar Estoque
                    </>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          
          <Dialog open={opcoesAberto} onOpenChange={setOpcoesAberto}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <Filter className="h-4 w-4" />
                Opções
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Opções do Relatório</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Ordenar por</Label>
                  <Select value={ordenacao} onValueChange={setOrdenacao}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="codigo">Código</SelectItem>
                      <SelectItem value="descricao">Descrição</SelectItem>
                      <SelectItem value="estoque">Estoque (maior primeiro)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Formato de saída</Label>
                  <Select value={formatoSaida} onValueChange={setFormatoSaida}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tela">Visualizar em tela</SelectItem>
                      <SelectItem value="pdf">Exportar PDF</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => setOpcoesAberto(false)}>Aplicar</Button>
              </div>
            </DialogContent>
          </Dialog>
          
          <Button onClick={gerarRelatorio} className="h-9 gap-1.5 bg-green-600 hover:bg-green-700">
            <FileText className="h-4 w-4" />
            Gerar Relatório
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-end gap-4">
          {/* Tipo Relatório */}
          <div className="w-44">
            <Label className="mb-1 block text-xs font-medium text-slate-600">Tipo Relatório</Label>
            <Select value={tipoRelatorio} onValueChange={(v) => { setTipoRelatorio(v); setProdutosGerados([]); }}>
              <SelectTrigger className="h-9 border-slate-300 bg-white text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIPOS_RELATORIO.map((tipo) => (
                  <SelectItem key={tipo.value} value={tipo.value}>{tipo.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Data Início */}
          <div className="w-36">
            <Label className="mb-1 block text-xs font-medium text-slate-600">Data Início</Label>
            <Input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="h-9 border-slate-300 text-sm"
            />
          </div>
          
          {/* Data Fim */}
          <div className="w-36">
            <Label className="mb-1 block text-xs font-medium text-slate-600">Data Fim</Label>
            <Input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="h-9 border-slate-300 text-sm"
            />
          </div>
          
          {/* SubGrupo */}
          <div className="min-w-[180px] max-w-[220px] shrink-0">
            <Label className="mb-1 block text-xs font-medium text-slate-600">SubGrupo</Label>
            <Select value={subgrupoSelecionado || "todos"} onValueChange={(v) => setSubgrupoSelecionado(v === "todos" ? "" : v)}>
              <SelectTrigger className="h-9 border-slate-300 bg-white text-sm truncate">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent className="max-w-[350px]">
                <SelectItem value="todos">Todos</SelectItem>
                {subgrupos.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)} className="truncate">{s.codigo} - {s.descricao}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Estoque */}
          <div className="w-28 shrink-0">
            <Label className="mb-1 block text-xs font-medium text-slate-600">Estoque</Label>
            <Select value={filtroEstoque} onValueChange={setFiltroEstoque}>
              <SelectTrigger className="h-9 border-slate-300 bg-white text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="positivo">{"> 0"}</SelectItem>
                <SelectItem value="zero">{"= 0"}</SelectItem>
                <SelectItem value="negativo">{"< 0"}</SelectItem>
              </SelectContent>
            </Select>
          </div>
            
          {/* Filial */}
          <div className="w-28 shrink-0">
            <Label className="mb-1 block text-xs font-medium text-slate-600">Filial</Label>
            <Select value={filialSelecionada || "todas"} onValueChange={(v) => setFilialSelecionada(v === "todas" ? "" : v)}>
              <SelectTrigger className="h-9 border-slate-300 bg-white text-sm">
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {filiais.map((f) => (
                  <SelectItem key={f.id} value={String(f.id)}>{f.codigo} - {f.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Limpar - posicionado no canto direito */}
          <div className="flex-1" />
          <Button variant="outline" size="sm" onClick={limparFiltros} className="h-9 gap-1.5 shrink-0">
            <X className="h-4 w-4" />
            Limpar
          </Button>
        </div>
      </div>

      {/* Conteúdo Principal */}
      <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-2">
        {/* Card Selecionar Produto */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <Package className="h-4 w-4 text-blue-600" />
              Selecionar Produto
            </h3>
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={listarTodos}
                  onChange={(e) => {
                    setListarTodos(e.target.checked)
                    if (e.target.checked) {
                      setProdutosSelecionados([])
                      setBuscaProduto("")
                    }
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs font-medium text-slate-600">Listar todos</span>
                {listarTodos && todosProdutos.length > 0 && (
                  <Badge variant="secondary" className="text-xs">{todosProdutos.length}</Badge>
                )}
              </label>
              <Button 
                size="sm" 
                className="h-7 gap-1 bg-green-600 hover:bg-green-700 text-white text-xs"
                onClick={gerarDadosCard}
                disabled={!listarTodos && produtosSelecionados.length === 0 && tipoRelatorio !== "por_produtos" && tipoRelatorio !== "estoque_valorizado"}
              >
                <FileText className="h-3 w-3" />
                Gerar
              </Button>
            </div>
          </div>
          
          <div className="p-4">
            {/* Campo de busca */}
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Código, código de barras ou nome..."
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                className="pl-9"
                disabled={listarTodos}
              />
              
              {/* Lista de resultados da busca */}
              {produtosBusca.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                  {produtosBusca.map((produto) => (
                    <button
                      key={produto.id}
                      onClick={() => adicionarProduto(produto)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{produto.descricao}</p>
                        <p className="text-xs text-slate-500">Código: {produto.codigo}</p>
                      </div>
                      <Plus className="h-4 w-4 text-green-600" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            {/* Lista de produtos selecionados */}
            {!listarTodos && produtosSelecionados.length > 0 && (
              <div className="space-y-2 mb-3">
                <p className="text-xs font-medium text-slate-500">{produtosSelecionados.length} produto(s) selecionado(s):</p>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {produtosSelecionados.map((produto) => (
                    <div
                      key={produto.id}
                      className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">{produto.descricao}</p>
                        <p className="text-xs text-blue-600">Código: {produto.codigo}</p>
                      </div>
                      <button
                        onClick={() => removerProduto(produto.id)}
                        className="rounded p-1 hover:bg-blue-100"
                      >
                        <X className="h-4 w-4 text-slate-500" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {/* Lista de todos os produtos (quando Listar todos está marcado) */}
            {listarTodos && (
              <div className="space-y-2">
                {loadingTodos ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
                  </div>
                ) : todosProdutos.length > 0 ? (
                  <div className="max-h-60 overflow-y-auto space-y-1">
                    {todosProdutos.map((produto) => (
                      <div
                        key={produto.id}
                        className="flex items-center justify-between rounded border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
                      >
                        <div>
                          <p className="font-medium text-slate-800">{produto.descricao}</p>
                          <p className="text-xs text-slate-500">Cód: {produto.codigo} | Est: {produto.estoque_atual || 0}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check className="h-4 w-4 text-green-600" />
                          <button
                            onClick={() => setTodosProdutos(prev => prev.filter(p => p.id !== produto.id))}
                            className="rounded p-1 hover:bg-red-100 text-slate-400 hover:text-red-600"
                            title="Remover da lista"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <Boxes className="h-12 w-12 text-slate-300 mb-2" />
                    <p className="text-sm text-blue-600">Nenhum produto encontrado</p>
                    <p className="text-xs text-slate-400">Verifique os filtros aplicados</p>
                  </div>
                )}
              </div>
            )}
            
            {/* Mensagem quando não há produtos */}
            {!listarTodos && produtosSelecionados.length === 0 && (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Boxes className="h-12 w-12 text-slate-300 mb-2" />
                <p className="text-sm text-blue-600">Digite para buscar um produto</p>
                <p className="text-xs text-slate-400">Ou marque "Listar todos" para carregar todos os produtos</p>
              </div>
            )}
          </div>
        </Card>

        {/* Card Resultados */}
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-4 py-2.5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
              <BarChart3 className="h-4 w-4 text-blue-600" />
              {tipoRelatorio === "estoque_valorizado" ? "Estoque Valorizado" : 
               tipoRelatorio === "por_produtos" ? "Posição de Estoque" : "Movimentações do Período"}
            </h3>
            <div className="flex items-center gap-1">
                  {(tipoRelatorio === "estoque_valorizado" || tipoRelatorio === "entrada_saida_saldo") && (
                    <>
                      <Button
                        variant={modoVisualizacao === "sintetica" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setModoVisualizacao("sintetica")}
                        className="h-7 text-xs"
                      >
                        Sintética
                      </Button>
                      <Button
                        variant={modoVisualizacao === "analitica" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setModoVisualizacao("analitica")}
                        className="h-7 text-xs"
                      >
                        Analítica
                      </Button>
                      <Button
                        variant={modoVisualizacao === "auditoria" ? "default" : "ghost"}
                        size="sm"
                        onClick={() => setModoVisualizacao("auditoria")}
                        className="h-7 text-xs"
                      >
                        Auditoria
                      </Button>
                    </>
                  )}
              {tipoRelatorio !== "estoque_valorizado" && movimentacoes.length > 0 && (
                <Badge variant="secondary" className="ml-2 text-xs">{movimentacoes.length} registro(s)</Badge>
              )}
              {produtosGerados.length > 0 && (
                <Badge variant="secondary" className="ml-2 text-xs">{produtosGerados.length} produto(s)</Badge>
              )}
            </div>
          </div>
          
          <div className="p-4">
            {loadingGerados || loadingMov ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent"></div>
              </div>
            ) : tipoRelatorio === "por_produtos" && produtosGerados.length > 0 ? (
              // TIPO: Por Produto - Nome, Valor Custo, Valor Venda, Margem, Quantidade
              <div className="overflow-x-auto max-h-[400px]">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                      <th className="pb-2 pr-4">Produto</th>
                      <th className="pb-2 pr-4 text-right text-blue-600">Custo</th>
                      <th className="pb-2 pr-4 text-right text-green-600">Venda</th>
                      <th className="pb-2 pr-4 text-right">Margem</th>
                      <th className="pb-2 text-right">Qtde</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const totais = { quantidade: 0, custo: 0, venda: 0 }
                      return (
                        <>
                          {produtosGerados.map(p => {
                            const qtde = p.estoque_atual || 0
                            const custoUn = p.preco_custo || 0
                            const vendaUn = p.preco_venda || 0
                            const margem = custoUn > 0 ? ((vendaUn - custoUn) / custoUn * 100) : 0
                            totais.quantidade += qtde
                            totais.custo += qtde * custoUn
                            totais.venda += qtde * vendaUn
                            return (
                              <tr key={p.id} className="border-b border-slate-100">
                                <td className="py-2 pr-4 truncate max-w-[200px]">{p.descricao}</td>
                                <td className="py-2 pr-4 text-right text-blue-600">{custoUn.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                <td className="py-2 pr-4 text-right text-green-600">{vendaUn.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                <td className="py-2 pr-4 text-right">{margem.toFixed(1)}%</td>
                                <td className="py-2 text-right font-medium">{qtde.toLocaleString('pt-BR')}</td>
                              </tr>
                            )
                          })}
                          <tr className="bg-slate-50 font-semibold">
                            <td className="py-2 pr-4">TOTAL ({produtosGerados.length} produtos)</td>
                            <td className="py-2 pr-4 text-right text-blue-600">{totais.custo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                            <td className="py-2 pr-4 text-right text-green-600">{totais.venda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                            <td className="py-2 pr-4 text-right">{totais.custo > 0 ? ((totais.venda - totais.custo) / totais.custo * 100).toFixed(1) : 0}%</td>
                            <td className="py-2 text-right">{totais.quantidade.toLocaleString('pt-BR')}</td>
                          </tr>
                        </>
                      )
                    })()}
                  </tbody>
                </table>
              </div>
            ) : tipoRelatorio === "estoque_valorizado" && produtosGerados.length > 0 ? (
              // TIPO: Estoque Valorizado
              <div className="overflow-x-auto max-h-[400px]">
                {modoVisualizacao === "sintetica" ? (
                  // Sintético: Por Filial - Valor Custo - Valor Venda - Percentual
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                        <th className="pb-2 pr-4">Filial</th>
                        <th className="pb-2 pr-4 text-right text-blue-600">Valor Custo</th>
                        <th className="pb-2 pr-4 text-right text-green-600">Valor Venda</th>
                        <th className="pb-2 text-right">Margem %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        // Calcular totais gerais
                        const totalCusto = produtosGerados.reduce((acc, p) => acc + ((p.estoque_atual || 0) * (p.preco_custo || 0)), 0)
                        const totalVenda = produtosGerados.reduce((acc, p) => acc + ((p.estoque_atual || 0) * (p.preco_venda || 0)), 0)
                        const margemTotal = totalCusto > 0 ? ((totalVenda - totalCusto) / totalCusto * 100) : 0
                        const filialNome = filialSelecionada ? filiais.find(f => String(f.id) === filialSelecionada)?.nome || "Filial" : "Todas as Filiais"
                        return (
                          <>
                            <tr className="border-b border-slate-100">
                              <td className="py-2 pr-4">{filialNome}</td>
                              <td className="py-2 pr-4 text-right text-blue-600 font-medium">{totalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td className="py-2 pr-4 text-right text-green-600 font-medium">{totalVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td className="py-2 text-right font-medium">{margemTotal.toFixed(1)}%</td>
                            </tr>
                            <tr className="bg-slate-50 font-semibold">
                              <td className="py-2 pr-4">TOTAL</td>
                              <td className="py-2 pr-4 text-right text-blue-600">{totalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td className="py-2 pr-4 text-right text-green-600">{totalVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td className="py-2 text-right">{margemTotal.toFixed(1)}%</td>
                            </tr>
                          </>
                        )
                      })()}
                    </tbody>
                  </table>
                ) : modoVisualizacao === "analitica" ? (
                  // Analítico: Nome produto - Quantidade - Valor Custo - Total Custo - Valor Venda - Total Venda - Percentual
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                        <th className="pb-2 pr-4">Produto</th>
                        <th className="pb-2 pr-4 text-right">Qtde</th>
                        <th className="pb-2 pr-4 text-right">Custo Un.</th>
                        <th className="pb-2 pr-4 text-right text-blue-600">Total Custo</th>
                        <th className="pb-2 pr-4 text-right">Venda Un.</th>
                        <th className="pb-2 pr-4 text-right text-green-600">Total Venda</th>
                        <th className="pb-2 text-right">Margem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const totais = { quantidade: 0, custo: 0, venda: 0 }
                        return (
                          <>
                            {produtosGerados.map(p => {
                              const qtde = p.estoque_atual || 0
                              const custoUn = p.preco_custo || 0
                              const vendaUn = p.preco_venda || 0
                              const totalCusto = qtde * custoUn
                              const totalVenda = qtde * vendaUn
                              const margem = custoUn > 0 ? ((vendaUn - custoUn) / custoUn * 100) : 0
                              totais.quantidade += qtde
                              totais.custo += totalCusto
                              totais.venda += totalVenda
                              return (
                                <tr key={p.id} className="border-b border-slate-100">
                                  <td className="py-2 pr-4 truncate max-w-[180px]">{p.descricao}</td>
                                  <td className="py-2 pr-4 text-right">{qtde.toLocaleString('pt-BR')}</td>
                                  <td className="py-2 pr-4 text-right">{custoUn.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                  <td className="py-2 pr-4 text-right text-blue-600">{totalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                  <td className="py-2 pr-4 text-right">{vendaUn.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                  <td className="py-2 pr-4 text-right text-green-600">{totalVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                  <td className="py-2 text-right">{margem.toFixed(1)}%</td>
                                </tr>
                              )
                            })}
                            <tr className="bg-slate-50 font-semibold">
                              <td className="py-2 pr-4">TOTAL ({produtosGerados.length} produtos)</td>
                              <td className="py-2 pr-4 text-right">{totais.quantidade.toLocaleString('pt-BR')}</td>
                              <td className="py-2 pr-4"></td>
                              <td className="py-2 pr-4 text-right text-blue-600">{totais.custo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td className="py-2 pr-4"></td>
                              <td className="py-2 pr-4 text-right text-green-600">{totais.venda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                              <td className="py-2 text-right">{totais.custo > 0 ? ((totais.venda - totais.custo) / totais.custo * 100).toFixed(1) : 0}%</td>
                            </tr>
                          </>
                        )
                      })()}
                    </tbody>
                  </table>
                ) : (
                  // Auditoria: Por Filial e SubGrupo
                  <div className="space-y-4">
                    {(() => {
                      // Agrupar por subgrupo
                      const porSubgrupo: Record<string, { nome: string, produtos: typeof produtosGerados }> = {}
                      produtosGerados.forEach(p => {
                        const subgrupoNome = (p.subgrupos as any)?.descricao || "Sem SubGrupo"
                        if (!porSubgrupo[subgrupoNome]) {
                          porSubgrupo[subgrupoNome] = { nome: subgrupoNome, produtos: [] }
                        }
                        porSubgrupo[subgrupoNome].produtos.push(p)
                      })
                      return Object.entries(porSubgrupo).sort((a, b) => a[0].localeCompare(b[0])).map(([subgrupoNome, grupo]) => {
                        const totalCusto = grupo.produtos.reduce((acc, p) => acc + ((p.estoque_atual || 0) * (p.preco_custo || 0)), 0)
                        const totalVenda = grupo.produtos.reduce((acc, p) => acc + ((p.estoque_atual || 0) * (p.preco_venda || 0)), 0)
                        const margem = totalCusto > 0 ? ((totalVenda - totalCusto) / totalCusto * 100) : 0
                        return (
                          <div key={subgrupoNome} className="border rounded-lg overflow-hidden">
                            <div className="bg-slate-100 px-3 py-2 border-b flex justify-between items-center">
                              <span className="font-semibold text-slate-700">{subgrupoNome}</span>
                              <span className="text-xs text-slate-500">{grupo.produtos.length} produtos</span>
                            </div>
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500 bg-slate-50">
                                  <th className="py-1.5 px-2">Produto</th>
                                  <th className="py-1.5 px-2 text-right">Qtde</th>
                                  <th className="py-1.5 px-2 text-right text-blue-600">Total Custo</th>
                                  <th className="py-1.5 px-2 text-right text-green-600">Total Venda</th>
                                  <th className="py-1.5 px-2 text-right">Margem</th>
                                </tr>
                              </thead>
                              <tbody>
                                {grupo.produtos.map(p => {
                                  const qtde = p.estoque_atual || 0
                                  const pTotalCusto = qtde * (p.preco_custo || 0)
                                  const pTotalVenda = qtde * (p.preco_venda || 0)
                                  const pMargem = (p.preco_custo || 0) > 0 ? (((p.preco_venda || 0) - (p.preco_custo || 0)) / (p.preco_custo || 0) * 100) : 0
                                  return (
                                    <tr key={p.id} className="border-b border-slate-100">
                                      <td className="py-1.5 px-2 truncate max-w-[200px]">{p.descricao}</td>
                                      <td className="py-1.5 px-2 text-right">{qtde.toLocaleString('pt-BR')}</td>
                                      <td className="py-1.5 px-2 text-right text-blue-600">{pTotalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                      <td className="py-1.5 px-2 text-right text-green-600">{pTotalVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                      <td className="py-1.5 px-2 text-right">{pMargem.toFixed(1)}%</td>
                                    </tr>
                                  )
                                })}
                                <tr className="bg-slate-50 font-semibold text-xs">
                                  <td className="py-1.5 px-2">Subtotal</td>
                                  <td className="py-1.5 px-2 text-right">{grupo.produtos.reduce((acc, p) => acc + (p.estoque_atual || 0), 0).toLocaleString('pt-BR')}</td>
                                  <td className="py-1.5 px-2 text-right text-blue-600">{totalCusto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                  <td className="py-1.5 px-2 text-right text-green-600">{totalVenda.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                  <td className="py-1.5 px-2 text-right">{margem.toFixed(1)}%</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        )
                      })
                    })()}
                  </div>
                )}
              </div>
            ) : movimentacoes.length > 0 ? (
              // Entrada/Saída/Saldo ou Inventário - mostrar movimentações
              <div className="overflow-x-auto max-h-[400px]">
                {modoVisualizacao === "sintetica" ? (
                  // SINTÉTICA: Agrupado por produto
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                        <th className="pb-2 pr-4">Código</th>
                        <th className="pb-2 pr-4">Produto</th>
                        <th className="pb-2 pr-4 text-right text-green-600">Entradas</th>
                        <th className="pb-2 pr-4 text-right text-red-600">Saídas</th>
                        <th className="pb-2 text-right">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(() => {
                        const agrupado: Record<string, { codigo: string, descricao: string, entradas: number, saidas: number, saldo: number }> = {}
                        movimentacoes.forEach(m => {
                          if (!agrupado[m.produto_id]) {
                            agrupado[m.produto_id] = { codigo: m.produto_codigo, descricao: m.produto_descricao, entradas: 0, saidas: 0, saldo: m.saldo_posterior || 0 }
                          }
                          if (m.tipo === "ENTRADA") {
                            agrupado[m.produto_id].entradas += Math.abs(m.quantidade)
                          } else {
                            agrupado[m.produto_id].saidas += Math.abs(m.quantidade)
                          }
                          agrupado[m.produto_id].saldo = m.saldo_posterior || 0
                        })
                        const totais = { entradas: 0, saidas: 0 }
                        Object.values(agrupado).forEach(p => { totais.entradas += p.entradas; totais.saidas += p.saidas })
                        return (
                          <>
                            {Object.entries(agrupado).map(([id, p]) => (
                              <tr key={id} className="border-b border-slate-100">
                                <td className="py-2 pr-4 font-mono text-xs">{p.codigo}</td>
                                <td className="py-2 pr-4 truncate max-w-[200px]">{p.descricao}</td>
                                <td className="py-2 pr-4 text-right text-green-600 font-medium">+{p.entradas}</td>
                                <td className="py-2 pr-4 text-right text-red-600 font-medium">-{p.saidas}</td>
                                <td className="py-2 text-right font-semibold">{p.saldo}</td>
                              </tr>
                            ))}
                            <tr className="bg-slate-50 font-semibold">
                              <td colSpan={2} className="py-2 pr-4">TOTAL</td>
                              <td className="py-2 pr-4 text-right text-green-600">+{totais.entradas}</td>
                              <td className="py-2 pr-4 text-right text-red-600">-{totais.saidas}</td>
                              <td className="py-2 text-right"></td>
                            </tr>
                          </>
                        )
                      })()}
                    </tbody>
                  </table>
                ) : modoVisualizacao === "analitica" ? (
                  // ANALÍTICA: Detalhes de cada movimentação
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                        <th className="pb-2 pr-2">Data</th>
                        <th className="pb-2 pr-2">Hora</th>
                        <th className="pb-2 pr-2">Código</th>
                        <th className="pb-2 pr-2">Produto</th>
                        <th className="pb-2 pr-2">Tipo</th>
                        <th className="pb-2 pr-2 text-right">Qtde</th>
                        <th className="pb-2 pr-2 text-right">Saldo Ant.</th>
                        <th className="pb-2 pr-2 text-right">Saldo Pos.</th>
                        <th className="pb-2 pr-2">Origem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimentacoes.map((m, idx) => (
                        <tr key={m.id || idx} className="border-b border-slate-100">
                          <td className="py-1.5 pr-2 text-xs">{new Date(m.data).toLocaleDateString('pt-BR')}</td>
                          <td className="py-1.5 pr-2 text-xs">{m.hora}</td>
                          <td className="py-1.5 pr-2 font-mono text-xs">{m.produto_codigo}</td>
                          <td className="py-1.5 pr-2 truncate max-w-[150px] text-xs">{m.produto_descricao}</td>
                          <td className="py-1.5 pr-2">
                            <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${m.tipo === "ENTRADA" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                              {m.tipo}
                            </span>
                          </td>
                          <td className={`py-1.5 pr-2 text-right font-medium ${m.tipo === "ENTRADA" ? "text-green-600" : "text-red-600"}`}>
                            {m.tipo === "ENTRADA" ? "+" : "-"}{Math.abs(m.quantidade)}
                          </td>
                          <td className="py-1.5 pr-2 text-right text-slate-500">{m.saldo_anterior}</td>
                          <td className="py-1.5 pr-2 text-right font-semibold">{m.saldo_posterior}</td>
                          <td className="py-1.5 pr-2 text-xs text-slate-600 truncate max-w-[120px]">{m.origem || m.numero_documento || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  // AUDITORIA: Detalhes completos para auditoria
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-white">
                      <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                        <th className="pb-2 pr-2">Data/Hora</th>
                        <th className="pb-2 pr-2">Código</th>
                        <th className="pb-2 pr-2">Produto</th>
                        <th className="pb-2 pr-2">Tipo</th>
                        <th className="pb-2 pr-2 text-right">Qtde</th>
                        <th className="pb-2 pr-2 text-right">Saldo Ant.</th>
                        <th className="pb-2 pr-2 text-right">Saldo Pos.</th>
                        <th className="pb-2 pr-2">Documento</th>
                        <th className="pb-2 pr-2">PDV</th>
                        <th className="pb-2 pr-2">Origem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movimentacoes.map((m, idx) => (
                        <tr key={m.id || idx} className="border-b border-slate-100">
                          <td className="py-1.5 pr-2 text-xs">
                            {new Date(m.data).toLocaleDateString('pt-BR')} {m.hora}
                          </td>
                          <td className="py-1.5 pr-2 font-mono text-xs">{m.produto_codigo}</td>
                          <td className="py-1.5 pr-2 truncate max-w-[120px] text-xs">{m.produto_descricao}</td>
                          <td className="py-1.5 pr-2">
                            <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${m.tipo === "ENTRADA" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                              {m.tipo}
                            </span>
                          </td>
                          <td className={`py-1.5 pr-2 text-right font-medium ${m.tipo === "ENTRADA" ? "text-green-600" : "text-red-600"}`}>
                            {m.tipo === "ENTRADA" ? "+" : "-"}{Math.abs(m.quantidade)}
                          </td>
                          <td className="py-1.5 pr-2 text-right text-slate-500">{m.saldo_anterior}</td>
                          <td className="py-1.5 pr-2 text-right font-semibold">{m.saldo_posterior}</td>
                          <td className="py-1.5 pr-2 text-xs">{m.numero_documento || "-"}</td>
                          <td className="py-1.5 pr-2 text-xs">{m.numero_pdv || "-"}</td>
                          <td className="py-1.5 pr-2 text-xs text-slate-600 truncate max-w-[100px]">{m.origem || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Calendar className="h-12 w-12 text-slate-300 mb-2" />
                <p className="text-sm text-slate-600">Clique em Gerar para exibir os dados</p>
                <p className="text-xs text-slate-400">Selecione produtos ou marque "Listar todos"</p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Footer com informações */}
      <div className="fixed bottom-0 left-0 right-0 border-t border-slate-200 bg-white px-4 py-2">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-4">
            <span>Filtros ativos: {filtrosAtivos}</span>
            {produtosSelecionados.length === 1 && (
              <span className="text-blue-600">Produto: {produtosSelecionados[0].codigo}</span>
            )}
            {produtosSelecionados.length > 1 && (
              <span className="text-blue-600">{produtosSelecionados.length} produtos selecionados</span>
            )}
            {listarTodos && todosProdutos.length > 0 && (
              <span className="text-green-600">{todosProdutos.length} produtos carregados</span>
            )}
          </div>
          <span>Período: {dataInicio.split('-').reverse().join('/')} a {dataFim.split('-').reverse().join('/')}</span>
        </div>
      </div>
    </div>
  )
}
