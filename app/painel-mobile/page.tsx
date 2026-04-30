"use client"

// VERSAO: 2026-03-12-v4 - NAV DATAS + LAYOUT TESOURARIA

/**
 * ============================================================================
 * IMPORTANTE - REFERENCIA PARA MANUTENCAO
 * ============================================================================
 * 
 * Este sistema possui DOIS arquivos de painel que DEVEM ser mantidos sincronizados:
 * 
 * 1. /app/painel/[slug]/page.tsx       - Versao DESKTOP (acesso via /painel/lojas-caraibeiras)
 * 2. /app/painel-mobile/page.tsx       - Versao MOBILE (este arquivo)
 * 
 * QUANDO ALTERAR FUNCIONALIDADES (ex: Pagamentos do Dia, Vendas, etc):
 * - Altere SEMPRE os DOIS arquivos
 * - Copie a mesma logica de um para o outro
 * - Teste em ambos (desktop e mobile)
 * 
 * PROBLEMA COMUM: Funcionalidade funciona no desktop mas nao no mobile
 * CAUSA: Alteracao foi feita apenas em um dos arquivos
 * SOLUCAO: Copiar a alteracao para o outro arquivo
 * 
 * ============================================================================
 */

import { useEffect, useState, Suspense, useCallback } from "react"
import { useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { 
  TrendingUp, 
  ShoppingCart, 
  Truck, 
  CreditCard,
  FileText, 
  Landmark, 
  LogOut, 
  ChevronLeft,
  ChevronRight,
  Building2,
  Loader2,
  RefreshCw,
  Copy,
  Check,
  Share2,
  ArrowLeft,
  Download,
  Smartphone
} from "lucide-react"


interface FilialVenda {
  filial_id: string
  filial_nome: string
  total: number
  qtd_vendas: number
}

interface PagamentoDetalhe {
  id: number
  fornecedor_nome: string
  documento: string
  valor_pago: number
  data_pagamento: string
}

interface PagamentoLocal {
  local_id: string
  local_nome: string
  filial_id: string
  filial_nome: string
  total: number
  pagamentos: PagamentoDetalhe[]
}

interface MovimentoTesouraria {
  id: string
  tipo: string
  descricao: string
  valor: number
  data_hora: string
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

interface ContaPagarSelecionada {
  id: number
  filial_id: string
  filial_codigo: string
  filial_nome: string
  documento: string
  numero_nf: string | null
  fornecedor_nome: string | null
  data_vencimento: string
  valor_documento: number
  descontos: number
  juros: number
  acrescimos: number
  codigo_barras_pix: string | null
  local_cobranca_nome?: string | null
}

// Componente principal com Suspense para useSearchParams
export default function PainelMobilePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-900 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-white" /></div>}>
      <PainelMobileContent />
    </Suspense>
  )
}

