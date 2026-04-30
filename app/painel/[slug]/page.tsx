"use client"

/**
 * ============================================================================
 * IMPORTANTE - REFERENCIA PARA MANUTENCAO
 * ============================================================================
 * 
 * Este sistema possui DOIS arquivos de painel que DEVEM ser mantidos sincronizados:
 * 
 * 1. /app/painel/[slug]/page.tsx       - Versao DESKTOP (este arquivo)
 * 2. /app/painel-mobile/page.tsx       - Versao MOBILE
 * 
 * QUANDO ALTERAR FUNCIONALIDADES (ex: Pagamentos do Dia, Vendas, etc):
 * - Altere SEMPRE os DOIS arquivos
 * - Copie a mesma logica de um para o outro
 * - Teste em ambos (desktop e mobile)
 * 
 * PROBLEMA COMUM: Funcionalidade funciona no desktop mas nao no mobile (ou vice-versa)
 * CAUSA: Alteracao foi feita apenas em um dos arquivos
 * SOLUCAO: Copiar a alteracao para o outro arquivo
 * 
 * ============================================================================
 */

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { 
  TrendingUp, 
  ShoppingCart, 
  Truck, 
  CreditCard, 
  Landmark, 
  LogOut, 
  FileText,
  ChevronLeft,
  ChevronRight,
  Building2,
  Loader2,
  RefreshCw,
  Copy,
  Check,
  Share2,
  ArrowLeft,
  X
} from "lucide-react"
import Image from "next/image"
import { InstallPWA } from "@/components/install-pwa"

interface FilialVenda {
  filial_id: string
  filial_nome: string
  total: number
  qtd_vendas: number
}

type VendaFilial = FilialVenda

interface PagamentoLocal {
  local_id: string
  local_nome: string
  filial_id: string
  filial_nome: string
  total: number
}

interface TesourariaFilial {
  filial_id: string
  filial_codigo: string
  filial_nome: string
  saldo_inicial: number
  total_entradas: number
  total_saidas: number
  saldo_final: number
  movimentos: any[]
}

