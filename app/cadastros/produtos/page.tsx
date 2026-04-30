"use client"

import type React from "react"
import { useEffect, useState, Suspense, useCallback, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import Link from "next/link"
import { Plus, Search, Edit, Package, Loader2, Warehouse, X, AlertTriangle, RefreshCw, Printer, Copy, ChevronLeft, ChevronRight } from "lucide-react"
import { PageLayout } from "@/components/layout/page-layout"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"

function ProdutosContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  // Inicializar estados a partir da URL para manter filtros ao voltar
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [produtos, setProdutos] = useState<any[]>([])
  const [totalProdutos, setTotalProdutos] = useState(0)
  const [query, setQuery] = useState(searchParams.get("q") || "")
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [erroAcesso, setErroAcesso] = useState<string | null>(null)
  const [filiais, setFiliais] = useState<any[]>([])
  const [subgrupos, setSubgrupos] = useState<any[]>([])
  const [subgrupoFiltro, setSubgrupoFiltro] = useState(searchParams.get("subgrupo") || "")
  const [filtroEstoque, setFiltroEstoque] = useState<"todos" | "positivo" | "negativo" | "zero">((searchParams.get("estoque") as any) || "todos")
  const [mostrarInativos, setMostrarInativos] = useState(searchParams.get("inativos") === "true")
  const [filtrarSemSubgrupo, setFiltrarSemSubgrupo] = useState(searchParams.get("semSubgrupo") === "true")
  const [filtroFilial, setFiltroFilial] = useState<string>(searchParams.get("filial") || "")
  const [estoqueFiliais, setEstoqueFiliais] = useState<Record<string, Record<string, number>>>({})
  const [estoqueTotal, setEstoqueTotal] = useState<Record<string, number>>({})
  const [dialogProduto, setDialogProduto] = useState<any | null>(null)

  // Alteracoes de preco
  const [mostrarAlteracoes, setMostrarAlteracoes] = useState(false)
  const [produtosAlterados, setProdutosAlterados] = useState<any[]>([])
  const [carregandoAlteracoes, setCarregandoAlteracoes] = useState(false)
  const [dataAlteracoes, setDataAlteracoes] = useState(() => new Date().toISOString().split("T")[0])
  const [filtroOrigemAlteracao, setFiltroOrigemAlteracao] = useState<string>("todos")
  const [totalAlteracoes, setTotalAlteracoes] = useState(0)

  const supabase = createBrowserClient()
  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  const tableContainerRef = useRef<HTMLDivElement>(null)
  const [linhaSelecionada, setLinhaSelecionada] = useState<number>(-1)
  
  // Paginação desabilitada temporariamente - carrega apenas 100 produtos
  const ITENS_POR_BLOCO = 100
  const [paginaAtual, setPaginaAtual] = useState(0)

  // Navegação por teclado na tabela
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (produtos.length === 0) return
      
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setLinhaSelecionada(prev => {
          const next = Math.min(prev + 1, produtos.length - 1)
          // Scroll para manter linha visível
          setTimeout(() => {
            const row = tableContainerRef.current?.querySelector(`[data-row-index="${next}"]`)
            row?.scrollIntoView({ block: "nearest", behavior: "smooth" })
          }, 0)
          return next
        })
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setLinhaSelecionada(prev => {
          const next = Math.max(prev - 1, 0)
          setTimeout(() => {
            const row = tableContainerRef.current?.querySelector(`[data-row-index="${next}"]`)
            row?.scrollIntoView({ block: "nearest", behavior: "smooth" })
          }, 0)
          return next
        })
      } else if (e.key === "Enter" && linhaSelecionada >= 0) {
        e.preventDefault()
        const produto = produtos[linhaSelecionada]
        if (produto) {
          router.push(`/cadastros/produtos/${produto.id}/editar`)
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [produtos, linhaSelecionada, router])

  // Reset linha selecionada quando produtos mudam
  useEffect(() => {
    setLinhaSelecionada(-1)
  }, [produtos])

  // Atualizar URL com os filtros atuais para manter ao voltar
  const updateURLFilters = useCallback((newQuery?: string) => {
    const params = new URLSearchParams()
    const q = newQuery !== undefined ? newQuery : query
    if (q) params.set("q", q)
    if (subgrupoFiltro) params.set("subgrupo", subgrupoFiltro)
    if (filtroEstoque !== "todos") params.set("estoque", filtroEstoque)
    if (mostrarInativos) params.set("inativos", "true")
    if (filtrarSemSubgrupo) params.set("semSubgrupo", "true")
    if (filtroFilial) params.set("filial", filtroFilial)
    
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname
    window.history.replaceState({}, "", newUrl)
  }, [query, subgrupoFiltro, filtroEstoque, mostrarInativos, filtrarSemSubgrupo, filtroFilial])

  // Atualizar URL quando filtros mudam
  useEffect(() => {
    updateURLFilters()
  }, [subgrupoFiltro, filtroEstoque, mostrarInativos, filtrarSemSubgrupo, filtroFilial])

  // Carregar empresa do usuario uma vez - COM PROTECAO DE SEGURANCA
  useEffect(() => {
    async function getEmpresa() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setLoading(false)
        return
      }

      // PRIORIDADE 1: Buscar via usuarios_sistema (tabela principal)
      const { data: usuarioSistema } = await supabase
        .from("usuarios_sistema")
        .select("empresa_id")
        .ilike("email", user.email || "")
        .eq("ativo", true)
        .maybeSingle()

      if (usuarioSistema?.empresa_id) {
        setEmpresaId(usuarioSistema.empresa_id)
        return
      }

      // PRIORIDADE 2: Buscar via company_users
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
        return
      }
      
      // PRIORIDADE 3: Fallback para operadores
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", user.id)
        .maybeSingle()

      if (operador?.empresa_id) {
        setEmpresaId(operador.empresa_id)
        return
      }
      
      // SEGURANCA: Se chegou aqui, usuario NAO tem empresa vinculada
      // Limpar qualquer sessao antiga para evitar vazamento de dados
      localStorage.removeItem("sessao_empresa")
      sessionStorage.removeItem("sessao_empresa")
      localStorage.removeItem("operador")
      
      setErroAcesso("Seu usuário não está vinculado a nenhuma empresa. Entre em contato com o administrador do sistema.")
      setLoading(false)
    }
    getEmpresa()
  }, [supabase, router])

  // Carregar total de produtos e filiais
  useEffect(() => {
    async function loadTotal() {
      if (!empresaId) return

      const { count } = await supabase
        .from("produtos")
        .select("*", { count: "exact", head: true })
        .eq("empresa_id", empresaId)
        .eq("ativo", true)

      setTotalProdutos(count || 0)

      // Carregar filiais ativas
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativa", true)
        .order("codigo")

      if (filiaisData) {
        setFiliais(filiaisData)
      }

      // Carregar subgrupos através das seções da empresa
      const { data: secoesData } = await supabase
        .from("secoes")
        .select("id")
        .eq("empresa_id", empresaId)
      
      const secaoIds = secoesData?.map(s => s.id) || []
      if (secaoIds.length > 0) {
        const { data: subgruposData } = await supabase
          .from("subgrupos")
          .select("id, codigo, descricao")
          .in("secao_id", secaoIds)
          .order("descricao")

        if (subgruposData) {
          setSubgrupos(subgruposData)
        }
      }
    }
    loadTotal()
  }, [empresaId, supabase])

  // Funcao de busca com debounce
  const loadProdutos = useCallback(async (searchQuery: string) => {
    if (!empresaId) return

    try {
      setSearching(true)

      let produtosQuery = supabase
        .from("produtos")
        .select(`
          *,
          ncm:ncm_id(codigo),
          cst_icms:cst_icms_id(codigo),
          cfop:cfop_id(codigo)
        `, { count: "exact" })
        .eq("empresa_id", empresaId)
        .order("descricao")

      // Filtro ativo/inativo - Se marcado "Mostrar inativos", mostra APENAS inativos
      // Se NÃO marcado, mostra apenas ativos
      if (mostrarInativos) {
        produtosQuery = produtosQuery.eq("ativo", false)
      } else {
        produtosQuery = produtosQuery.eq("ativo", true)
      }

      // Filtro por subgrupo
      if (filtrarSemSubgrupo) {
        produtosQuery = produtosQuery.is("subgrupo_id", null)
      } else if (subgrupoFiltro) {
        produtosQuery = produtosQuery.eq("subgrupo_id", parseInt(subgrupoFiltro))
      }

      // Filtro por estoque - Somente se NAO tiver filial selecionada
      // Quando filial está selecionada, o filtro é aplicado DEPOIS com base em estoque_filiais
      if (!filtroFilial) {
        if (filtroEstoque === "positivo") {
          produtosQuery = produtosQuery.gt("estoque_atual", 0)
        } else if (filtroEstoque === "negativo") {
          produtosQuery = produtosQuery.lt("estoque_atual", 0)
        } else if (filtroEstoque === "zero") {
          produtosQuery = produtosQuery.eq("estoque_atual", 0)
        }
      }

      if (searchQuery.trim()) {
        produtosQuery = produtosQuery.or(
          `descricao.ilike.%${searchQuery}%,codigo.ilike.%${searchQuery}%,codigo_barras.ilike.%${searchQuery}%`
        )
      }
      
      // Paginação em blocos de 500
      const offset = paginaAtual * ITENS_POR_BLOCO
      produtosQuery = produtosQuery.range(offset, offset + ITENS_POR_BLOCO - 1)

      const { data, count } = await produtosQuery
      
      // Buscar estoque por filial para os produtos carregados
      let produtosFinais = data || []
      const efMap: Record<string, Record<string, number>> = {}
      const totMap: Record<string, number> = {}
      
      if (produtosFinais.length > 0) {
        const produtoIds = produtosFinais.map((p: any) => p.id)

        // Buscar em lotes de 100
        for (let i = 0; i < produtoIds.length; i += 100) {
          const batch = produtoIds.slice(i, i + 100)
          const { data: efData } = await supabase
            .from("estoque_filiais")
            .select("produto_id, filial_id, quantidade")
            .in("produto_id", batch)

          if (efData) {
            for (const ef of efData) {
              if (!efMap[ef.produto_id]) efMap[ef.produto_id] = {}
              efMap[ef.produto_id][ef.filial_id] = ef.quantidade || 0
              totMap[ef.produto_id] = (totMap[ef.produto_id] || 0) + (ef.quantidade || 0)
            }
          }
        }

        // Se filtro de filial está ativo, aplicar filtro de estoque DEPOIS
        if (filtroFilial && filtroEstoque !== "todos") {
          produtosFinais = produtosFinais.filter((p: any) => {
            const qtdFilial = efMap[p.id]?.[filtroFilial] ?? 0
            if (filtroEstoque === "positivo") return qtdFilial > 0
            if (filtroEstoque === "negativo") return qtdFilial < 0
            if (filtroEstoque === "zero") return qtdFilial === 0
            return true
          })
        }
      }

      setProdutos(produtosFinais)
      setEstoqueFiliais(efMap)
      setEstoqueTotal(totMap)
      
      // Atualizar total para paginação
      if (count !== null) {
        setTotalProdutos(count)
      }
    } catch (error) {
      console.error("Erro ao carregar produtos:", error)
    } finally {
      setLoading(false)
      setSearching(false)
    }
  }, [empresaId, supabase, subgrupoFiltro, filtroEstoque, mostrarInativos, filtrarSemSubgrupo, filtroFilial, paginaAtual])

  // Carregar produtos quando empresa ou filtros mudam
  useEffect(() => {
    if (empresaId) {
      loadProdutos(query)
      // Carregar contagem de alteracoes do dia
      carregarAlteracoesDoDia()
    }
  }, [empresaId, subgrupoFiltro, filtroEstoque, mostrarInativos, filtrarSemSubgrupo, filtroFilial, paginaAtual]) // eslint-disable-line react-hooks/exhaustive-deps

  // Busca em tempo real com debounce de 300ms
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)
    setPaginaAtual(0) // Reset para primeira página ao buscar

    // Cancelar busca anterior
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
    }

    // Agendar nova busca
    debounceRef.current = setTimeout(() => {
      loadProdutos(value)
      updateURLFilters(value) // Atualizar URL para manter filtro ao voltar
    }, 300)
  }
  
  // Navegação entre blocos de 500
  const totalPaginas = Math.ceil(totalProdutos / ITENS_POR_BLOCO)
  const primeiroProdutoBloco = paginaAtual * ITENS_POR_BLOCO + 1
  const ultimoProdutoBloco = Math.min((paginaAtual + 1) * ITENS_POR_BLOCO, totalProdutos)

  async function carregarAlteracoesDoDia(dataSelecionada?: string) {
    if (!empresaId) return
    setCarregandoAlteracoes(true)
    try {
      const dataFiltro = dataSelecionada || dataAlteracoes
      const inicioDia = `${dataFiltro}T00:00:00.000Z`
      const fimDia = `${dataFiltro}T23:59:59.999Z`

      // Produtos com updated_at no dia
      const { data: alterados } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, updated_at, created_at")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .gte("updated_at", inicioDia)
        .lte("updated_at", fimDia)
        .order("updated_at", { ascending: false })
        .limit(500)

      // Produtos NOVOS criados no dia (created_at no mesmo dia)
      const { data: produtosNovos } = await supabase
        .from("produtos")
        .select("id")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .gte("created_at", inicioDia)
        .lte("created_at", fimDia)
        .limit(500)
      
      const produtosNovosIds = new Set<string>()
      if (produtosNovos) {
        for (const p of produtosNovos) produtosNovosIds.add(p.id)
      }

      // Produtos que entraram por NFe (estoque_historico)
      const { data: entradasNfe } = await supabase
        .from("estoque_historico")
        .select("produto_id")
        .eq("empresa_id", empresaId)
        .eq("origem", "ENTRADA_NOTA")
        .gte("created_at", inicioDia)
        .lte("created_at", fimDia)
        .limit(500)
      
      // Buscar também produtos de notas aceitas no dia (nfe_entrada_itens)
      const { data: itensNfe } = await supabase
        .from("nfe_entrada_itens")
        .select("produto_id, nfe_entrada!inner(empresa_id, status, updated_at)")
        .eq("nfe_entrada.empresa_id", empresaId)
        .in("nfe_entrada.status", ["ACEITA", "VINCULADA", "FINALIZADA"])
        .gte("nfe_entrada.updated_at", inicioDia)
        .lte("nfe_entrada.updated_at", fimDia)
        .not("produto_id", "is", null)
        .limit(500)

      // Produtos alterados pelo PDV (estoque_historico com origem VENDA ou AJUSTE_PDV)
      const { data: alteradosPdv } = await supabase
        .from("estoque_historico")
        .select("produto_id")
        .eq("empresa_id", empresaId)
        .in("origem", ["VENDA", "AJUSTE_PDV", "DEVOLUCAO"])
        .gte("created_at", inicioDia)
        .lte("created_at", fimDia)
        .limit(500)
      
      const produtosPdvIds = new Set<string>()
      if (alteradosPdv) {
        for (const e of alteradosPdv) {
          if (e.produto_id) produtosPdvIds.add(e.produto_id)
        }
      }

      // produtos_alterados (conferencia)
      const { data: alteradosConf } = await supabase
        .from("produtos_alterados")
        .select("produto_id, tipo_alteracao")
        .eq("empresa_id", empresaId)
        .gte("created_at", inicioDia)
        .lte("created_at", fimDia)
        .limit(500)

      const produtosNfeIds = new Set<string>()
      if (entradasNfe) {
        for (const e of entradasNfe) {
          if (e.produto_id) produtosNfeIds.add(e.produto_id)
        }
      }
      // Incluir produtos de notas aceitas
      if (itensNfe) {
        for (const item of itensNfe) {
          if (item.produto_id) produtosNfeIds.add(item.produto_id)
        }
      }
      if (alteradosConf) {
        for (const a of alteradosConf) {
          if (a.tipo_alteracao === "ENTRADA_NOTA" && a.produto_id) produtosNfeIds.add(a.produto_id)
        }
      }

      const prodMap = new Map<string, any>()
      if (alterados) {
        for (const p of alterados) {
          // Determinar origem com prioridade: novo > nfe > pdv > cadastro
          let origem = "cadastro" // default: alteração manual no cadastro
          if (produtosNovosIds.has(p.id)) {
            origem = "novo"
          } else if (produtosNfeIds.has(p.id)) {
            origem = "nfe"
          } else if (produtosPdvIds.has(p.id)) {
            origem = "pdv"
          }
          prodMap.set(p.id, { ...p, origem })
        }
      }

      // Buscar dados de produtos de NFe que nao estao na lista
      const nfeIdsFaltando = Array.from(produtosNfeIds).filter(id => !prodMap.has(id))
      if (nfeIdsFaltando.length > 0) {
        for (let i = 0; i < nfeIdsFaltando.length; i += 100) {
          const batch = nfeIdsFaltando.slice(i, i + 100)
          const { data: prodNfe } = await supabase
            .from("produtos")
            .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, updated_at")
            .in("id", batch)
            .eq("ativo", true)
          if (prodNfe) {
            for (const p of prodNfe) {
              prodMap.set(p.id, { ...p, origem: "nfe" })
            }
          }
        }
      }

      const lista = Array.from(prodMap.values())
      setProdutosAlterados(lista)
      setTotalAlteracoes(lista.length)
    } catch {
      // silently fail
    } finally {
      setCarregandoAlteracoes(false)
    }
  }

  function imprimirRelatorioAlteracoes() {
    const listaFiltrada = filtroOrigemAlteracao === "todos"
      ? produtosAlterados
      : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)

    const dataFormatada = new Date(dataAlteracoes + "T12:00:00").toLocaleDateString("pt-BR")
    const origemLabels: Record<string, string> = {
      todos: "Todos",
      novo: "Novos Produtos",
      nfe: "Entrada de Notas",
      pdv: "Alteracoes PDV",
      cadastro: "Cadastro de Produtos"
    }
    const origemLabel = origemLabels[filtroOrigemAlteracao] || "Todos"

    const linhas = listaFiltrada.map((p: any, i: number) => `
      <tr style="border-bottom:1px solid #eee;">
        <td style="padding:4px 6px;font-size:11px;text-align:center;">${i + 1}</td>
        <td style="padding:4px 6px;font-size:11px;">${p.codigo}</td>
        <td style="padding:4px 6px;font-size:11px;">${p.codigo_barras || "-"}</td>
        <td style="padding:4px 6px;font-size:11px;">${p.descricao}</td>
        <td style="padding:4px 6px;font-size:11px;text-align:right;">R$ ${Number(p.preco_venda || 0).toFixed(2).replace(".", ",")}</td>
        <td style="padding:4px 6px;font-size:11px;text-align:center;">${p.origem === "novo" ? "Novo" : p.origem === "nfe" ? "NFe" : p.origem === "pdv" ? "PDV" : "Cadastro"}</td>
      </tr>
    `).join("")

    const html = `
      <html><head><title>Relatorio Alteracoes de Preco</title></head>
      <body style="font-family:Arial,sans-serif;padding:20px;">
        <h2 style="text-align:center;margin-bottom:2px;">Relatorio de Alteracoes de Preco</h2>
        <p style="text-align:center;color:#666;font-size:12px;margin-top:0;">
          Data: ${dataFormatada} | Filtro: ${origemLabel} | Total: ${listaFiltrada.length} produto(s)
        </p>
        <table style="width:100%;border-collapse:collapse;margin-top:10px;">
          <thead>
            <tr style="background:#f0f0f0;border-bottom:2px solid #333;">
              <th style="padding:6px;font-size:11px;text-align:center;width:30px;">#</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Codigo</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Cod.Barras</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Descricao</th>
              <th style="padding:6px;font-size:11px;text-align:right;">Preco Venda</th>
              <th style="padding:6px;font-size:11px;text-align:center;">Origem</th>
            </tr>
          </thead>
          <tbody>${linhas}</tbody>
        </table>
        <p style="text-align:right;font-size:10px;color:#999;margin-top:20px;">Impresso em ${new Date().toLocaleString("pt-BR")}</p>
      </body></html>
    `
    const w = window.open("", "_blank")
    if (w) {
      w.document.write(html)
      w.document.close()
      w.print()
    }
  }

  // SEGURANCA: Bloquear acesso se usuario nao tem empresa vinculada
  if (erroAcesso) {
    return (
      <PageLayout
        title="Produtos"
        subtitle="Acesso Negado"
        icon={<Package className="h-6 w-6" />}
        moduleIndex={0}
      >
        <div className="flex flex-col items-center justify-center py-20">
          <div className="bg-red-50 border border-red-200 rounded-lg p-8 max-w-md text-center">
            <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-red-800 mb-2">Acesso Negado</h2>
            <p className="text-red-600 mb-4">{erroAcesso}</p>
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Voltar ao Dashboard
            </Button>
          </div>
        </div>
      </PageLayout>
    )
  }
  
  return (
    <PageLayout
      title="Produtos"
      subtitle={`Gerenciar cadastro de produtos | Total: ${totalProdutos.toLocaleString("pt-BR")} produtos cadastrados`}
      icon={<Package className="h-6 w-6" />}
      moduleIndex={0}
    >
      {/* Acoes */}
      <div className="flex justify-end mb-4">
        <Button asChild>
          <Link href="/cadastros/produtos/novo">
            <Plus className="mr-2 h-4 w-4" />
            Novo Produto
          </Link>
        </Button>
      </div>

      {/* Busca e filtros */}
      <Card className="p-4 mb-4 border-slate-200 space-y-3">
        <div className="flex gap-2 items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Digite para filtrar por codigo, codigo de barras ou descricao..."
              value={query}
              onChange={handleSearchChange}
              className="pl-10"
              autoFocus
            />
            {searching && (
              <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-blue-500 animate-spin" />
            )}
          </div>
          {/* Paginação em blocos */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPaginaAtual(prev => Math.max(prev - 1, 0))
                setLinhaSelecionada(-1)
                tableContainerRef.current?.scrollTo({ top: 0 })
              }}
              disabled={paginaAtual === 0 || loading}
              className="h-8 px-2"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <div className="text-sm text-slate-600 whitespace-nowrap min-w-[140px] text-center">
              {totalProdutos > 0 ? (
                <>
                  <span className="font-medium">{primeiroProdutoBloco}-{ultimoProdutoBloco}</span>
                  <span className="text-slate-400"> de </span>
                  <span className="font-medium">{totalProdutos}</span>
                  {mostrarInativos && <span className="text-red-500 ml-1">(inativos)</span>}
                </>
              ) : (
                "Nenhum produto"
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setPaginaAtual(prev => Math.min(prev + 1, totalPaginas - 1))
                setLinhaSelecionada(-1)
                tableContainerRef.current?.scrollTo({ top: 0 })
              }}
              disabled={paginaAtual >= totalPaginas - 1 || loading}
              className="h-8 px-2"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Filtros adicionais */}
        <div className="flex flex-wrap gap-3 items-center border-t pt-3">
          {/* Filial */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-medium text-slate-600">Filial:</label>
            <select
              value={filtroFilial}
              onChange={(e) => { setFiltroFilial(e.target.value); setPaginaAtual(0); }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="">Todas</option>
              {filiais.map(f => (
                <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
              ))}
            </select>
          </div>

          {/* SubGrupo */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-medium text-slate-600">SubGrupo:</label>
            <select
              value={subgrupoFiltro}
              onChange={(e) => { setSubgrupoFiltro(e.target.value); setFiltrarSemSubgrupo(false); setPaginaAtual(0); }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
              disabled={filtrarSemSubgrupo}
            >
              <option value="">Todos</option>
              {subgrupos.map(s => (
                <option key={s.id} value={String(s.id)}>{s.descricao}</option>
              ))}
            </select>
          </div>

          {/* Sem Subgrupo */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={filtrarSemSubgrupo}
              onChange={(e) => { setFiltrarSemSubgrupo(e.target.checked); if (e.target.checked) setSubgrupoFiltro(""); setPaginaAtual(0); }}
              className="h-3.5 w-3.5 rounded border-slate-300"
            />
            <span className="text-xs font-medium text-slate-600">Sem Subgrupo</span>
          </label>

          {/* Estoque */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs font-medium text-slate-600">Estoque:</label>
            <select
              value={filtroEstoque}
              onChange={(e) => { setFiltroEstoque(e.target.value as any); setPaginaAtual(0); }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="todos">Todos</option>
              <option value="positivo">{"Estoque > 0"}</option>
              <option value="negativo">{"Estoque < 0"}</option>
              <option value="zero">{"Estoque = 0"}</option>
            </select>
          </div>

          {/* Inativos */}
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(e) => { setMostrarInativos(e.target.checked); setPaginaAtual(0); }}
              className="h-3.5 w-3.5 rounded border-slate-300"
            />
            <span className="text-xs font-medium text-slate-600">Mostrar inativos</span>
          </label>

          {/* Limpar filtros */}
          {(filtroFilial || subgrupoFiltro || filtroEstoque !== "todos" || mostrarInativos || filtrarSemSubgrupo) && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFiltroFilial("")
                setSubgrupoFiltro("")
                setFiltroEstoque("todos")
                setMostrarInativos(false)
                setFiltrarSemSubgrupo(false)
                setPaginaAtual(0)
              }}
              className="h-8 text-xs"
            >
              <X className="h-3 w-3 mr-1" />
              Limpar Filtros
            </Button>
          )}

          {/* Botao Alteracoes de Preco */}
          <button
            onClick={() => {
              setMostrarAlteracoes(!mostrarAlteracoes)
              if (!mostrarAlteracoes && produtosAlterados.length === 0) {
                carregarAlteracoesDoDia()
              }
            }}
            className="ml-auto flex items-center gap-1.5 text-xs text-amber-600 hover:text-amber-800 font-medium"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Alteracoes de Preco
            {totalAlteracoes > 0 && (
              <span className="bg-red-500 text-white rounded-full h-4 min-w-4 px-1 flex items-center justify-center text-[10px] font-bold">
                {totalAlteracoes}
              </span>
            )}
          </button>
        </div>

        {/* Secao de Alteracoes de Preco (expandivel) */}
        {mostrarAlteracoes && (
          <div className="border-t pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-800">Alteracoes de Preco</span>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dataAlteracoes}
                  onChange={(e) => {
                    setDataAlteracoes(e.target.value)
                    carregarAlteracoesDoDia(e.target.value)
                  }}
                  className="text-[10px] border rounded px-1.5 py-0.5 bg-white h-6"
                />
                <button type="button" onClick={() => carregarAlteracoesDoDia()} className="text-amber-600 hover:text-amber-800">
                  <RefreshCw className={`h-3.5 w-3.5 ${carregandoAlteracoes ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-amber-700">Filtrar:</label>
                <select
                  value={filtroOrigemAlteracao}
                  onChange={(e) => setFiltroOrigemAlteracao(e.target.value)}
                  className="text-[11px] border rounded px-1.5 py-0.5 bg-white text-amber-800 h-6"
                >
<option value="todos">Todos</option>
                    <option value="novo">Novos Produtos</option>
                    <option value="nfe">Entrada de Notas</option>
                    <option value="pdv">Alteracoes PDV</option>
                    <option value="cadastro">Cadastro de Produtos</option>
                  </select>
                <span className="text-[10px] text-amber-600">
                  ({(filtroOrigemAlteracao === "todos" ? produtosAlterados : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)).length})
                </span>
              </div>
              <button
                type="button"
                onClick={imprimirRelatorioAlteracoes}
                className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 font-medium bg-white border rounded px-2 py-0.5"
              >
                <Printer className="h-3 w-3" />
                Imprimir
              </button>
            </div>

            <div className="border rounded-lg bg-amber-50/50 max-h-[200px] overflow-y-auto">
              {(() => {
                const listaFiltrada = filtroOrigemAlteracao === "todos"
                  ? produtosAlterados
                  : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)
                return listaFiltrada.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-4">Nenhum produto alterado nesta data</p>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="bg-amber-100/50 sticky top-0">
                      <tr>
                        <th className="px-2 py-1 text-left font-medium text-amber-800">Codigo</th>
                        <th className="px-2 py-1 text-left font-medium text-amber-800">Cod.Barras</th>
                        <th className="px-2 py-1 text-left font-medium text-amber-800">Descricao</th>
                        <th className="px-2 py-1 text-right font-medium text-amber-800">Preco Venda</th>
                        <th className="px-2 py-1 text-center font-medium text-amber-800">Origem</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100">
                      {listaFiltrada.map((p: any) => (
                        <tr key={p.id} className="hover:bg-amber-50">
                          <td className="px-2 py-1 text-slate-700">{p.codigo}</td>
                          <td className="px-2 py-1 text-slate-500">{p.codigo_barras || "-"}</td>
                          <td className="px-2 py-1 font-medium text-slate-900 truncate max-w-[300px]">{p.descricao}</td>
                          <td className="px-2 py-1 text-right text-emerald-600 font-bold">
                            R$ {Number(p.preco_venda || 0).toFixed(2).replace(".", ",")}
                          </td>
<td className="px-2 py-1 text-center">
                              {p.origem === "novo" ? (
                                <span className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-[10px] font-medium">Novo</span>
                              ) : p.origem === "nfe" ? (
                                <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[10px] font-medium">NFe</span>
                              ) : p.origem === "pdv" ? (
                                <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded text-[10px] font-medium">PDV</span>
                              ) : (
                                <span className="px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded text-[10px] font-medium">Cadastro</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )
              })()}
            </div>
          </div>
        )}
      </Card>

      {/* Tabela com altura fixa e scroll */}
      <Card className="border-slate-200 flex flex-col" style={{ height: "calc(100vh - 380px)", minHeight: "300px" }}>
        {loading ? (
          <div className="flex items-center justify-center py-12 flex-1">
            <span className="text-slate-500">Carregando produtos...</span>
          </div>
        ) : (
          <div ref={tableContainerRef} className="overflow-auto flex-1">
            <table className="w-full">
              <thead className="bg-slate-100 border-b sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Código</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Cód. Barras</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Descrição</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-slate-900">NCM</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-slate-900">CSOSN</th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-slate-900">CFOP</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Unidade</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">Preço</th>
                  <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">
                    {filtroFilial ? `Estoque (${filiais.find(f => f.id === filtroFilial)?.codigo || "Filial"})` : "Estoque"}
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-semibold text-slate-900">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {produtos.map((produto, index) => (
                  <tr 
                    key={produto.id} 
                    data-row-index={index}
                    onClick={() => setLinhaSelecionada(index)}
                    className={`cursor-pointer transition-colors ${
                      linhaSelecionada === index 
                        ? "bg-blue-100 hover:bg-blue-100" 
                        : produto.ativo === false 
                          ? "bg-red-50 hover:bg-red-100 text-red-700"
                          : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-4 py-3 text-sm text-slate-900">{produto.codigo}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{produto.codigo_barras || "-"}</td>
                    <td className="px-4 py-3 text-sm font-medium">
                      <span className={produto.ativo === false ? "text-red-600" : "text-slate-900"}>
                        {produto.descricao}
                      </span>
                      {produto.ativo === false && (
                        <span className="ml-2 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded">INATIVO</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-center">
                      {produto.ncm?.codigo ? (
                        <span className="text-slate-700">{produto.ncm.codigo}</span>
                      ) : (
                        <span className="text-red-500 font-medium">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-center">
                      {produto.cst_icms?.codigo ? (
                        <span className="text-slate-700">{produto.cst_icms.codigo}</span>
                      ) : (
                        <span className="text-red-500 font-medium">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-center">
                      {produto.cfop?.codigo ? (
                        <span className="text-slate-700">{produto.cfop.codigo}</span>
                      ) : (
                        <span className="text-red-500 font-medium">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className="px-2 py-1 bg-slate-200 rounded text-xs">{produto.unidade || "UN"}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-slate-900">
                      {Number(produto.preco_venda || 0).toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </td>
                    <td className="px-4 py-3 text-sm text-right">
                      <button
                        onClick={() => setDialogProduto(produto)}
                        className="inline-flex items-center gap-1 text-slate-600 hover:text-blue-600 hover:underline cursor-pointer"
                        title="Clique para ver estoque por filial"
                      >
                        {(() => {
                          // Se filtro de filial ativo, mostrar estoque dessa filial
                          if (filtroFilial) {
                            const qtdFilial = estoqueFiliais[produto.id]?.[filtroFilial] ?? 0
                            return Number(qtdFilial).toLocaleString("pt-BR", { minimumFractionDigits: 3 })
                          }
                          // Senao, mostrar total
                          return Number(estoqueTotal[produto.id] ?? produto.estoque_atual ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 3 })
                        })()}
                        <Warehouse className="h-3 w-3 opacity-40" />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button variant="ghost" size="sm" asChild title="Editar produto">
                          <Link href={`/cadastros/produtos/${produto.id}/editar`}>
                            <Edit className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          title="Copiar produto"
                          onClick={() => router.push(`/cadastros/produtos/novo?copiar=${produto.id}`)}
                        >
                          <Copy className="h-4 w-4 text-emerald-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {produtos.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-sm text-slate-500">
                      Nenhum produto encontrado
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {/* Dialog Estoque por Filial */}
      <Dialog open={!!dialogProduto} onOpenChange={(open) => !open && setDialogProduto(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base">
              Estoque por Filial
            </DialogTitle>
          </DialogHeader>
          {dialogProduto && (
            <div className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg border">
                <p className="text-sm font-semibold text-slate-900">{dialogProduto.descricao}</p>
                <p className="text-xs text-slate-500">Codigo: {dialogProduto.codigo} | Barras: {dialogProduto.codigo_barras || "-"}</p>
              </div>

              <table className="w-full text-sm">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-slate-700">Filial</th>
                    <th className="px-3 py-2 text-right font-semibold text-slate-700">Estoque</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filiais.map(f => {
                    const qtd = estoqueFiliais[dialogProduto.id]?.[f.id] ?? 0
                    return (
                      <tr key={f.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-900">{f.codigo} - {f.nome}</td>
                        <td className={`px-3 py-2 text-right font-medium ${qtd > 0 ? "text-green-700" : qtd < 0 ? "text-red-600" : "text-slate-400"}`}>
                          {Number(qtd).toLocaleString("pt-BR", { minimumFractionDigits: 3 })}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-blue-50 border-t-2 border-blue-200">
                  <tr>
                    <td className="px-3 py-2 font-bold text-slate-900">Total Geral</td>
                    <td className="px-3 py-2 text-right font-bold text-blue-700">
                      {Number(estoqueTotal[dialogProduto.id] ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 3 })}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </PageLayout>
  )
}

export default function ProdutosPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <span className="text-slate-500">Carregando...</span>
        </div>
      }
    >
      <ProdutosContent />
    </Suspense>
  )
}
