"use client"

import React, { useState, useRef, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Search, Download, FileText, Upload, Check, X, Link2, Package, AlertCircle, CheckCircle, Clock, RefreshCw, Eye, CloudDownload, Settings, Loader2, Plus, Trash2, Edit, Ban, Printer, ChevronDown, DollarSign, Tag } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { toast } from "sonner"
import Link from "next/link"

interface NFeEntrada {
  id: number
  chave_nfe: string
  numero_nfe: string
  serie: string
  data_emissao: string
  fornecedor_nome: string
  fornecedor_cnpj: string
  fornecedor_uf?: string
  fornecedor_id: number | null
  valor_total: number
  status: string
  status_vinculacao: string
  cfop: string
  natureza_operacao: string
  protocolo: string
  financeiro_gerado?: boolean
}

interface NFeItem {
  id: number
  numero_item: number
  codigo_produto_nfe: string
  descricao_nfe: string
  ncm: string
  cfop: string
  unidade_nfe: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  valor_ipi?: number
  valor_icms_st?: number
  aliquota_icms?: number
  valor_icms?: number
  base_calculo_icms?: number
  cst_icms?: string
  vinculado: boolean
  produto_id: string | null
  produto_descricao?: string
  produto_codigo_barras?: string
  vinculacao_existente?: boolean
}

interface Produto {
  id: string
  codigo: string
  descricao: string
  unidade: string
  codigo_barras?: string
}