function PainelMobileContent() {
  const supabase = createBrowserClient()
  const searchParams = useSearchParams()
  const slugParam = searchParams.get("slug") // Aceita ?slug=lojas-caraibeiras na URL
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState("")
  const [empresaLogo, setEmpresaLogo] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [linkCopiado, setLinkCopiado] = useState(false)
  const [isDesktop, setIsDesktop] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [canInstall, setCanInstall] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  
  // Estados dos dialogs
  const [showVendasMensal, setShowVendasMensal] = useState(false)
  const [showVendasDia, setShowVendasDia] = useState(false)
  const [showEntradas, setShowEntradas] = useState(false)
  const [showPagamentos, setShowPagamentos] = useState(false)
  const [showTesouraria, setShowTesouraria] = useState(false)
  
  // Dados
  const [mesAtual, setMesAtual] = useState(true) // true = mes atual, false = mes anterior
  const [vendasMensal, setVendasMensal] = useState<FilialVenda[]>([])
  const [vendasDia, setVendasDia] = useState<FilialVenda[]>([])
  const [entradasMensal, setEntradasMensal] = useState<FilialVenda[]>([])
  const [pagamentosDia, setPagamentosDia] = useState<PagamentoLocal[]>([])
  
  // Estados de navegacao de data (0 = hoje, -1 = ontem, -2 = anteontem)
  const [diaVendasOffset, setDiaVendasOffset] = useState(0)
  const [diaPagamentosOffset, setDiaPagamentosOffset] = useState(0)
  const [diaTesourariaOffset, setDiaTesourariaOffset] = useState(0)
  const [movimentosTesouraria, setMovimentosTesouraria] = useState<MovimentoTesouraria[]>([])
  const [saldoTesouraria, setSaldoTesouraria] = useState(0)
  const [tesourariaFiliais, setTesourariaFiliais] = useState<TesourariaFilial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<TesourariaFilial | null>(null)
  const [pagamentoSelecionado, setPagamentoSelecionado] = useState<PagamentoLocal | null>(null)
  const [vendaDiaSelecionada, setVendaDiaSelecionada] = useState<FilialVenda | null>(null)
  const [formasPagamentoDia, setFormasPagamentoDia] = useState<{ forma: string; qtd: number; total: number }[]>([])
  const [vendaMensalSelecionada, setVendaMensalSelecionada] = useState<FilialVenda | null>(null)
  const [formasPagamentoMensal, setFormasPagamentoMensal] = useState<{ forma: string; qtd: number; total: number }[]>([])
  
  // Estados para Entradas de Mercadoria
  const [entradaFilialSelecionada, setEntradaFilialSelecionada] = useState<FilialVenda | null>(null)
  const [notasEntrada, setNotasEntrada] = useState<{ id: number; numero_nfe: string; fornecedor_nome: string; valor_total: number; data_entrada: string; itens?: any[] }[]>([])
  const [notaSelecionada, setNotaSelecionada] = useState<any>(null)
  
  // Estados para Vendas Mensal detalhado
  // Estados para Pagamentos a Realizar
  const [modoPagamentos, setModoPagamentos] = useState<"realizar" | "realizados">("realizar")

  const [contasSelecionadas, setContasSelecionadas] = useState<ContaPagarSelecionada[]>([])
  const [codigoCopiadoId, setCodigoCopiadoId] = useState<number | null>(null)
  const [processandoBaixa, setProcessandoBaixa] = useState<number | null>(null)
  const [contaParaConfirmarBaixa, setContaParaConfirmarBaixa] = useState<ContaPagarSelecionada | null>(null)
  
  useEffect(() => {
    carregarEmpresa(slugParam)
    // Detectar se e desktop
    if (typeof window !== "undefined") {
      setIsDesktop(window.innerWidth >= 768)
      
      // Detectar iOS
      const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream
      setIsIOS(isIOSDevice)
      
      // Verificar se pode instalar PWA (Android)
      const checkInstallable = () => {
        if ((window as any).deferredPrompt) {
          setCanInstall(true)
        }
      }
      
      // Verificar periodicamente se o prompt está disponível
      checkInstallable()
      const interval = setInterval(checkInstallable, 1000)
      setTimeout(() => clearInterval(interval), 10000)
      
      return () => clearInterval(interval)
    }
  }, [slugParam])
  
  // Função para instalar PWA (Android)
  async function instalarApp() {
    const deferredPrompt = (window as any).deferredPrompt
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setCanInstall(false)
      }
      (window as any).deferredPrompt = null
    }
  }
  
  async function carregarEmpresa(slugParam?: string | null) {
    console.log("[v0] carregarEmpresa chamado com slugParam:", slugParam)
    
    try {
      let empId: string | null = null
      
      // PRIORIDADE 0: Determinar o slug a usar
      // 1. Primeiro tenta o parâmetro da URL
      // 2. Se não tiver, tenta o localStorage (para PWA instalado)
      let slugToUse: string | null = null
      
      if (slugParam && slugParam.trim() !== "") {
        slugToUse = slugParam.trim()
        console.log("[v0] Usando slug da URL:", slugToUse)
      }
      
      // Se não tem slug na URL, tentar recuperar do localStorage
      if (!slugToUse) {
        try {
          const savedSlug = localStorage.getItem("painel_mobile_slug")
          console.log("[v0] Slug do localStorage:", savedSlug)
          if (savedSlug && savedSlug.trim() !== "") {
            slugToUse = savedSlug.trim()
            console.log("[v0] Usando slug salvo do localStorage:", savedSlug)
          }
        } catch (e) {
          console.log("[v0] Erro ao acessar localStorage:", e)
        }
      }
      
      console.log("[v0] slugToUse final:", slugToUse)
      
      // PRIORIDADE 1: Se tiver slug (URL ou localStorage), usar ele (funciona sem login)
      if (slugToUse) {
        console.log("[v0] Buscando empresa com slug:", slugToUse)
        
        // Salvar slug no localStorage para uso futuro (PWA instalado)
        try {
          localStorage.setItem("painel_mobile_slug", slugToUse)
          console.log("[v0] Slug salvo no localStorage:", slugToUse)
        } catch (e) {
          console.log("[v0] Erro ao salvar no localStorage:", e)
        }
        
        // Tentar slug_online primeiro (igual ao desktop)
        let { data: empresaBySlug, error: errSlug } = await supabase
          .from("empresas")
          .select("id, razao_social, fantasia, logo_url, logotipo")
          .eq("slug_online", slugToUse)
          .maybeSingle()
        
        console.log("[v0] Busca por slug_online:", empresaBySlug, "erro:", errSlug)
        
        // Se nao encontrar, tentar slug
        if (!empresaBySlug) {
          const { data: emp2, error: errSlug2 } = await supabase
            .from("empresas")
            .select("id, razao_social, fantasia, logo_url, logotipo")
            .eq("slug", slugToUse)
            .maybeSingle()
          empresaBySlug = emp2
          console.log("[v0] Busca por slug:", emp2, "erro:", errSlug2)
        }
        
        if (empresaBySlug) {
          console.log("[v0] Empresa encontrada:", empresaBySlug.fantasia)
          setEmpresaId(empresaBySlug.id)
          setEmpresaNome(empresaBySlug.fantasia || empresaBySlug.razao_social || "Empresa")
          setEmpresaLogo(empresaBySlug.logo_url || empresaBySlug.logotipo || "")
          return
        } else {
          console.log("[v0] Empresa NAO encontrada com slug:", slugToUse)
        }
      } else {
        console.log("[v0] Nenhum slug disponível (URL ou localStorage), tentando autenticação...")
      }
      
      // PRIORIDADE 2: Buscar pelo usuario logado (apenas se não tiver slug)
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      
      if (authError || !user) {
        // Mensagem mais clara dependendo se teve slug ou não
        if (slugToUse) {
          setAuthError(`Empresa com slug "${slugToUse}" nao encontrada. Verifique o link.`)
        } else {
          setAuthError("Acesse via link com slug ou faca login.")
        }
        return
      }
      
      // 2.1 Tentar pela tabela company_users
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      
      if (companyUser?.empresa_id) {
        empId = companyUser.empresa_id
      }
      
      // 2.2 Fallback para operadores
      if (!empId) {
        const { data: opData } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("id", user.id)
          .maybeSingle()
        empId = opData?.empresa_id || null
      }
      
      // 2.3 Fallback para usuarios_sistema
      if (!empId) {
        const { data: usuarioSistema } = await supabase
          .from("usuarios_sistema")
          .select("empresa_id")
          .eq("id", user.id)
          .maybeSingle()
        empId = usuarioSistema?.empresa_id || null
      }
      
      if (!empId) {
        setAuthError("Usuario nao vinculado a nenhuma empresa.")
        return
      }
      
      setEmpresaId(empId)
      const { data: empresaData } = await supabase
        .from("empresas")
        .select("razao_social, fantasia, logo_url, logotipo")
        .eq("id", empId)
        .single()
      
      if (empresaData) {
        setEmpresaNome(empresaData.fantasia || empresaData.razao_social || "Empresa")
        setEmpresaLogo(empresaData.logo_url || empresaData.logotipo || "")
      }
    } catch (error) {
      console.error("Erro ao carregar empresa:", error)
    }
  }
  
  function copiarLink() {
    const url = window.location.href
    navigator.clipboard.writeText(url)
    setLinkCopiado(true)
    setTimeout(() => setLinkCopiado(false), 2000)
  }
  
  // Carregar Vendas Mensal
  async function carregarVendasMensal(mesAtualFlag: boolean) {
    if (!empresaId) return
    setLoading(true)
    setMesAtual(mesAtualFlag)
    
    const hoje = new Date()
    let inicioMes: Date, fimMes: Date
    
    if (mesAtualFlag) {
      inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
      fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59)
    } else {
      inicioMes = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)
      fimMes = new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59)
    }
    
    const ano = inicioMes.getFullYear()
    const mes = inicioMes.getMonth() + 1
    const ultimoDia = fimMes.getDate()
    const dataInicioStr = `${ano}-${mes.toString().padStart(2, '0')}-01T00:00:00`
    const dataFimStr = `${ano}-${mes.toString().padStart(2, '0')}-${ultimoDia.toString().padStart(2, '0')}T23:59:59`
    
    // Buscar TODAS as vendas com paginação real (Supabase limite 1000)
    const allVendasMensal: any[] = []
    const PAGE_SIZE = 1000
    let page = 0
    let hasMore = true

    while (hasMore) {
      const from = page * PAGE_SIZE
      const to = from + PAGE_SIZE - 1

      const { data: vendas, error } = await supabase
        .from("vendas")
        .select("filial_id, valor_total, filiais(nome, codigo)")
        .eq("empresa_id", empresaId)
        .eq("status", "FINALIZADO")
        .gte("data_venda", dataInicioStr)
        .lte("data_venda", dataFimStr)
        .range(from, to)

      if (error) {
        console.error("Erro ao buscar vendas mensal:", error)
        hasMore = false
        break
      }

      if (vendas && vendas.length > 0) {
        allVendasMensal.push(...vendas)
        hasMore = vendas.length === PAGE_SIZE
        page++
      } else {
        hasMore = false
      }
    }
    
    const porFilial: Record<string, FilialVenda> = {}
    allVendasMensal.forEach(v => {
      const fid = v.filial_id || "sem-filial"
      const filial = v.filiais as any
      const fname = filial ? `${filial.codigo} - ${filial.nome}` : "Sem Filial"
      if (!porFilial[fid]) {
        porFilial[fid] = { filial_id: fid, filial_nome: fname, total: 0, qtd_vendas: 0 }
      }
      porFilial[fid].total += Number(v.valor_total) || 0
      porFilial[fid].qtd_vendas += 1
    })
    setVendasMensal(Object.values(porFilial).sort((a, b) => b.total - a.total))
    setLoading(false)
  }
  
  // Carregar Vendas do Dia (offset: 0 = hoje, -1 = ontem, -2 = anteontem)
  async function carregarVendasDia(offset: number = 0) {
    if (!empresaId) return
    setLoading(true)
    setDiaVendasOffset(offset)
    
    const dataRef = new Date()
    dataRef.setDate(dataRef.getDate() + offset)
    const ano = dataRef.getFullYear()
    const mes = (dataRef.getMonth() + 1).toString().padStart(2, '0')
    const dia = dataRef.getDate().toString().padStart(2, '0')
    const dataInicioStr = `${ano}-${mes}-${dia}T00:00:00`
    const dataFimStr = `${ano}-${mes}-${dia}T23:59:59`
    
    // Buscar TODAS as vendas com paginação real
    const allVendasDia: any[] = []
    const PAGE_SIZE_DIA = 1000
    let pageDia = 0
    let hasMoreDia = true

    while (hasMoreDia) {
      const from = pageDia * PAGE_SIZE_DIA
      const to = from + PAGE_SIZE_DIA - 1

      const { data: vendas, error } = await supabase
        .from("vendas")
        .select("filial_id, valor_total, filiais(nome, codigo)")
        .eq("empresa_id", empresaId)
        .eq("status", "FINALIZADO")
        .gte("data_venda", dataInicioStr)
        .lte("data_venda", dataFimStr)
        .range(from, to)

      if (error) {
        console.error("Erro ao buscar vendas dia:", error)
        hasMoreDia = false
        break
      }

      if (vendas && vendas.length > 0) {
        allVendasDia.push(...vendas)
        hasMoreDia = vendas.length === PAGE_SIZE_DIA
        pageDia++
      } else {
        hasMoreDia = false
      }
    }
    
    const porFilialDia: Record<string, FilialVenda> = {}
    allVendasDia.forEach(v => {
      const fid = v.filial_id || "sem-filial"
      const filial = v.filiais as any
      const fname = filial ? `${filial.codigo} - ${filial.nome}` : "Sem Filial"
      if (!porFilialDia[fid]) {
        porFilialDia[fid] = { filial_id: fid, filial_nome: fname, total: 0, qtd_vendas: 0 }
      }
      porFilialDia[fid].total += Number(v.valor_total) || 0
      porFilialDia[fid].qtd_vendas += 1
    })
    setVendasDia(Object.values(porFilialDia).sort((a, b) => b.total - a.total))
    setLoading(false)
  }
  
  // Helper para obter data formatada com offset
  function getDataComOffset(offset: number): string {
    const data = new Date()
    data.setDate(data.getDate() + offset)
    return data.toLocaleDateString("pt-BR")
  }
  
  // Carregar Entradas de Mercadorias Mensal
  async function carregarEntradasMensal() {
    if (!empresaId) return
    setLoading(true)
    
    const hoje = new Date()
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
    const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59)
    
    const { data: entradas } = await supabase
      .from("nfe_entrada")
      .select("filial_id, valor_total, filiais(nome)")
      .eq("empresa_id", empresaId)
      .gte("data_entrada", inicioMes.toISOString())
      .lte("data_entrada", fimMes.toISOString())
    
    if (entradas) {
      const porFilial: Record<string, FilialVenda> = {}
      entradas.forEach(e => {
        const fid = e.filial_id || "sem-filial"
        const fname = (e.filiais as any)?.nome || "Sem Filial"
        if (!porFilial[fid]) {
          porFilial[fid] = { filial_id: fid, filial_nome: fname, total: 0, qtd_vendas: 0 }
        }
        porFilial[fid].total += Number(e.valor_total) || 0
        porFilial[fid].qtd_vendas += 1
      })
      setEntradasMensal(Object.values(porFilial).sort((a, b) => b.total - a.total))
    }
    setLoading(false)
  }
  
  // Carregar notas de entrada de uma filial
  async function carregarNotasEntrada(filialId: string) {
    if (!empresaId) return
    setLoading(true)
    
    const hoje = new Date()
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
    const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59)
    
    const { data: notas } = await supabase
      .from("nfe_entrada")
      .select("id, numero_nfe, fornecedor_nome, valor_total, data_entrada")
      .eq("empresa_id", empresaId)
      .eq("filial_id", filialId)
      .gte("data_entrada", inicioMes.toISOString())
      .lte("data_entrada", fimMes.toISOString())
      .order("data_entrada", { ascending: false })
    
    setNotasEntrada((notas || []).map(n => ({
      id: n.id,
      numero_nfe: n.numero_nfe || "-",
      fornecedor_nome: n.fornecedor_nome || "Fornecedor nao informado",
      valor_total: Number(n.valor_total) || 0,
      data_entrada: n.data_entrada || ""
    })))
    setLoading(false)
  }
  
  // Carregar produtos de uma nota de entrada
  async function carregarProdutosNota(notaId: number) {
    if (!empresaId) return
    setLoading(true)
    
    const nota = notasEntrada.find(n => n.id === notaId)
    if (!nota) {
      setLoading(false)
      return
    }
    
    const { data: itens } = await supabase
      .from("nfe_entrada_itens")
      .select("id, descricao_nfe, quantidade, valor_unitario, valor_total")
      .eq("nfe_entrada_id", notaId)
      .order("numero_item")
    
    setNotaSelecionada({
      ...nota,
      itens: (itens || []).map(i => ({
        id: i.id,
        descricao: i.descricao_nfe || "Produto sem descricao",
        quantidade: Number(i.quantidade) || 0,
        valor_unitario: Number(i.valor_unitario) || 0,
        valor_total: Number(i.valor_total) || 0
      }))
    })
    setLoading(false)
  }
  
  // Carregar Pagamentos do Dia - usa filial_id (contas_pagar nao tem empresa_id)
  async function carregarPagamentosDia(offset: number = 0) {
    if (!empresaId) return
    setLoading(true)
    setDiaPagamentosOffset(offset)
    
    // Buscar filiais da empresa
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
    
    const filialIds = filiais?.map(f => f.id) || []
    const filialMap: Record<string, { codigo: string; nome: string }> = {}
    filiais?.forEach(f => { filialMap[f.id] = { codigo: f.codigo || "", nome: f.nome } })
    
    if (filialIds.length === 0) {
      setPagamentosDia([])
      setLoading(false)
      return
    }
    
    const dataRef = new Date()
    dataRef.setDate(dataRef.getDate() + offset)
    const dataHoje = `${dataRef.getFullYear()}-${String(dataRef.getMonth() + 1).padStart(2, '0')}-${String(dataRef.getDate()).padStart(2, '0')}`
    
    const { data: pagamentos } = await supabase
      .from("contas_pagar")
      .select("id, filial_id, local_cobranca_id, valor_pago, fornecedor_nome, documento, data_pagamento, locais_cobranca(nome)")
      .in("filial_id", filialIds)
      .eq("data_pagamento", dataHoje)
      .eq("situacao", "LIQUIDADO")
    
    if (pagamentos && pagamentos.length > 0) {
      const porLocal: Record<string, PagamentoLocal> = {}
      pagamentos.forEach(p => {
        const key = `${p.filial_id}-${p.local_cobranca_id}`
        const filialData = filialMap[p.filial_id] || { codigo: "", nome: "Sem Filial" }
        const fname = `${filialData.codigo ? filialData.codigo + " - " : ""}${filialData.nome}`
        const lname = (p.locais_cobranca as any)?.nome || "Sem Local"
        if (!porLocal[key]) {
          porLocal[key] = { 
            local_id: p.local_cobranca_id || "", 
            local_nome: lname,
            filial_id: p.filial_id,
            filial_nome: fname,
            total: 0,
            pagamentos: []
          }
        }
        porLocal[key].total += Number(p.valor_pago) || 0
        porLocal[key].pagamentos.push({
          id: p.id,
          fornecedor_nome: p.fornecedor_nome || p.documento || "Sem fornecedor",
          documento: p.documento || "",
          valor_pago: Number(p.valor_pago) || 0,
          data_pagamento: p.data_pagamento || ""
        })
      })
      setPagamentosDia(Object.values(porLocal).sort((a, b) => b.total - a.total))
    } else {
      setPagamentosDia([])
    }
    setLoading(false)
  }
  
  // Carregar Formas de Pagamento do Dia para uma filial (usa offset atual)
  async function carregarFormasPagamentoDia(filialId: string) {
    if (!empresaId) return
    setLoading(true)
    
    const dataRef = new Date()
    dataRef.setDate(dataRef.getDate() + diaVendasOffset)
    const ano = dataRef.getFullYear()
    const mes = (dataRef.getMonth() + 1).toString().padStart(2, '0')
    const dia = dataRef.getDate().toString().padStart(2, '0')
    const dataStr = `${ano}-${mes}-${dia}`
    
    // Usar API para buscar vendas com pagamentos (igual ao Fechamento Mensal)
    const res = await fetch(`/api/fechamento-mensal/vendas?empresaId=${empresaId}&dataInicio=${dataStr}&dataFim=${dataStr}`)
    const data = await res.json()
    
    if (data.error) {
      console.error("Erro ao buscar vendas:", data.error)
      setFormasPagamentoDia([])
      setLoading(false)
      return
    }
    
    // Filtrar vendas da filial selecionada
    const todasVendas = data.vendas || []
    const vendas = todasVendas.filter((v: any) => v.filial_id === filialId)
    
    const porForma: Record<string, { qtd: number; total: number }> = {}
    
    // Função para normalizar strings (remover acentos)
    const normalizar = (str: string) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    
    for (const venda of vendas) {
      for (const pag of (venda.vendas_pagamentos as any[]) || []) {
        const formaDesc = pag.formas_pagamento?.descricao || "Outros"
        const formaNorm = normalizar(formaDesc)
        const formaKey = formaNorm.includes("dinheiro") ? "Dinheiro" :
                        formaNorm.includes("debito") ? "Débito" :
                        formaNorm.includes("credito") ? "Crédito" :
                        formaNorm.includes("pix") ? "Pix" :
                        formaNorm.includes("convenio") || formaNorm.includes("funcionario") ? "Convênio" :
                        "Outros"
        if (!porForma[formaKey]) {
          porForma[formaKey] = { qtd: 0, total: 0 }
        }
        porForma[formaKey].qtd += 1
        porForma[formaKey].total += (Number(pag.valor) || 0) - (Number(pag.troco) || 0)
      }
    }
    
    setFormasPagamentoDia(
      Object.entries(porForma).map(([forma, dados]) => ({
        forma,
        qtd: dados.qtd,
        total: dados.total
      })).sort((a, b) => b.total - a.total)
    )
    setLoading(false)
  }

  // Carregar Formas de Pagamento Mensal para uma filial
  async function carregarFormasPagamentoMensal(filialId: string, mesAtualFlag: boolean) {
    if (!empresaId) return
    setLoading(true)
    
    const hoje = new Date()
    let inicioMes: Date, fimMes: Date
    
    if (mesAtualFlag) {
      inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
      fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59)
    } else {
      inicioMes = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)
      fimMes = new Date(hoje.getFullYear(), hoje.getMonth(), 0, 23, 59, 59)
    }
    
    const ano = inicioMes.getFullYear()
    const mes = inicioMes.getMonth() + 1
    const ultimoDia = fimMes.getDate()
    const dataInicioStr = `${ano}-${mes.toString().padStart(2, '0')}-01`
    const dataFimStr = `${ano}-${mes.toString().padStart(2, '0')}-${ultimoDia.toString().padStart(2, '0')}`
    
    // Usar API para buscar vendas com pagamentos (igual ao Fechamento Mensal)
    const res = await fetch(`/api/fechamento-mensal/vendas?empresaId=${empresaId}&dataInicio=${dataInicioStr}&dataFim=${dataFimStr}`)
    const data = await res.json()
    
    if (data.error) {
      console.error("Erro ao buscar vendas:", data.error)
      setFormasPagamentoMensal([])
      setLoading(false)
      return
    }
    
    // Filtrar vendas da filial selecionada
    const todasVendas = data.vendas || []
    const vendas = todasVendas.filter((v: any) => v.filial_id === filialId)
    
    const porForma: Record<string, { qtd: number; total: number }> = {}
    
    // Função para normalizar strings (remover acentos)
    const normalizar = (str: string) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    
    for (const venda of vendas) {
      for (const pag of (venda.vendas_pagamentos as any[]) || []) {
        const formaDesc = pag.formas_pagamento?.descricao || "Outros"
        const formaNorm = normalizar(formaDesc)
        const formaKey = formaNorm.includes("dinheiro") ? "Dinheiro" :
                        formaNorm.includes("debito") ? "Débito" :
                        formaNorm.includes("credito") ? "Crédito" :
                        formaNorm.includes("pix") ? "Pix" :
                        formaNorm.includes("convenio") || formaNorm.includes("funcionario") ? "Convênio" :
                        "Outros"
        if (!porForma[formaKey]) {
          porForma[formaKey] = { qtd: 0, total: 0 }
        }
        porForma[formaKey].qtd += 1
        porForma[formaKey].total += (Number(pag.valor) || 0) - (Number(pag.troco) || 0)
      }
    }
    
    setFormasPagamentoMensal(
      Object.entries(porForma).map(([forma, dados]) => ({
        forma,
        qtd: dados.qtd,
        total: dados.total
      })).sort((a, b) => b.total - a.total)
    )
    setLoading(false)
  }

  // Carregar Tesouraria por Filial (offset: 0 = hoje, -1 = ontem, -2 = anteontem)
  async function carregarTesouraria(offset: number = 0) {
    if (!empresaId) return
    setLoading(true)
    setDiaTesourariaOffset(offset)
    
    const dataRef = new Date()
    dataRef.setDate(dataRef.getDate() + offset)
    const dataRefStr = format(dataRef, "yyyy-MM-dd")
    
    // Buscar local de cobranca Tesouraria
    const { data: localTesouraria } = await supabase
      .from("locais_cobranca")
      .select("id")
      .eq("empresa_id", empresaId)
      .ilike("nome", "%tesouraria%")
      .single()
    
    if (!localTesouraria) {
      setLoading(false)
      return
    }
    
    // Buscar filiais
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("codigo")
    
    if (!filiais || filiais.length === 0) {
      setLoading(false)
      return
    }
    
    // Para cada filial, buscar saldo e movimentos da tesouraria
    const tesourariasPorFilial: TesourariaFilial[] = []
    
    for (const filial of filiais) {
      // Buscar fechamento do dia anterior para saldo inicial
      const diaAnterior = new Date(dataRef)
      diaAnterior.setDate(diaAnterior.getDate() - 1)
      const ontem = format(diaAnterior, "yyyy-MM-dd")
      const { data: fechamentoAnterior } = await supabase
        .from("tesouraria_fechamentos")
        .select("saldo_final")
        .eq("filial_id", filial.id)
        .eq("local_cobranca_id", localTesouraria.id)
        .eq("data_fechamento", ontem)
        .maybeSingle()
      
      const saldoInicial = fechamentoAnterior?.saldo_final || 0
      
      // Buscar movimentos do dia
      const { data: movimentos } = await supabase
        .from("movimentos_cobranca")
        .select("id, tipo, valor, descricao, data_movimento")
        .eq("filial_id", filial.id)
        .eq("local_cobranca_id", localTesouraria.id)
        .gte("data_movimento", `${dataRefStr}T00:00:00`)
        .lte("data_movimento", `${dataRefStr}T23:59:59`)
        .order("data_movimento", { ascending: false })
      
      let totalEntradas = 0
      let totalSaidas = 0
      
      if (movimentos) {
        movimentos.forEach(m => {
          if (m.tipo === "CREDITO") {
            totalEntradas += Number(m.valor) || 0
          } else {
            totalSaidas += Number(m.valor) || 0
          }
        })
      }
      
      const saldoFinal = saldoInicial + totalEntradas - totalSaidas
      
      tesourariasPorFilial.push({
        filial_id: filial.id,
        filial_codigo: filial.codigo,
        filial_nome: filial.nome,
        saldo_inicial: saldoInicial,
        total_entradas: totalEntradas,
        total_saidas: totalSaidas,
        saldo_final: saldoFinal,
        movimentos: movimentos || []
      })
    }
    
    setTesourariaFiliais(tesourariasPorFilial)
    
    // Calcular total geral
    const totalGeral = tesourariasPorFilial.reduce((acc, t) => acc + t.saldo_final, 0)
    setSaldoTesouraria(totalGeral)
    
    setLoading(false)
  }
  
  // Carregar Contas Selecionadas para Pagamento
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
  .select("id, filial_id, documento, numero_nf, fornecedor_nome, data_vencimento, valor_documento, descontos, juros, acrescimos, codigo_barras_pix, local_cobranca_id, formas_pagamento!contas_pagar_forma_pagamento_id_fkey(descricao), locais_cobranca!contas_pagar_local_cobranca_id_fkey(nome)")
  .in("filial_id", filialIds)
  .eq("selecionado_pagamento", true)
  .eq("situacao", "ABERTO")
  .eq("ativo", true)
  .order("data_vencimento")
  
  if (contas && contas.length > 0) {
  const contasComFilial = contas.map(c => ({
  ...c,
  filial_codigo: filialMap[c.filial_id]?.codigo || "",
  filial_nome: filialMap[c.filial_id]?.nome || "Sem Filial",
  local_cobranca_nome: (c.locais_cobranca as any)?.nome || "Padrão"
  }))
  setContasSelecionadas(contasComFilial)
  } else {
  setContasSelecionadas([])
  }
  setLoading(false)
  }
  
  // Auto-carregar A Realizar quando dialog abre e empresaId esta disponivel
  useEffect(() => {
    if (showPagamentos && empresaId && modoPagamentos === "realizar") {
      carregarContasSelecionadas()
    }
  }, [showPagamentos, empresaId, modoPagamentos])
  
  // Abrir diálogo de confirmação para baixa
  function abrirConfirmacaoBaixa(contaId: number) {
    const conta = contasSelecionadas.find(c => c.id === contaId)
    if (conta) {
      setContaParaConfirmarBaixa(conta)
    }
  }

  // Realizar baixa de conta após confirmação
  async function confirmarBaixaConta() {
    if (!contaParaConfirmarBaixa) return
    
    // Salvar dados ANTES de limpar o estado
    const conta = { ...contaParaConfirmarBaixa }
    // Usar o ID original como esta no banco (bigint pode perder precisao com Number)
    const contaId = conta.id
    const contaIdNum = Number(conta.id)
    const fornecedorNome = conta.fornecedor_nome
    const documento = conta.documento
    
    console.log("[v0] Iniciando baixa - ID:", contaId, "Filial:", conta.filial_id)
    
    setProcessandoBaixa(contaIdNum)
    setContaParaConfirmarBaixa(null)
    
    const hoje = new Date().toISOString().split("T")[0]
    const valorPago = (conta.valor_documento || 0) - (conta.descontos || 0) + (conta.juros || 0) + (conta.acrescimos || 0)
    
    try {
      // Usar API para baixar titulo (bypass de RLS)
      const response = await fetch("/api/contas-pagar/baixar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: contaId,
          filial_id: conta.filial_id,
          valor_pago: valorPago,
          data_pagamento: hoje,
        }),
      })
      
      const result = await response.json()
      
      if (!response.ok || result.error) {
        alert("Erro ao realizar baixa: " + (result.error || result.details || "Erro desconhecido"))
        setProcessandoBaixa(null)
        return
      }
      
      // Remover da lista de contas selecionadas
      setContasSelecionadas(prev => prev.filter(c => c.id !== contaId))
      
      // Mostrar mensagem de sucesso
      alert(`Titulo baixado com sucesso!\n\nFornecedor: ${fornecedorNome}\nDocumento: ${documento}\nValor: ${valorPago.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`)
      
    } catch (err: any) {
      console.error("[v0] Erro inesperado:", err)
      alert("Erro inesperado ao realizar baixa: " + (err?.message || "Erro desconhecido"))
    } finally {
      setProcessandoBaixa(null)
    }
  }
  
  function copiarCodigoPix(contaId: number, codigo: string) {
    navigator.clipboard.writeText(codigo)
    setCodigoCopiadoId(contaId)
    setTimeout(() => setCodigoCopiadoId(null), 2000)
  }
  
  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }
  
  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
  }
  
  const totalVendasMensal = vendasMensal.reduce((acc, v) => acc + v.total, 0)
  const totalVendasDia = vendasDia.reduce((acc, v) => acc + v.total, 0)
  const totalEntradasMensal = entradasMensal.reduce((acc, v) => acc + v.total, 0)
  const totalPagamentosDia = pagamentosDia.reduce((acc, p) => acc + p.total, 0)

  // Mostrar erro de autenticacao
  if (authError) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col items-center justify-center p-6">
        <div className="bg-red-500/20 border border-red-500 rounded-xl p-6 text-center max-w-md">
          <p className="text-red-300 text-lg font-medium mb-4">{authError}</p>
          <a 
            href="/login" 
            className="inline-block bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-medium"
          >
            Ir para Login
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex flex-col overflow-x-hidden">
      {/* Header com Logo */}
      <header className="p-6 text-center border-b border-white/10">
        <div className="w-20 h-20 mx-auto bg-white rounded-2xl flex items-center justify-center mb-3 shadow-lg overflow-hidden">
          {empresaLogo ? (
            <img 
              src={empresaLogo} 
              alt="Logo" 
              className="w-full h-full object-contain p-1"
              onError={(e) => {
                e.currentTarget.style.display = "none"
                setEmpresaLogo(null)
              }}
            />
          ) : (
            <Building2 className="w-10 h-10 text-blue-600" />
          )}
        </div>
        <h1 className="text-white text-xl font-bold">{empresaNome || "Carregando..."}</h1>
        <p className="text-blue-200 text-sm mt-1">Painel Gerencial <span className="text-blue-400 text-xs">(v4)</span></p>
        
        {/* Indicador de Status da Conexao */}
        <div className={`mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${
          empresaId ? "bg-green-500/20 text-green-300" : "bg-red-500/20 text-red-300"
        }`}>
          <span className={`w-2 h-2 rounded-full ${empresaId ? "bg-green-400" : "bg-red-400"} animate-pulse`} />
          {empresaId ? "Conectado" : "Sem conexao"}
        </div>
        