export default function PainelPage() {
  const params = useParams()
  const slug = typeof params?.slug === 'string' ? params.slug : Array.isArray(params?.slug) ? params.slug[0] : ''
  const supabase = createBrowserClient()
  
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState("")
  const [empresaLogo, setEmpresaLogo] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isDesktop, setIsDesktop] = useState(false)
  const [empresaNotFound, setEmpresaNotFound] = useState(false)
  
  // Estados dos dialogs
  const [showVendasMensal, setShowVendasMensal] = useState(false)
  const [showVendasDia, setShowVendasDia] = useState(false)
  const [showEntradas, setShowEntradas] = useState(false)
  const [showPagamentos, setShowPagamentos] = useState(false)
  const [showTesouraria, setShowTesouraria] = useState(false)
  
  // Dados
  const [mesAtual, setMesAtual] = useState(true)
  const [vendasMensal, setVendasMensal] = useState<FilialVenda[]>([])
  const [vendasDia, setVendasDia] = useState<FilialVenda[]>([])
  const [entradasMensal, setEntradasMensal] = useState<any[]>([])
  const [pagamentosDia, setPagamentosDia] = useState<PagamentoLocal[]>([])
  const [contasSelecionadas, setContasSelecionadas] = useState<any[]>([])
  const [modoPagamentos, setModoPagamentos] = useState<"realizar" | "pagos">("realizar")
  const [tesourariaFiliais, setTesourariaFiliais] = useState<TesourariaFilial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<TesourariaFilial | null>(null)
  const [filialVendaSelecionada, setFilialVendaSelecionada] = useState<FilialVenda | null>(null)
  const [formasPagamento, setFormasPagamento] = useState<{forma: string, total: number, qtd: number}[]>([])
  const [loadingTesouraria, setLoadingTesouraria] = useState(false)
  const [tesourariaData, setTesourariaData] = useState(new Date())
  const [vendasDiaData, setVendasDiaData] = useState(new Date())
  const [pagamentosDiaData, setPagamentosDiaData] = useState(new Date())
  
  // Fechamento Mensal
  const [showDialogFechamento, setShowDialogFechamento] = useState(false)
  const [fechamentoUsuario, setFechamentoUsuario] = useState("")
  const [fechamentoSenha, setFechamentoSenha] = useState("")
  const [fechamentoErro, setFechamentoErro] = useState("")
  const [fechamentoLoading, setFechamentoLoading] = useState(false)
  
  useEffect(() => {
    if (typeof window !== "undefined") {
      setIsDesktop(window.innerWidth >= 768)
    }
    carregarEmpresa()
  }, [slug])

  async function carregarEmpresa() {
    if (!slug) return
    
    setLoading(true)
    
    // Buscar empresa pelo slug ou slug_online
    let { data: empresa, error } = await supabase
      .from("empresas")
      .select("id, razao_social, fantasia, logo_url, logotipo, slug, slug_online")
      .eq("slug", slug)
      .maybeSingle()
    
    // Tentar slug_online se não encontrou
    if (!empresa) {
      const { data: emp2 } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia, logo_url, logotipo, slug, slug_online")
        .eq("slug_online", slug)
        .maybeSingle()
      empresa = emp2
    }
    
    if (empresa) {
      setEmpresaId(empresa.id)
      setEmpresaNome(empresa.fantasia || empresa.razao_social || "Empresa")
      if (empresa.logo_url) {
        setEmpresaLogo(empresa.logo_url)
      } else if (empresa.logotipo) {
        setEmpresaLogo(empresa.logotipo)
      }
      setEmpresaNotFound(false)
    } else {
      setEmpresaNotFound(true)
    }
    
    setLoading(false)
  }
  
  async function carregarFormasPagamento(filialId: string, dataInicio: string, dataFim: string) {
    // Usar API para buscar vendas com pagamentos (igual ao Fechamento Mensal)
    // A API usa service role e a sintaxe correta de join
    const res = await fetch(`/api/fechamento-mensal/vendas?empresaId=${empresaId}&dataInicio=${dataInicio}&dataFim=${dataFim}`)
    const data = await res.json()
    
    if (data.error) {
      console.error("Erro ao buscar vendas:", data.error)
      setFormasPagamento([])
      return
    }
    
    // Filtrar vendas da filial selecionada
    const todasVendas = data.vendas || []
    const vendas = todasVendas.filter((v: any) => v.filial_id === filialId)
    
    // Agrupar pagamentos por forma (igual ao Fechamento Mensal)
    const agrupado: Record<string, {forma: string, total: number, qtd: number}> = {}
    
    // Função para normalizar strings (remover acentos)
    const normalizar = (str: string) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    
    for (const venda of vendas) {
      const pagamentos = (venda.vendas_pagamentos as any[]) || []
      for (const pag of pagamentos) {
        const descricao = pag.formas_pagamento?.descricao || "Outros"
        // Normalizar nome da forma de pagamento (remover acentos para comparação)
        const descNorm = normalizar(descricao)
        const forma = descNorm.includes("dinheiro") ? "Dinheiro" :
                      descNorm.includes("debito") ? "Cartão de Débito" :
                      descNorm.includes("credito") ? "Cartão de Crédito" :
                      descNorm.includes("pix") ? "Pix" :
                      descNorm.includes("convenio") || descNorm.includes("funcionario") ? "Convênio" :
                      "Outros (Trocas de produtos)"
        
        if (!agrupado[forma]) {
          agrupado[forma] = { forma, total: 0, qtd: 0 }
        }
        // Considerar valor menos troco (igual ao Fechamento Mensal)
        agrupado[forma].total += (Number(pag.valor) || 0) - (Number(pag.troco) || 0)
        agrupado[forma].qtd += 1
      }
    }
    
    setFormasPagamento(Object.values(agrupado).sort((a, b) => b.total - a.total))
  }

  async function carregarVendasMensal(usarMesAtual?: boolean) {
    if (!empresaId) return
    setLoading(true)
    
    try {
      const agora = new Date()
      const isMesAtual = usarMesAtual !== undefined ? usarMesAtual : mesAtual
      const mesRef = isMesAtual ? agora : new Date(agora.getFullYear(), agora.getMonth() - 1, 1)
      const inicioMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth(), 1), "yyyy-MM-dd")
      const fimMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth() + 1, 0), "yyyy-MM-dd")
      
      // Buscar TODAS as vendas com paginação real (Supabase tem limite de 1000)
      const allVendas: any[] = []
      const PAGE_SIZE = 1000
      let page = 0
      let hasMore = true

      while (hasMore) {
        const from = page * PAGE_SIZE
        const to = from + PAGE_SIZE - 1

        const { data: vendas, error } = await supabase
          .from("vendas")
          .select("id, valor_total, filial_id, filiais(id, codigo, nome)")
          .eq("empresa_id", empresaId)
          .eq("status", "FINALIZADO")
          .gte("data_venda", `${inicioMes}T00:00:00`)
          .lte("data_venda", `${fimMes}T23:59:59`)
          .range(from, to)

        if (error) {
          console.error("Erro ao buscar vendas mensal:", error)
          hasMore = false
          break
        }

        if (vendas && vendas.length > 0) {
          allVendas.push(...vendas)
          hasMore = vendas.length === PAGE_SIZE
          page++
        } else {
          hasMore = false
        }
      }
      
      // Agrupar por filial (mesmo método do Vendas do Dia)
      const agrupado: Record<string, FilialVenda> = {}
      for (const v of allVendas) {
        const filial = v.filiais as any
        const key = v.filial_id || "sem-filial"
        if (!agrupado[key]) {
          agrupado[key] = {
            filial_id: key,
            filial_nome: filial ? `${filial.codigo} - ${filial.nome}` : "Sem Filial",
            total: 0,
            qtd_vendas: 0
          }
        }
        agrupado[key].total += Number(v.valor_total) || 0
        agrupado[key].qtd_vendas += 1
      }
      
      setVendasMensal(Object.values(agrupado).sort((a, b) => a.filial_nome.localeCompare(b.filial_nome)))
    } catch (error) {
      console.error("Erro:", error)
    }
    setLoading(false)
  }

  async function carregarVendasDia(dataParam?: Date) {
    if (!empresaId) return
    setLoading(true)
    
    try {
      const dataConsulta = dataParam || vendasDiaData
      const dataFormatada = format(dataConsulta, "yyyy-MM-dd")
      
      // Buscar TODAS as vendas com paginação real
      const allVendasDia: any[] = []
      const PAGE_SIZE = 1000
      let page = 0
      let hasMore = true

      while (hasMore) {
        const from = page * PAGE_SIZE
        const to = from + PAGE_SIZE - 1

        const { data: vendas, error } = await supabase
          .from("vendas")
          .select("id, valor_total, filial_id, filiais(id, codigo, nome)")
          .eq("empresa_id", empresaId)
          .eq("status", "FINALIZADO")
          .gte("data_venda", `${dataFormatada}T00:00:00`)
          .lte("data_venda", `${dataFormatada}T23:59:59`)
          .range(from, to)

        if (error) {
          console.error("Erro ao buscar vendas do dia:", error)
          hasMore = false
          break
        }

        if (vendas && vendas.length > 0) {
          allVendasDia.push(...vendas)
          hasMore = vendas.length === PAGE_SIZE
          page++
        } else {
          hasMore = false
        }
      }
      
      const agrupado: Record<string, FilialVenda> = {}
      for (const v of allVendasDia) {
        const filial = v.filiais as any
        const key = v.filial_id || "sem-filial"
        if (!agrupado[key]) {
          agrupado[key] = {
            filial_id: key,
            filial_nome: filial ? `${filial.codigo} - ${filial.nome}` : "Sem Filial",
            total: 0,
            qtd_vendas: 0
          }
        }
        agrupado[key].total += Number(v.valor_total) || 0
        agrupado[key].qtd_vendas += 1
      }
      
      setVendasDia(Object.values(agrupado).sort((a, b) => a.filial_nome.localeCompare(b.filial_nome)))
    } catch (error) {
      console.error("Erro:", error)
    }
    setLoading(false)
  }

  async function carregarEntradasMensal(usarMesAtual?: boolean) {
    if (!empresaId) return
    setLoading(true)
    
    const agora = new Date()
    const isMesAtual = usarMesAtual !== undefined ? usarMesAtual : mesAtual
    const mesRef = isMesAtual ? agora : new Date(agora.getFullYear(), agora.getMonth() - 1, 1)
    const inicioMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth(), 1), "yyyy-MM-dd")
    const fimMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth() + 1, 0), "yyyy-MM-dd")
    
    const { data: entradas } = await supabase
      .from("nfe_entrada")
      .select("id, valor_total, fornecedor_nome, filial_id, filiais(nome, codigo)")
      .eq("empresa_id", empresaId)
      .gte("data_emissao", `${inicioMes}T00:00:00`)
      .lte("data_emissao", `${fimMes}T23:59:59`)
    
    const agrupado: Record<string, { filial_nome: string, total: number, qtd_notas: number }> = {}
    
    for (const e of entradas || []) {
      const filialId = e.filial_id || "sem-filial"
      if (!agrupado[filialId]) {
        agrupado[filialId] = {
          filial_nome: `${(e.filiais as any)?.codigo || ""} - ${(e.filiais as any)?.nome || ""}`,
          total: 0,
          qtd_notas: 0
        }
      }
      agrupado[filialId].total += Number(e.valor_total) || 0
      agrupado[filialId].qtd_notas += 1
    }
    
    setEntradasMensal(Object.values(agrupado))
    setLoading(false)
  }

  async function carregarPagamentosDia(dataParam?: Date) {
    if (!empresaId) return
    setLoading(true)
    
    const dataConsulta = dataParam || pagamentosDiaData
    const dataFormatada = format(dataConsulta, "yyyy-MM-dd")
    
    // Buscar TODOS os movimentos de DÉBITO (saídas/pagamentos) do dia
    const { data: movimentos } = await supabase
      .from("movimentos_cobranca")
      .select("id, tipo, valor, descricao, data_movimento, local_cobranca_id, filial_id, locais_cobranca(nome), filiais(codigo, nome)")
      .eq("empresa_id", empresaId)
      .eq("tipo", "DEBITO")
      .gte("data_movimento", `${dataFormatada}T00:00:00`)
      .lte("data_movimento", `${dataFormatada}T23:59:59`)
    
    // Agrupar por filial e local de cobrança
    const agrupado: Record<string, PagamentoLocal & { pagamentos: {descricao: string, categoria: string, valor: number}[] }> = {}
    
    for (const m of movimentos || []) {
      const filialId = m.filial_id || "sem-filial"
      const filialCodigo = (m.filiais as any)?.codigo || ""
      const filialNome = (m.filiais as any)?.nome || "Sem Filial"
      const localId = m.local_cobranca_id || "sem-local"
      const localNome = (m.locais_cobranca as any)?.nome || "Sem Local"
      const key = `${filialId}-${localId}`
      
      if (!agrupado[key]) {
        agrupado[key] = {
          local_id: localId,
          local_nome: localNome,
          filial_id: filialId,
          filial_nome: `${filialCodigo} - ${filialNome}`,
          total: 0,
          pagamentos: []
        }
      }
      agrupado[key].total += Number(m.valor) || 0
      agrupado[key].pagamentos.push({
        descricao: m.descricao || "Sem descrição",
        categoria: "Pagamento",
        valor: Number(m.valor) || 0
      })
    }
    
    // Ordenar por filial e depois por local
    setPagamentosDia(Object.values(agrupado).sort((a, b) => a.filial_nome.localeCompare(b.filial_nome)) as any)
    setLoading(false)
  }

  async function carregarContasSelecionadas() {
    if (!empresaId) return
    setLoading(true)
    
    // Buscar filiais da empresa
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
    
    const filialIds = filiais?.map(f => f.id) || []
    const filialMap: Record<string, { codigo: string; nome: string }> = {}
    filiais?.forEach(f => { filialMap[f.id] = { codigo: f.codigo, nome: f.nome } })
    
    if (filialIds.length === 0) {
      setContasSelecionadas([])
      setLoading(false)
      return
    }
    
    // Buscar contas com selecionado_pagamento = true
    const { data: contas } = await supabase
      .from("contas_pagar")
      .select("id, filial_id, documento, numero_nf, fornecedor_nome, data_vencimento, valor_documento, descontos, juros, acrescimos, codigo_barras_pix, formas_pagamento!contas_pagar_forma_pagamento_id_fkey(descricao)")
      .in("filial_id", filialIds)
      .eq("selecionado_pagamento", true)
      .eq("situacao", "ABERTO")
      .eq("ativo", true)
      .order("data_vencimento")
    
    if (contas) {
      const contasComFilial = contas.map(c => ({
        ...c,
        filial_codigo: filialMap[c.filial_id]?.codigo || "",
        filial_nome: filialMap[c.filial_id]?.nome || "Sem Filial"
      }))
      setContasSelecionadas(contasComFilial)
    } else {
      setContasSelecionadas([])
    }
    setLoading(false)
  }

  async function marcarComoPago(contaId: string) {
    const hoje = new Date().toISOString().split('T')[0]
    
    const { error } = await supabase
      .from("contas_pagar")
      .update({
        situacao: "PAGO",
        data_pagamento: hoje,
        selecionado_pagamento: false,
        updated_at: new Date().toISOString()
      })
      .eq("id", contaId)
    
    if (!error) {
      await carregarContasSelecionadas()
    }
  }

  async function carregarTesouraria(dataParam?: Date) {
    if (!empresaId) return
    setLoadingTesouraria(true)
    
    const dataConsulta = dataParam || tesourariaData
    const dataFormatada = format(dataConsulta, "yyyy-MM-dd")
    
    // Buscar filiais da empresa (coluna é "ativa" não "ativo")
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
    
    if (!filiais || filiais.length === 0) {
      setTesourariaFiliais([])
      setLoadingTesouraria(false)
      return
    }
    
    // Buscar APENAS locais com nome "TESOURARIA" (pode ser compartilhado)
    const { data: locaisTesouraria } = await supabase
      .from("locais_cobranca")
      .select("id, nome, filial_id, compartilhado")
      .eq("empresa_id", empresaId)
      .ilike("nome", "%TESOURARIA%")
    
    const resultados: TesourariaFilial[] = []
    
    for (const filial of filiais) {
      // Buscar local TESOURARIA: primeiro da filial específica, ou compartilhado
      const localTesouraria = locaisTesouraria?.find(l => l.filial_id === filial.id) 
        || locaisTesouraria?.find(l => l.compartilhado === true || !l.filial_id)
      
      if (!localTesouraria) {
        resultados.push({
          filial_id: filial.id,
          filial_codigo: filial.codigo || "",
          filial_nome: filial.nome,
          saldo_inicial: 0,
          total_entradas: 0,
          total_saidas: 0,
          saldo_final: 0,
          movimentos: []
        })
        continue
      }
      
      // Buscar fechamento anterior para saldo inicial
      const { data: fechamentoAnterior } = await supabase
        .from("tesouraria_fechamentos")
        .select("saldo_final")
        .eq("filial_id", filial.id)
        .eq("local_cobranca_id", localTesouraria.id)
        .lt("data_fechamento", dataFormatada)
        .order("data_fechamento", { ascending: false })
        .limit(1)
        .maybeSingle()
      
      const saldoInicial = fechamentoAnterior?.saldo_final || 0
      
      // Buscar movimentos do dia pela tabela movimentos_cobranca filtrado pelo local_cobranca_id E filial_id
      const { data: movimentos } = await supabase
        .from("movimentos_cobranca")
        .select("id, tipo, valor, descricao, origem, data_movimento")
        .eq("local_cobranca_id", localTesouraria.id)
        .eq("filial_id", filial.id)
        .gte("data_movimento", `${dataFormatada}T00:00:00`)
        .lte("data_movimento", `${dataFormatada}T23:59:59`)
      
      let totalEntradas = 0
      let totalSaidas = 0
      
      for (const mov of movimentos || []) {
        if (mov.tipo === "CREDITO") {
          totalEntradas += Number(mov.valor) || 0
        } else {
          totalSaidas += Number(mov.valor) || 0
        }
      }
      
      resultados.push({
        filial_id: filial.id,
        filial_codigo: filial.codigo || "",
        filial_nome: filial.nome,
        saldo_inicial: saldoInicial,
        total_entradas: totalEntradas,
        total_saidas: totalSaidas,
        saldo_final: saldoInicial + totalEntradas - totalSaidas,
        movimentos: movimentos || []
      })
    }
    
    setTesourariaFiliais(resultados)
    setLoadingTesouraria(false)
  }
  
  async function handleFechamentoAuth() {
    if (!fechamentoUsuario.trim() || !fechamentoSenha.trim()) {
      setFechamentoErro("Preencha usuario e senha")
      return
    }
    
    setFechamentoLoading(true)
    setFechamentoErro("")
    
    try {
      // Busca usuario na tabela usuarios_sistema (cadastro de usuarios do sistema)
      const usuarioInput = fechamentoUsuario.trim().toLowerCase()
      
      // Busca por email ou nome_acesso
      const { data: usuarios, error } = await supabase
        .from("usuarios_sistema")
        .select("id, nome, email, nome_acesso, senha_hash, acesso_fechamento_mensal, nivel_acesso")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
      
      // Filtra no cliente para evitar problemas de sintaxe do or/ilike
      const usuario = usuarios?.find(u => 
        u.email?.toLowerCase() === usuarioInput || 
        u.nome_acesso?.toLowerCase() === usuarioInput
      )
      
      if (error || !usuario) {
        setFechamentoErro("Usuario nao encontrado")
        setFechamentoLoading(false)
        return
      }
      
      // Verifica senha (campo senha_hash da tabela usuarios_sistema)
      if (usuario.senha_hash !== fechamentoSenha.trim()) {
        setFechamentoErro("Senha incorreta")
        setFechamentoLoading(false)
        return
      }
      
      // Verifica se tem permissao para fechamento (nivel_acesso >= 2 ou acesso_fechamento_mensal)
      const temPermissao = usuario.acesso_fechamento_mensal || usuario.nivel_acesso >= 2
      if (!temPermissao) {
        setFechamentoErro("Usuario sem permissao para Fechamento Mensal")
        setFechamentoLoading(false)
        return
      }
      
      // Autenticado com sucesso - redirecionar para pagina de fechamento
      setFechamentoLoading(false)
      setShowDialogFechamento(false)
      window.location.href = `/fechamento-mensal/${slug}`
    } catch (e) {
      setFechamentoErro("Erro ao autenticar")
      setFechamentoLoading(false)
    }
  }
  
  function handleLogout() {
  if (typeof window !== "undefined") {
  // Fecha a aba/janela em vez de redirecionar
  window.close()
      // Fallback se não conseguir fechar (alguns browsers bloqueiam)
      setTimeout(() => {
        window.location.href = "about:blank"
      }, 100)
    }
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
  }

  // Loading inicial
  if (loading && !empresaId) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-white mx-auto mb-4" />
          <p className="text-white/70">Carregando...</p>
        </div>
      </div>
    )
  }

  // Empresa não encontrada
  if (empresaNotFound) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <X className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Empresa não encontrada</h2>
            <p className="text-muted-foreground mb-4">
              Não foi possível encontrar uma empresa com o identificador "{slug}".
            </p>
            <Button onClick={() => window.location.href = "/"}>
              Voltar ao Início
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      {/* Banner de instalação PWA - apenas nesta página */}
      <InstallPWA />
      
      {/* Header */}
      <div className="pt-8 pb-6 px-4 text-center border-b border-white/10">
        {/* Logo */}
        <div className="w-20 h-20 mx-auto mb-4 rounded-xl bg-white/10 flex items-center justify-center overflow-hidden shadow-lg">
          {empresaLogo ? (
            <Image 
              src={empresaLogo} 
              alt={empresaNome}
              width={80}
              height={80}
              className="object-contain"
            />
          ) : (
            <Building2 className="h-10 w-10 text-blue-400" />
          )}
        </div>
        
        <h1 className="text-xl font-bold text-white mb-1">{empresaNome || "Carregando..."}</h1>
        <p className="text-white/60 text-sm">Painel Gerencial <span className="text-blue-400">(v4)</span></p>
        
        {/* Botão Copiar Link */}
      </div>

      {/* Menu de Botões */}
      <div className="p-4 space-y-3">
        {/* Vendas do Dia - PRIMEIRO */}
        <Button 
          className="w-full h-14 text-lg font-semibold bg-blue-600 hover:bg-blue-700 justify-start gap-3"
          onClick={() => { setShowVendasDia(true); carregarVendasDia() }}
        >
          <ShoppingCart className="h-6 w-6" />
          Vendas do Dia
        </Button>

        {/* Vendas Mensal - SEGUNDO */}
        <Button 
          className="w-full h-14 text-lg font-semibold bg-emerald-600 hover:bg-emerald-700 justify-start gap-3"
          onClick={() => { setShowVendasMensal(true); carregarVendasMensal() }}
        >
          <TrendingUp className="h-6 w-6" />
          Vendas Mensal
        </Button>

        {/* Entradas de Mercadorias - DESABILITADO */}
        <Button 
          className="w-full h-14 text-lg font-semibold bg-orange-400 opacity-70 justify-start gap-3 cursor-not-allowed"
          disabled
          onClick={() => {}}
        >
          <Truck className="h-6 w-6" />
          <div className="flex flex-col items-start">
            <span>Entradas de Mercadorias Mensal</span>
            <span className="text-xs font-normal">Em breve</span>
          </div>
        </Button>

        {/* Pagamentos do Dia */}
        <Button
          className="w-full h-14 text-lg font-semibold bg-red-600 hover:bg-red-700 justify-start gap-3"
          onClick={() => { carregarContasSelecionadas(); setModoPagamentos("realizar"); setShowPagamentos(true) }}
        >
          <CreditCard className="h-6 w-6" />
          Pagamentos do Dia
        </Button>

        {/* Tesouraria */}
        <Button 
          className="w-full h-14 text-lg font-semibold bg-purple-600 hover:bg-purple-700 justify-start gap-3"
          onClick={() => { setTesourariaData(new Date()); setShowTesouraria(true); carregarTesouraria(new Date()) }}
        >
          <Landmark className="h-6 w-6" />
          Tesouraria
        </Button>
        {/* Botão Fechamento Mensal - LIBERADO sem senha (temporario) */}
        <Button 
          className="w-full h-14 text-white font-semibold justify-start pl-4 text-base bg-amber-600 hover:bg-amber-700"
          onClick={() => window.location.href = `/fechamento-mensal/${slug}`}
        >
          <FileText className="h-6 w-6" />
          Fechamento Mensal
        </Button>
      </div>

      {/* Botão Sair */}
      <div className="p-4 mt-4">
        <Button 
          variant="outline" 
          className="w-full h-12 bg-slate-700 border-slate-600 text-white hover:bg-slate-600"
          onClick={handleLogout}
        >
          <LogOut className="h-5 w-5 mr-2" />
          Sair
        </Button>
      </div>

      {/* Dialog Vendas Mensal */}
      <Dialog open={showVendasMensal} onOpenChange={(open) => { setShowVendasMensal(open); if (!open) { setFilialVendaSelecionada(null); setFormasPagamento([]) } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <p className="text-xs text-muted-foreground text-center">{empresaNome}</p>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
              Vendas Mensal
            </DialogTitle>
          </DialogHeader>
          
          {/* Seletor de Mês */}
          <div className="flex items-center justify-center gap-4 py-2">
            <Button variant="ghost" size="icon" onClick={() => { setMesAtual(false); carregarVendasMensal(false) }}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="font-medium">
              {mesAtual ? format(new Date(), "MMMM yyyy", { locale: ptBR }) : format(new Date(new Date().setMonth(new Date().getMonth() - 1)), "MMMM yyyy", { locale: ptBR })}
            </span>
            <Button variant="ghost" size="icon" onClick={() => { setMesAtual(true); carregarVendasMensal(true) }} disabled={mesAtual}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <div className="space-y-3">
              {vendasMensal.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhuma venda no período</p>
              ) : (
                filialVendaSelecionada ? (
                  <div className="space-y-3">
                    <Button variant="ghost" size="sm" onClick={() => { setFilialVendaSelecionada(null); setFormasPagamento([]) }}>
                      <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                    </Button>
                    <p className="font-semibold text-center">{filialVendaSelecionada.filial_nome}</p>
                    <p className="text-center text-2xl font-bold text-emerald-600">{formatCurrency(filialVendaSelecionada.total)}</p>
                    <p className="text-sm text-muted-foreground text-center mb-4">Formas de Pagamento</p>
                    {formasPagamento.map((fp) => (
                      <div key={fp.forma} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium">{fp.forma}</p>
                          <p className="text-xs text-muted-foreground">{fp.qtd} pagamentos</p>
                        </div>
                        <p className="font-bold text-emerald-600">{formatCurrency(fp.total)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  vendasMensal.map((v) => (
                    <Card key={v.filial_id} className="bg-emerald-50 cursor-pointer hover:bg-emerald-100 transition-colors" onClick={() => {
                      setFilialVendaSelecionada(v)
                      const agora = new Date()
                      const mesRef = mesAtual ? agora : new Date(agora.getFullYear(), agora.getMonth() - 1, 1)
                      const inicioMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth(), 1), "yyyy-MM-dd")
                      const fimMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth() + 1, 0), "yyyy-MM-dd")
                      carregarFormasPagamento(v.filial_id, inicioMes, fimMes)
                    }}>
                      <CardContent className="p-4">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold">{v.filial_nome}</p>
                            <p className="text-sm text-muted-foreground">{v.qtd_vendas} vendas</p>
                          </div>
                          <p className="text-xl font-bold text-emerald-600">{formatCurrency(v.total)}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )
              )}
              
              {vendasMensal.length > 0 && !filialVendaSelecionada && (
                <Card className="bg-emerald-600 text-white">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-center">
                      <p className="font-semibold">TOTAL GERAL</p>
                      <p className="text-2xl font-bold">
                        {formatCurrency(vendasMensal.reduce((acc, v) => acc + v.total, 0))}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Vendas do Dia */}
      <Dialog open={showVendasDia} onOpenChange={(open) => { setShowVendasDia(open); if (!open) { setFilialVendaSelecionada(null); setFormasPagamento([]) } }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <p className="text-xs text-muted-foreground text-center">{empresaNome}</p>
            <DialogTitle className="flex items-center gap-2 text-blue-600">
              <ShoppingCart className="h-5 w-5" />
              Vendas do Dia
            </DialogTitle>
          </DialogHeader>

          {/* Seletor de Data - 3 dias anteriores */}
          <div className="flex items-center justify-center gap-2 py-2 border-b">
            <Button variant="ghost" size="icon" onClick={() => {
              const novaData = new Date(vendasDiaData)
              novaData.setDate(novaData.getDate() - 1)
              const limite = new Date()
              limite.setDate(limite.getDate() - 3)
              if (novaData >= limite) {
                setVendasDiaData(novaData)
                carregarVendasDia(novaData)
              }
            }}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="font-medium min-w-[100px] text-center">
              {format(vendasDiaData, "dd/MM/yyyy")}
            </span>
            <Button variant="ghost" size="icon" onClick={() => {
              const novaData = new Date(vendasDiaData)
              novaData.setDate(novaData.getDate() + 1)
              if (novaData <= new Date()) {
                setVendasDiaData(novaData)
                carregarVendasDia(novaData)
              }
            }} disabled={format(vendasDiaData, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <div className="space-y-3">
              {vendasDia.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhuma venda hoje</p>
              ) : (
                filialVendaSelecionada ? (
                  <div className="space-y-3">
                    <Button variant="ghost" size="sm" onClick={() => { setFilialVendaSelecionada(null); setFormasPagamento([]) }}>
                      <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                    </Button>
                    <p className="font-semibold text-center">{filialVendaSelecionada.filial_nome}</p>
                    <p className="text-center text-2xl font-bold text-blue-600">{formatCurrency(filialVendaSelecionada.total)}</p>
                    <p className="text-sm text-muted-foreground text-center mb-4">Formas de Pagamento</p>
                    {formasPagamento.map((fp) => (
                      <div key={fp.forma} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium">{fp.forma}</p>
                          <p className="text-xs text-muted-foreground">{fp.qtd} pagamentos</p>
                        </div>
                        <p className="font-bold text-blue-600">{formatCurrency(fp.total)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  vendasDia.map((v) => (
                    <Card key={v.filial_id} className="bg-blue-50 cursor-pointer hover:bg-blue-100 transition-colors" onClick={() => {
                      setFilialVendaSelecionada(v)
                      const dataFormatada = format(vendasDiaData, "yyyy-MM-dd")
                      carregarFormasPagamento(v.filial_id, dataFormatada, dataFormatada)
                    }}>
                      <CardContent className="p-4">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold">{v.filial_nome}</p>
                            <p className="text-sm text-muted-foreground">{v.qtd_vendas} vendas</p>
                          </div>
                          <p className="text-xl font-bold text-blue-600">{formatCurrency(v.total)}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )
              )}
              
              {vendasDia.length > 0 && !filialVendaSelecionada && (
                <Card className="bg-blue-600 text-white">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-center">
                      <p className="font-semibold">TOTAL DO DIA</p>
                      <p className="text-2xl font-bold">
                        {formatCurrency(vendasDia.reduce((acc, v) => acc + v.total, 0))}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Entradas de Mercadorias */}
      <Dialog open={showEntradas} onOpenChange={setShowEntradas}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <p className="text-xs text-muted-foreground text-center">{empresaNome}</p>
            <DialogTitle className="flex items-center gap-2 text-orange-600">
              <Truck className="h-5 w-5" />
              Entradas de Mercadorias
            </DialogTitle>
          </DialogHeader>

          {/* Seletor de Mês */}
          <div className="flex items-center justify-center gap-4 py-2">
            <Button variant="ghost" size="icon" onClick={() => { setMesAtual(false); carregarEntradasMensal(false) }}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="font-medium">
              {mesAtual ? format(new Date(), "MMMM yyyy", { locale: ptBR }) : format(new Date(new Date().setMonth(new Date().getMonth() - 1)), "MMMM yyyy", { locale: ptBR })}
            </span>
            <Button variant="ghost" size="icon" onClick={() => { setMesAtual(true); carregarEntradasMensal(true) }} disabled={mesAtual}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <div className="space-y-3">
              {entradasMensal.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhuma entrada no período</p>
              ) : (
                entradasMensal.map((e) => (
                  <Card key={e.id} className="bg-orange-50">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-semibold">{(e.fornecedores as any)?.razao_social || "Fornecedor"}</p>
                          <p className="text-sm text-muted-foreground">NF: {e.numero_nota}</p>
                          <p className="text-sm text-muted-foreground">{format(new Date(e.data_entrada), "dd/MM/yyyy")}</p>
                        </div>
                        <p className="text-lg font-bold text-orange-600">{formatCurrency(e.valor_total || 0)}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
              
              {entradasMensal.length > 0 && (
                <Card className="bg-orange-500 text-white">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-center">
                      <p className="font-semibold">TOTAL</p>
                      <p className="text-2xl font-bold">
                        {formatCurrency(entradasMensal.reduce((acc, e) => acc + (e.valor_total || 0), 0))}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Pagamentos do Dia */}
      <Dialog open={showPagamentos} onOpenChange={(open) => {
        setShowPagamentos(open)
        if (!open) setModoPagamentos("realizar")
      }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <p className="text-xs text-muted-foreground text-center">{empresaNome}</p>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <CreditCard className="h-5 w-5" />
              {modoPagamentos === "realizar" ? "Pagamentos a Realizar" : "Pagamentos Realizados"}
            </DialogTitle>
          </DialogHeader>

          {/* Botoes de alternancia */}
          <div className="flex gap-2 justify-center py-2 border-b">
            <Button 
              size="sm" 
              variant={modoPagamentos === "realizar" ? "default" : "outline"}
              onClick={() => { setModoPagamentos("realizar"); carregarContasSelecionadas() }}
            >
              A Realizar
            </Button>
            <Button 
              size="sm" 
              variant={modoPagamentos === "pagos" ? "default" : "outline"}
              onClick={() => { setModoPagamentos("pagos"); carregarPagamentosDia() }}
            >
              Realizados
            </Button>
          </div>

          {modoPagamentos === "realizar" ? (
            // PAGAMENTOS A REALIZAR - Titulos selecionados no Contas a Pagar
            loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
              </div>
            ) : contasSelecionadas.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Nenhum compromisso selecionado para pagamento.</p>
                <p className="text-sm text-muted-foreground mt-2">Selecione os titulos no Contas a Pagar do retaguarda.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-orange-100 rounded-lg p-3 text-center">
                  <p className="text-sm font-medium text-orange-700">{contasSelecionadas.length} compromisso(s) para pagar</p>
                  <p className="text-lg font-bold text-orange-800">
                    {formatCurrency(contasSelecionadas.reduce((acc, c) => acc + ((c.valor_documento || 0) - (c.descontos || 0) + (c.juros || 0) + (c.acrescimos || 0)), 0))}
                  </p>
                </div>
                
                {contasSelecionadas.map(conta => {
                  const valorPagar = (conta.valor_documento || 0) - (conta.descontos || 0) + (conta.juros || 0) + (conta.acrescimos || 0)
                  const formaPagamento = (conta as any).formas_pagamento?.descricao || ""
                  return (
                    <Card key={conta.id} className="bg-orange-50 border-orange-200">
                      <CardContent className="p-3">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <p className="font-semibold text-sm">{conta.fornecedor_nome}</p>
                            <p className="text-xs text-muted-foreground">Doc: {conta.documento} | Venc: {conta.data_vencimento ? format(new Date(conta.data_vencimento), "dd/MM/yyyy") : "-"}</p>
                            {formaPagamento && (
                              <p className="text-xs font-medium text-orange-700 mt-1">Forma: {formaPagamento}</p>
                            )}
                            {conta.codigo_barras_pix && (
                              <div className="flex items-center gap-1 mt-1">
                                <Button 
                                  size="sm" 
                                  variant="outline" 
                                  className="h-6 text-xs"
                                  onClick={() => {
                                    navigator.clipboard.writeText(conta.codigo_barras_pix)
                                  }}
                                >
                                  <Copy className="w-3 h-3 mr-1" /> Copiar Cod. Barras/PIX
                                </Button>
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-orange-700">{formatCurrency(valorPagar)}</p>
                            <Button 
                              size="sm" 
                              className="mt-2 bg-green-600 hover:bg-green-700 text-xs h-7"
                              onClick={() => marcarComoPago(conta.id)}
                            >
                              <Check className="w-3 h-3 mr-1" /> PAGO
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )
          ) : (
            // PAGAMENTOS REALIZADOS - Com seletor de data
            <>
              <div className="flex items-center justify-center gap-2 py-2">
                <Button variant="ghost" size="icon" onClick={() => {
                  const novaData = new Date(pagamentosDiaData)
                  novaData.setDate(novaData.getDate() - 1)
                  const limite = new Date()
                  limite.setDate(limite.getDate() - 3)
                  if (novaData >= limite) {
                    setPagamentosDiaData(novaData)
                    carregarPagamentosDia(novaData)
                  }
                }}>
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <span className="font-medium min-w-[100px] text-center">
                  {format(pagamentosDiaData, "dd/MM/yyyy")}
                </span>
                <Button variant="ghost" size="icon" onClick={() => {
                  const novaData = new Date(pagamentosDiaData)
                  novaData.setDate(novaData.getDate() + 1)
                  if (novaData <= new Date()) {
                    setPagamentosDiaData(novaData)
                    carregarPagamentosDia(novaData)
                  }
                }} disabled={format(pagamentosDiaData, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")}>
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : pagamentosDia.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhum pagamento realizado nesta data</p>
              ) : (
                <div className="space-y-3">
                  {pagamentosDia.map((p: any, idx) => (
                    <Card key={idx} className="bg-red-50">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-center mb-2">
                          <div>
                            <p className="font-semibold">{p.filial_nome}</p>
                            <p className="text-sm text-muted-foreground">{p.local_nome}</p>
                          </div>
                          <p className="text-xl font-bold text-red-600">{formatCurrency(p.total)}</p>
                        </div>
                        {(p.pagamentos || []).map((pag: any, i: number) => (
                          <div key={i} className="flex justify-between items-center text-sm border-t pt-2 mt-2">
                            <div>
                              <p className="font-medium">{pag.categoria}</p>
                              <p className="text-xs text-muted-foreground truncate max-w-[200px]">{pag.descricao}</p>
                            </div>
                            <p className="font-semibold text-red-600">- {formatCurrency(pag.valor)}</p>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  ))}
                  
                  {pagamentosDia.length > 0 && (
                    <Card className="bg-red-600 text-white">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-center">
                          <p className="font-semibold">TOTAL PAGO</p>
                          <p className="text-2xl font-bold">
                            {formatCurrency(pagamentosDia.reduce((acc, p) => acc + p.total, 0))}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Tesouraria */}
      <Dialog open={showTesouraria} onOpenChange={(open) => { setShowTesouraria(open); if (!open) setFilialSelecionada(null) }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <p className="text-xs text-muted-foreground text-center">{empresaNome}</p>
            <DialogTitle className="flex items-center gap-2 text-purple-600">
              <Landmark className="h-5 w-5" />
              Tesouraria
              <Button variant="ghost" size="icon" onClick={() => carregarTesouraria()} className="ml-auto">
                <RefreshCw className={`h-4 w-4 ${loadingTesouraria ? "animate-spin" : ""}`} />
              </Button>
            </DialogTitle>
          </DialogHeader>

          {/* Seletor de Data - 3 dias anteriores */}
          <div className="flex items-center justify-center gap-2 py-2 border-b">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => {
                const novaData = new Date(tesourariaData)
                novaData.setDate(novaData.getDate() - 1)
                // Limitar a 3 dias anteriores
                const limite = new Date()
                limite.setDate(limite.getDate() - 3)
                if (novaData >= limite) {
                  setTesourariaData(novaData)
                  carregarTesouraria(novaData)
                }
              }}
              disabled={tesourariaData <= new Date(new Date().setDate(new Date().getDate() - 3))}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="font-medium min-w-[120px] text-center">
              {format(tesourariaData, "dd/MM/yyyy", { locale: ptBR })}
            </span>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => {
                const novaData = new Date(tesourariaData)
                novaData.setDate(novaData.getDate() + 1)
                if (novaData <= new Date()) {
                  setTesourariaData(novaData)
                  carregarTesouraria(novaData)
                }
              }} 
              disabled={format(tesourariaData, "yyyy-MM-dd") === format(new Date(), "yyyy-MM-dd")}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>

          {filialSelecionada ? (
            // Detalhes da filial selecionada
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => setFilialSelecionada(null)} className="mb-2">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
              
              <Card className="bg-purple-100">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">{filialSelecionada.filial_codigo} - {filialSelecionada.filial_nome}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white rounded p-2">
                      <p className="text-xs text-muted-foreground">Inicial</p>
                      <p className="font-bold text-sm">{formatCurrency(filialSelecionada.saldo_inicial)}</p>
                    </div>
                    <div className="bg-green-100 rounded p-2">
                      <p className="text-xs text-green-700">Entradas</p>
                      <p className="font-bold text-sm text-green-700">{formatCurrency(filialSelecionada.total_entradas)}</p>
                    </div>
                    <div className="bg-red-100 rounded p-2">
                      <p className="text-xs text-red-700">Saídas</p>
                      <p className="font-bold text-sm text-red-700">{formatCurrency(filialSelecionada.total_saidas)}</p>
                    </div>
                  </div>
                  <div className="mt-3 bg-purple-600 text-white rounded p-3 text-center">
                    <p className="text-sm">Saldo Final</p>
                    <p className="text-2xl font-bold">{formatCurrency(filialSelecionada.saldo_final)}</p>
                  </div>
                </CardContent>
              </Card>
              
              {/* Movimentos */}
              <div className="space-y-2">
                <p className="font-semibold text-sm text-muted-foreground">Movimentos ({filialSelecionada.movimentos.length})</p>
                {filialSelecionada.movimentos.length === 0 ? (
                  <p className="text-center text-muted-foreground py-4">Nenhum movimento hoje</p>
                ) : (
                  filialSelecionada.movimentos.map((m: any) => (
                    <Card key={m.id} className={m.tipo === "CREDITO" ? "bg-green-50 border-green-200" : "bg-red-50 border-red-200"}>
                      <CardContent className="p-3 flex justify-between items-center">
                        <div>
                          <div className="flex items-center gap-2">
                            <Badge variant={m.tipo === "CREDITO" ? "default" : "destructive"} className={m.tipo === "CREDITO" ? "bg-green-500" : ""}>
                              {m.tipo === "CREDITO" ? "Entrada" : "Saída"}
                            </Badge>
                            <span className="text-xs text-muted-foreground capitalize">{m.origem?.replace(/_/g, " ").toLowerCase()}</span>
                          </div>
                          <p className="text-sm mt-1">{m.descricao || "-"}</p>
                          <p className="text-xs text-muted-foreground">{m.data_movimento ? format(new Date(m.data_movimento), "HH:mm") : "-"}</p>
                        </div>
                        <p className={`font-bold ${m.tipo === "CREDITO" ? "text-green-600" : "text-red-600"}`}>
                          {m.tipo === "CREDITO" ? "+" : "-"} {formatCurrency(m.valor)}
                        </p>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </div>
          ) : (
            // Lista de filiais
            <div className="space-y-4">
              {/* Card Total */}
              <Card className="bg-gradient-to-r from-emerald-500 to-teal-500 text-white">
                <CardContent className="p-6 text-center">
                  <p className="text-sm opacity-90 mb-1">SALDO TOTAL TESOURARIAS</p>
                  <p className="text-3xl font-bold">
                    {formatCurrency(tesourariaFiliais.reduce((acc, f) => acc + f.saldo_final, 0))}
                  </p>
                </CardContent>
              </Card>
              
              <p className="text-sm text-muted-foreground">Selecione uma filial para ver detalhes:</p>
              
              {loadingTesouraria ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : tesourariaFiliais.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhuma filial encontrada</p>
              ) : (
                tesourariaFiliais.map((f) => (
                  <Card 
                    key={f.filial_id} 
                    className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-purple-300"
                    onClick={() => setFilialSelecionada(f)}
                  >
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-bold text-purple-700">{f.filial_codigo} - {f.filial_nome}</p>
                          <p className="text-sm text-muted-foreground">{f.movimentos.length} movimentações</p>
                        </div>
                        <Badge variant="outline" className="text-purple-700 border-purple-300">
                          {formatCurrency(f.saldo_final)}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-sm">
                        <div className="bg-gray-50 rounded p-2">
                          <p className="text-xs text-muted-foreground">Inicial</p>
                          <p className="font-semibold">{formatCurrency(f.saldo_inicial)}</p>
                        </div>
                        <div className="bg-green-50 rounded p-2">
                          <p className="text-xs text-green-600">Entradas</p>
                          <p className="font-semibold text-green-600">{formatCurrency(f.total_entradas)}</p>
                        </div>
                        <div className="bg-red-50 rounded p-2">
                          <p className="text-xs text-red-600">Saídas</p>
                          <p className="font-semibold text-red-600">{formatCurrency(f.total_saidas)}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Autenticação Fechamento Mensal */}
      <Dialog open={showDialogFechamento} onOpenChange={(open) => {
        setShowDialogFechamento(open)
        if (!open) {
          setFechamentoUsuario("")
          setFechamentoSenha("")
          setFechamentoErro("")
        }
      }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <FileText className="h-5 w-5" />
              Fechamento Mensal
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              Informe usuario e senha com permissao de acesso
            </p>
            <p className="text-xs text-blue-600 font-medium mt-1">
              Empresa: {empresaNome} (ID: {empresaId?.substring(0, 8)}...)
            </p>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="fechamento-usuario">Usuario</Label>
              <Input
                id="fechamento-usuario"
                placeholder="Digite seu usuario"
                value={fechamentoUsuario}
                onChange={(e) => setFechamentoUsuario(e.target.value)}
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="fechamento-senha">Senha</Label>
              <Input
                id="fechamento-senha"
                type="password"
                placeholder="Digite sua senha"
                value={fechamentoSenha}
                onChange={(e) => setFechamentoSenha(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleFechamentoAuth()}
              />
            </div>
            
            {fechamentoErro && (
              <p className="text-sm text-red-600 text-center">{fechamentoErro}</p>
            )}
          </div>
          
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowDialogFechamento(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={handleFechamentoAuth} 
              disabled={fechamentoLoading}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {fechamentoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Acessar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