// Baixa NFe SEFAZ - Importar e vincular notas fiscais de entrada
export default function BaixaNFePage() {
  useBlockBrowserKeys()
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createBrowserClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [notas, setNotas] = useState<NFeEntrada[]>([])
  const [notaSelecionada, setNotaSelecionada] = useState<NFeEntrada | null>(null)
  const [itensNota, setItensNota] = useState<NFeItem[]>([])
  const [loading, setLoading] = useState(false)
  const [filtroStatus, setFiltroStatus] = useState<string>("TODOS")
  const [filtroFilial, setFiltroFilial] = useState<string>("TODAS")
  const [filtroFornecedor, setFiltroFornecedor] = useState<string>("TODOS")
  const [fornecedores, setFornecedores] = useState<{ id: string; nome: string }[]>([])
  const [filiais, setFiliais] = useState<{ id: string; nome: string; codigo: string }[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  
  // Filtro de período (default: últimos 3 dias)
  const [filtroDataInicio, setFiltroDataInicio] = useState<string>(() => {
    const d = new Date()
    d.setDate(d.getDate() - 3)
    return d.toISOString().split("T")[0]
  })
  const [filtroDataFim, setFiltroDataFim] = useState<string>(() => {
    return new Date().toISOString().split("T")[0]
  })

  // Modal vinculação
  const [showModalVinculacao, setShowModalVinculacao] = useState(false)
  const [itemParaVincular, setItemParaVincular] = useState<NFeItem | null>(null)
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(null)
  const [fatorConversao, setFatorConversao] = useState(1)

  // Modal cadastro produto rápido
  const [showModalCadastro, setShowModalCadastro] = useState(false)
  const [itemParaCadastrar, setItemParaCadastrar] = useState<NFeItem | null>(null)

  // Modal confirmar filial ao aceitar nota
  const [showModalFilial, setShowModalFilial] = useState(false)
  const [filiaisDisponiveis, setFiliaisDisponiveis] = useState<any[]>([])
  const [filialSelecionadaId, setFilialSelecionadaId] = useState<string>("")

  // Modal financeiro (duplicatas)
  const [showModalFinanceiro, setShowModalFinanceiro] = useState(false)
  const [duplicatasNota, setDuplicatasNota] = useState<{ numero: string; vencimento: string; valor: number }[]>([])
  const [tiposDespesa, setTiposDespesa] = useState<any[]>([])
  const [locaisPagamento, setLocaisPagamento] = useState<any[]>([])
  const [financeiroData, setFinanceiroData] = useState({ tipo_despesa_id: "", local_pagamento_id: "" })
  const [numeroParcelas, setNumeroParcelas] = useState(1)
  const [carenciaDias, setCarenciaDias] = useState(0)
  const [prazoMedioDias, setPrazoMedioDias] = useState(30)
  const [novoProduto, setNovoProduto] = useState({
    codigo: "",
    descricao: "",
    descricao_resumida: "",
    unidade: "",
    preco_custo: 0,
    preco_venda: 0,
    margem_lucro: 30,
    ncm: "",
    referencia: "",
    codigo_barras: "",
  })
  const [salvandoProduto, setSalvandoProduto] = useState(false)

  // Modal detalhes nota
  const [showModalDetalhes, setShowModalDetalhes] = useState(false)
  
  // Consulta SEFAZ
  const [consultandoSefaz, setConsultandoSefaz] = useState(false)
  const [mensagemSefaz, setMensagemSefaz] = useState<{ tipo: 'sucesso' | 'erro' | 'info' | 'aviso', texto: string } | null>(null)

  // Modal exclusão de nota
  const [showModalExclusao, setShowModalExclusao] = useState(false)
  const [motivoExclusao, setMotivoExclusao] = useState("")
  const [excluindoNota, setExcluindoNota] = useState(false)

  // Modal edição de item
  const [showModalEditarItem, setShowModalEditarItem] = useState(false)
  const [itemParaEditar, setItemParaEditar] = useState<NFeItem | null>(null)

  // Modal adicionar item (igual ao importar-xml)
  const [showAddItem, setShowAddItem] = useState(false)
  const [novoItem, setNovoItem] = useState({
    codigo_produto_nfe: "",
    descricao_nfe: "",
    ncm: "",
    cfop: "1102",
    unidade_nfe: "UN",
    quantidade: 1,
    valor_unitario: 0,
  })
  const [produtoVinculadoId, setProdutoVinculadoId] = useState<string | null>(null)
  const [buscandoProduto, setBuscandoProduto] = useState(false)

  // Consulta de produtos para adicionar item
  const [showConsultaProduto, setShowConsultaProduto] = useState(false)
  const [consultaProdutoTermo, setConsultaProdutoTermo] = useState("")
  const [consultaProdutoResultados, setConsultaProdutoResultados] = useState<any[]>([])

  // Cadastro rápido de produto para adicionar item
  const [showNovoProdutoAdd, setShowNovoProdutoAdd] = useState(false)
  const [novoProdAddCodigo, setNovoProdAddCodigo] = useState("")
  const [novoProdAddDescricao, setNovoProdAddDescricao] = useState("")
  const [novoProdAddUnidade, setNovoProdAddUnidade] = useState("UN")
  const [novoProdAddNCM, setNovoProdAddNCM] = useState("")
  const [novoProdAddCusto, setNovoProdAddCusto] = useState("")
  const [novoProdAddErro, setNovoProdAddErro] = useState("")
  const [salvandoProdutoAdd, setSalvandoProdutoAdd] = useState(false)

  useEffect(() => {
    async function loadEmpresa() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      // Buscar empresa_id via company_users (padrao do sistema)
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
      } else {
        // Fallback para operadores
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("id", user.id)
          .maybeSingle()
        if (operador?.empresa_id) setEmpresaId(operador.empresa_id)
      }
    }
    loadEmpresa()
  }, [])

  useEffect(() => {
    if (empresaId) {
      carregarNotas()
      // Carregar filiais para o filtro
      supabase
        .from("filiais")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativa", true)
        .order("codigo")
        .then(({ data }) => {
          if (data) setFiliais(data)
        })

      // Carregar tipos de despesa (tabela despesas) e locais de pagamento para modal financeiro
      supabase.from("despesas").select("id, descricao").eq("empresa_id", empresaId).eq("status", "ATIVO").order("descricao")
        .then(({ data }) => { if (data) setTiposDespesa(data) })
      supabase.from("locais_cobranca").select("id, nome").eq("empresa_id", empresaId).eq("ativo", true).order("nome")
        .then(({ data }) => { if (data) setLocaisPagamento(data) })
      
      // Carregar fornecedores distintos das notas
      supabase.from("nfe_entrada").select("fornecedor_id, fornecedor_nome").eq("empresa_id", empresaId)
        .then(({ data }) => {
          if (data) {
            const uniqueFornecedores = Array.from(
              new Map<string, { id: string; nome: string }>(
                data
                  .filter((n: any) => n.fornecedor_nome)
                  .map((n: any) => [n.fornecedor_nome, { id: String(n.fornecedor_id || n.fornecedor_nome), nome: n.fornecedor_nome }]),
              ).values(),
            )
            setFornecedores(uniqueFornecedores.sort((a, b) => a.nome.localeCompare(b.nome)))
          }
        })
    }
  }, [filtroStatus, filtroFilial, filtroFornecedor, filtroDataInicio, filtroDataFim, empresaId])

  // Verificar se deve abrir modal financeiro automaticamente (vindo da conferência)
  useEffect(() => {
    const abrirFinanceiroId = searchParams.get("abrirFinanceiro")
    console.log("[v0] Verificando param abrirFinanceiro:", abrirFinanceiroId, "notas:", notas.length)
    if (abrirFinanceiroId && notas.length > 0) {
      const notaParaFinanceiro = notas.find(n => n.id === Number(abrirFinanceiroId))
      console.log("[v0] Nota para financeiro encontrada:", notaParaFinanceiro?.id, notaParaFinanceiro?.numero_nfe)
      if (notaParaFinanceiro) {
        setNotaSelecionada(notaParaFinanceiro)
        // Limpar o parâmetro da URL primeiro
        router.replace("/compras/baixa-nfe")
        // Abrir modal financeiro com a nota diretamente após delay
        setTimeout(async () => {
          console.log("[v0] Abrindo modal financeiro para nota:", notaParaFinanceiro.id)
          // Buscar XML da nota para extrair duplicatas
          const { data: notaXml } = await supabase
            .from("nfe_entrada")
            .select("xml_content")
            .eq("id", notaParaFinanceiro.id)
            .single()
          
          if (notaXml?.xml_content) {
            try {
              const parser = new DOMParser()
              const xml = parser.parseFromString(notaXml.xml_content, "text/xml")
              const dups = xml.querySelectorAll("dup")
              const duplicatas: { numero: string; vencimento: string; valor: number }[] = []
              dups.forEach((dup) => {
                const nDup = dup.querySelector("nDup")?.textContent || ""
                const dVenc = dup.querySelector("dVenc")?.textContent || ""
                const vDup = parseFloat(dup.querySelector("vDup")?.textContent || "0")
                if (nDup || dVenc) {
                  duplicatas.push({ numero: nDup, vencimento: dVenc, valor: vDup })
                }
              })
              if (duplicatas.length > 0) {
                setDuplicatasNota(duplicatas)
              } else {
                // Gerar uma duplicata padrão
                setDuplicatasNota([{ numero: "001", vencimento: new Date().toISOString().split("T")[0], valor: notaParaFinanceiro.valor_total || 0 }])
              }
            } catch {
              setDuplicatasNota([{ numero: "001", vencimento: new Date().toISOString().split("T")[0], valor: notaParaFinanceiro.valor_total || 0 }])
            }
          } else {
            setDuplicatasNota([{ numero: "001", vencimento: new Date().toISOString().split("T")[0], valor: notaParaFinanceiro.valor_total || 0 }])
          }
          // Modal do financeiro será aberto quando existir
        }, 800)
      }
    }
  }, [notas, searchParams])

  async function carregarNotas() {
    setLoading(true)
    let query = supabase
      .from("nfe_entrada")
      .select("*")
      .order("data_emissao", { ascending: false })

    if (empresaId) {
      query = query.eq("empresa_id", empresaId)
    }

    if (filtroStatus !== "TODOS") {
      query = query.eq("status", filtroStatus)
    }

    if (filtroFilial !== "TODAS") {
      query = query.eq("filial_id", filtroFilial)
    }
    
    if (filtroFornecedor !== "TODOS") {
      query = query.eq("fornecedor_nome", filtroFornecedor)
    }
    
    // Filtro por período de data de emissão
    if (filtroDataInicio) {
      query = query.gte("data_emissao", filtroDataInicio)
    }
    if (filtroDataFim) {
      query = query.lte("data_emissao", filtroDataFim)
    }

    const { data } = await query.limit(100)
    
    // Buscar também notas ACEITAS que estão fora do período (pendentes de lançamento)
    // para que o usu��rio não perca notas aceitas mas não lançadas
    if (filtroStatus === "TODOS" && empresaId) {
      const { data: notasAceitas } = await supabase
        .from("nfe_entrada")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("status", "ACEITA")
        .limit(20)
      
      if (notasAceitas && notasAceitas.length > 0) {
        // Adicionar notas aceitas que não estão já no resultado
        const idsExistentes = new Set((data || []).map(n => n.id))
        const notasAdicionais = notasAceitas.filter(n => !idsExistentes.has(n.id))
        if (notasAdicionais.length > 0) {
          // Inserir no início da lista
          data?.unshift(...notasAdicionais)
        }
      }
    }
    if (data) setNotas(data)
    setLoading(false)
  }

  // Função para gerar relatório de entradas
  async function gerarRelatorioEntradas(tipo: "por_nota" | "alfabetico" | "por_fornecedor") {
    setLoading(true)
    
    try {
      console.log("[v0] Relatório - empresaId:", empresaId)
      console.log("[v0] Relatório - filtroFilial:", filtroFilial)
      console.log("[v0] Relatório - filtroStatus:", filtroStatus)
      console.log("[v0] Relatório - filtroDataInicio:", filtroDataInicio)
      console.log("[v0] Relatório - filtroDataFim:", filtroDataFim)
      
      if (!empresaId) {
        alert("Erro: Empresa não identificada. Faça login novamente.")
        setLoading(false)
        return
      }
      
      // Buscar todas as notas do período - usando os filtros da tela
      let queryNotas = supabase
        .from("nfe_entrada")
        .select("id, numero_nfe, serie, data_emissao, fornecedor_nome, fornecedor_cnpj, valor_total, filial_id, status")
        .eq("empresa_id", empresaId) // SEMPRE filtrar por empresa
      if (filtroFilial && filtroFilial !== "TODAS") queryNotas = queryNotas.eq("filial_id", filtroFilial)
      // Se filtro de status �� "TODOS", busca todas. Caso contrário usa o filtro selecionado
      if (filtroStatus && filtroStatus !== "TODOS") {
        queryNotas = queryNotas.eq("status", filtroStatus)
      }
      // Se "TODOS", não adiciona filtro de status - busca todas as notas
      if (filtroDataInicio) queryNotas = queryNotas.gte("data_emissao", `${filtroDataInicio}T00:00:00`)
      if (filtroDataFim) queryNotas = queryNotas.lte("data_emissao", `${filtroDataFim}T23:59:59`)
      
      const { data: notasData, error: errNotas } = await queryNotas.order("data_emissao", { ascending: true })
      
      console.log("[v0] Relatório - Query notas executada")
      console.log("[v0] Relatório - Erro notas:", errNotas)
      console.log("[v0] Relatório - Notas encontradas:", notasData?.length || 0)
      
      if (errNotas) {
        alert("Erro ao buscar notas: " + errNotas.message)
        setLoading(false)
        return
      }
      
      if (!notasData || notasData.length === 0) {
        const statusMsg = filtroStatus === "TODOS" ? "todas as notas" : filtroStatus
        alert(`Nenhuma nota com status "${statusMsg}" encontrada no periodo selecionado.\n\nVerifique os filtros de data, filial e status.`)
        setLoading(false)
        return
      }
      
      // Buscar itens de todas as notas - garantir que IDs são números
      // Garantir que os IDs são do tipo correto (bigint pode vir como string do Supabase)
      const notaIds = notasData.map(n => typeof n.id === 'string' ? parseInt(n.id, 10) : n.id)
      console.log("[v0] Buscando itens para notas IDs:", notaIds, "tipos:", notaIds.map(id => typeof id))
      
      // Buscar TODOS os itens das notas usando filter com or
      const { data: itensData, error: errItens } = await supabase
        .from("nfe_entrada_itens")
        .select("nfe_entrada_id, codigo_produto_nfe, descricao_nfe, unidade_nfe, quantidade, valor_unitario, valor_total, produto_id")
        .in("nfe_entrada_id", notaIds)
      
      console.log("[v0] Resultado busca itens - erro:", errItens)
      console.log("[v0] Resultado busca itens - total:", itensData?.length || 0)
      
      if (errItens) {
        console.error("[v0] Erro detalhado:", JSON.stringify(errItens))
        alert(`Erro ao buscar itens: ${errItens.message}`)
        setLoading(false)
        return
      }
      
      if (!itensData || itensData.length === 0) {
        alert(`Nenhum item encontrado nas notas do periodo.\n\nNotas encontradas: ${notasData.length}\nIDs das notas: ${notaIds.slice(0, 5).join(", ")}${notaIds.length > 5 ? "..." : ""}\nVerifique se os itens foram importados corretamente.`)
        setLoading(false)
        return
      }
      
      // Buscar produtos vinculados para obter preço de venda, margem e código de barras
      const produtoIds = [...new Set(itensData.filter(i => i.produto_id).map(i => i.produto_id))]
      let produtosMap: Record<string, { codigo_barras: string; preco_custo: number; preco_venda: number; margem_lucro: number; unidade_medida: string }> = {}
      if (produtoIds.length > 0) {
        const { data: produtosData } = await supabase
          .from("produtos")
          .select("id, codigo_barras, preco_custo, preco_venda, margem_lucro, unidade_medida")
          .in("id", produtoIds)
        if (produtosData) {
          produtosData.forEach(p => {
            produtosMap[p.id] = { 
              codigo_barras: p.codigo_barras || "", 
              preco_custo: p.preco_custo || 0, 
              preco_venda: p.preco_venda || 0, 
              margem_lucro: p.margem_lucro || 0,
              unidade_medida: p.unidade_medida || "UN"
            }
          })
        }
      }
      
      // Criar mapa de notas
      const notasMap: Record<number, typeof notasData[0]> = {}
      notasData.forEach(n => { notasMap[n.id] = n })
      
      // Buscar nome da filial para o cabeçalho
      let filialNome = "Todas as Filiais"
      const separarPorFilial = !filtroFilial || filtroFilial === "TODAS"
      if (filtroFilial && filtroFilial !== "TODAS") {
        const filialEncontrada = filiais.find(f => f.id === filtroFilial)
        filialNome = filialEncontrada ? `${filialEncontrada.codigo} - ${filialEncontrada.nome}` : filtroFilial
      }
      
      // Criar mapa de filiais para separação
      const filiaisMap: Record<string, string> = {}
      filiais.forEach(f => { filiaisMap[f.id] = `${f.codigo} - ${f.nome}` })
      
      // Agrupar notas por filial se necessário
      const notasPorFilial: Record<string, typeof notasData> = {}
      if (separarPorFilial) {
        notasData.forEach(nota => {
          const filId = nota.filial_id || "sem_filial"
          if (!notasPorFilial[filId]) notasPorFilial[filId] = []
          notasPorFilial[filId].push(nota)
        })
      } else {
        notasPorFilial[filtroFilial] = notasData
      }
      
      // Montar conteúdo do relatório - MODO PAISAGEM
      let html = `
        <html>
        <head>
          <title>Relatorio de Entradas</title>
          <style>
            @page { size: landscape; margin: 10mm; }
            body { font-family: Arial, sans-serif; font-size: 9px; margin: 10px; }
            h1 { font-size: 14px; text-align: center; margin-bottom: 3px; }
            h2 { font-size: 11px; margin-top: 12px; margin-bottom: 4px; border-bottom: 1px solid #333; padding-bottom: 2px; }
            .header-info { text-align: center; font-size: 9px; color: #444; margin-bottom: 8px; }
            .periodo { font-size: 9px; color: #666; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 8px; }
            th, td { border: 1px solid #bbb; padding: 2px 4px; text-align: left; }
            th { background: #e0e0e0; font-weight: bold; font-size: 8px; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .total-row { background: #d0d0d0; font-weight: bold; }
            .fornecedor-info { font-size: 9px; margin-bottom: 4px; }
            .ean { font-family: monospace; font-size: 8px; }
            @media print { 
              body { margin: 5px; }
              @page { size: landscape; margin: 8mm; }
            }
          </style>
        </head>
        <body>
      `
      
      const formatCurrency = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      const formatDate = (d: string) => d ? new Date(d + "T00:00:00").toLocaleDateString("pt-BR") : "-"
      const formatNumber = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      
      if (tipo === "por_nota") {
        html += `<h1>Relatorio de Entradas por Nota Fiscal</h1>`
        html += `<div class="header-info"><span class="periodo">Periodo: ${formatDate(filtroDataInicio)} a ${formatDate(filtroDataFim)}</span> | Total de Notas: ${notasData.length}</div>`
        
        // Iterar por filial
        for (const [filId, notasFilial] of Object.entries(notasPorFilial)) {
          const nomeFilial = filiaisMap[filId] || filialNome
          const totalFilial = notasFilial.reduce((acc, n) => acc + (n.valor_total || 0), 0)
          
          html += `<div style="background:#1e3a5f;color:#fff;padding:8px;margin-top:15px;font-size:12px;font-weight:bold;">
            FILIAL: ${nomeFilial} | ${notasFilial.length} nota(s) | Total: ${formatCurrency(totalFilial)}
          </div>`
          
          for (const nota of notasFilial) {
            const itensNota = itensData.filter(i => i.nfe_entrada_id === nota.id)
            html += `<h2>NFe ${nota.numero_nfe}/${nota.serie} - ${formatDate(nota.data_emissao)}</h2>`
            html += `<div class="fornecedor-info"><strong>Fornecedor:</strong> ${nota.fornecedor_nome} | CNPJ: ${nota.fornecedor_cnpj}</div>`
            html += `<table>
              <thead><tr>
                <th style="width:100px">EAN</th>
                <th>Descricao</th>
                <th class="text-center" style="width:35px">Un</th>
                <th class="text-center" style="width:45px">Qtd</th>
                <th class="text-right" style="width:65px">P.Custo</th>
                <th class="text-right" style="width:65px">Total</th>
                <th class="text-right" style="width:65px">P.Venda</th>
                <th class="text-right" style="width:50px">Margem</th>
              </tr></thead>
              <tbody>`
            for (const item of itensNota) {
              const prod = item.produto_id ? produtosMap[item.produto_id] : null
              const ean = prod?.codigo_barras || item.codigo_produto_nfe || "-"
              const unidade = item.unidade_nfe || prod?.unidade_medida || "UN"
              const precoCusto = item.valor_unitario || 0
              const precoVenda = prod?.preco_venda || 0
              const margem = prod?.margem_lucro || 0
              html += `<tr>
                <td class="ean">${ean}</td>
                <td>${item.descricao_nfe}</td>
                <td class="text-center">${unidade}</td>
                <td class="text-center">${formatNumber(item.quantidade || 0)}</td>
                <td class="text-right">${formatCurrency(precoCusto)}</td>
                <td class="text-right">${formatCurrency(item.valor_total || 0)}</td>
                <td class="text-right">${precoVenda > 0 ? formatCurrency(precoVenda) : "-"}</td>
                <td class="text-right">${margem > 0 ? margem.toFixed(2) + "%" : "-"}</td>
              </tr>`
            }
            html += `<tr class="total-row">
              <td colspan="5">Total da Nota (${itensNota.length} itens)</td>
              <td class="text-right">${formatCurrency(nota.valor_total || 0)}</td>
              <td colspan="2"></td>
            </tr>`
            html += `</tbody></table>`
          }
        }
        
      } else if (tipo === "alfabetico") {
        html += `<h1>Relatorio de Entradas - Ordem Alfabetica</h1>`
        html += `<div class="header-info"><span class="periodo">Periodo: ${formatDate(filtroDataInicio)} a ${formatDate(filtroDataFim)}</span></div>`
        
        // Iterar por filial
        for (const [filId, notasFilial] of Object.entries(notasPorFilial)) {
          const nomeFilial = filiaisMap[filId] || filialNome
          const notaIdsFilial = notasFilial.map(n => n.id)
          const itensFilial = itensData.filter(i => notaIdsFilial.includes(i.nfe_entrada_id))
          
          // Agrupar por descrição
          const produtosAgrupados: Record<string, { ean: string; unidade: string; quantidade: number; valor_custo_unit: number; valor_total: number; preco_venda: number; margem: number }> = {}
          for (const item of itensFilial) {
            const desc = item.descricao_nfe
            const prod = item.produto_id ? produtosMap[item.produto_id] : null
            if (!produtosAgrupados[desc]) {
              produtosAgrupados[desc] = { 
                ean: prod?.codigo_barras || item.codigo_produto_nfe || "-",
                unidade: item.unidade_nfe || prod?.unidade_medida || "UN",
                quantidade: 0, 
                valor_custo_unit: item.valor_unitario || 0,
                valor_total: 0, 
                preco_venda: prod?.preco_venda || 0, 
                margem: prod?.margem_lucro || 0 
              }
            }
            produtosAgrupados[desc].quantidade += item.quantidade || 0
            produtosAgrupados[desc].valor_total += item.valor_total || 0
          }
          
          const produtosOrdenados = Object.entries(produtosAgrupados).sort((a, b) => a[0].localeCompare(b[0]))
          const totalFilial = Object.values(produtosAgrupados).reduce((acc, p) => acc + p.valor_total, 0)
          
          html += `<div style="background:#1e3a5f;color:#fff;padding:8px;margin-top:15px;font-size:12px;font-weight:bold;">
            FILIAL: ${nomeFilial} | ${produtosOrdenados.length} produto(s) | Total: ${formatCurrency(totalFilial)}
          </div>`
          
          html += `<table>
            <thead><tr>
              <th style="width:100px">EAN</th>
              <th>Descricao</th>
              <th class="text-center" style="width:35px">Un</th>
              <th class="text-center" style="width:50px">Qtd Total</th>
              <th class="text-right" style="width:65px">P.Custo</th>
              <th class="text-right" style="width:75px">Vlr Total</th>
              <th class="text-right" style="width:65px">P.Venda</th>
              <th class="text-right" style="width:50px">Margem</th>
            </tr></thead>
            <tbody>`
          let totalGeral = 0
          let qtdItens = 0
          for (const [desc, dados] of produtosOrdenados) {
            totalGeral += dados.valor_total
            qtdItens++
            html += `<tr>
              <td class="ean">${dados.ean}</td>
              <td>${desc}</td>
              <td class="text-center">${dados.unidade}</td>
              <td class="text-center">${formatNumber(dados.quantidade)}</td>
              <td class="text-right">${formatCurrency(dados.valor_custo_unit)}</td>
              <td class="text-right">${formatCurrency(dados.valor_total)}</td>
              <td class="text-right">${dados.preco_venda > 0 ? formatCurrency(dados.preco_venda) : "-"}</td>
              <td class="text-right">${dados.margem > 0 ? dados.margem.toFixed(2) + "%" : "-"}</td>
            </tr>`
          }
          html += `<tr class="total-row">
            <td colspan="5">Total Filial (${qtdItens} produtos)</td>
            <td class="text-right">${formatCurrency(totalGeral)}</td>
            <td colspan="2"></td>
          </tr>`
          html += `</tbody></table>`
        }
        
      } else if (tipo === "por_fornecedor") {
        html += `<h1>Relatorio de Entradas por Fornecedor</h1>`
        html += `<div class="header-info"><span class="periodo">Periodo: ${formatDate(filtroDataInicio)} a ${formatDate(filtroDataFim)}</span></div>`
        
        // Iterar por filial
        for (const [filId, notasFilial] of Object.entries(notasPorFilial)) {
          const nomeFilial = filiaisMap[filId] || filialNome
          const notaIdsFilial = notasFilial.map(n => n.id)
          const itensFilial = itensData.filter(i => notaIdsFilial.includes(i.nfe_entrada_id))
          const totalFilial = notasFilial.reduce((acc, n) => acc + (n.valor_total || 0), 0)
          
          html += `<div style="background:#1e3a5f;color:#fff;padding:8px;margin-top:15px;font-size:12px;font-weight:bold;">
            FILIAL: ${nomeFilial} | ${notasFilial.length} nota(s) | Total: ${formatCurrency(totalFilial)}
          </div>`
          
          // Agrupar por fornecedor para esta filial
          const porFornecedor: Record<string, { cnpj: string; notas: number[]; itens: typeof itensData }> = {}
          for (const nota of notasFilial) {
            const fornNome = nota.fornecedor_nome || "SEM FORNECEDOR"
            if (!porFornecedor[fornNome]) {
              porFornecedor[fornNome] = { cnpj: nota.fornecedor_cnpj || "", notas: [], itens: [] }
            }
            porFornecedor[fornNome].notas.push(nota.id)
          }
          for (const item of itensFilial) {
            const nota = notasMap[item.nfe_entrada_id]
            const fornNome = nota?.fornecedor_nome || "SEM FORNECEDOR"
            if (porFornecedor[fornNome]) {
              porFornecedor[fornNome].itens.push(item)
            }
          }
          
          const fornecedoresOrdenados = Object.entries(porFornecedor).sort((a, b) => a[0].localeCompare(b[0]))
          
          for (const [fornecedor, dados] of fornecedoresOrdenados) {
            // Agrupar itens por descrição
            const itensAgrupados: Record<string, { ean: string; unidade: string; quantidade: number; valor_custo_unit: number; valor_total: number; preco_venda: number; margem: number }> = {}
            for (const item of dados.itens) {
              const desc = item.descricao_nfe
              const prod = item.produto_id ? produtosMap[item.produto_id] : null
              if (!itensAgrupados[desc]) {
                itensAgrupados[desc] = { 
                  ean: prod?.codigo_barras || item.codigo_produto_nfe || "-",
                  unidade: item.unidade_nfe || prod?.unidade_medida || "UN",
                  quantidade: 0, 
                  valor_custo_unit: item.valor_unitario || 0,
                  valor_total: 0, 
                  preco_venda: prod?.preco_venda || 0, 
                  margem: prod?.margem_lucro || 0 
                }
              }
              itensAgrupados[desc].quantidade += item.quantidade || 0
              itensAgrupados[desc].valor_total += item.valor_total || 0
            }
            
            const itensOrdenados = Object.entries(itensAgrupados).sort((a, b) => a[0].localeCompare(b[0]))
            
            html += `<h2>${fornecedor}</h2>`
            html += `<div class="fornecedor-info">CNPJ: ${dados.cnpj} | ${dados.notas.length} nota(s)</div>`
            html += `<table>
              <thead><tr>
                <th style="width:100px">EAN</th>
                <th>Descricao</th>
                <th class="text-center" style="width:35px">Un</th>
                <th class="text-center" style="width:50px">Qtd</th>
                <th class="text-right" style="width:65px">P.Custo</th>
                <th class="text-right" style="width:75px">Vlr Total</th>
                <th class="text-right" style="width:65px">P.Venda</th>
                <th class="text-right" style="width:50px">Margem</th>
              </tr></thead>
              <tbody>`
            let totalFornecedor = 0
            for (const [desc, item] of itensOrdenados) {
              totalFornecedor += item.valor_total
              html += `<tr>
                <td class="ean">${item.ean}</td>
                <td>${desc}</td>
                <td class="text-center">${item.unidade}</td>
                <td class="text-center">${formatNumber(item.quantidade)}</td>
                <td class="text-right">${formatCurrency(item.valor_custo_unit)}</td>
                <td class="text-right">${formatCurrency(item.valor_total)}</td>
                <td class="text-right">${item.preco_venda > 0 ? formatCurrency(item.preco_venda) : "-"}</td>
                <td class="text-right">${item.margem > 0 ? item.margem.toFixed(2) + "%" : "-"}</td>
              </tr>`
            }
            html += `<tr class="total-row">
              <td colspan="5">Total ${fornecedor} (${itensOrdenados.length} produtos)</td>
              <td class="text-right">${formatCurrency(totalFornecedor)}</td>
              <td colspan="2"></td>
            </tr>`
            html += `</tbody></table>`
          }
        }
      }
      
      html += `<div style="text-align:center; font-size:8px; color:#888; margin-top:10px;">Gerado em ${new Date().toLocaleString("pt-BR")}</div>`
      html += `</body></html>`
      
      // Abrir janela de impressão
      const printWindow = window.open("", "_blank")
      if (printWindow) {
        printWindow.document.write(html)
        printWindow.document.close()
        setTimeout(() => printWindow.print(), 500)
      }
    } catch (error) {
      console.error("Erro ao gerar relatorio:", error)
      alert("Erro ao gerar relatorio: " + (error as Error).message)
    }
    setLoading(false)
  }

  async function carregarItensNota(notaId: number) {
    const { data } = await supabase
      .from("nfe_entrada_itens")
      .select("*")
      .eq("nfe_entrada_id", notaId)
      .order("numero_item")

    if (data) {
      // Buscar descrições, código de barras e verificar se já existe vinculação cadastrada
      const itensComProdutos = await Promise.all(
        data.map(async (item) => {
          let produtoInfo: { descricao?: string; codigo_barras?: string } | null = null
          let vinculacaoExistente = false
          
          // Se já está vinculado, buscar dados do produto
          if (item.produto_id) {
            const { data: produto } = await supabase
              .from("produtos")
              .select("descricao, codigo_barras")
              .eq("id", item.produto_id)
              .single()
            produtoInfo = produto
            vinculacaoExistente = true
          } else {
            // Se não está vinculado, verificar se existe vinculação na tabela nfe_vinculacao_produtos
            // Buscar fornecedor_id da nota para filtrar corretamente
            const fornecedorIdNota = notaSelecionada?.fornecedor_id
            let query = supabase
              .from("nfe_vinculacao_produtos")
              .select("produto_id, fator_conversao, produtos:produto_id(descricao, codigo_barras)")
              .eq("codigo_produto_nfe", item.codigo_produto_nfe)
              .eq("ativo", true)
            
            // Filtrar por fornecedor se disponível
            if (fornecedorIdNota) {
              query = query.eq("fornecedor_id", fornecedorIdNota)
            }
            
            const { data: vinculacao } = await query.maybeSingle()
            
            if (vinculacao?.produto_id) {
              vinculacaoExistente = true
              produtoInfo = ((vinculacao as any).produtos as { descricao?: string; codigo_barras?: string } | undefined) || null
              
              // ATUALIZAR AUTOMATICAMENTE o item da NFe com a vinculação existente
              await supabase
                .from("nfe_entrada_itens")
                .update({
                  produto_id: vinculacao.produto_id,
                  vinculado: true,
                  fator_conversao: vinculacao.fator_conversao || 1
                })
                .eq("id", item.id)
              
              // Atualizar item local com o produto_id
              item.produto_id = vinculacao.produto_id
              item.vinculado = true
            }
          }
          
          return { 
            ...item, 
            vinculado: item.vinculado || vinculacaoExistente,
            produto_descricao: produtoInfo?.descricao,
            produto_codigo_barras: produtoInfo?.codigo_barras,
            vinculacao_existente: vinculacaoExistente
          }
        })
      )
      setItensNota(itensComProdutos)
      
      // Verificar se todos os itens estão vinculados e atualizar status_vinculacao (NÃO o status principal)
      // IMPORTANTE: Não sobrescrever status de notas já processadas (ACEITA, LANCADA, CANCELADA)
      const todosVinculados = itensComProdutos.every(i => i.vinculado || i.vinculacao_existente)
      const algumVinculado = itensComProdutos.some(i => i.vinculado || i.vinculacao_existente)
      
      // Buscar status atual da nota para n������������������������������o sobrescrever se já foi processada
      const { data: notaAtual } = await supabase
        .from("nfe_entrada")
        .select("status")
        .eq("id", notaId)
        .single()
      
      const statusProtegidos = ["ACEITA", "LANCADA", "CANCELADA"]
      const deveAtualizarStatus = notaAtual && !statusProtegidos.includes(notaAtual.status)
      
      if (todosVinculados && itensComProdutos.length > 0) {
        const updateData: any = { status_vinculacao: "100% Vinculado" }
        if (deveAtualizarStatus) {
          updateData.status = "VINCULADA"
        }
        await supabase.from("nfe_entrada").update(updateData).eq("id", notaId)
        // Atualizar nota selecionada localmente (mantendo o status original se protegido)
        setNotaSelecionada(prev => prev ? { 
          ...prev, 
          status_vinculacao: "100% Vinculado", 
          status: deveAtualizarStatus ? "VINCULADA" : prev.status 
        } : null)
        setNotas(prev => prev.map(n => n.id === notaId ? { 
          ...n, 
          status_vinculacao: "100% Vinculado",
          status: deveAtualizarStatus ? "VINCULADA" : n.status
        } : n))
      } else if (algumVinculado) {
        await supabase.from("nfe_entrada").update({ status_vinculacao: "Parcialmente" }).eq("id", notaId)
        setNotaSelecionada(prev => prev ? { ...prev, status_vinculacao: "Parcialmente" } : null)
        setNotas(prev => prev.map(n => n.id === notaId ? { ...n, status_vinculacao: "Parcialmente" } : n))
      }
    }
  }

  // Reprocessar itens a partir do XML salvo (para notas que perderam itens)
  async function reprocessarItensXML(notaId: number) {
    setLoading(true)
    try {
      const { data: nota } = await supabase
        .from("nfe_entrada")
        .select("id, xml_content, chave_nfe, filial_id")
        .eq("id", notaId)
        .single()

      if (!nota?.xml_content) {
        // Se nao tem XML salvo, tentar baixar do SEFAZ
        if (nota?.chave_nfe) {
          setMensagemSefaz({ tipo: "info", texto: "XML nao encontrado. Tentando baixar do SEFAZ..." })
          
          let filialId = nota.filial_id
          if (!filialId && filiais.length > 0) {
            filialId = filiais[0].id
          }
          
          try {
            const res = await fetch("/api/sefaz/consultar-nfe", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filial_id: filialId, chave_nfe: nota.chave_nfe }),
            })
            const data = await res.json()
            if (data.success && data.notas_novas > 0) {
              setMensagemSefaz({ tipo: "sucesso", texto: "XML baixado! Recarregando itens..." })
              await carregarItensNota(notaId)
              return
            } else {
              setMensagemSefaz({ tipo: "aviso", texto: "O SEFAZ nao disponibilizou o XML completo. Importe manualmente o arquivo XML clicando em 'Importar XML'." })
              return
            }
          } catch {
            setMensagemSefaz({ tipo: "erro", texto: "Erro ao baixar do SEFAZ. Importe manualmente o arquivo XML." })
            return
          }
        }
        
        alert("XML nao encontrado para esta nota. Reimporte o arquivo XML.")
        return
      }

      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(nota.xml_content, "text/xml")
      const detElements = xmlDoc.querySelectorAll("det")

      if (detElements.length === 0) {
        alert("Nenhum item encontrado no XML armazenado.")
        return
      }

      // Limpar itens anteriores
      await supabase.from("nfe_entrada_itens").delete().eq("nfe_entrada_id", notaId)

      const itensParaInserir: any[] = []
      detElements.forEach((det, index) => {
        const prod = det.querySelector("prod")
        const imposto = det.querySelector("imposto")
        const cProd = prod?.querySelector("cProd")?.textContent || ""
        const xProd = prod?.querySelector("xProd")?.textContent || ""
        const NCM = prod?.querySelector("NCM")?.textContent || ""
        const CFOP = prod?.querySelector("CFOP")?.textContent || ""
        const uCom = prod?.querySelector("uCom")?.textContent || ""
        const qCom = prod?.querySelector("qCom")?.textContent || "0"
        const vUnCom = prod?.querySelector("vUnCom")?.textContent || "0"
        const vProdItem = prod?.querySelector("vProd")?.textContent || "0"
        const icms = imposto?.querySelector("ICMS")
        const vICMSItem = icms?.querySelector("vICMS")?.textContent || "0"
        const vBCItem = icms?.querySelector("vBC")?.textContent || "0"
        const pICMSItem = icms?.querySelector("pICMS")?.textContent || "0"
        const vIPIItem = imposto?.querySelector("IPI vIPI")?.textContent || "0"
        const vPISItem = imposto?.querySelector("PIS vPIS")?.textContent || "0"
        const vCOFINSItem = imposto?.querySelector("COFINS vCOFINS")?.textContent || "0"

        itensParaInserir.push({
          nfe_entrada_id: notaId,
          numero_item: index + 1,
          codigo_produto_nfe: cProd,
          descricao_nfe: xProd,
          ncm: NCM,
          cfop: CFOP,
          unidade_nfe: uCom,
          quantidade: parseFloat(qCom),
          valor_unitario: parseFloat(vUnCom),
          valor_total: parseFloat(vProdItem),
          base_icms: parseFloat(vBCItem),
          aliquota_icms: parseFloat(pICMSItem),
          valor_icms: parseFloat(vICMSItem),
          valor_ipi: parseFloat(vIPIItem),
          valor_pis: parseFloat(vPISItem),
          valor_cofins: parseFloat(vCOFINSItem),
          vinculado: false,
        })
      })

      await supabase.from("nfe_entrada_itens").insert(itensParaInserir)
      await carregarItensNota(notaId)
      alert(`${itensParaInserir.length} item(ns) extraido(s) do XML com sucesso!`)
    } catch (err) {
      alert("Erro ao reprocessar itens do XML.")
    } finally {
      setLoading(false)
    }
  }

  // Aceitar Nota - pede confirmacao de filial e atualiza estoque
  async function iniciarAceitarNota() {
    if (!notaSelecionada) return
    
    // Verificar se a nota já foi lançada
    if (notaSelecionada.status === "LANCADA") {
      alert("Esta nota ja foi lancada anteriormente.\n\nUse o botao 'Alterar Precos' para ajustar os precos de venda, ou 'Corrigir Estoque' / 'Corrigir Financeiro' se necessario.")
      return
    }
    
    const itensNaoVinculados = itensNota.filter(i => !i.vinculado)
    if (itensNaoVinculados.length > 0) {
      alert(`Existem ${itensNaoVinculados.length} item(ns) nao vinculados. Vincule todos os itens antes de aceitar a nota.`)
      return
    }
    // Buscar filiais para confirmacao
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, nome, codigo, cnpj")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("codigo")
    setFiliaisDisponiveis(filiais || [])
    // Tentar identificar filial pelo CNPJ do destinatario no XML
    const cnpjNota = (notaSelecionada as any).destinatario_cnpj || ""
    const filialIdentificada = (filiais || []).find((f: any) => {
      const cnpjFilial = (f.cnpj || "").replace(/\D/g, "")
      const cnpjDest = cnpjNota.replace(/\D/g, "")
      return cnpjFilial && cnpjDest && cnpjFilial === cnpjDest
    })
    setFilialSelecionadaId(filialIdentificada?.id || (filiais && filiais.length > 0 ? filiais[0].id : ""))
    setShowModalFilial(true)
  }

  async function confirmarAceitarNota() {
    if (!notaSelecionada || !filialSelecionadaId) return
    setShowModalFilial(false)
    setLoading(true)
    try {
      const notaIdStr = String(notaSelecionada.id)
      
      // IMPORTANTE: Verificar se a nota já foi lançada anteriormente
      // Isto evita duplicidade de lançamento de estoque e financeiro
      const { data: notaAtual } = await supabase
        .from("nfe_entrada")
        .select("status, estoque_gerado, financeiro_gerado")
        .eq("id", notaSelecionada.id)
        .single()
      
      if (notaAtual?.status === "LANCADA") {
        alert("Esta nota ja foi lancada anteriormente. O estoque e financeiro ja foram processados.\n\nUse os botoes 'Corrigir Estoque' ou 'Corrigir Financeiro' se necessario.")
        setLoading(false)
        return
      }
      
      // Verificar se ja houve movimentacao para esta nota (usar origem_id_texto)
      const { data: movExistente } = await supabase
        .from("estoque_historico")
        .select("id")
        .eq("origem", "ENTRADA_NOTA")
        .eq("origem_id_texto", notaIdStr)
        .limit(1)
      
      const jaMovimentouEstoque = movExistente && movExistente.length > 0 || notaAtual?.estoque_gerado === true

      // Buscar mapeamentos CFOP -> Dados Fiscais da empresa
      const { data: cfopMappings } = await supabase
        .from("cfop_fiscal_mapping")
        .select("*")
        .eq("empresa_id", empresaId)

      // Buscar regime tributário e custo operacional da empresa
      const { data: empresaData } = await supabase
        .from("empresas")
        .select("regime_tributario, custo_operacional")
        .eq("id", empresaId)
        .single()
      
      const regimeTributario = empresaData?.regime_tributario || "simples_nacional"
      const custoOperacionalEmpresa = empresaData?.custo_operacional || 0

      // Calcular frete rateado por item (se houver frete na nota)
      const totalItens = itensNota.filter(i => i.produto_id && i.vinculado).reduce((acc, item) => acc + (item.valor_total || 0), 0)
      const valorFrete = (notaSelecionada as any).valor_frete || 0
      const valorOutros = (notaSelecionada as any).valor_outros || 0

      // Atualizar NCM, CFOP de saída e dados fiscais dos produtos vinculados
      for (const item of itensNota.filter(i => i.produto_id && i.vinculado)) {
        const dadosAtualizar: any = { updated_at: new Date().toISOString() }

        // Calcular custos do item
        const valorUnitario = item.valor_unitario || 0
        const quantidade = item.quantidade || 1
        const valorTotalItem = item.valor_total || (valorUnitario * quantidade)
        
        // IPI - se vier na nota
        const custoIpi = (item.valor_ipi || 0) / quantidade
        
        // ICMS ST - se vier na nota
        const custoIcmsSt = (item.valor_icms_st || 0) / quantidade
        
        // Frete rateado proporcional
        const proporcao = totalItens > 0 ? valorTotalItem / totalItens : 0
        const custoFrete = (valorFrete * proporcao) / quantidade
        const custoOutros = (valorOutros * proporcao) / quantidade
        
        // PIS e COFINS - depende do regime tributário
        let custoPis = 0
        let custoCofins = 0
        if (regimeTributario === "lucro_real" || regimeTributario === "lucro_presumido") {
          // Lucro Real: PIS 1.65%, COFINS 7.6% (não cumulativo)
          // Lucro Presumido: PIS 0.65%, COFINS 3% (cumulativo)
          if (regimeTributario === "lucro_real") {
            custoPis = valorUnitario * 0.0165
            custoCofins = valorUnitario * 0.076
          } else {
            custoPis = valorUnitario * 0.0065
            custoCofins = valorUnitario * 0.03
          }
        }
        // Simples Nacional: não incide PIS/COFINS separado
        
        // Custo operacional da empresa (percentual sobre o custo)
        const custoOperacional = valorUnitario * (custoOperacionalEmpresa / 100)

        // Buscar NCM da tabela ncm pelo codigo
        if (item.ncm) {
          const ncmLimpo = item.ncm.replace(/\./g, "").replace(/\s/g, "")
          const { data: ncmEncontrado } = await supabase
            .from("ncm")
            .select("id")
            .or(`codigo.eq.${item.ncm},codigo.eq.${ncmLimpo}`)
            .eq("ativo", true)
            .limit(1)
            .maybeSingle()
          
          if (ncmEncontrado) {
            dadosAtualizar.ncm_id = ncmEncontrado.id
          }
        }

        // Verificar se existe mapeamento CFOP para atualizar dados fiscais
        // Comparação pela EXTENSÃO do CFOP (X.XXX - últimos 3 dígitos)
        // Ex: 1102, 2102, 6102 todos mapeiam para o mesmo X.102
        if (item.cfop && cfopMappings && cfopMappings.length > 0) {
          const cfopItem = item.cfop.replace(/\./g, "")
          const extensaoCfopItem = cfopItem.slice(-3) // Pega últimos 3 dígitos
          
          const mapeamento = cfopMappings.find((m: any) => {
            const cfopEntrada = (m.cfop_entrada_codigo || "").replace(/\./g, "")
            const extensaoMapping = cfopEntrada.slice(-3)
            return extensaoMapping === extensaoCfopItem
          })

          if (mapeamento) {
            // Buscar CFOP atual do produto para comparar
            const { data: produtoAtual } = await supabase
              .from("produtos")
              .select("cfop_id")
              .eq("id", item.produto_id)
              .single()

            // Se CFOP atual do produto é diferente do mapeado, atualizar dados fiscais
            if (!produtoAtual?.cfop_id || produtoAtual.cfop_id !== mapeamento.cfop_saida_id) {
              // Atualizar CFOP de saída se mapeado
              if (mapeamento.cfop_saida_id) {
                dadosAtualizar.cfop_id = mapeamento.cfop_saida_id
              }
              // Atualizar CSOSN se mapeado
              if (mapeamento.cst_icms_id) {
                dadosAtualizar.cst_icms_id = mapeamento.cst_icms_id
              }
              // Atualizar CST PIS se mapeado
              if (mapeamento.cst_pis_id) {
                dadosAtualizar.cst_pis_id = mapeamento.cst_pis_id
              }
              // Atualizar CST COFINS se mapeado
              if (mapeamento.cst_cofins_id) {
                dadosAtualizar.cst_cofins_id = mapeamento.cst_cofins_id
              }
              // Atualizar Alíquota ICMS se mapeada
              if (mapeamento.aliquota_icms != null) {
                dadosAtualizar.aliquota_icms = mapeamento.aliquota_icms
              }
            }

            // Verificar se é nota interestadual (CFOP começa com 2 ou 6) para registrar DIFAL
            const primeiroDígito = cfopItem.charAt(0)
            let custoDifal = 0
            
            if (primeiroDígito === "2" || primeiroDígito === "6") {
              // Nota interestadual - calcular DIFAL
              const aliquotaOrigem = item.aliquota_icms || 0 // 4%, 7% ou 12%
              const aliquotaDestino = mapeamento.aliquota_icms || 18 // Al��quota interna do estado
              
              if (aliquotaOrigem > 0 && aliquotaDestino > aliquotaOrigem) {
                const valorProduto = item.valor_total || (item.valor_unitario * item.quantidade) || 0
                const valorIcmsOrigem = valorProduto * (aliquotaOrigem / 100)
                const valorIcmsDestino = valorProduto * (aliquotaDestino / 100)
                const valorDifal = valorIcmsDestino - valorIcmsOrigem
                custoDifal = valorDifal / quantidade

                // Calcular competência (mês seguinte) e vencimento (dia 15)
                const dataEntrada = new Date(notaSelecionada.data_emissao || new Date())
                const mesRecolhimento = new Date(dataEntrada)
                mesRecolhimento.setMonth(mesRecolhimento.getMonth() + 1)
                const competencia = `${mesRecolhimento.getFullYear()}-${String(mesRecolhimento.getMonth() + 1).padStart(2, "0")}`
                const vencimento = new Date(mesRecolhimento.getFullYear(), mesRecolhimento.getMonth(), 15)

                // Registrar DIFAL para recolhimento
                await supabase.from("difal_recolhimento").insert({
                  empresa_id: empresaId,
                  filial_id: filialSelecionadaId,
                  nfe_entrada_id: notaSelecionada.id,
                  chave_nfe: notaSelecionada.chave_nfe,
                  numero_nfe: notaSelecionada.numero_nfe,
                  fornecedor_nome: notaSelecionada.fornecedor_nome,
                  uf_origem: notaSelecionada.fornecedor_uf || null,
                  produto_id: item.produto_id,
                  produto_codigo: item.codigo_produto_nfe,
                  produto_descricao: item.descricao_nfe,
                  ncm: item.ncm,
                  valor_produto: valorProduto,
                  aliquota_origem: aliquotaOrigem,
                  aliquota_destino: aliquotaDestino,
                  valor_icms_origem: valorIcmsOrigem,
                  valor_icms_destino: valorIcmsDestino,
                  valor_difal: valorDifal,
                  competencia: competencia,
                  data_entrada: dataEntrada.toISOString().split("T")[0],
                  data_vencimento: vencimento.toISOString().split("T")[0],
                  situacao: "ABERTO",
                })
              }
            }

            // Calcular custo final do produto
            const custoFinal = valorUnitario + custoIpi + custoPis + custoCofins + custoIcmsSt + custoDifal + custoFrete + custoOutros + custoOperacional

            // Adicionar custos ao update do produto
            dadosAtualizar.preco_custo = valorUnitario
            dadosAtualizar.custo_ipi = custoIpi
            dadosAtualizar.custo_pis = custoPis
            dadosAtualizar.custo_cofins = custoCofins
            dadosAtualizar.custo_icms_st = custoIcmsSt
            dadosAtualizar.custo_difal = custoDifal
            dadosAtualizar.custo_frete = custoFrete
            dadosAtualizar.custo_outros = custoOutros
            dadosAtualizar.custo_operacional = custoOperacional
            dadosAtualizar.custo_final = custoFinal
          }
        }

        // Atualizar produto se houver dados para atualizar
        if (Object.keys(dadosAtualizar).length > 1) {
          await supabase
            .from("produtos")
            .update(dadosAtualizar)
            .eq("id", item.produto_id)
        }
      }

      // Movimentar estoque via API (atualiza produtos, estoque_filiais e estoque_historico)
      const itensParaMovimentar = itensNota
        .filter(item => item.produto_id && item.vinculado)
        .map(item => ({ produto_id: item.produto_id, quantidade: item.quantidade }))

      if (itensParaMovimentar.length > 0 && !jaMovimentouEstoque) {
        const res = await fetch("/api/estoque/movimentar", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itens: itensParaMovimentar,
            filial_id: filialSelecionadaId,
            tipo: "ENTRADA_NOTA",
            origem_id: notaIdStr, // Usar string para consistencia
            observacao: `Entrada NFe ${notaSelecionada.numero_nfe || ""} - ${notaSelecionada.fornecedor_nome || ""}`,
          }),
        })
        const resultado = await res.json()
        if (!res.ok || resultado.error) {
          throw new Error(resultado.error || "Erro ao movimentar estoque")
        }
      }
      // Atualizar status da nota com filial e marcar estoque como gerado
      await supabase
        .from("nfe_entrada")
        .update({ status: "ACEITA", filial_id: filialSelecionadaId, estoque_gerado: true })
        .eq("id", notaSelecionada.id)

      setNotaSelecionada({ ...notaSelecionada, status: "ACEITA", filial_id: filialSelecionadaId, estoque_gerado: true } as any)
      setNotas(prev => prev.map(n => n.id === notaSelecionada.id ? { ...n, status: "ACEITA" } : n))
      
      // APÓS aceitar, perguntar sobre o financeiro ANTES de redirecionar
      // Extrair duplicatas do XML para pré-popular o modal
      const { data: notaXml } = await supabase
        .from("nfe_entrada")
        .select("xml_content")
        .eq("id", notaSelecionada.id)
        .single()

      const duplicatasExtraidas: { numero: string; vencimento: string; valor: number }[] = []

      if (notaXml?.xml_content) {
        const parser = new DOMParser()
        const xmlDoc = parser.parseFromString(notaXml.xml_content, "text/xml")
        const dups = xmlDoc.querySelectorAll("cobr dup")
        dups.forEach((dup) => {
          const nDup = dup.querySelector("nDup")?.textContent || ""
          const dVenc = dup.querySelector("dVenc")?.textContent || ""
          const vDup = parseFloat(dup.querySelector("vDup")?.textContent || "0")
          duplicatasExtraidas.push({ numero: nDup, vencimento: dVenc, valor: vDup })
        })
      }

      // Se não encontrou duplicatas no XML, criar uma unica parcela
      if (duplicatasExtraidas.length === 0) {
        const dataEmissao = notaSelecionada.data_emissao || new Date().toISOString().split("T")[0]
        const dtVenc = new Date(dataEmissao)
        dtVenc.setDate(dtVenc.getDate() + 30)
        duplicatasExtraidas.push({
          numero: "001",
          vencimento: dtVenc.toISOString().split("T")[0],
          valor: notaSelecionada.valor_total || 0,
        })
      }

      setDuplicatasNota(duplicatasExtraidas)
      setNumeroParcelas(duplicatasExtraidas.length || 1)
      
      // Abrir o modal de financeiro - o redirecionamento será feito após salvar
      setShowModalFinanceiro(true)
      setLoading(false)
      return // Não redirecionar aqui - será feito após salvar o financeiro
    } catch (err: any) {
      console.error("[v0] Erro ao aceitar nota:", err)
      alert(`Erro ao aceitar a nota: ${err?.message || err}`)
    } finally {
      setLoading(false)
    }
  }

  // Abrir modal financeiro - extrai duplicatas do XML
  async function abrirModalFinanceiro() {
    if (!notaSelecionada) return
    // Buscar XML da nota
    const { data: nota } = await supabase
      .from("nfe_entrada")
      .select("xml_content")
      .eq("id", notaSelecionada.id)
      .single()

    const duplicatas: { numero: string; vencimento: string; valor: number }[] = []

    if (nota?.xml_content) {
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(nota.xml_content, "text/xml")
      const dups = xmlDoc.querySelectorAll("cobr dup")
      dups.forEach((dup) => {
        const nDup = dup.querySelector("nDup")?.textContent || ""
        const dVenc = dup.querySelector("dVenc")?.textContent || ""
        const vDup = parseFloat(dup.querySelector("vDup")?.textContent || "0")
        duplicatas.push({ numero: nDup, vencimento: dVenc, valor: vDup })
      })
    }

    // Se nao encontrou duplicatas no XML, criar uma unica parcela
    if (duplicatas.length === 0) {
      const dataEmissao = notaSelecionada.data_emissao || new Date().toISOString().split("T")[0]
      const dtVenc = new Date(dataEmissao)
      dtVenc.setDate(dtVenc.getDate() + 30)
      duplicatas.push({
        numero: "001",
        vencimento: dtVenc.toISOString().split("T")[0],
        valor: notaSelecionada.valor_total || 0,
      })
    }

    setDuplicatasNota(duplicatas)
    setNumeroParcelas(duplicatas.length || 1)
    setShowModalFinanceiro(true)
  }

  // Gerar parcelas automaticamente baseado em número de parcelas, carência e prazo médio
  function gerarParcelasAutomaticas() {
    if (!notaSelecionada || numeroParcelas < 1) return
    const valorTotal = notaSelecionada.valor_total || 0
    const valorParcela = Math.round((valorTotal / numeroParcelas) * 100) / 100
    const dataEmissao = notaSelecionada.data_emissao ? new Date(notaSelecionada.data_emissao) : new Date()
    
    const novasParcelas: { numero: string; vencimento: string; valor: number }[] = []
    let somaValores = 0
    
    for (let i = 1; i <= numeroParcelas; i++) {
      const dataVenc = new Date(dataEmissao)
      // Primeira parcela: usa carência (dias até a primeira parcela)
      // Demais parcelas: carência + (prazo médio * parcela - 1)
      if (i === 1) {
        dataVenc.setDate(dataVenc.getDate() + carenciaDias)
      } else {
        dataVenc.setDate(dataVenc.getDate() + carenciaDias + (prazoMedioDias * (i - 1)))
      }
      
      // Última parcela pega a diferença para não ter centavos perdidos
      const valorParcelaAtual = i === numeroParcelas 
        ? Math.round((valorTotal - somaValores) * 100) / 100
        : valorParcela
      
      somaValores += valorParcelaAtual
      
      novasParcelas.push({
        numero: i.toString().padStart(3, "0"),
        vencimento: dataVenc.toISOString().split("T")[0],
        valor: valorParcelaAtual,
      })
    }
    
    setDuplicatasNota(novasParcelas)
  }

  // Salvar financeiro (contas a pagar)
  async function salvarFinanceiro() {
    console.log("[v0] salvarFinanceiro chamado - nota:", notaSelecionada?.id, "duplicatas:", duplicatasNota.length)
    if (!notaSelecionada || duplicatasNota.length === 0) {
      console.log("[v0] salvarFinanceiro abortado - nota ou duplicatas vazias")
      alert("Erro: Nota não selecionada ou sem parcelas para gerar.")
      return
    }
    setLoading(true)
    try {
      // Buscar filial_id da nota
      let filialId = (notaSelecionada as any).filial_id || filialSelecionadaId
      if (!filialId && notaSelecionada.id) {
        const { data: notaDb } = await supabase
          .from("nfe_entrada")
          .select("filial_id")
          .eq("id", notaSelecionada.id)
          .maybeSingle()
        if (notaDb?.filial_id) filialId = notaDb.filial_id
      }
      if (!filialId && empresaId) {
        const { data: primeiraFilial } = await supabase
          .from("filiais")
          .select("id")
          .eq("empresa_id", empresaId)
          .eq("ativa", true)
          .limit(1)
          .maybeSingle()
        if (primeiraFilial) filialId = primeiraFilial.id
      }
      if (!filialId) {
        toast.error("Filial não encontrada.")
        setLoading(false)
        return
      }

      // Buscar fornecedor_id pelo CNPJ
      let fornecedorId: number | null = null
      if (notaSelecionada.fornecedor_cnpj) {
        const cnpjLimpo = notaSelecionada.fornecedor_cnpj.replace(/\D/g, "")
        const { data: fornecedor } = await supabase
          .from("fornecedores")
          .select("id")
          .eq("empresa_id", empresaId)
          .or(`cpf_cnpj.eq.${cnpjLimpo},cpf_cnpj.eq.${notaSelecionada.fornecedor_cnpj}`)
          .limit(1)
          .maybeSingle()
        if (fornecedor) fornecedorId = Number(fornecedor.id)
      }

      const dataEmissao = notaSelecionada.data_emissao 
        ? new Date(notaSelecionada.data_emissao).toISOString().split("T")[0] 
        : new Date().toISOString().split("T")[0]

      // Inserir cada duplicata
      for (const dup of duplicatasNota) {
        const { error } = await supabase.from("contas_pagar").insert({
          filial_id: filialId,
          documento: `NFe ${notaSelecionada.numero_nfe || ""}/${notaSelecionada.serie || "1"} - ${dup.numero}`,
          numero_nf: notaSelecionada.numero_nfe?.toString() || null,
          fornecedor_id: fornecedorId,
          fornecedor_nome: notaSelecionada.fornecedor_nome || null,
          data_emissao: dataEmissao,
          data_vencimento: dup.vencimento,
          valor_documento: Number(dup.valor) || 0,
          tipo_despesa_id: financeiroData.tipo_despesa_id || null,
          local_cobranca_id: financeiroData.local_pagamento_id || null,
          observacao: `Duplicata ${dup.numero} - NFe: ${notaSelecionada.numero_nfe}`,
          situacao: "ABERTO",
          ativo: true,
          nfe_entrada_id: Number(notaSelecionada.id),
        })
        if (error) {
          throw new Error(`Erro parcela ${dup.numero}: ${error.message}`)
        }
      }

      // Nota: a movimentacao de estoque e feita no fluxo "Aceitar Nota" (aceitarNota)
      // O financeiro apenas gera as duplicatas no contas a pagar

      // Atualizar status para LANCADA e marcar financeiro como gerado
      await supabase
        .from("nfe_entrada")
        .update({ status: "LANCADA", financeiro_gerado: true })
        .eq("id", notaSelecionada.id)

      setNotaSelecionada({ ...notaSelecionada, status: "LANCADA", financeiro_gerado: true })
      setNotas(prev => prev.map(n => n.id === notaSelecionada.id ? { ...n, status: "LANCADA" } : n))
      setShowModalFinanceiro(false)
      toast.success(`${duplicatasNota.length} parcela(s) gerada(s) no Contas a Pagar!`)
      
      // Redirecionar para a página de conferência de preços após gerar o financeiro
      router.push(`/compras/notas/${notaSelecionada.id}/conferencia`)
    } catch (err: any) {
      console.error("[v0] Erro ao gerar financeiro:", err)
      toast.error(`Erro ao gerar financeiro: ${err?.message || err}`)
    } finally {
      setLoading(false)
    }
  }

  // Corrigir Estoque - Usa API centralizada para manter consistencia
  async function corrigirEstoque() {
    if (!notaSelecionada || !empresaId) {
      alert("Selecione uma nota primeiro.")
      return
    }
    
    setLoading(true)
    try {
      const notaIdStr = String(notaSelecionada.id)
      
      // 1. VERIFICAR SE JA EXISTE MOVIMENTACAO PARA ESTA NOTA (usar origem_id_texto)
      const { data: movExistentes } = await supabase
        .from("estoque_historico")
        .select("id, produto_id, quantidade")
        .eq("origem", "ENTRADA_NOTA")
        .eq("origem_id_texto", notaIdStr)
      
      if (movExistentes && movExistentes.length > 0) {
        alert(
          `Ja existem ${movExistentes.length} movimentacao(oes) de estoque para esta nota.\n\n` +
          "O estoque ja foi lancado anteriormente. Use o botao 'Cancelar Nota' para estornar se necessario."
        )
        setLoading(false)
        return
      }
      
      // 2. Confirmar lancamento
      const confirmar = window.confirm(
        "Esta acao ira lancar a entrada de estoque para todos os itens vinculados desta nota.\n\n" +
        "Deseja continuar?"
      )
      if (!confirmar) {
        setLoading(false)
        return
      }
      
      // 3. Buscar dados da nota
      const { data: nota, error: errNota } = await supabase
        .from("nfe_entrada")
        .select("filial_id, data_emissao, empresa_id")
        .eq("id", notaSelecionada.id)
        .single()
      
      // Se nota nao tem filial_id, tentar buscar primeira filial ativa da empresa
      let filialId = nota?.filial_id
      if (!filialId) {
        const { data: primeiraFilial } = await supabase
          .from("filiais")
          .select("id")
          .eq("empresa_id", empresaId)
          .eq("ativa", true)
          .order("codigo")
          .limit(1)
          .maybeSingle()
        
        if (primeiraFilial) {
          filialId = primeiraFilial.id
          // Atualizar a nota com a filial encontrada
          await supabase
            .from("nfe_entrada")
            .update({ filial_id: filialId })
            .eq("id", notaSelecionada.id)
        }
      }
      
      if (!filialId) {
        alert("Nota sem filial definida e nenhuma filial ativa encontrada. Configure uma filial primeiro.")
        setLoading(false)
        return
      }
      
      // 4. Buscar itens da nota que tem produto_id
      const { data: todosItens, error: errItens } = await supabase
        .from("nfe_entrada_itens")
        .select("id, produto_id, quantidade, descricao_nfe, fator_conversao")
        .eq("nfe_entrada_id", notaSelecionada.id)
      
      const itens = (todosItens || []).filter((i: any) => i.produto_id !== null && i.produto_id !== undefined)
      
      if (itens.length === 0) {
        alert("Nenhum item vinculado encontrado. Vincule os produtos antes de lancar o estoque.")
        setLoading(false)
        return
      }
      
      // 5. Preparar itens para a API centralizada
      const itensParaMovimentar = itens.map((item: any) => ({
        produto_id: item.produto_id,
        quantidade: (Number(item.quantidade) || 0) * (Number(item.fator_conversao) || 1)
      })).filter((item: any) => item.quantidade > 0)
      
      // 6. Chamar API centralizada que atualiza estoque_filiais, produtos.estoque_atual e estoque_historico
      const response = await fetch("/api/estoque/movimentar", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: itensParaMovimentar,
          filial_id: filialId,
          tipo: "ENTRADA_NOTA",
          origem_id: notaIdStr,
          observacao: `NFe ${notaSelecionada.numero_nfe || ""} - ${notaSelecionada.fornecedor_nome || ""}`
        })
      })
      
      const resultado = await response.json()
      
      if (!response.ok || resultado.error) {
        throw new Error(resultado.error || "Erro ao movimentar estoque")
      }
      
      alert(`Estoque corrigido com sucesso!\n\n${resultado.total_itens || itensParaMovimentar.length} item(ns) lancado(s).`)
      
    } catch (err: any) {
      alert("Erro: " + (err?.message || err))
    } finally {
      setLoading(false)
    }
  }
  
  // Corrigir Financeiro - Verifica/atualiza contas a pagar
  async function corrigirFinanceiro() {
    if (!notaSelecionada || !empresaId) return
    
    const confirmar = window.confirm(
      "ATENCAO: Esta acao ira:\n\n" +
      "1. Verificar se existem parcelas no Contas a Pagar para esta nota\n" +
      "2. Se existirem, perguntar se deseja excluir e relancar\n" +
      "3. Se nao existirem, abrir o modal para lancar o financeiro\n\n" +
      "As datas de vencimento serao mantidas conforme a nota fiscal.\n\n" +
      "Deseja continuar?"
    )
    if (!confirmar) return
    
    setLoading(true)
    try {
      // 1. Verificar se existem parcelas no contas a pagar para esta nota
      const { data: parcelasExistentes } = await supabase
        .from("contas_pagar")
        .select("id, titulo, valor_documento, data_vencimento, situacao")
        .eq("nfe_entrada_id", notaSelecionada.id)
      
      if (parcelasExistentes && parcelasExistentes.length > 0) {
        // Mostrar parcelas existentes e perguntar se quer excluir
        const listaParcelas = parcelasExistentes.map(p => 
          `- ${p.titulo}: R$ ${p.valor_documento?.toFixed(2)} (${p.situacao})`
        ).join("\n")
        
        const excluir = window.confirm(
          `Foram encontradas ${parcelasExistentes.length} parcela(s) existente(s):\n\n` +
          listaParcelas + "\n\n" +
          "Deseja EXCLUIR estas parcelas e relancar o financeiro?"
        )
        
        if (excluir) {
          // Excluir parcelas existentes
          const { error: errDelete } = await supabase
            .from("contas_pagar")
            .delete()
            .eq("nfe_entrada_id", notaSelecionada.id)
          
          if (errDelete) {
            alert("Erro ao excluir parcelas existentes: " + errDelete.message)
            return
          }
          
          // Abrir modal financeiro para relancar
          setLoading(false)
          abrirModalFinanceiro()
          return
        } else {
          alert("Operacao cancelada. Parcelas mantidas.")
          return
        }
      } else {
        // Nao existem parcelas, abrir modal para lancar
        setLoading(false)
        abrirModalFinanceiro()
        return
      }
      
    } catch (err: any) {
      console.error("Erro ao corrigir financeiro:", err)
      alert("Erro ao corrigir financeiro: " + (err?.message || err))
    } finally {
      setLoading(false)
    }
  }

  // Abrir cadastro rapido com dados do XML + EAN-8 automatico
  async function abrirCadastroProduto(item: NFeItem) {
    setItemParaCadastrar(item)
    const precoCusto = item.quantidade > 0 ? item.valor_total / item.quantidade : 0
    const margem = 30
    const precoVenda = precoCusto * (1 + margem / 100)

    // Buscar proximo codigo e EAN-8 via API (busca real do MAX)
    let novoCodigo = ""
    let novoEAN8 = ""
    try {
      const res = await fetch(`/api/produtos/proximo-codigo?empresa_id=${empresaId}`)
      const dados = await res.json()
      novoCodigo = dados.codigo || "1"
      novoEAN8 = dados.codigo_barras || ""
    } catch {
      // Fallback: gerar codigo localmente
      novoCodigo = await gerarProximoCodigo()
      novoEAN8 = novoCodigo.padStart(13, "0")
    }

    // Se nao conseguiu obter codigo de barras, gerar a partir do codigo
    if (!novoEAN8 && novoCodigo) {
      novoEAN8 = novoCodigo.padStart(13, "0")
    }

    setNovoProduto({
      codigo: novoCodigo,
      descricao: item.descricao_nfe?.toUpperCase() || "",
      descricao_resumida: (item.descricao_nfe || "").substring(0, 40).toUpperCase(),
      unidade: item.unidade_nfe || "UN",
      preco_custo: parseFloat(precoCusto.toFixed(2)),
      preco_venda: parseFloat(precoVenda.toFixed(2)),
      margem_lucro: margem,
      ncm: item.ncm || "",
      referencia: item.codigo_produto_nfe || "",
      codigo_barras: novoEAN8,
    })
    setShowModalCadastro(true)
  }

  // Recalcular preco de venda quando margem muda
  function recalcularPrecoVenda(precoCusto: number, margem: number) {
    return parseFloat((precoCusto * (1 + margem / 100)).toFixed(2))
  }

  // Gerar proximo codigo automatico para produto
  async function gerarProximoCodigo() {
    if (!empresaId) return ""
    
    // Buscar o maior codigo numerico da empresa
    const { data: produtos } = await supabase
      .from("produtos")
      .select("codigo")
      .eq("empresa_id", empresaId)
      .order("codigo", { ascending: false })
      .limit(100)
    
    if (!produtos || produtos.length === 0) return "1"
    
    // Filtrar apenas codigos numericos e pegar o maior
    const codigosNumericos = produtos
      .map(p => parseInt(p.codigo))
      .filter(c => !isNaN(c))
    
    const maiorCodigo = Math.max(...codigosNumericos, 0)
    return String(maiorCodigo + 1)
  }

  // Salvar novo produto e vincular automaticamente
  async function handleCadastrarProduto() {
    if (salvandoProduto) return
    if (!novoProduto.codigo || !novoProduto.descricao || !novoProduto.unidade) {
      alert("Preencha ao menos Codigo, Descricao e Unidade.")
      return
    }
    setSalvandoProduto(true)
    try {
      // Buscar ncm_id se tiver NCM
      let ncmId = null
      if (novoProduto.ncm) {
        const { data: ncmData } = await supabase
          .from("ncm")
          .select("id")
          .eq("codigo", novoProduto.ncm.replace(/\./g, ""))
          .maybeSingle()
        ncmId = ncmData?.id || null
      }

      const { data: produtoCriado, error } = await supabase
        .from("produtos")
        .insert({
          empresa_id: empresaId,
          codigo: novoProduto.codigo,
          codigo_barras: novoProduto.codigo_barras || null,
          descricao: novoProduto.descricao,
          descricao_resumida: novoProduto.descricao_resumida || novoProduto.descricao.substring(0, 40),
          unidade: novoProduto.unidade,
          preco_custo: novoProduto.preco_custo,
          preco_venda: novoProduto.preco_venda,
          margem_lucro: novoProduto.margem_lucro,
          ncm_id: ncmId,
          referencia: novoProduto.referencia,
          estoque_atual: 0,
          ativo: true,
          disponivel_pdv: true,
        })
        .select("id, codigo, descricao, unidade")
        .single()

      if (error) {
        if (error.message?.includes("duplicate") || error.message?.includes("unique")) {
          alert("Ja existe um produto com este codigo. Altere o codigo e tente novamente.")
        } else {
          alert("Erro ao cadastrar produto: " + error.message)
        }
        return
      }

      // Vincular automaticamente ao item da NFe
      if (produtoCriado && itemParaCadastrar) {
        await supabase
          .from("nfe_entrada_itens")
          .update({
            produto_id: produtoCriado.id,
            vinculado: true,
            fator_conversao: 1,
          })
          .eq("id", itemParaCadastrar.id)

        // Atualizar lista local
        setItensNota(prev => prev.map(i => i.id === itemParaCadastrar.id ? {
          ...i,
          produto_id: produtoCriado.id,
          vinculado: true,
          fator_conversao: 1,
          produto_descricao: produtoCriado.descricao,
        } : i))

// Verificar se todos estao vinculados e atualizar nota
      // NÃO sobrescrever status de notas já processadas (ACEITA, LANCADA, CANCELADA)
      const itensAtualizados = itensNota.map(i => i.id === itemParaCadastrar.id ? { ...i, vinculado: true } : i)
      const todosVinculados = itensAtualizados.every(i => i.vinculado)
      const statusProtegidos = ["ACEITA", "LANCADA", "CANCELADA"]
      const deveAtualizarStatus = notaSelecionada && !statusProtegidos.includes(notaSelecionada.status)
      
      if (todosVinculados && notaSelecionada) {
        const updateData: any = { status_vinculacao: "TOTAL" }
        if (deveAtualizarStatus) updateData.status = "VINCULADA"
        await supabase.from("nfe_entrada").update(updateData).eq("id", notaSelecionada.id)
        setNotaSelecionada({ ...notaSelecionada, status_vinculacao: "TOTAL", status: deveAtualizarStatus ? "VINCULADA" : notaSelecionada.status })
        setNotas(prev => prev.map(n => n.id === notaSelecionada.id ? { ...n, status_vinculacao: "TOTAL", status: deveAtualizarStatus ? "VINCULADA" : n.status } : n))
      } else if (notaSelecionada) {
        await supabase.from("nfe_entrada").update({ status_vinculacao: "PARCIAL" }).eq("id", notaSelecionada.id)
      }
      }

      setShowModalCadastro(false)
      alert(`Produto "${produtoCriado.descricao}" cadastrado e vinculado com sucesso!`)
    } catch (err) {
      alert("Erro ao cadastrar produto.")
    } finally {
      setSalvandoProduto(false)
    }
  }

  async function buscarProdutos(termo: string) {
    if (termo.length < 2) {
      setProdutosFiltrados([])
      return
    }
    const { data } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, unidade")
      .or(`descricao.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`)
      .limit(20)
    if (data) setProdutosFiltrados(data)
  }

  async function vincularProduto() {
    if (!itemParaVincular || !produtoSelecionado) return

    // Atualizar item da nota
    await supabase
      .from("nfe_entrada_itens")
      .update({
        produto_id: produtoSelecionado.id,
        vinculado: true,
        unidade_interna: produtoSelecionado.unidade,
        fator_conversao: fatorConversao,
        quantidade_entrada: itemParaVincular.quantidade * fatorConversao,
      })
      .eq("id", itemParaVincular.id)

    // Salvar vinculação para uso futuro (tabela de entrada de produtos do cadastro)
    if (notaSelecionada) {
      await supabase.from("nfe_vinculacao_produtos").upsert({
        codigo_produto_nfe: itemParaVincular.codigo_produto_nfe,
        fornecedor_id: notaSelecionada.fornecedor_id || null,
        produto_id: produtoSelecionado.id,
        unidade_nfe: itemParaVincular.unidade_nfe,
        unidade_interna: produtoSelecionado.unidade,
        fator_conversao: fatorConversao,
        ativo: true,
      }, { onConflict: "codigo_produto_nfe,fornecedor_id" })
    }

    // Recarregar itens
    if (notaSelecionada) {
      await carregarItensNota(notaSelecionada.id)
      await verificarStatusVinculacao(notaSelecionada.id)
    }

    setShowModalVinculacao(false)
    setItemParaVincular(null)
    setProdutoSelecionado(null)
    setBuscaProduto("")
  }

  async function verificarStatusVinculacao(notaId: number) {
    const { data: itens } = await supabase
      .from("nfe_entrada_itens")
      .select("vinculado")
      .eq("nfe_entrada_id", notaId)

    if (itens) {
      const todosVinculados = itens.every((i) => i.vinculado)
      const algumVinculado = itens.some((i) => i.vinculado)

const novoStatusVinculacao = todosVinculados ? "COMPLETA" : algumVinculado ? "PARCIAL" : "PENDENTE"
    
    // Buscar status atual para não sobrescrever notas já processadas
    const { data: notaAtual } = await supabase
      .from("nfe_entrada")
      .select("status")
      .eq("id", notaId)
      .single()
    
    const statusProtegidos = ["ACEITA", "LANCADA", "CANCELADA"]
    const deveAtualizarStatus = notaAtual && !statusProtegidos.includes(notaAtual.status)
    
    const updateData: any = { status_vinculacao: novoStatusVinculacao }
    if (deveAtualizarStatus) {
      updateData.status = todosVinculados ? "VINCULADA" : "PENDENTE"
    }
    
    await supabase.from("nfe_entrada").update(updateData).eq("id", notaId)
    
    carregarNotas()
    }
  }

  async function processarXML(xmlContent: string) {
    try {
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(xmlContent, "text/xml")

      // Extrair dados da NFe
      const infNFe = xmlDoc.querySelector("infNFe")
      const ide = xmlDoc.querySelector("ide")
      const emit = xmlDoc.querySelector("emit")
      const total = xmlDoc.querySelector("total ICMSTot")
      const protNFe = xmlDoc.querySelector("protNFe infProt")

      if (!infNFe) throw new Error("XML inválido - infNFe não encontrado")

      const chaveNFe = infNFe.getAttribute("Id")?.replace("NFe", "") || ""
      const nNF = ide?.querySelector("nNF")?.textContent || ""
      const serie = ide?.querySelector("serie")?.textContent || ""
      const dhEmi = ide?.querySelector("dhEmi")?.textContent || ""
      const natOp = ide?.querySelector("natOp")?.textContent || ""

      const emitCNPJ = emit?.querySelector("CNPJ")?.textContent || ""
      const emitNome = emit?.querySelector("xNome")?.textContent || ""
      const emitIE = emit?.querySelector("IE")?.textContent || ""
      const emitUF = emit?.querySelector("enderEmit UF")?.textContent || ""
      
      // Extrair dados de endereço do fornecedor
      const emitLogr = emit?.querySelector("enderEmit xLgr")?.textContent || ""
      const emitNro = emit?.querySelector("enderEmit nro")?.textContent || ""
      const emitBairro = emit?.querySelector("enderEmit xBairro")?.textContent || ""
      const emitMun = emit?.querySelector("enderEmit xMun")?.textContent || ""
      const emitCEP = emit?.querySelector("enderEmit CEP")?.textContent || ""
      const emitFone = emit?.querySelector("enderEmit fone")?.textContent || ""
      
      // Verificar se fornecedor já existe, caso contrário criar
      let fornecedorId: string | null = null
      if (emitCNPJ) {
        // Buscar fornecedor pelo CNPJ
        const { data: fornecedorExistente } = await supabase
          .from("fornecedores")
          .select("id")
          .eq("cnpj", emitCNPJ.replace(/\D/g, ""))
          .maybeSingle()
        
        if (fornecedorExistente) {
          fornecedorId = fornecedorExistente.id
        } else {
          // Criar novo fornecedor
          const { data: novoFornecedor } = await supabase
            .from("fornecedores")
            .insert({
              cnpj: emitCNPJ.replace(/\D/g, ""),
              razao_social: emitNome,
              nome_fantasia: emitNome,
              inscricao_estadual: emitIE,
              endereco: emitLogr ? `${emitLogr}, ${emitNro}` : null,
              bairro: emitBairro || null,
              cidade: emitMun || null,
              uf: emitUF || null,
              cep: emitCEP || null,
              telefone: emitFone || null,
              empresa_id: empresaId,
              ativo: true,
            })
            .select("id")
            .single()
          
          if (novoFornecedor) {
            fornecedorId = novoFornecedor.id
            console.log("[v0] Novo fornecedor criado:", emitNome, fornecedorId)
          }
        }
      }

      const vNF = total?.querySelector("vNF")?.textContent || "0"
      const vProd = total?.querySelector("vProd")?.textContent || "0"
      const vFrete = total?.querySelector("vFrete")?.textContent || "0"
      const vDesc = total?.querySelector("vDesc")?.textContent || "0"
      const vICMS = total?.querySelector("vICMS")?.textContent || "0"
      const vIPI = total?.querySelector("vIPI")?.textContent || "0"
      const vPIS = total?.querySelector("vPIS")?.textContent || "0"
      const vCOFINS = total?.querySelector("vCOFINS")?.textContent || "0"

      const nProt = protNFe?.querySelector("nProt")?.textContent || ""
      const dhRecbto = protNFe?.querySelector("dhRecbto")?.textContent || ""

      // Inserir nota
      const { data: nota, error: erroNota } = await supabase
        .from("nfe_entrada")
        .insert({
          chave_nfe: chaveNFe,
          numero_nfe: nNF,
          serie: serie,
          data_emissao: dhEmi ? new Date(dhEmi).toISOString() : null,
          data_entrada: new Date().toISOString(),
          data_protocolo: dhRecbto ? new Date(dhRecbto).toISOString() : null,
          protocolo: nProt,
          fornecedor_id: fornecedorId,
          fornecedor_cnpj: emitCNPJ,
          fornecedor_nome: emitNome,
          fornecedor_ie: emitIE,
          fornecedor_uf: emitUF,
          valor_total: parseFloat(vNF),
          valor_produtos: parseFloat(vProd),
          valor_frete: parseFloat(vFrete),
          valor_desconto: parseFloat(vDesc),
          valor_icms: parseFloat(vICMS),
          valor_ipi: parseFloat(vIPI),
          valor_pis: parseFloat(vPIS),
          valor_cofins: parseFloat(vCOFINS),
          natureza_operacao: natOp,
          xml_content: xmlContent,
          status: "PENDENTE",
          status_vinculacao: "PENDENTE",
        })
        .select()
        .single()

      if (erroNota) {
        if (erroNota.code === "23505") {
          alert("Esta NFe já foi importada anteriormente!")
        } else {
          throw erroNota
        }
        return
      }

      // Extrair itens
      const dets = xmlDoc.querySelectorAll("det")
      const itensParaInserir: any[] = []

      dets.forEach((det, index) => {
        const prod = det.querySelector("prod")
        const imposto = det.querySelector("imposto")

        const cProd = prod?.querySelector("cProd")?.textContent || ""
        const xProd = prod?.querySelector("xProd")?.textContent || ""
        const NCM = prod?.querySelector("NCM")?.textContent || ""
        const CFOP = prod?.querySelector("CFOP")?.textContent || ""
        const uCom = prod?.querySelector("uCom")?.textContent || ""
        const qCom = prod?.querySelector("qCom")?.textContent || "0"
        const vUnCom = prod?.querySelector("vUnCom")?.textContent || "0"
        const vProdItem = prod?.querySelector("vProd")?.textContent || "0"

        const icms = imposto?.querySelector("ICMS")
        const vICMSItem = icms?.querySelector("vICMS")?.textContent || "0"
        const vBCItem = icms?.querySelector("vBC")?.textContent || "0"
        const pICMSItem = icms?.querySelector("pICMS")?.textContent || "0"
        const vIPIItem = imposto?.querySelector("IPI vIPI")?.textContent || "0"
        const vPISItem = imposto?.querySelector("PIS vPIS")?.textContent || "0"
        const vCOFINSItem = imposto?.querySelector("COFINS vCOFINS")?.textContent || "0"

        itensParaInserir.push({
          nfe_entrada_id: nota.id,
          numero_item: index + 1,
          codigo_produto_nfe: cProd,
          descricao_nfe: xProd,
          ncm: NCM,
          cfop: CFOP,
          unidade_nfe: uCom,
          quantidade: parseFloat(qCom),
          valor_unitario: parseFloat(vUnCom),
          valor_total: parseFloat(vProdItem),
          base_icms: parseFloat(vBCItem),
          aliquota_icms: parseFloat(pICMSItem),
          valor_icms: parseFloat(vICMSItem),
          valor_ipi: parseFloat(vIPIItem),
          valor_pis: parseFloat(vPISItem),
          valor_cofins: parseFloat(vCOFINSItem),
          vinculado: false,
        })
      })

      if (itensParaInserir.length > 0) {
        await supabase.from("nfe_entrada_itens").insert(itensParaInserir)

        // Tentar vincular automaticamente produtos já conhecidos
        for (const item of itensParaInserir) {
          const { data: vinculacao } = await supabase
            .from("nfe_vinculacao_produtos")
            .select("produto_id, unidade_interna, fator_conversao")
            .eq("codigo_produto_nfe", item.codigo_produto_nfe)
            .single()

          if (vinculacao) {
            await supabase
              .from("nfe_entrada_itens")
              .update({
                produto_id: vinculacao.produto_id,
                vinculado: true,
                unidade_interna: vinculacao.unidade_interna,
                fator_conversao: vinculacao.fator_conversao,
                quantidade_entrada: item.quantidade * vinculacao.fator_conversao,
              })
              .eq("nfe_entrada_id", nota.id)
              .eq("codigo_produto_nfe", item.codigo_produto_nfe)
          }
        }

        await verificarStatusVinculacao(nota.id)
      }

      alert(`NFe ${nNF} importada com sucesso! ${itensParaInserir.length} itens.`)
      carregarNotas()
    } catch (error: any) {
      console.error("Erro ao processar XML:", error)
      alert(`Erro ao processar XML: ${error.message}`)
    }
  }

  function consultarSefaz() {
    // Redirecionar para a pagina de importacao que tem selecao de filial e certificado correto
    router.push("/compras/importar-xml")
  }

  // ==================== FUNCOES PARA ADICIONAR ITEM ====================
  
  // Buscar produto por código ou código de barras
  async function buscarProdutoPorCodigo(codigo: string) {
    if (!codigo.trim()) return
    setBuscandoProduto(true)
    // Busca primeiro pelo código
    let { data: produto } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, ncm, unidade, preco_custo")
      .eq("codigo", codigo.trim())
      .single()
    
    // Se não encontrou pelo código, tenta pelo código de barras
    if (!produto) {
      const { data: produtoPorBarras } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, ncm, unidade, preco_custo")
        .eq("codigo_barras", codigo.trim())
        .single()
      produto = produtoPorBarras
    }

    setBuscandoProduto(false)
    if (produto) {
      setProdutoVinculadoId(produto.id)
      setNovoItem(prev => ({
        ...prev,
        codigo_produto_nfe: produto.codigo || prev.codigo_produto_nfe,
        descricao_nfe: produto.descricao || prev.descricao_nfe,
        ncm: produto.ncm || prev.ncm,
        unidade_nfe: produto.unidade || prev.unidade_nfe,
        valor_unitario: produto.preco_custo || prev.valor_unitario,
      }))
    } else {
      setProdutoVinculadoId(null)
    }
  }

  // Consultar produtos por termo
  async function consultarProdutosAdd(termoParam?: string) {
    const termo = (termoParam ?? consultaProdutoTermo).trim()
    if (termo.length < 1) return
    if (!empresaId) return
    setBuscandoProduto(true)
    
    let query = supabase
      .from("produtos")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("descricao")
    
    if (termo) {
      query = query.or(
        `descricao.ilike.%${termo}%,codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`
      )
    }
    query = query.limit(100)

    const { data } = await query
    setConsultaProdutoResultados(data || [])
    setBuscandoProduto(false)
  }

  // Selecionar produto da consulta
  function selecionarProdutoConsulta(produto: any) {
    setProdutoVinculadoId(produto.id)
    setNovoItem(prev => ({
      ...prev,
      codigo_produto_nfe: produto.codigo || prev.codigo_produto_nfe,
      descricao_nfe: produto.descricao || prev.descricao_nfe,
      ncm: produto.ncm || prev.ncm,
      unidade_nfe: produto.unidade || prev.unidade_nfe,
      valor_unitario: produto.preco_custo || prev.valor_unitario,
    }))
    setShowConsultaProduto(false)
    setConsultaProdutoTermo("")
    setConsultaProdutoResultados([])
  }

  // Salvar novo produto (cadastro rápido)
  async function salvarNovoProdutoAdd() {
    setNovoProdAddErro("")
    if (!novoProdAddCodigo.trim()) { setNovoProdAddErro("Código é obrigatório"); return }
    if (!novoProdAddDescricao.trim()) { setNovoProdAddErro("Descrição é obrigatória"); return }
    if (!empresaId) { setNovoProdAddErro("Empresa não identificada"); return }

    setSalvandoProdutoAdd(true)
    const { data: novoProd, error } = await supabase
      .from("produtos")
      .insert({
        empresa_id: empresaId,
        codigo: novoProdAddCodigo.trim(),
        descricao: novoProdAddDescricao.toUpperCase(),
        unidade: novoProdAddUnidade || "UN",
        ncm: novoProdAddNCM || null,
        preco_custo: parseFloat(novoProdAddCusto) || 0,
        preco_venda: 0,
        estoque_atual: 0,
        ativo: true,
      })
      .select("id, codigo, descricao, ncm, unidade, preco_custo")
      .single()

    setSalvandoProdutoAdd(false)
    if (error) { setNovoProdAddErro(`Erro: ${error.message}`); return }

    // Preencher campos do item com o produto cadastrado
    setProdutoVinculadoId(novoProd.id)
    setNovoItem(prev => ({
      ...prev,
      codigo_produto_nfe: novoProd.codigo,
      descricao_nfe: novoProd.descricao,
      ncm: novoProd.ncm || "",
      unidade_nfe: novoProd.unidade || "UN",
      valor_unitario: novoProd.preco_custo || 0,
    }))
    setShowNovoProdutoAdd(false)
    setNovoProdAddCodigo("")
    setNovoProdAddDescricao("")
    setNovoProdAddUnidade("UN")
    setNovoProdAddNCM("")
    setNovoProdAddCusto("")
  }

  // Abrir modal de adicionar item
  function abrirAdicionarItem() {
    if (!podeEditarNota()) {
      alert("Não é possível adicionar itens a notas que já tiveram estoque ou financeiro alimentado.")
      return
    }
    setNovoItem({
      codigo_produto_nfe: "",
      descricao_nfe: "",
      ncm: "",
      cfop: "1102",
      unidade_nfe: "UN",
      quantidade: 1,
      valor_unitario: 0,
    })
    setProdutoVinculadoId(null)
    setShowAddItem(true)
  }

  // Salvar item adicionado
  async function salvarItemAdicionado() {
    if (!notaSelecionada) return
    if (!novoItem.descricao_nfe) {
      alert("Informe a descrição do item.")
      return
    }
    setLoading(true)
    try {
      const valorTotal = novoItem.quantidade * novoItem.valor_unitario
      const novoNumeroItem = itensNota.length + 1
      
      await supabase.from("nfe_entrada_itens").insert({
        nfe_entrada_id: notaSelecionada.id,
        numero_item: novoNumeroItem,
        codigo_produto_nfe: novoItem.codigo_produto_nfe,
        descricao_nfe: novoItem.descricao_nfe,
        ncm: novoItem.ncm,
        cfop: novoItem.cfop,
        unidade_nfe: novoItem.unidade_nfe,
        quantidade: novoItem.quantidade,
        valor_unitario: novoItem.valor_unitario,
        valor_total: valorTotal,
        vinculado: !!produtoVinculadoId,
        produto_id: produtoVinculadoId,
      })

      // Recalcular valor total da nota
      const { data: itens } = await supabase
        .from("nfe_entrada_itens")
        .select("valor_total")
        .eq("nfe_entrada_id", notaSelecionada.id)
      
      const novoTotal = itens?.reduce((sum, i) => sum + (i.valor_total || 0), 0) || 0
      await supabase
        .from("nfe_entrada")
        .update({ valor_total: novoTotal, valor_produtos: novoTotal, updated_at: new Date().toISOString() })
        .eq("id", notaSelecionada.id)

      setShowAddItem(false)
      await carregarItensNota(notaSelecionada.id)
      await carregarNotas()
      toast.success("Item adicionado com sucesso!")
    } catch (err: any) {
      toast.error(`Erro ao adicionar item: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  // Verificar se nota pode ser editada/excluída (não tem estoque ou financeiro alimentado)
  function podeEditarNota(): boolean {
    if (!notaSelecionada) return false
    // Somente notas PENDENTES ou VINCULADAS podem ser editadas
    return notaSelecionada.status === "PENDENTE" || notaSelecionada.status === "VINCULADA"
  }

  // Abrir modal de exclusão de nota
  function abrirModalExclusao() {
    if (!notaSelecionada) return
    setMotivoExclusao("")
    setShowModalExclusao(true)
  }

  // Excluir nota com estorno de estoque e cancelamento do financeiro
  async function excluirNotaComEstorno() {
    if (!notaSelecionada || !motivoExclusao.trim()) {
      alert("Informe o motivo da exclusão/cancelamento.")
      return
    }
    setExcluindoNota(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const usuarioNome = user?.email || "Sistema"
      const dataHora = new Date().toLocaleString("pt-BR")
      const observacaoCancelamento = `NOTA CANCELADA - Motivo: ${motivoExclusao} | Cancelado por: ${usuarioNome} em ${dataHora}`

      // 1. Verificar se há movimentação de estoque para esta nota (usar origem_id_texto)
      const { data: movimentacoesEstoque } = await supabase
        .from("estoque_historico")
        .select("id, produto_id, quantidade, filial_id")
        .eq("origem", "ENTRADA_NOTA")
        .eq("origem_id_texto", String(notaSelecionada.id))

      // 2. Estornar estoque se houver movimenta��ões
      if (movimentacoesEstoque && movimentacoesEstoque.length > 0) {
        for (const mov of movimentacoesEstoque) {
          // Buscar saldo atual do produto na filial
          const { data: estoqueAtual } = await supabase
            .from("estoque_filiais")
            .select("id, quantidade")
            .eq("produto_id", mov.produto_id)
            .eq("filial_id", mov.filial_id)
            .maybeSingle()

          if (estoqueAtual) {
            const novaQuantidade = (estoqueAtual.quantidade || 0) - (mov.quantidade || 0)
            await supabase
              .from("estoque_filiais")
              .update({ quantidade: Math.max(0, novaQuantidade), updated_at: new Date().toISOString() })
              .eq("id", estoqueAtual.id)
          }

          // Registrar estorno no histórico
          await supabase.from("estoque_historico").insert({
            empresa_id: empresaId,
            filial_id: mov.filial_id,
            produto_id: mov.produto_id,
            tipo: "SAIDA",
            origem: "ESTORNO_NOTA",
            origem_id: notaSelecionada.id,
            quantidade: mov.quantidade,
            observacao: observacaoCancelamento,
          })
        }
      }

      // 3. Cancelar contas a pagar relacionadas à nota
      const { data: contasPagar } = await supabase
        .from("contas_pagar")
        .select("id, observacao")
        .eq("numero_nf", notaSelecionada.numero_nfe?.toString())
        .eq("fornecedor_nome", notaSelecionada.fornecedor_nome)

      if (contasPagar && contasPagar.length > 0) {
        for (const conta of contasPagar) {
          await supabase
            .from("contas_pagar")
            .update({
              situacao: "CANCELADO",
              ativo: false,
              observacao: `${conta.observacao || ""}\n${observacaoCancelamento}`,
              updated_at: new Date().toISOString(),
            })
            .eq("id", conta.id)
        }
      }

      // 4. Atualizar status da nota para CANCELADA
      await supabase
        .from("nfe_entrada")
        .update({
          status: "CANCELADA",
          observacoes: observacaoCancelamento,
          updated_at: new Date().toISOString(),
        })
        .eq("id", notaSelecionada.id)

      alert("Nota excluída/cancelada com sucesso! Estoque estornado e financeiro cancelado.")
      setShowModalExclusao(false)
      setNotaSelecionada(null)
      carregarNotas()
    } catch (err: any) {
      console.error("Erro ao excluir nota:", err)
      alert(`Erro ao excluir nota: ${err.message}`)
    } finally {
      setExcluindoNota(false)
    }
  }

  // Abrir modal de edição de item
  function abrirEdicaoItem(item: NFeItem) {
    if (!podeEditarNota()) {
      alert("Não é possível editar itens de notas que já tiveram estoque ou financeiro alimentado.")
      return
    }
    setItemParaEditar({ ...item })
    setShowModalEditarItem(true)
  }

  // Salvar edição de item
  async function salvarEdicaoItem() {
    if (!itemParaEditar || !notaSelecionada) return
    setLoading(true)
    try {
      await supabase
        .from("nfe_entrada_itens")
        .update({
          descricao_nfe: itemParaEditar.descricao_nfe,
          quantidade: itemParaEditar.quantidade,
          valor_unitario: itemParaEditar.valor_unitario,
          valor_total: itemParaEditar.quantidade * itemParaEditar.valor_unitario,
          unidade_nfe: itemParaEditar.unidade_nfe,
          ncm: itemParaEditar.ncm,
          cfop: itemParaEditar.cfop,
          updated_at: new Date().toISOString(),
        })
        .eq("id", itemParaEditar.id)

      // Recalcular valor total da nota
      const { data: itens } = await supabase
        .from("nfe_entrada_itens")
        .select("valor_total")
        .eq("nfe_entrada_id", notaSelecionada.id)
      
      const novoTotal = itens?.reduce((sum, i) => sum + (i.valor_total || 0), 0) || 0
      await supabase
        .from("nfe_entrada")
        .update({ valor_total: novoTotal, valor_produtos: novoTotal, updated_at: new Date().toISOString() })
        .eq("id", notaSelecionada.id)

      setShowModalEditarItem(false)
      await carregarItensNota(notaSelecionada.id)
      await carregarNotas()
      alert("Item atualizado com sucesso!")
    } catch (err: any) {
      alert(`Erro ao atualizar item: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  // Excluir item da nota
  async function excluirItem(item: NFeItem) {
    if (!podeEditarNota()) {
      alert("Não é possível excluir itens de notas que já tiveram estoque ou financeiro alimentado.")
      return
    }
    if (!confirm(`Deseja realmente excluir o item "${item.descricao_nfe}"?`)) return
    setLoading(true)
    try {
      await supabase.from("nfe_entrada_itens").delete().eq("id", item.id)
      
      // Recalcular valor total da nota
      const { data: itens } = await supabase
        .from("nfe_entrada_itens")
        .select("valor_total")
        .eq("nfe_entrada_id", notaSelecionada!.id)
      
      const novoTotal = itens?.reduce((sum, i) => sum + (i.valor_total || 0), 0) || 0
      await supabase
        .from("nfe_entrada")
        .update({ valor_total: novoTotal, valor_produtos: novoTotal, updated_at: new Date().toISOString() })
        .eq("id", notaSelecionada!.id)

      await carregarItensNota(notaSelecionada!.id)
      await carregarNotas()
      alert("Item excluído com sucesso!")
    } catch (err: any) {
      alert(`Erro ao excluir item: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  // Adicionar novo item à nota
  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      processarXML(content)
    }
    reader.readAsText(file)
    event.target.value = ""
  }

  function abrirVinculacao(item: NFeItem) {
    setItemParaVincular(item)
    setShowModalVinculacao(true)
    setProdutoSelecionado(null)
    setBuscaProduto("")
    setFatorConversao(1)
  }
  
  // Excluir nota fiscal (somente antes de lançar estoque/financeiro)
  async function excluirNota(nota: NFeEntrada, e: React.MouseEvent) {
    e.stopPropagation() // Evitar selecionar a nota ao clicar no botão
    
    // Verificar se a nota pode ser excluída
    if (nota.status === "LANCADA") {
      alert("Esta nota já foi lançada. Use o botão 'Cancelar Nota' para estorná-la.")
      return
    }
    
    if (!confirm(`Deseja excluir a nota NFe ${nota.numero_nfe} - ${nota.fornecedor_nome}?\n\nEsta ação não pode ser desfeita.`)) {
      return
    }
    
    try {
      setLoading(true)
      
      // 1. Excluir itens da nota
      await supabase
        .from("nfe_entrada_itens")
        .delete()
        .eq("nfe_entrada_id", nota.id)
      
      // 2. Excluir parcelas da nota
      await supabase
        .from("nfe_entrada_parcelas")
        .delete()
        .eq("nfe_entrada_id", nota.id)
      
      // 3. Excluir a nota
      const { error } = await supabase
        .from("nfe_entrada")
        .delete()
        .eq("id", nota.id)
      
      if (error) {
        throw error
      }
      
      // Atualizar lista de notas
      setNotas(prev => prev.filter(n => n.id !== nota.id))
      
      // Se a nota excluída era a selecionada, limpar seleção
      if (notaSelecionada?.id === nota.id) {
        setNotaSelecionada(null)
        setItensNota([])
      }
      
      alert("Nota excluída com sucesso!")
    } catch (err: any) {
      alert("Erro ao excluir nota: " + (err?.message || "Erro desconhecido"))
    } finally {
      setLoading(false)
    }
  }
  
  // Desvincular item (permite corrigir vinculações erradas)
  async function desvincularItem(item: NFeItem) {
    if (!confirm(`Deseja desvincular o item "${item.descricao_nfe}" do produto "${item.produto_descricao}"?`)) {
      return
    }
    
    try {
      // Usar API com service role para bypass de RLS
      const response = await fetch("/api/nfe/desvincular-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: item.id,
          codigo_produto_nfe: item.codigo_produto_nfe,
          fornecedor_id: notaSelecionada?.fornecedor_id,
          nfe_entrada_id: notaSelecionada?.id
        }),
      })
      
      const result = await response.json()
      
      if (!response.ok || result.error) {
        alert("Erro ao desvincular item: " + (result.error || "Erro desconhecido"))
        return
      }
      
      // Recarregar itens da nota
      if (notaSelecionada) {
        await carregarItensNota(notaSelecionada.id)
        await verificarStatusVinculacao(notaSelecionada.id)
      }
      
      alert("Item desvinculado com sucesso!")
    } catch (error: any) {
      alert("Erro ao desvincular item: " + (error?.message || "Erro desconhecido"))
    }
  }

  function getStatusBadge(status: string) {
    switch (status) {
      case "PENDENTE":
        return <Badge className="bg-yellow-500"><Clock className="h-3 w-3 mr-1" />Pendente</Badge>
      case "VINCULADA":
        return <Badge className="bg-blue-500"><Link2 className="h-3 w-3 mr-1" />Vinculada</Badge>
      case "ACEITA":
        return <Badge className="bg-emerald-500"><CheckCircle className="h-3 w-3 mr-1" />Aceita</Badge>
      case "LANCADA":
        return <Badge className="bg-green-600"><Check className="h-3 w-3 mr-1" />Lançada</Badge>
      default:
        return <Badge>{status}</Badge>
    }
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard?module=3&level=submenus&submenu=2")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Lançamento/Conferência</h1>
            <p className="text-sm text-slate-500">Conferir e lançar notas fiscais de entrada</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xml"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button 
            onClick={consultarSefaz} 
            disabled={consultandoSefaz}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {consultandoSefaz ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CloudDownload className="h-4 w-4 mr-2" />
            )}
            Consultar SEFAZ
          </Button>
          <Link href="/configuracoes/certificado-digital">
            <Button variant="outline" className="bg-transparent">
              <Settings className="h-4 w-4 mr-2" />
              Certificado
            </Button>
          </Link>
          <Button onClick={carregarNotas} variant="ghost" size="icon">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Mensagem SEFAZ */}
      {mensagemSefaz && (
        <div className="px-6 py-2 bg-white border-b">
          <Alert variant={mensagemSefaz.tipo === 'erro' ? 'destructive' : 'default'} 
                 className={mensagemSefaz.tipo === 'sucesso' ? 'bg-emerald-50 border-emerald-200' : ''}>
            {mensagemSefaz.tipo === 'sucesso' ? (
              <CheckCircle className="h-4 w-4 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription className={mensagemSefaz.tipo === 'sucesso' ? 'text-emerald-800' : ''}>
              {mensagemSefaz.texto}
              {mensagemSefaz.tipo === 'erro' && mensagemSefaz.texto?.includes('Certificado') && (
                <Link href="/configuracoes/certificado-digital" className="ml-2 underline font-medium">
                  Configurar certificado
                </Link>
              )}
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white border-b px-6 py-3 flex items-center gap-4">
        <Label>Filial:</Label>
        <Select value={filtroFilial} onValueChange={setFiltroFilial}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="TODAS">Todas as Filiais</SelectItem>
            {filiais.map((f) => (
              <SelectItem key={f.id} value={f.id}>
                {f.codigo} - {f.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Label>Status:</Label>
        <Select value={filtroStatus} onValueChange={setFiltroStatus}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="TODOS">Todos</SelectItem>
            <SelectItem value="PENDENTE">Pendentes</SelectItem>
            <SelectItem value="VINCULADA">Vinculadas</SelectItem>
            <SelectItem value="ACEITA">Aceitas</SelectItem>
            <SelectItem value="LANCADA">Lançadas</SelectItem>
          </SelectContent>
        </Select>
        
        <Label>Fornecedor:</Label>
        <Select value={filtroFornecedor} onValueChange={setFiltroFornecedor}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="TODOS">Todos os Fornecedores</SelectItem>
            {fornecedores.map((f) => (
              <SelectItem key={f.id} value={f.nome}>
                {f.nome.length > 30 ? f.nome.substring(0, 30) + "..." : f.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        <div className="flex items-center gap-2">
          <Label className="text-xs whitespace-nowrap">Emissão:</Label>
          <Input 
            type="date" 
            value={filtroDataInicio} 
            onChange={(e) => setFiltroDataInicio(e.target.value)}
            className="w-36 h-8 text-xs"
          />
          <span className="text-xs">até</span>
          <Input 
            type="date" 
            value={filtroDataFim} 
            onChange={(e) => setFiltroDataFim(e.target.value)}
            className="w-36 h-8 text-xs"
          />
  <Button size="sm" variant="outline" onClick={carregarNotas} className="h-8">
  <RefreshCw className="h-3 w-3 mr-1" />
  Carregar
  </Button>
  
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button size="sm" variant="outline" className="h-8">
        <Printer className="h-3 w-3 mr-1" />
        Relatório
        <ChevronDown className="h-3 w-3 ml-1" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      <DropdownMenuItem onClick={() => gerarRelatorioEntradas("por_nota")}>
        <FileText className="h-4 w-4 mr-2" />
        Por Nota de Entrada
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => gerarRelatorioEntradas("alfabetico")}>
        <FileText className="h-4 w-4 mr-2" />
        Ordem Alfabética (Produtos)
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => gerarRelatorioEntradas("por_fornecedor")}>
        <FileText className="h-4 w-4 mr-2" />
        Por Fornecedor
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
  </div>
  </div>

      {/* Conteúdo principal */}
      <div className="flex-1 flex overflow-hidden pb-16">
        {/* Lista de notas */}
        <div className="w-1/2 border-r overflow-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-500">Carregando...</div>
          ) : notas.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto text-slate-300 mb-4" />
              <p className="text-slate-500">Nenhuma NFe encontrada</p>
              <p className="text-sm text-slate-400 mt-2">Importe notas em "Entrada de Notas/Importa XML" ou consulte o SEFAZ</p>
            </div>
          ) : (
            notas.map((nota) => (
              <div
                key={nota.id}
                onClick={() => {
                  setNotaSelecionada(nota)
                  carregarItensNota(nota.id)
                }}
                className={`p-4 border-b cursor-pointer hover:bg-slate-50 ${
                  notaSelecionada?.id === nota.id ? "bg-blue-50 border-l-4 border-l-blue-500" : ""
                }`}
              >
                  <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">NFe {nota.numero_nfe}</span>
                      {getStatusBadge(nota.status)}
                      {/* Botão excluir - só aparece se nota NÃO foi lançada */}
                      {nota.status !== "LANCADA" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={(e) => excluirNota(nota, e)}
                          className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          title="Excluir nota"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{nota.fornecedor_nome}</p>
                    <p className="text-xs text-slate-400">CNPJ: {nota.fornecedor_cnpj}</p>
                    <p className="text-xs text-slate-400">
                      Emissão: {nota.data_emissao ? new Date(nota.data_emissao).toLocaleDateString("pt-BR") : "-"}
                    </p>
                  </div>
                  <div className="text-right">
                    {nota.valor_total === 0 ? (
                      <div className="flex flex-col items-end gap-1">
                        <p className="font-bold text-sm text-amber-600">Aguardando XML</p>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
                          onClick={async (e) => {
                            e.stopPropagation()
                            if (!nota.chave_nfe) {
                              setMensagemSefaz({ tipo: "erro", texto: "Nota sem chave de acesso" })
                              return
                            }
                            setConsultandoSefaz(true)
                            try {
                              let filialId = (nota as any).filial_id
                              if (!filialId && filiais.length > 0) {
                                filialId = filiais[0].id
                              }
                              
                              // 1. Primeiro manifestar ciencia da operacao
                              setMensagemSefaz({ tipo: "info", texto: "Manifestando ciencia da operacao..." })
                              const resManif = await fetch("/api/sefaz/manifestar", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ filial_id: filialId, chave_nfe: nota.chave_nfe, tipo_evento: "210210" }),
                              })
                              const dataManif = await resManif.json()
                              
                              if (!dataManif.success && dataManif.codigo !== "573") {
                                // 573 = duplicidade (ja manifestada) - podemos continuar
                                setMensagemSefaz({ tipo: "erro", texto: dataManif.error || "Erro ao manifestar" })
                                return
                              }
                              
                              // 2. Aguardar um pouco e tentar baixar o XML completo
                              setMensagemSefaz({ tipo: "info", texto: "Baixando XML completo do SEFAZ..." })
                              await new Promise(r => setTimeout(r, 2000))
                              
                              const res = await fetch("/api/sefaz/consultar-nfe", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ filial_id: filialId, chave_nfe: nota.chave_nfe }),
                              })
                              const data = await res.json()
                              if (data.success && data.notas_novas > 0) {
                                setMensagemSefaz({ tipo: "sucesso", texto: "XML baixado com sucesso!" })
                                carregarNotas()
                              } else {
                                setMensagemSefaz({ tipo: "aviso", texto: "Manifestacao registrada! O SEFAZ pode levar alguns minutos para liberar o XML completo. Tente novamente em instantes." })
                              }
                            } catch (err: any) {
                              setMensagemSefaz({ tipo: "erro", texto: err.message })
                            } finally {
                              setConsultandoSefaz(false)
                            }
                          }}
                          disabled={consultandoSefaz}
                        >
                          {consultandoSefaz ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CloudDownload className="h-3 w-3 mr-1" />}
                          Baixar XML
                        </Button>
                      </div>
                    ) : (
                      <p className="font-bold text-lg text-emerald-600">
                        R$ {nota.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                    )}
                    <Badge variant="outline" className="mt-1">
{nota.status_vinculacao === "COMPLETA" || nota.status_vinculacao === "100% Vinculado" || nota.status_vinculacao === "TOTAL" ? "100% Vinculado" :
                        nota.status_vinculacao === "PARCIAL" || nota.status_vinculacao === "Parcialmente" ? "Parcialmente" : "Não Vinculado"}
                    </Badge>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Detalhes da nota / Itens */}
        <div className="w-1/2 flex flex-col overflow-hidden">
          {notaSelecionada ? (
            <>
              {/* Cabeçalho da nota */}
              <div className="bg-white border-b p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Número/Série</p>
                    <p className="font-semibold">{notaSelecionada.numero_nfe}/{notaSelecionada.serie}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">CFOP</p>
                    <p className="font-semibold">{notaSelecionada.cfop || "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Protocolo</p>
                    <p className="font-semibold text-sm">{notaSelecionada.protocolo || "-"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Valor Total</p>
                    <p className="font-bold text-emerald-600">
                      R$ {notaSelecionada.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setShowModalDetalhes(true)} className="bg-transparent">
                    <Eye className="h-4 w-4 mr-1" />Ver Detalhes
                  </Button>
                  {itensNota.length === 0 && (
                    <Button size="sm" variant="outline" onClick={() => reprocessarItensXML(notaSelecionada.id)} disabled={loading}>
                      <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} />Reprocessar Itens
                    </Button>
                  )}
                  {notaSelecionada.status === "VINCULADA" && itensNota.length > 0 && (
                    <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={iniciarAceitarNota} disabled={loading}>
                      <Check className="h-4 w-4 mr-1" />Aceitar Nota
                    </Button>
                  )}
                  {notaSelecionada.status === "ACEITA" && (
                    <>
                      <Badge className="bg-emerald-600 text-white px-3 py-1">Nota Aceita</Badge>
                      {/* Só mostrar botão Atualizar Financeiro se ainda não foi gerado */}
                      {!notaSelecionada.financeiro_gerado && (
                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={abrirModalFinanceiro} disabled={loading}>
                          <FileText className="h-4 w-4 mr-1" />Atualizar Financeiro
                        </Button>
                      )}
                      {notaSelecionada.financeiro_gerado && (
                        <Badge className="bg-blue-100 text-blue-800 px-3 py-1">Financeiro Gerado</Badge>
                      )}
                    </>
                  )}
                  {notaSelecionada.status === "LANCADA" && (
                    <>
                      <Badge className="bg-blue-600 text-white px-3 py-1">Financeiro Lancado</Badge>
                      <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => router.push(`/compras/notas/${notaSelecionada.id}/conferencia`)} disabled={loading}>
                        <Tag className="h-4 w-4 mr-1" />Alterar Precos
                      </Button>
                      <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={corrigirEstoque} disabled={loading}>
                        <Package className="h-4 w-4 mr-1" />Corrigir Estoque
                      </Button>
                      <Button size="sm" className="bg-purple-600 hover:bg-purple-700" onClick={corrigirFinanceiro} disabled={loading}>
                        <FileText className="h-4 w-4 mr-1" />Corrigir Financeiro
                      </Button>
                      <Button size="sm" variant="destructive" onClick={abrirModalExclusao} disabled={loading}>
                        <Ban className="h-4 w-4 mr-1" />Cancelar Nota
                      </Button>
                    </>
                  )}
                  {notaSelecionada.status === "CANCELADA" && (
                    <Badge className="bg-red-600 text-white px-3 py-1">Nota Cancelada</Badge>
                  )}
                  {(notaSelecionada.status === "PENDENTE" || notaSelecionada.status === "VINCULADA") && (
                    <Button size="sm" variant="destructive" onClick={abrirModalExclusao} disabled={loading}>
                      <Trash2 className="h-4 w-4 mr-1" />Excluir Nota
                    </Button>
                  )}
                </div>
              </div>

              {/* Lista de itens */}
              <div className="flex-1 overflow-auto">
                <div className="p-3 bg-slate-100 border-b sticky top-0 flex items-center justify-between">
                  <span className="font-semibold text-sm">Itens da Nota ({itensNota.length})</span>
                  {podeEditarNota() && (
                    <Button size="sm" variant="outline" onClick={abrirAdicionarItem} className="h-7 text-xs">
                      <Plus className="h-3 w-3 mr-1" />Adicionar Item
                    </Button>
                  )}
                </div>
                {itensNota.map((item) => (
                  <div key={item.id} className="p-3 border-b hover:bg-slate-50">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs bg-slate-200 px-2 py-0.5 rounded">{item.numero_item}</span>
                          <span className="font-medium text-sm">{item.descricao_nfe}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                            EAN: {item.produto_codigo_barras || item.codigo_produto_nfe} | NCM: {item.ncm} | {item.quantidade} {item.unidade_nfe}
                        </p>
                        {item.vinculado && item.produto_descricao && (
                          <p className="text-xs text-emerald-600 mt-1 flex items-center gap-1">
                            <Link2 className="h-3 w-3" />
                            Vinculado: {item.produto_descricao}
                          </p>
                        )}
                      </div>
                      <div className="text-right flex flex-col items-end gap-1">
                        <p className="font-semibold">R$ {item.valor_total?.toFixed(2)}</p>
                        {item.vinculado ? (
                          <div className="flex items-center gap-1">
                            <Badge className="bg-emerald-500" title="Vinculado nesta nota"><Check className="h-3 w-3" /></Badge>
                            {podeEditarNota() && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => desvincularItem(item)}
                                className="text-xs h-6 px-1 text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                title="Desvincular item"
                              >
                                <Link2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        ) : item.vinculacao_existente ? (
                          <div className="flex items-center gap-1">
                            <Badge className="bg-blue-500" title="Produto já cadastrado/vinculado"><Link2 className="h-3 w-3" /></Badge>
                            {podeEditarNota() && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => desvincularItem(item)}
                                className="text-xs h-6 px-1 text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                title="Desvincular item"
                              >
                                <Link2 className="h-3 w-3" />
                              </Button>
                            )}
                          </div>
                        ) : (
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => abrirVinculacao(item)}
                              className="text-xs bg-transparent h-7"
                            >
                              <Link2 className="h-3 w-3 mr-1" />Vincular
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => abrirCadastroProduto(item)}
                              className="text-xs bg-transparent text-blue-600 border-blue-300 hover:bg-blue-50 h-7"
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                        {/* Botões de edição/exclusão quando permitido */}
                        {podeEditarNota() && (
                          <div className="flex gap-1 mt-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => abrirEdicaoItem(item)}
                              className="text-xs h-6 px-2 text-slate-600 hover:text-blue-600"
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => excluirItem(item)}
                              className="text-xs h-6 px-2 text-slate-600 hover:text-red-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center text-slate-400">
                <Package className="h-12 w-12 mx-auto mb-4" />
                <p>Selecione uma nota para ver os itens</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Vinculação */}
      <Dialog open={showModalVinculacao} onOpenChange={setShowModalVinculacao}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Vincular Produto</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Card className="bg-slate-50">
              <CardContent className="p-4">
                <p className="text-sm text-slate-500">Produto da NFe:</p>
                <p className="font-semibold">{itemParaVincular?.descricao_nfe}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Código: {itemParaVincular?.codigo_produto_nfe} | Unidade: {itemParaVincular?.unidade_nfe} | 
                  Qtd: {itemParaVincular?.quantidade}
                </p>
              </CardContent>
            </Card>

            <div>
              <Label>Buscar Produto no Cadastro:</Label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Digite o nome ou codigo de barras..."
                  value={buscaProduto}
                  onChange={(e) => {
                    setBuscaProduto(e.target.value)
                    buscarProdutos(e.target.value)
                  }}
                  className="pl-10"
                />
              </div>
            </div>

            {produtosFiltrados.length > 0 && (
              <div className="max-h-48 overflow-auto border rounded-lg">
                {produtosFiltrados.map((produto) => (
                  <div
                    key={produto.id}
                    onClick={() => {
                      setProdutoSelecionado(produto)
                      setProdutosFiltrados([])
                      setBuscaProduto(produto.descricao)
                    }}
                    className={`p-3 border-b cursor-pointer hover:bg-slate-50 ${
                      produtoSelecionado?.id === produto.id ? "bg-blue-50" : ""
                    }`}
                  >
                    <p className="font-medium text-sm">{produto.descricao}</p>
                    <p className="text-xs text-slate-500">Barras: {produto.codigo_barras || "-"} | Cod: {produto.codigo} | Un: {produto.unidade}</p>
                  </div>
                ))}
              </div>
            )}

            {produtoSelecionado && (
              <Card className="bg-emerald-50 border-emerald-200">
                <CardContent className="p-4">
                  <p className="text-sm text-emerald-700 font-semibold flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />Produto Selecionado:
                  </p>
                  <p className="font-medium">{produtoSelecionado.descricao}</p>
                  <p className="text-xs text-slate-600">Unidade: {produtoSelecionado.unidade}</p>

                  <div className="mt-3">
                    <Label>Fator de Conversão:</Label>
                    <Input
                      type="number"
                      value={fatorConversao}
                      onChange={(e) => setFatorConversao(Number(e.target.value))}
                      step="0.0001"
                      className="mt-1 w-32"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      {itemParaVincular?.quantidade} {itemParaVincular?.unidade_nfe} x {fatorConversao} = {" "}
                      {((itemParaVincular?.quantidade || 0) * fatorConversao).toFixed(4)} {produtoSelecionado.unidade}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalVinculacao(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button
              onClick={vincularProduto}
              disabled={!produtoSelecionado}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              <Link2 className="h-4 w-4 mr-2" />Vincular Produto
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Cadastro Rápido de Produto */}
      <Dialog open={showModalCadastro} onOpenChange={setShowModalCadastro}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cadastrar Novo Produto</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Info do item da NFe */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-3">
                <p className="text-xs text-blue-600 font-semibold">Dados do XML da NFe:</p>
                <p className="text-sm font-medium">{itemParaCadastrar?.descricao_nfe}</p>
                <p className="text-xs text-blue-500 mt-0.5">
                        EAN: {itemParaCadastrar?.produto_codigo_barras || itemParaCadastrar?.codigo_produto_nfe} | NCM: {itemParaCadastrar?.ncm} | {itemParaCadastrar?.unidade_nfe} | Qtd: {itemParaCadastrar?.quantidade}
                </p>
              </CardContent>
            </Card>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">Codigo *</Label>
                <Input
                  value={novoProduto.codigo}
                  readOnly
                  disabled
                  className="bg-muted font-mono"
                />
                <p className="text-[10px] text-muted-foreground">Sequencial automatico</p>
              </div>
              <div>
                <Label className="text-xs">Codigo de Barras (EAN-8)</Label>
                <Input
                  value={novoProduto.codigo_barras}
                  onChange={(e) => setNovoProduto(p => ({ ...p, codigo_barras: e.target.value }))}
                  className="font-mono"
                  placeholder="EAN-8 sugerido"
                />
                <p className="text-[10px] text-muted-foreground">Sugestivo - altere se ja tem</p>
              </div>
              <div>
                <Label className="text-xs">Referencia</Label>
                <Input
                  value={novoProduto.referencia}
                  onChange={(e) => setNovoProduto(p => ({ ...p, referencia: e.target.value }))}
                  placeholder="Referencia"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs">Descricao *</Label>
              <Input
                value={novoProduto.descricao}
                onChange={(e) => setNovoProduto(p => ({ ...p, descricao: e.target.value }))}
                placeholder="Descricao completa"
              />
            </div>

            <div>
              <Label className="text-xs">Descricao Resumida</Label>
              <Input
                value={novoProduto.descricao_resumida}
                onChange={(e) => setNovoProduto(p => ({ ...p, descricao_resumida: e.target.value }))}
                placeholder="Descricao curta (max 40 chars)"
                maxLength={40}
              />
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div>
                <Label className="text-xs">Unidade *</Label>
                <Input
                  value={novoProduto.unidade}
                  onChange={(e) => setNovoProduto(p => ({ ...p, unidade: e.target.value.toUpperCase() }))}
                  placeholder="UN"
                />
              </div>
              <div>
                <Label className="text-xs">NCM</Label>
                <Input
                  value={novoProduto.ncm}
                  onChange={(e) => setNovoProduto(p => ({ ...p, ncm: e.target.value }))}
                  placeholder="00000000"
                />
              </div>
              <div>
                <Label className="text-xs">Preco Custo</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={novoProduto.preco_custo}
                  onChange={(e) => {
                    const custo = parseFloat(e.target.value) || 0
                    setNovoProduto(p => ({ ...p, preco_custo: custo, preco_venda: recalcularPrecoVenda(custo, p.margem_lucro) }))
                  }}
                />
              </div>
              <div>
                <Label className="text-xs">Margem %</Label>
                <Input
                  type="number"
                  step="1"
                  value={novoProduto.margem_lucro}
                  onChange={(e) => {
                    const margem = parseFloat(e.target.value) || 0
                    setNovoProduto(p => ({ ...p, margem_lucro: margem, preco_venda: recalcularPrecoVenda(p.preco_custo, margem) }))
                  }}
                />
              </div>
            </div>

            <div className="bg-emerald-50 border border-emerald-200 rounded-md p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-emerald-700 font-medium">Preco de Venda:</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">R$</span>
                  <Input
                    type="number"
                    step="0.01"
                    value={novoProduto.preco_venda}
                    onChange={(e) => setNovoProduto(p => ({ ...p, preco_venda: parseFloat(e.target.value) || 0 }))}
                    className="w-32 text-right font-bold text-emerald-700"
                  />
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalCadastro(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button
              onClick={handleCadastrarProduto}
              disabled={salvandoProduto}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {salvandoProduto ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Salvando...</>
              ) : (
                <><Plus className="h-4 w-4 mr-2" />Cadastrar e Vincular</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Detalhes da Nota */}
      <Dialog open={showModalDetalhes} onOpenChange={setShowModalDetalhes}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Detalhes da NFe {notaSelecionada?.numero_nfe}</DialogTitle>
          </DialogHeader>
          {notaSelecionada && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs text-slate-500">Chave de Acesso</Label>
                <p className="font-mono text-xs break-all">{notaSelecionada.chave_nfe}</p>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Protocolo</Label>
                <p className="font-mono text-sm">{notaSelecionada.protocolo}</p>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Fornecedor</Label>
                <p className="font-semibold">{notaSelecionada.fornecedor_nome}</p>
                <p className="text-xs text-slate-500">CNPJ: {notaSelecionada.fornecedor_cnpj}</p>
              </div>
              <div>
                <Label className="text-xs text-slate-500">Natureza da Operação</Label>
                <p>{notaSelecionada.natureza_operacao || "-"}</p>
              </div>
              <div className="col-span-2">
                <Label className="text-xs text-slate-500">Valores</Label>
                <div className="grid grid-cols-4 gap-2 mt-1">
                  <div className="bg-slate-100 p-2 rounded">
                    <p className="text-xs text-slate-500">Produtos</p>
                    <p className="font-semibold">R$ {notaSelecionada.valor_total?.toFixed(2)}</p>
                  </div>
                  <div className="bg-slate-100 p-2 rounded">
                    <p className="text-xs text-slate-500">ICMS</p>
                    <p className="font-semibold">R$ {(notaSelecionada as any).valor_icms?.toFixed(2) || "0.00"}</p>
                  </div>
                  <div className="bg-slate-100 p-2 rounded">
                    <p className="text-xs text-slate-500">IPI</p>
                    <p className="font-semibold">R$ {(notaSelecionada as any).valor_ipi?.toFixed(2) || "0.00"}</p>
                  </div>
                  <div className="bg-emerald-100 p-2 rounded">
                    <p className="text-xs text-emerald-700">Total</p>
                    <p className="font-bold text-emerald-700">R$ {notaSelecionada.valor_total?.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="flex justify-between items-center">
            {/* Se nota incompleta (valor 0 ou sem fornecedor), mostrar botão para tentar baixar completo */}
            {notaSelecionada && (notaSelecionada.valor_total === 0 || !notaSelecionada.fornecedor_nome) && (
              <Button 
                variant="outline" 
                onClick={async () => {
                  if (!notaSelecionada?.chave_nfe) return
                  setConsultandoSefaz(true)
                  try {
                    // Buscar filial da nota ou primeira filial
                    let filialId = (notaSelecionada as any).filial_id
                    if (!filialId && filiais.length > 0) {
                      filialId = filiais[0].id
                    }
                    const res = await fetch("/api/sefaz/consultar-nfe", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ filial_id: filialId, chave_nfe: notaSelecionada.chave_nfe }),
                    })
                    const data = await res.json()
                    if (data.success) {
                      setMensagemSefaz({ tipo: "sucesso", texto: data.message || "XML baixado com sucesso!" })
                      carregarNotas()
                      setShowModalDetalhes(false)
                    } else {
                      setMensagemSefaz({ tipo: "erro", texto: data.error || "Nao foi possivel baixar o XML completo." })
                    }
                  } catch (err: any) {
                    setMensagemSefaz({ tipo: "erro", texto: err.message || "Erro ao baixar XML" })
                  } finally {
                    setConsultandoSefaz(false)
                  }
                }}
                disabled={consultandoSefaz}
                className="bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100"
              >
                {consultandoSefaz ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CloudDownload className="h-4 w-4 mr-2" />}
                Baixar XML Completo
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowModalDetalhes(false)} className="bg-transparent">Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal Confirmar Filial ao Aceitar */}
      <Dialog open={showModalFilial} onOpenChange={setShowModalFilial}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirmar Filial para Estoque</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-3">
              Selecione a filial onde o estoque sera atualizado:
            </p>
            <Select value={filialSelecionadaId} onValueChange={setFilialSelecionadaId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a filial" />
              </SelectTrigger>
              <SelectContent>
                {filiaisDisponiveis.map((f: any) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.codigo} - {f.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {notaSelecionada && (
              <div className="mt-3 p-3 bg-muted rounded-lg text-sm">
                <p><strong>Fornecedor:</strong> {notaSelecionada.fornecedor_nome}</p>
                <p><strong>Valor:</strong> R$ {notaSelecionada.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                <p><strong>Itens:</strong> {itensNota.filter(i => i.vinculado).length} produto(s) vinculado(s)</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalFilial(false)} className="bg-transparent">Cancelar</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={confirmarAceitarNota} disabled={!filialSelecionadaId || loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Check className="h-4 w-4 mr-1" />}
              Confirmar e Atualizar Estoque
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Financeiro - Duplicatas */}
      <Dialog open={showModalFinanceiro} onOpenChange={setShowModalFinanceiro}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>Atualizar Financeiro - Contas a Pagar</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-auto space-y-3">
            {notaSelecionada && (
              <div className="p-2 bg-muted rounded-lg text-sm flex flex-wrap gap-x-4 gap-y-1">
                <span><strong>NFe:</strong> {notaSelecionada.numero_nfe}/{notaSelecionada.serie}</span>
                <span><strong>Fornecedor:</strong> {notaSelecionada.fornecedor_nome}</span>
                <span><strong>Valor Total:</strong> R$ {notaSelecionada.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</span>
              </div>
            )}

            {/* Geração automática de parcelas */}
            <div className="p-2 bg-slate-50 rounded-lg border">
              <p className="text-xs font-medium mb-2">Gerar Parcelas Automaticamente:</p>
              <div className="grid grid-cols-4 gap-2 items-end">
                <div className="space-y-0.5">
                  <Label className="text-xs">Nº Parcelas</Label>
                  <Input
                    type="number"
                    min="1"
                    max="60"
                    value={numeroParcelas}
                    onChange={(e) => setNumeroParcelas(parseInt(e.target.value) || 1)}
                    className="h-7 text-sm"
                  />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-xs">Carência (dias)</Label>
                  <Input
                    type="number"
                    min="0"
                    value={carenciaDias}
                    onChange={(e) => setCarenciaDias(parseInt(e.target.value) || 0)}
                    className="h-7 text-sm"
                  />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-xs">Prazo (dias)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={prazoMedioDias}
                    onChange={(e) => setPrazoMedioDias(parseInt(e.target.value) || 30)}
                    className="h-7 text-sm"
                  />
                </div>
                <Button 
                  type="button" 
                  size="sm" 
                  variant="outline" 
                  onClick={gerarParcelasAutomaticas}
                  className="h-7 text-xs"
                >
                  Gerar
                </Button>
              </div>
            </div>

            {/* Lista de Parcelas */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-medium">Parcelas / Duplicatas:</p>
                <span className="text-xs font-bold text-blue-600">
                  Total: R$ {duplicatasNota.reduce((s, d) => s + d.valor, 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="space-y-1 max-h-32 overflow-auto border rounded-lg p-1.5 bg-white">
                {duplicatasNota.map((dup, idx) => (
                  <div key={idx} className="grid grid-cols-[60px_1fr_1fr_32px] gap-1.5 items-center bg-muted/50 rounded p-1.5">
                    <Input
                      value={dup.numero}
                      onChange={(e) => {
                        const novas = [...duplicatasNota]
                        novas[idx].numero = e.target.value
                        setDuplicatasNota(novas)
                      }}
                      className="h-7 text-xs text-center"
                      placeholder="Nº"
                    />
                    <Input
                      type="date"
                      value={dup.vencimento}
                      onChange={(e) => {
                        const novas = [...duplicatasNota]
                        novas[idx].vencimento = e.target.value
                        setDuplicatasNota(novas)
                      }}
                      className="h-7 text-xs"
                    />
                    <Input
                      type="number"
                      step="0.01"
                      value={dup.valor}
                      onChange={(e) => {
                        const novas = [...duplicatasNota]
                        novas[idx].valor = parseFloat(e.target.value) || 0
                        setDuplicatasNota(novas)
                      }}
                      className="h-7 text-xs"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-500 hover:text-red-700 h-7 w-7 p-0"
                      onClick={() => setDuplicatasNota(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="bg-transparent mt-1.5 h-7 text-xs"
                onClick={() => setDuplicatasNota(prev => [...prev, {
                  numero: String(prev.length + 1).padStart(3, "0"),
                  vencimento: new Date().toISOString().split("T")[0],
                  valor: 0,
                }])}
              >
                <Plus className="h-3 w-3 mr-1" />Adicionar Parcela
              </Button>
            </div>

            {/* Tipo de Despesa e Local de Pagamento */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tipo de Despesa</Label>
                <Select value={financeiroData.tipo_despesa_id} onValueChange={(v) => setFinanceiroData(prev => ({ ...prev, tipo_despesa_id: v }))}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {tiposDespesa.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{d.descricao}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Local de Pagamento</Label>
                <Select value={financeiroData.local_pagamento_id} onValueChange={(v) => setFinanceiroData(prev => ({ ...prev, local_pagamento_id: v }))}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisPagamento.map((l) => (
                      <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="flex-shrink-0 pt-3 border-t gap-2">
            <Button variant="outline" onClick={() => setShowModalFinanceiro(false)} className="bg-transparent">Cancelar</Button>
            <Button 
              variant="ghost" 
              onClick={() => {
                setShowModalFinanceiro(false)
                // Redirecionar para conferência sem gerar financeiro
                if (notaSelecionada) {
                  router.push(`/compras/notas/${notaSelecionada.id}/conferencia`)
                }
              }} 
              className="text-amber-600 hover:text-amber-700"
            >
              Pular Financeiro
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={salvarFinanceiro} disabled={loading || duplicatasNota.length === 0}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <FileText className="h-4 w-4 mr-1" />}
              Gerar Contas a Pagar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Exclusão/Cancelamento de Nota */}
      <Dialog open={showModalExclusao} onOpenChange={setShowModalExclusao}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <Ban className="h-5 w-5" />
              {notaSelecionada?.status === "LANCADA" ? "Cancelar Nota Fiscal" : "Excluir Nota Fiscal"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {notaSelecionada && (
              <div className="p-3 bg-red-50 rounded-lg border border-red-200">
                <p className="text-sm"><strong>NFe:</strong> {notaSelecionada.numero_nfe}/{notaSelecionada.serie}</p>
                <p className="text-sm"><strong>Fornecedor:</strong> {notaSelecionada.fornecedor_nome}</p>
                <p className="text-sm"><strong>Valor:</strong> R$ {notaSelecionada.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                <p className="text-sm"><strong>Status Atual:</strong> {notaSelecionada.status}</p>
              </div>
            )}
            
            {notaSelecionada?.status === "LANCADA" && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Atenção:</strong> Esta nota já teve estoque e financeiro alimentado. O cancelamento irá:
                  <ul className="list-disc ml-4 mt-1 text-sm">
                    <li>Estornar as quantidades do estoque</li>
                    <li>Cancelar os títulos no contas a pagar</li>
                    <li>Registrar o motivo e usuário do cancelamento</li>
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label className="font-semibold">Motivo da Exclus��o/Cancelamento *</Label>
              <Textarea
                value={motivoExclusao}
                onChange={(e) => setMotivoExclusao(e.target.value)}
                placeholder="Informe o motivo detalhado..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalExclusao(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={excluirNotaComEstorno} 
              disabled={excluindoNota || !motivoExclusao.trim()}
            >
              {excluindoNota ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Trash2 className="h-4 w-4 mr-1" />}
              Confirmar {notaSelecionada?.status === "LANCADA" ? "Cancelamento" : "Exclusão"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Edição de Item */}
      <Dialog open={showModalEditarItem} onOpenChange={setShowModalEditarItem}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              {itemParaEditar?.id === 0 ? "Adicionar Novo Item" : "Editar Item da Nota"}
            </DialogTitle>
          </DialogHeader>
          {itemParaEditar && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Código Produto</Label>
                  <Input
                    value={itemParaEditar.codigo_produto_nfe}
                    onChange={(e) => setItemParaEditar({ ...itemParaEditar, codigo_produto_nfe: e.target.value })}
                    placeholder="Código"
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">NCM</Label>
                  <Input
                    value={itemParaEditar.ncm}
                    onChange={(e) => setItemParaEditar({ ...itemParaEditar, ncm: e.target.value })}
                    placeholder="00000000"
                    className="h-9"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Descrição *</Label>
                <Input
                  value={itemParaEditar.descricao_nfe}
                  onChange={(e) => setItemParaEditar({ ...itemParaEditar, descricao_nfe: e.target.value })}
                  placeholder="Descrição do produto"
                />
              </div>
              <div className="grid grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Qtd</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={itemParaEditar.quantidade}
                    onChange={(e) => setItemParaEditar({ ...itemParaEditar, quantidade: parseFloat(e.target.value) || 0 })}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Unidade</Label>
                  <Input
                    value={itemParaEditar.unidade_nfe}
                    onChange={(e) => setItemParaEditar({ ...itemParaEditar, unidade_nfe: e.target.value })}
                    placeholder="UN"
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Vl. Unit.</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={itemParaEditar.valor_unitario}
                    onChange={(e) => setItemParaEditar({ ...itemParaEditar, valor_unitario: parseFloat(e.target.value) || 0 })}
                    className="h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">CFOP</Label>
                  <Input
                    value={itemParaEditar.cfop}
                    onChange={(e) => setItemParaEditar({ ...itemParaEditar, cfop: e.target.value })}
                    placeholder="1102"
                    className="h-9"
                  />
                </div>
              </div>
              <div className="p-3 bg-slate-100 rounded-lg">
                <p className="text-sm">
                  <strong>Valor Total:</strong> R$ {((itemParaEditar.quantidade || 0) * (itemParaEditar.valor_unitario || 0)).toFixed(2)}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalEditarItem(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button 
              className="bg-blue-600 hover:bg-blue-700"
              onClick={salvarEdicaoItem} 
              disabled={loading}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Check className="h-4 w-4 mr-1" />}
              Salvar Alterações
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Adicionar Item (igual importar-xml) */}
      <Dialog open={showAddItem} onOpenChange={setShowAddItem}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Adicionar Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Código do Produto</Label>
                <div className="flex gap-1">
                  <Input
                    value={novoItem.codigo_produto_nfe}
                    onChange={(e) => setNovoItem({ ...novoItem, codigo_produto_nfe: e.target.value })}
                    onBlur={(e) => buscarProdutoPorCodigo(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") buscarProdutoPorCodigo(novoItem.codigo_produto_nfe) }}
                    placeholder="Código"
                    className="flex-1"
                  />
                  <Button type="button" size="icon" variant="outline" onClick={() => { setConsultaProdutoTermo(novoItem.codigo_produto_nfe || ""); setShowConsultaProduto(true) }} title="Consultar produtos">
                    <Search className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="icon" onClick={() => setShowNovoProdutoAdd(true)} title="Cadastrar novo produto" className="bg-green-600 hover:bg-green-700 text-white">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {produtoVinculadoId && <span className="text-xs text-green-600">Produto encontrado no cadastro</span>}
                {buscandoProduto && <span className="text-xs text-muted-foreground">Buscando...</span>}
              </div>
              <div className="space-y-2">
                <Label>NCM {produtoVinculadoId && <span className="text-xs text-orange-600">(será salvo no cadastro)</span>}</Label>
                <Input value={novoItem.ncm} onChange={(e) => setNovoItem({ ...novoItem, ncm: e.target.value })} placeholder="00000000" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrição *</Label>
              <Input value={novoItem.descricao_nfe} onChange={(e) => setNovoItem({ ...novoItem, descricao_nfe: e.target.value })} placeholder="Descrição do produto" />
            </div>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <Label>Quantidade *</Label>
                <Input type="number" value={novoItem.quantidade} onChange={(e) => setNovoItem({ ...novoItem, quantidade: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>Unidade</Label>
                <Input value={novoItem.unidade_nfe} onChange={(e) => setNovoItem({ ...novoItem, unidade_nfe: e.target.value.toUpperCase() })} placeholder="UN" />
              </div>
              <div className="space-y-2">
                <Label>Valor Unitário *</Label>
                <Input type="number" step="0.01" value={novoItem.valor_unitario} onChange={(e) => setNovoItem({ ...novoItem, valor_unitario: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>CFOP</Label>
                <Input value={novoItem.cfop} onChange={(e) => setNovoItem({ ...novoItem, cfop: e.target.value })} placeholder="1102" />
              </div>
            </div>
            <div className="bg-muted p-3 rounded-lg text-right">
              <span className="text-sm text-muted-foreground">Total: </span>
              <span className="font-bold text-lg">R$ {(novoItem.quantidade * novoItem.valor_unitario).toFixed(2)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddItem(false)}>
              Cancelar
            </Button>
            <Button onClick={salvarItemAdicionado} disabled={!novoItem.descricao_nfe || novoItem.quantidade <= 0 || loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Consulta de Produtos */}
      <Dialog open={showConsultaProduto} onOpenChange={setShowConsultaProduto}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Consultar Produtos
            </DialogTitle>
          </DialogHeader>
          <div className="flex gap-2">
            <Input
              placeholder="Digite código ou descrição do produto..."
              value={consultaProdutoTermo}
              onChange={(e) => setConsultaProdutoTermo(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") consultarProdutosAdd() }}
              autoFocus
              className="flex-1"
            />
            <Button onClick={() => consultarProdutosAdd()} disabled={buscandoProduto}>
              {buscandoProduto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
          <div className="flex-1 overflow-auto border rounded-md">
            {consultaProdutoResultados.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                {buscandoProduto ? "Buscando..." : consultaProdutoTermo.trim().length < 2 ? "Digite pelo menos 2 caracteres para buscar" : "Nenhum produto encontrado"}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="p-2 text-left">Código</th>
                    <th className="p-2 text-left">Cod. Barras</th>
                    <th className="p-2 text-left">Descrição</th>
                    <th className="p-2 text-left">NCM</th>
                    <th className="p-2 text-left">UN</th>
                    <th className="p-2 text-right">Custo</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {consultaProdutoResultados.map((p) => (
                    <tr key={p.id} className="border-t hover:bg-accent cursor-pointer" onClick={() => selecionarProdutoConsulta(p)}>
                      <td className="p-2 font-mono text-xs">{p.codigo}</td>
                      <td className="p-2 font-mono text-xs text-muted-foreground">{p.codigo_barras || "-"}</td>
                      <td className="p-2">{p.descricao}</td>
                      <td className="p-2 text-xs">{p.ncm || "-"}</td>
                      <td className="p-2">{p.unidade}</td>
                      <td className="p-2 text-right">{p.preco_custo ? `R$ ${p.preco_custo.toFixed(2)}` : "-"}</td>
                      <td className="p-2">
                        <Button size="sm" variant="ghost" onClick={() => selecionarProdutoConsulta(p)}>
                          Selecionar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowConsultaProduto(false); setConsultaProdutoResultados([]) }}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Cadastro Rápido de Produto */}
      <Dialog open={showNovoProdutoAdd} onOpenChange={setShowNovoProdutoAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-green-600" />
              Cadastro Rápido - Produto
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {novoProdAddErro && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{novoProdAddErro}</div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Código *</Label>
                <Input value={novoProdAddCodigo} onChange={(e) => setNovoProdAddCodigo(e.target.value)} autoFocus />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Unidade</Label>
                <Input value={novoProdAddUnidade} onChange={(e) => setNovoProdAddUnidade(e.target.value.toUpperCase())} placeholder="UN" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Descrição *</Label>
              <Input value={novoProdAddDescricao} onChange={(e) => setNovoProdAddDescricao(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">NCM</Label>
                <Input value={novoProdAddNCM} onChange={(e) => setNovoProdAddNCM(e.target.value)} placeholder="00000000" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Preço de Custo</Label>
                <Input type="number" step="0.01" value={novoProdAddCusto} onChange={(e) => setNovoProdAddCusto(e.target.value)} placeholder="0.00" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNovoProdutoAdd(false)}>
              Cancelar
            </Button>
            <Button onClick={salvarNovoProdutoAdd} disabled={salvandoProdutoAdd} className="bg-green-600 hover:bg-green-700">
              {salvandoProdutoAdd ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Cadastrar e Usar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Rodapé Fixo com Totalizadores */}
      <div className="fixed bottom-0 left-0 right-0 bg-slate-800 text-white px-6 py-3 flex items-center justify-between shadow-lg z-40">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-sm">Notas no Filtro:</span>
            <span className="text-xl font-bold">{notas.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-sm">Valor Total:</span>
            <span className="text-xl font-bold text-emerald-400">
              R$ {notas.reduce((sum, n) => sum + (n.valor_total || 0), 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm text-slate-400">
          {filtroFornecedor !== "TODOS" && (
            <span>Fornecedor: <span className="text-white">{filtroFornecedor.length > 25 ? filtroFornecedor.substring(0, 25) + "..." : filtroFornecedor}</span></span>
          )}
          {filtroFilial !== "TODAS" && (
            <span>Filial: <span className="text-white">{filiais.find(f => f.id === filtroFilial)?.nome || filtroFilial}</span></span>
          )}
          <span>Período: <span className="text-white">{filtroDataInicio} a {filtroDataFim}</span></span>
        </div>
      </div>
    </div>
  )
}