{/* Botao Instalar App - visivel no mobile */}
  {!isDesktop && (canInstall || isIOS) && (
  <div className="mt-3">
  {canInstall ? (
  // Botão para Android
  <Button
  onClick={instalarApp}
  variant="outline"
  size="sm"
  className="bg-green-600 border-green-500 text-white hover:bg-green-700"
  >
  <Download className="w-4 h-4 mr-2" />
  Adicionar à Tela Inicial
  </Button>
  ) : isIOS ? (
  // Instrução para iOS
  <div className="text-xs text-blue-200 bg-white/10 px-3 py-2 rounded-lg">
  <Smartphone className="w-4 h-4 inline mr-1" />
  Para instalar: toque em <span className="font-bold">Compartilhar</span> e depois em <span className="font-bold">"Adicionar à Tela de Início"</span>
  </div>
  ) : null}
  </div>
  )}
  
  {/* Botao Copiar Link - visivel apenas no desktop */}
  {isDesktop && (
  <Button
  onClick={copiarLink}
  variant="outline"
  size="sm"
  className="mt-3 bg-white/10 border-white/30 text-white hover:bg-white/20"
  >
  {linkCopiado ? (
  <>
  <Check className="w-4 h-4 mr-2 text-green-400" />
  Link Copiado!
  </>
  ) : (
              <>
                <Share2 className="w-4 h-4 mr-2" />
                Copiar Link para Celular
              </>
            )}
          </Button>
        )}
      </header>
      
      {/* Menu de Botoes */}
      <main className="flex-1 p-4 space-y-3">
        {/* Vendas Mensal */}
        <Button
          onClick={() => { setShowVendasMensal(true) }}
          className="w-full h-16 bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-semibold rounded-xl shadow-lg flex items-center justify-start gap-4 px-6"
        >
          <TrendingUp className="w-7 h-7" />
          Vendas Mensal
        </Button>
        
        {/* Vendas do Dia */}
        <Button
          onClick={() => { carregarVendasDia(); setShowVendasDia(true) }}
          className="w-full h-16 bg-blue-600 hover:bg-blue-700 text-white text-lg font-semibold rounded-xl shadow-lg flex items-center justify-start gap-4 px-6"
        >
          <ShoppingCart className="w-7 h-7" />
          Vendas do Dia
        </Button>
        
        {/* Entradas de Mercadorias */}
        <Button
          onClick={() => { carregarEntradasMensal(); setShowEntradas(true) }}
          className="w-full h-16 bg-amber-600 hover:bg-amber-700 text-white text-lg font-semibold rounded-xl shadow-lg flex items-center justify-start gap-4 px-6"
        >
          <Truck className="w-7 h-7" />
          Entradas de Mercadorias Mensal
        </Button>
        
        {/* Pagamentos do Dia - Abre dialog e carrega dados */}
        <Button
          onClick={() => { 
            setModoPagamentos("realizar")
            setShowPagamentos(true)
            // Chama com delay para garantir que o estado esta atualizado
            setTimeout(() => carregarContasSelecionadas(), 100)
          }}
          className="w-full h-16 bg-red-600 hover:bg-red-700 text-white text-lg font-semibold rounded-xl shadow-lg flex items-center justify-start gap-4 px-6"
        >
          <CreditCard className="w-7 h-7" />
          Pagamentos do Dia
        </Button>
        
        {/* Tesouraria */}
        <Button
          onClick={() => { carregarTesouraria(); setShowTesouraria(true) }}
          className="w-full h-16 bg-purple-600 hover:bg-purple-700 text-white text-lg font-semibold rounded-xl shadow-lg flex items-center justify-start gap-4 px-6"
        >
          <Landmark className="w-7 h-7" />
          Tesouraria
        </Button>
        
        {/* Fechamento Mensal - redireciona para pagina dedicada */}
        <Button
          onClick={() => { 
            // Usar o slug da empresa para redirecionar
            const empresaSlug = empresaNome.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
            window.location.href = `/fechamento-mensal/${empresaSlug}`
          }}
          className="w-full h-16 bg-orange-600 hover:bg-orange-700 text-white text-lg font-semibold rounded-xl shadow-lg flex items-center justify-start gap-4 px-6"
        >
          <FileText className="w-7 h-7" />
          Fechamento Mensal
        </Button>
        
        {/* Sair */}
        <Button
          onClick={() => {
            // Mostrar tela de sessao encerrada
            document.body.innerHTML = `
              <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;background:#1e3a5f;color:white;font-family:system-ui;text-align:center;padding:20px;">
                <div style="font-size:48px;margin-bottom:20px;">&#10003;</div>
                <h1 style="font-size:24px;margin-bottom:10px;">Sessao Encerrada</h1>
                <p style="font-size:14px;color:#94a3b8;">Voce pode fechar esta janela.</p>
              </div>
            `
            // Tentar fechar apos 1 segundo
            setTimeout(() => window.close(), 1000)
          }}
          variant="outline"
          className="w-full h-14 bg-transparent border-2 border-white/30 text-white text-lg font-semibold rounded-xl mt-6 hover:bg-white/10"
        >
          <LogOut className="w-6 h-6 mr-3" />
          Sair
        </Button>
      </main>
      
      {/* Dialog Vendas Mensal */}
      <Dialog open={showVendasMensal} onOpenChange={(open) => {
        setShowVendasMensal(open)
        if (!open) {
          setVendaMensalSelecionada(null)
          setFormasPagamentoMensal([])
        }
      }}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
              Vendas Mensal
            </DialogTitle>
          </DialogHeader>
          
          {/* Botoes Mes Anterior / Mes Atual - so mostra se nao estiver em detalhes */}
          {!vendaMensalSelecionada && (
            <div className="flex gap-2 mb-4">
              <Button
                variant={!mesAtual ? "default" : "outline"}
                onClick={() => carregarVendasMensal(false)}
                className="flex-1"
                disabled={loading}
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Mes Anterior
              </Button>
              <Button
                variant={mesAtual ? "default" : "outline"}
                onClick={() => carregarVendasMensal(true)}
                className="flex-1"
                disabled={loading}
              >
                Mes Atual
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          )}
          
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
          ) : vendaMensalSelecionada ? (
            /* Detalhes por forma de pagamento */
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => { setVendaMensalSelecionada(null); setFormasPagamentoMensal([]) }}>
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
              </Button>
              
              <div className="text-center">
                <h3 className="text-lg font-bold text-emerald-700">{vendaMensalSelecionada.filial_nome}</h3>
                <p className="text-2xl font-bold text-emerald-600 mt-2">{formatCurrency(vendaMensalSelecionada.total)}</p>
                <p className="text-sm text-muted-foreground">{vendaMensalSelecionada.qtd_vendas} vendas</p>
              </div>
              
              <p className="text-sm font-semibold text-muted-foreground">Formas de Pagamento</p>
              
              <div className="space-y-2">
                {formasPagamentoMensal.map((fp, idx) => (
                  <div key={idx} className="flex justify-between items-center p-3 bg-emerald-50 rounded-lg">
                    <div>
                      <p className="font-medium">{fp.forma}</p>
                      <p className="text-xs text-muted-foreground">{fp.qtd} cupons</p>
                    </div>
                    <p className="font-bold text-emerald-600">{formatCurrency(fp.total)}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : vendasMensal.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">Clique em um botao para carregar os dados</p>
          ) : (
            <div className="space-y-2">
              {vendasMensal.map(v => (
                <Card 
                  key={v.filial_id} 
                  className="bg-emerald-50 cursor-pointer hover:bg-emerald-100 transition-colors"
                  onClick={() => {
                    setVendaMensalSelecionada(v)
                    carregarFormasPagamentoMensal(v.filial_id, mesAtual)
                  }}
                >
                  <CardContent className="p-3 flex justify-between items-center">
                    <div>
                      <p className="font-semibold">{v.filial_nome}</p>
                      <p className="text-sm text-muted-foreground">{v.qtd_vendas} vendas</p>
                    </div>
                    <p className="text-lg font-bold text-emerald-700">{formatCurrency(v.total)}</p>
                  </CardContent>
                </Card>
              ))}
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between items-center font-bold text-lg">
                  <span>TOTAL</span>
                  <span className="text-emerald-700">{formatCurrency(totalVendasMensal)}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Dialog Vendas do Dia */}
      <Dialog open={showVendasDia} onOpenChange={(open) => {
        setShowVendasDia(open)
        if (!open) {
          setVendaDiaSelecionada(null)
          setFormasPagamentoDia([])
          setDiaVendasOffset(0)
        }
      }}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-blue-600" />
              Vendas do Dia - {getDataComOffset(diaVendasOffset)}
              {!vendaDiaSelecionada && (
                <Button size="icon" variant="ghost" onClick={() => carregarVendasDia(diaVendasOffset)} disabled={loading}>
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {/* Botoes de navegacao de data */}
          {!vendaDiaSelecionada && (
            <div className="flex gap-2 mb-4">
              <Button
                variant={diaVendasOffset === -2 ? "default" : "outline"}
                onClick={() => carregarVendasDia(-2)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                <ChevronLeft className="w-3 h-3" />
                {getDataComOffset(-2)}
              </Button>
              <Button
                variant={diaVendasOffset === -1 ? "default" : "outline"}
                onClick={() => carregarVendasDia(-1)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                {getDataComOffset(-1)}
              </Button>
              <Button
                variant={diaVendasOffset === 0 ? "default" : "outline"}
                onClick={() => carregarVendasDia(0)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                Hoje
                <ChevronRight className="w-3 h-3" />
              </Button>
            </div>
          )}
          
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : vendaDiaSelecionada ? (
            /* Detalhes por forma de pagamento */
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => { setVendaDiaSelecionada(null); setFormasPagamentoDia([]) }}>
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
              </Button>
              
              <div className="text-center">
                <h3 className="text-lg font-bold text-blue-700">{vendaDiaSelecionada.filial_nome}</h3>
                <p className="text-2xl font-bold text-blue-600 mt-2">{formatCurrency(vendaDiaSelecionada.total)}</p>
                <p className="text-sm text-muted-foreground">{vendaDiaSelecionada.qtd_vendas} vendas</p>
              </div>
              
              <p className="text-sm font-semibold text-muted-foreground">Formas de Pagamento</p>
              
              <div className="space-y-2">
                {formasPagamentoDia.map((fp, idx) => (
                  <div key={idx} className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                    <div>
                      <p className="font-medium">{fp.forma}</p>
                      <p className="text-xs text-muted-foreground">{fp.qtd} cupons</p>
                    </div>
                    <p className="font-bold text-blue-600">{formatCurrency(fp.total)}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : vendasDia.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">Nenhuma venda hoje</p>
          ) : (
            <div className="space-y-2">
              {vendasDia.map(v => (
                <Card 
                  key={v.filial_id} 
                  className="bg-blue-50 cursor-pointer hover:bg-blue-100 transition-colors"
                  onClick={() => {
                    setVendaDiaSelecionada(v)
                    carregarFormasPagamentoDia(v.filial_id)
                  }}
                >
                  <CardContent className="p-3 flex justify-between items-center">
                    <div>
                      <p className="font-semibold">{v.filial_nome}</p>
                      <p className="text-sm text-muted-foreground">{v.qtd_vendas} vendas</p>
                    </div>
                    <p className="text-lg font-bold text-blue-700">{formatCurrency(v.total)}</p>
                  </CardContent>
                </Card>
              ))}
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between items-center font-bold text-lg">
                  <span>TOTAL DO DIA</span>
                  <span className="text-blue-700">{formatCurrency(totalVendasDia)}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Dialog Entradas Mensal */}
      <Dialog open={showEntradas} onOpenChange={(open) => {
        setShowEntradas(open)
        if (!open) {
          setEntradaFilialSelecionada(null)
          setNotasEntrada([])
          setNotaSelecionada(null)
        }
      }}>
        <DialogContent className="w-[95vw] max-w-md max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-amber-600" />
              Entradas de Mercadorias - Mes Atual
            </DialogTitle>
          </DialogHeader>
          
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
            </div>
          ) : notaSelecionada ? (
            /* TELA 3: Produtos da nota */
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => setNotaSelecionada(null)}>
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
              </Button>
              
              <div className="text-center">
                <h3 className="text-sm font-bold text-amber-700">{notaSelecionada.fornecedor_nome}</h3>
                <p className="text-xs text-muted-foreground">NF: {notaSelecionada.numero_nfe}</p>
                <p className="text-xl font-bold text-amber-600 mt-2">{formatCurrency(notaSelecionada.valor_total)}</p>
              </div>
              
              <p className="text-sm font-semibold text-muted-foreground">{notaSelecionada.itens?.length || 0} produto(s)</p>
              
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {(notaSelecionada.itens || []).map((item: any, idx: number) => (
                  <div key={idx} className="p-2 bg-amber-50 rounded-lg text-sm">
                    <p className="font-medium truncate">{item.descricao}</p>
                    <div className="flex justify-between text-xs text-muted-foreground mt-1">
                      <span>Qtd: {item.quantidade}</span>
                      <span>Unit: {formatCurrency(item.valor_unitario)}</span>
                      <span className="font-semibold text-amber-700">{formatCurrency(item.valor_total)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : entradaFilialSelecionada ? (
            /* TELA 2: Notas/Fornecedores da filial */
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => { setEntradaFilialSelecionada(null); setNotasEntrada([]) }}>
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
              </Button>
              
              <div className="text-center">
                <h3 className="text-lg font-bold text-amber-700">{entradaFilialSelecionada.filial_nome}</h3>
                <p className="text-xl font-bold text-amber-600 mt-2">{formatCurrency(entradaFilialSelecionada.total)}</p>
                <p className="text-sm text-muted-foreground">{entradaFilialSelecionada.qtd_vendas} notas</p>
              </div>
              
              <p className="text-sm font-semibold text-muted-foreground">Notas de Entrada</p>
              
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {notasEntrada.map((nota) => (
                  <div 
                    key={nota.id} 
                    className="p-3 bg-amber-50 rounded-lg cursor-pointer hover:bg-amber-100 transition-colors"
                    onClick={() => carregarProdutosNota(nota.id)}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{nota.fornecedor_nome}</p>
                        <p className="text-xs text-muted-foreground">NF: {nota.numero_nfe}</p>
                        {nota.data_entrada && (
                          <p className="text-xs text-muted-foreground">
                            {new Date(nota.data_entrada).toLocaleDateString("pt-BR")}
                          </p>
                        )}
                      </div>
                      <p className="font-bold text-amber-700 text-sm shrink-0">{formatCurrency(nota.valor_total)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : entradasMensal.length === 0 ? (
            <p className="text-center text-muted-foreground py-4">Nenhuma entrada neste mes</p>
          ) : (
            /* TELA 1: Lista de filiais */
            <div className="space-y-2">
              {entradasMensal.map(e => (
                <Card 
                  key={e.filial_id} 
                  className="bg-amber-50 cursor-pointer hover:bg-amber-100 transition-colors"
                  onClick={() => {
                    setEntradaFilialSelecionada(e)
                    carregarNotasEntrada(e.filial_id)
                  }}
                >
                  <CardContent className="p-3 flex justify-between items-center">
                    <div>
                      <p className="font-semibold">{e.filial_nome}</p>
                      <p className="text-sm text-muted-foreground">{e.qtd_vendas} notas</p>
                    </div>
                    <p className="text-lg font-bold text-amber-700">{formatCurrency(e.total)}</p>
                  </CardContent>
                </Card>
              ))}
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between items-center font-bold text-lg">
                  <span>TOTAL ENTRADAS</span>
                  <span className="text-amber-700">{formatCurrency(totalEntradasMensal)}</span>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      
      {/* Dialog Pagamentos - Com abas A Realizar e Realizados */}
      <Dialog open={showPagamentos} onOpenChange={(open) => {
        setShowPagamentos(open)
        if (open) {
          carregarContasSelecionadas()
        } else {
          setModoPagamentos("realizar")
          setPagamentoSelecionado(null)
          setDiaPagamentosOffset(0)
        }
      }}>
        <DialogContent className="w-[92vw] max-w-md max-h-[85vh] overflow-y-auto overflow-x-hidden p-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-red-600" />
              {modoPagamentos === "realizar" ? "Pagamentos a Realizar" : `Pagamentos Realizados - ${getDataComOffset(diaPagamentosOffset)}`}
            </DialogTitle>
          </DialogHeader>
          
          {/* Botoes de alternancia */}
          <div className="flex justify-center gap-2 mb-4">
            <Button
              size="sm"
              variant={modoPagamentos === "realizar" ? "default" : "outline"}
              onClick={() => { setModoPagamentos("realizar"); carregarContasSelecionadas() }}
            >
              A Realizar
            </Button>
            <Button
              size="sm"
              variant={modoPagamentos === "realizados" ? "default" : "outline"}
              onClick={() => { setModoPagamentos("realizados"); carregarPagamentosDia(0) }}
            >
              Realizados
            </Button>
          </div>
          
          {/* Botoes de navegacao de data - so para Realizados */}
          {modoPagamentos === "realizados" && !pagamentoSelecionado && (
            <div className="flex gap-2 mb-4">
              <Button
                variant={diaPagamentosOffset === -2 ? "default" : "outline"}
                onClick={() => carregarPagamentosDia(-2)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                <ChevronLeft className="w-3 h-3" />
                {getDataComOffset(-2)}
              </Button>
              <Button
                variant={diaPagamentosOffset === -1 ? "default" : "outline"}
                onClick={() => carregarPagamentosDia(-1)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                {getDataComOffset(-1)}
              </Button>
              <Button
                variant={diaPagamentosOffset === 0 ? "default" : "outline"}
                onClick={() => carregarPagamentosDia(0)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                Hoje
                <ChevronRight className="w-3 h-3" />
              </Button>
            </div>
          )}
          
          {/* Info resumida - igual desktop */}
          {modoPagamentos === "realizar" && contasSelecionadas.length > 0 && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 mb-3 text-center">
              <p className="text-orange-700 font-medium">{contasSelecionadas.length} compromisso(s) para pagar</p>
              <p className="text-xl font-bold text-orange-800">
                {formatCurrency(contasSelecionadas.reduce((acc, c) => acc + (Number(c.valor_documento) || 0), 0))}
              </p>
            </div>
          )}
          
          {modoPagamentos === "realizar" ? (
            loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-red-600" />
              </div>
            ) : contasSelecionadas.length === 0 ? (
              <div className="text-center py-4 space-y-2">
                <p className="text-muted-foreground">Nenhum compromisso selecionado para pagamento.</p>
                <p className="text-sm text-muted-foreground">Selecione os titulos no Contas a Pagar.</p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="bg-orange-100 rounded-lg p-3 text-center">
                  <p className="text-sm font-medium text-orange-700">{contasSelecionadas.length} compromisso(s) para pagar</p>
                  <p className="text-lg font-bold text-orange-800">
                    {formatCurrency(contasSelecionadas.reduce((acc, c) => acc + ((c.valor_documento || 0) - (c.descontos || 0) + (c.juros || 0) + (c.acrescimos || 0)), 0))}
                  </p>
                </div>
                
                {Object.entries(
                  contasSelecionadas.reduce((acc: Record<string, ContaPagarSelecionada[]>, c) => {
                    const key = c.filial_id || "sem-filial"
                    if (!acc[key]) acc[key] = []
                    acc[key].push(c)
                    return acc
                  }, {})
                ).map(([filialId, contas]) => (
                  <div key={filialId} className="space-y-2">
                    <p className="text-sm font-bold text-slate-700 border-b pb-1">
                      {contas[0]?.filial_codigo} - {contas[0]?.filial_nome}
                    </p>
                    {contas.map(conta => {
                      const valorPagar = (conta.valor_documento || 0) - (conta.descontos || 0) + (conta.juros || 0) + (conta.acrescimos || 0)
                      const formaPagamento = (conta as any).formas_pagamento?.descricao || ""
                      return (
                        <Card key={conta.id} className="bg-white border overflow-hidden">
                          <CardContent className="p-2 space-y-1.5">
                            <div className="flex justify-between items-start gap-1">
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-xs leading-tight line-clamp-2">{conta.fornecedor_nome || conta.documento}</p>
                                <p className="text-[10px] text-muted-foreground">Doc: {conta.documento} | Venc: {conta.data_vencimento ? new Date(conta.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR") : "-"}</p>
                                {formaPagamento && (
                                  <p className="text-[10px] font-medium text-orange-700">Forma: {formaPagamento}</p>
                                )}
                              </div>
                              <p className="text-xs font-bold text-orange-600 shrink-0">{formatCurrency(valorPagar)}</p>
                            </div>
                            
                            <div className="flex gap-1.5">
                              {conta.codigo_barras_pix && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => copiarCodigoPix(conta.id, conta.codigo_barras_pix!)}
                                  className={`flex-1 h-7 text-[10px] ${codigoCopiadoId === conta.id ? "bg-green-100 border-green-500 text-green-700" : ""}`}
                                >
                                  {codigoCopiadoId === conta.id ? <><Check className="w-3 h-3 mr-0.5" />Copiado</> : <><Copy className="w-3 h-3 mr-0.5" />Copiar</>}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                onClick={() => abrirConfirmacaoBaixa(conta.id)}
                                disabled={processandoBaixa === conta.id}
                                className={`${conta.codigo_barras_pix ? "flex-1" : "w-full"} h-7 bg-green-600 hover:bg-green-700 text-white text-[10px] font-bold`}
                              >
                                {processandoBaixa === conta.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Check className="w-3 h-3 mr-0.5" />PAGO</>}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      )
                    })}
                  </div>
                ))}
              </div>
            )
          ) : (
            /* Modo Realizados */
            loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-red-600" />
              </div>
            ) : pagamentoSelecionado ? (
              /* Detalhes dos títulos pagos */
              <div className="space-y-3">
                <Button variant="ghost" size="sm" onClick={() => setPagamentoSelecionado(null)} className="mb-2">
                  <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
                </Button>
                
                <div className="text-center mb-4">
                  <h3 className="text-lg font-bold text-red-700">{pagamentoSelecionado.filial_nome}</h3>
                  <p className="text-sm text-muted-foreground">{pagamentoSelecionado.local_nome}</p>
                  <p className="text-xl font-bold text-red-600 mt-2">{formatCurrency(pagamentoSelecionado.total)}</p>
                </div>
                
                <p className="text-sm font-semibold text-muted-foreground">{pagamentoSelecionado.pagamentos.length} titulo(s) pago(s)</p>
                
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {pagamentoSelecionado.pagamentos.map((p, i) => (
                    <div key={i} className="p-3 bg-red-50 rounded-lg">
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{p.fornecedor_nome}</p>
                          {p.documento && <p className="text-[10px] text-muted-foreground">Doc: {p.documento}</p>}
                        </div>
                        <p className="font-bold text-red-600 text-sm shrink-0">{formatCurrency(p.valor_pago)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : pagamentosDia.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">Nenhum pagamento realizado hoje.</p>
            ) : (
              <div className="space-y-2">
                {pagamentosDia.map((pg, idx) => (
                  <Card 
                    key={idx} 
                    className="bg-red-50 border-red-200 overflow-hidden cursor-pointer hover:bg-red-100 transition-colors"
                    onClick={() => setPagamentoSelecionado(pg)}
                  >
                    <CardContent className="p-3">
                      <div className="flex justify-between items-start">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-sm">{pg.filial_nome}</p>
                          <p className="text-xs text-muted-foreground">{pg.local_nome}</p>
                          <p className="text-xs text-muted-foreground mt-1">{pg.pagamentos?.length || 0} titulo(s)</p>
                        </div>
                        <p className="font-bold text-red-600 text-lg shrink-0">{formatCurrency(pg.total)}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                <Card className="bg-red-600 text-white">
                  <CardContent className="p-3 flex justify-between items-center">
                    <span className="font-bold text-sm">TOTAL PAGO</span>
                    <span className="text-lg font-bold">{formatCurrency(totalPagamentosDia)}</span>
                  </CardContent>
                </Card>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>

      {/* AlertDialog de Confirmação de Baixa */}
      <AlertDialog open={!!contaParaConfirmarBaixa} onOpenChange={(open) => {
        if (!open) setContaParaConfirmarBaixa(null)
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Baixa do Título</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p className="text-base">Deseja baixar este título?</p>
                {contaParaConfirmarBaixa && (
                  <div className="bg-slate-100 p-4 rounded-md text-sm space-y-2">
                    <p className="font-semibold text-slate-900">{contaParaConfirmarBaixa.fornecedor_nome}</p>
                    <div className="grid grid-cols-2 gap-2 text-slate-600">
                      <p>Doc: {contaParaConfirmarBaixa.documento}</p>
                      <p>Venc: {contaParaConfirmarBaixa.data_vencimento ? new Date(contaParaConfirmarBaixa.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR") : "-"}</p>
                    </div>
                    <div className="border-t pt-2 mt-2 space-y-1">
                      <p className="text-slate-600">
                        <span className="font-medium">Data Baixa:</span> {new Date().toLocaleDateString("pt-BR")}
                      </p>
                      <p className="text-slate-600">
                        <span className="font-medium">Local Cobrança:</span> {contaParaConfirmarBaixa.local_cobranca_nome || "Padrão"}
                      </p>
                    </div>
                    <p className="font-bold text-green-600 text-lg mt-2 pt-2 border-t">
                      Valor: {((contaParaConfirmarBaixa.valor_documento || 0) - (contaParaConfirmarBaixa.descontos || 0) + (contaParaConfirmarBaixa.juros || 0) + (contaParaConfirmarBaixa.acrescimos || 0)).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </p>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async (e) => {
                e.preventDefault()
                await confirmarBaixaConta()
              }} 
              className="bg-green-600 hover:bg-green-700"
            >
              Confirmar Baixa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      {/* Dialog Tesouraria - Cards por Filial */}
      <Dialog open={showTesouraria} onOpenChange={(open) => {
        setShowTesouraria(open)
        if (!open) {
          setFilialSelecionada(null)
          setDiaTesourariaOffset(0)
        }
      }}>
        <DialogContent className="w-[95vw] max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Landmark className="w-5 h-5 text-purple-600" />
              Tesouraria - {getDataComOffset(diaTesourariaOffset)}
              {!filialSelecionada && (
                <Button size="icon" variant="ghost" onClick={() => carregarTesouraria(diaTesourariaOffset)} disabled={loading}>
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          
          {/* Botoes de navegacao de data */}
          {!filialSelecionada && (
            <div className="flex gap-2 mb-4">
              <Button
                variant={diaTesourariaOffset === -2 ? "default" : "outline"}
                onClick={() => carregarTesouraria(-2)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                <ChevronLeft className="w-3 h-3" />
                {getDataComOffset(-2)}
              </Button>
              <Button
                variant={diaTesourariaOffset === -1 ? "default" : "outline"}
                onClick={() => carregarTesouraria(-1)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                {getDataComOffset(-1)}
              </Button>
              <Button
                variant={diaTesourariaOffset === 0 ? "default" : "outline"}
                onClick={() => carregarTesouraria(0)}
                className="flex-1 text-xs"
                disabled={loading}
              >
                Hoje
                <ChevronRight className="w-3 h-3" />
              </Button>
            </div>
          )}
          
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
            </div>
          ) : filialSelecionada ? (
            // Detalhes da filial selecionada
            <div className="space-y-4">
              <Button variant="ghost" size="sm" onClick={() => setFilialSelecionada(null)} className="mb-2">
                <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
              </Button>
              
              <div className="text-center mb-4 px-2">
                <h3 className="text-base font-bold text-purple-700 truncate">{filialSelecionada.filial_codigo} - {filialSelecionada.filial_nome}</h3>
                <p className="text-sm text-muted-foreground">Tesouraria</p>
              </div>
              
              {/* Cards de Resumo */}
              <div className="grid grid-cols-2 gap-2">
                <Card className="bg-slate-50 border-slate-200">
                  <CardContent className="p-2 text-center">
                    <p className="text-[10px] text-slate-500 uppercase font-medium">Saldo Inicial</p>
                    <p className="text-sm font-bold text-slate-700">{formatCurrency(filialSelecionada.saldo_inicial)}</p>
                  </CardContent>
                </Card>
                <Card className="bg-green-50 border-green-200">
                  <CardContent className="p-2 text-center">
                    <p className="text-[10px] text-green-600 uppercase font-medium">Entradas</p>
                    <p className="text-sm font-bold text-green-700">{formatCurrency(filialSelecionada.total_entradas)}</p>
                  </CardContent>
                </Card>
                <Card className="bg-red-50 border-red-200">
                  <CardContent className="p-2 text-center">
                    <p className="text-[10px] text-red-600 uppercase font-medium">Saidas</p>
                    <p className="text-sm font-bold text-red-700">{formatCurrency(filialSelecionada.total_saidas)}</p>
                  </CardContent>
                </Card>
                <Card className={`${filialSelecionada.saldo_final >= 0 ? "bg-emerald-100 border-emerald-300" : "bg-rose-100 border-rose-300"}`}>
                  <CardContent className="p-2 text-center">
                    <p className={`text-[10px] uppercase font-medium ${filialSelecionada.saldo_final >= 0 ? "text-emerald-600" : "text-rose-600"}`}>Saldo Final</p>
                    <p className={`text-sm font-bold ${filialSelecionada.saldo_final >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{formatCurrency(filialSelecionada.saldo_final)}</p>
                  </CardContent>
                </Card>
              </div>
              
              {/* Lista de Movimentos */}
              <div className="mt-4">
                <p className="text-sm font-semibold text-muted-foreground mb-2">{filialSelecionada.movimentos.length} movimentacoes</p>
                {filialSelecionada.movimentos.length === 0 ? (
                  <p className="text-center text-muted-foreground py-4 text-sm">Nenhuma movimentacao hoje</p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto overflow-x-hidden">
                    {filialSelecionada.movimentos.map((m: any) => (
                      <div key={m.id} className={`p-2 rounded-lg ${m.tipo === "CREDITO" ? "bg-green-50" : "bg-red-50"}`}>
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <p className="font-medium text-xs truncate max-w-[180px]" title={m.descricao || m.origem || "-"}>
                              {m.descricao || m.origem || "-"}
                            </p>
                            <p className="text-[10px] text-muted-foreground">{m.data_movimento ? format(new Date(m.data_movimento), "HH:mm") : "-"}</p>
                          </div>
                          <p className={`font-bold text-xs whitespace-nowrap ${m.tipo === "CREDITO" ? "text-green-700" : "text-red-700"}`}>
                            {m.tipo === "CREDITO" ? "+" : "-"} {formatCurrency(Number(m.valor))}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            // Lista de filiais com seus saldos
            <div className="space-y-4">
              {/* Total Geral */}
              <Card className={`${saldoTesouraria >= 0 ? "bg-gradient-to-r from-emerald-500 to-teal-600" : "bg-gradient-to-r from-rose-500 to-red-600"} text-white shadow-lg`}>
                <CardContent className="p-4 text-center">
                  <p className="text-sm opacity-90 uppercase tracking-wide">Saldo Total Tesourarias</p>
                  <p className="text-3xl font-bold mt-1">{formatCurrency(saldoTesouraria)}</p>
                </CardContent>
              </Card>
              
              <p className="text-sm font-medium text-muted-foreground">Selecione uma filial para ver detalhes:</p>
              
              {tesourariaFiliais.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhuma filial encontrada</p>
              ) : (
                <div className="space-y-3">
                  {tesourariaFiliais.map(t => (
                    <Card 
                      key={t.filial_id} 
                      className="cursor-pointer hover:shadow-md transition-shadow border-2 hover:border-purple-300"
                      onClick={() => setFilialSelecionada(t)}
                    >
                      <CardContent className="p-3">
                        <div className="flex justify-between items-start gap-2 mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-bold text-purple-700 text-sm truncate">{t.filial_codigo} - {t.filial_nome}</p>
                            <p className="text-xs text-muted-foreground">{t.movimentos.length} movimentacoes</p>
                          </div>
                          <Badge variant="outline" className={`shrink-0 text-xs ${t.saldo_final >= 0 ? "border-emerald-500 text-emerald-700 bg-emerald-50" : "border-rose-500 text-rose-700 bg-rose-50"}`}>
                            {formatCurrency(t.saldo_final)}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
                          <div className="bg-slate-50 rounded p-1.5">
                            <p className="text-slate-500">Inicial</p>
                            <p className="font-semibold text-slate-700 text-xs">{formatCurrency(t.saldo_inicial)}</p>
                          </div>
                          <div className="bg-green-50 rounded p-1.5">
                            <p className="text-green-600">Entradas</p>
                            <p className="font-semibold text-green-700 text-xs">{formatCurrency(t.total_entradas)}</p>
                          </div>
                          <div className="bg-red-50 rounded p-1.5">
                            <p className="text-red-600">Saidas</p>
                            <p className="font-semibold text-red-700 text-xs">{formatCurrency(t.total_saidas)}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
