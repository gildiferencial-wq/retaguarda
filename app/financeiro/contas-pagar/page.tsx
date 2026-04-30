"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { DollarSign, ArrowLeft, FileText, TrendingUp, Calculator, Check } from "lucide-react"
import { useRouter } from "next/navigation"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import Link from "next/link"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"

// Função para determinar a cor baseada no vencimento
function getVencimentoColor(dataVencimento: string): string {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const vencimento = new Date(dataVencimento)
  vencimento.setHours(0, 0, 0, 0)
  
  if (vencimento < hoje) return "text-red-600"
  if (vencimento.getTime() === hoje.getTime()) return "text-green-600"
  return ""
}

interface Conta {
  id: number
  empresa_id?: string
  filial_id: string
  documento: string
  numero_nf: string | null
  fornecedor_id: number | null
  fornecedor_nome: string | null
  data_emissao: string
  data_vencimento: string
  data_pagamento: string | null
  valor_documento: number
  valor_pago: number
  descontos: number
  juros: number
  acrescimos: number
  situacao: string
  ativo: boolean
  local_cobranca_id?: string | null
  local_pagamento_id?: string | null
  forma_pagamento_id?: string | null
  tipo_despesa_id?: string | null
  locais_cobranca?: { nome?: string | null } | null
  selecionado_pagamento?: boolean
  codigo_barras_pix?: string | null
  filiais?: { nome: string; codigo: string }
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface Fornecedor {
  id: number
  razao_social: string
}

export default function ContasPagarPage() {
  useBlockBrowserKeys()
  const supabase = createBrowserClient()
  const searchParams = useSearchParams()
  const router = useRouter()
  
  // Estados
  const [contas, setContas] = useState<Conta[]>([])
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [despesasMap, setDespesasMap] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [selectedIndex, setSelectedIndex] = useState<number>(-1)
  const [showArquivados, setShowArquivados] = useState(false)
  
  // Filtros - Carregar do sessionStorage para persistência
  const [filtroSituacao, setFiltroSituacao] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroSituacao") || "ABERTO"
    return "ABERTO"
  })
  const [filtroOrdem, setFiltroOrdem] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroOrdem") || "vencimento"
    return "vencimento"
  })
  const [filtroFornecedor, setFiltroFornecedor] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroFornecedor") || ""
    return ""
  })
  const [filtroLocalizar, setFiltroLocalizar] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroLocalizar") || ""
    return ""
  })
  const [filtroVencDe, setFiltroVencDe] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroVencDe") || ""
    return ""
  })
  const [filtroVencAte, setFiltroVencAte] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroVencAte") || ""
    return ""
  })
  const [filtroLocalPagamento, setFiltroLocalPagamento] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroLocalPagamento") || ""
    return ""
  })
  const [filtroFormaPagamento, setFiltroFormaPagamento] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroFormaPagamento") || ""
    return ""
  })
  const [filtroTipoDespesa, setFiltroTipoDespesa] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroTipoDespesa") || ""
    return ""
  })
  const [filtroSomenteSelecPag, setFiltroSomenteSelecPag] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroSomenteSelecPag") === "true"
    return false
  })
  const [filtroFilial, setFiltroFilial] = useState(() => {
    if (typeof window !== "undefined") return sessionStorage.getItem("cp_filtroFilial") || "todas"
    return "todas"
  })
  
  // Salvar filtros no sessionStorage quando mudarem
  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("cp_filtroFilial", filtroFilial)
      sessionStorage.setItem("cp_filtroSituacao", filtroSituacao)
      sessionStorage.setItem("cp_filtroOrdem", filtroOrdem)
      sessionStorage.setItem("cp_filtroFornecedor", filtroFornecedor)
      sessionStorage.setItem("cp_filtroLocalizar", filtroLocalizar)
      sessionStorage.setItem("cp_filtroVencDe", filtroVencDe)
      sessionStorage.setItem("cp_filtroVencAte", filtroVencAte)
      sessionStorage.setItem("cp_filtroLocalPagamento", filtroLocalPagamento)
      sessionStorage.setItem("cp_filtroFormaPagamento", filtroFormaPagamento)
      sessionStorage.setItem("cp_filtroTipoDespesa", filtroTipoDespesa)
      sessionStorage.setItem("cp_filtroSomenteSelecPag", String(filtroSomenteSelecPag))
    }
  }, [filtroFilial, filtroSituacao, filtroOrdem, filtroFornecedor, filtroLocalizar, filtroVencDe, filtroVencAte, filtroLocalPagamento, filtroFormaPagamento, filtroTipoDespesa, filtroSomenteSelecPag])
  
  // Diálogos
  const [dialogBaixa, setDialogBaixa] = useState(false)
  const [dialogBaixaData, setDialogBaixaData] = useState(false)
  const [dialogRelatorio, setDialogRelatorio] = useState(false)
  
  // Pagamento Parcial
  const [dialogParcial, setDialogParcial] = useState(false)
  const [parcialValor, setParcialValor] = useState("")
  const [parcialDataVenc, setParcialDataVenc] = useState("")
  
  // Fluxo de Caixa
  const [dialogFluxo, setDialogFluxo] = useState(false)
  const [fluxoPeriodoDe, setFluxoPeriodoDe] = useState(new Date().toISOString().split("T")[0])
  const [fluxoPeriodoAte, setFluxoPeriodoAte] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().split("T")[0]
  })
  const [fluxoSaldoBanco, setFluxoSaldoBanco] = useState("")
  const [fluxoSaldoTesouraria, setFluxoSaldoTesouraria] = useState("")
  const [fluxoFaturaDomingo, setFluxoFaturaDomingo] = useState(false)
  const [fluxoGerado, setFluxoGerado] = useState<any[]>([])
  const [showFluxoResultado, setShowFluxoResultado] = useState(false)
  
  // Calculadora
  const [dialogCalculadora, setDialogCalculadora] = useState(false)
  
  // Estorno
  const [dialogEstorno, setDialogEstorno] = useState(false)
  const [estornoOpcao, setEstornoOpcao] = useState<"reabrir" | "alterarData">("reabrir")
  const [estornoNovaData, setEstornoNovaData] = useState("")
  
  // Copiar
  const [dialogCopiar, setDialogCopiar] = useState(false)
  const [copiarValor, setCopiarValor] = useState("")
  const [copiarVencimento, setCopiarVencimento] = useState("")
  const [calcDisplay, setCalcDisplay] = useState("0")
  const [calcPrevValue, setCalcPrevValue] = useState<number | null>(null)
  const [calcOperator, setCalcOperator] = useState<string | null>(null)
  const [calcWaitingForOperand, setCalcWaitingForOperand] = useState(false)

  // Relatorio
  const [relFilial, setRelFilial] = useState("todas")
  const [relFornecedor, setRelFornecedor] = useState("todos")
  const [relSituacao, setRelSituacao] = useState("ambos")
  const [relOrdem, setRelOrdem] = useState("vencimento")
  const [relVencDe, setRelVencDe] = useState(new Date().toISOString().split("T")[0])
  const [relVencAte, setRelVencAte] = useState(new Date().toISOString().split("T")[0])
  const [relPagDe, setRelPagDe] = useState("")
  const [relPagAte, setRelPagAte] = useState("")
  const [relLocalPagamento, setRelLocalPagamento] = useState("todos")

  // Baixa
  const [localCobranca, setLocalCobranca] = useState("")
  const [dataBaixa, setDataBaixa] = useState(new Date().toISOString().split("T")[0])
  const [valorBaixa, setValorBaixa] = useState("")
  
  // Baixa por Data
  const [periodoDe, setPeriodoDe] = useState("")
  const [periodoAte, setPeriodoAte] = useState("")
  const [titulosBaixa, setTitulosBaixa] = useState<Conta[]>([])
  const [selecionadosBaixa, setSelecionadosBaixa] = useState<number[]>([])

  // Estado para empresa
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  
  // Dados auxiliares
  const [locaisCobranca, setLocaisCobranca] = useState<{id: string, nome: string}[]>([])
  const [formasPagamento, setFormasPagamento] = useState<{id: string, descricao: string}[]>([])
  const [tiposDespesa, setTiposDespesa] = useState<{id: number, descricao: string}[]>([])

  // Navegação por teclado
  useEffect(() => {
    const contasFiltradas = filtroSomenteSelecPag ? contas.filter(c => c.selecionado_pagamento) : contas
    
    function handleKeyDown(e: KeyboardEvent) {
      // Ignorar se estiver em input ou modal aberto
      const target = e.target as HTMLElement
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return
      if (dialogBaixa || dialogBaixaData || dialogRelatorio || dialogParcial || dialogFluxo || dialogCalculadora || dialogEstorno || dialogCopiar) return
      
      if (e.key === "ArrowDown") {
        e.preventDefault()
        const newIndex = selectedIndex < contasFiltradas.length - 1 ? selectedIndex + 1 : selectedIndex
        setSelectedIndex(newIndex)
        if (contasFiltradas[newIndex]) {
          setSelectedId(contasFiltradas[newIndex].id)
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        const newIndex = selectedIndex > 0 ? selectedIndex - 1 : 0
        setSelectedIndex(newIndex)
        if (contasFiltradas[newIndex]) {
          setSelectedId(contasFiltradas[newIndex].id)
        }
      } else if (e.key === "Enter" && selectedId) {
        e.preventDefault()
        router.push(`/financeiro/contas-pagar/${selectedId}/editar`)
      }
    }
    
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [contas, selectedIndex, selectedId, filtroSomenteSelecPag, dialogBaixa, dialogBaixaData, dialogRelatorio, dialogParcial, dialogFluxo, dialogCalculadora, dialogEstorno, dialogCopiar, router])

  // Carregar filtros da URL ao montar
  useEffect(() => {
    const filialParam = searchParams.get("filial")
    const situacaoParam = searchParams.get("situacao")
    const ordemParam = searchParams.get("ordem")
    const fornecedorParam = searchParams.get("fornecedor")
    const vencDeParam = searchParams.get("vencDe")
    const vencAteParam = searchParams.get("vencAte")
    
    if (filialParam) setFiltroFilial(filialParam)
    if (situacaoParam) setFiltroSituacao(situacaoParam)
    if (ordemParam) setFiltroOrdem(ordemParam)
    if (fornecedorParam) setFiltroFornecedor(fornecedorParam)
    if (vencDeParam) setFiltroVencDe(vencDeParam)
    if (vencAteParam) setFiltroVencAte(vencAteParam)
    
    carregarDadosIniciais()
  }, [])

  async function carregarDadosIniciais() {
    setLoading(true)
    
    // Obter empresa do usuário
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoading(false)
      return
    }
    
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()
    
    const empId = companyUser?.empresa_id
    if (!empId) {
      setLoading(false)
      return
    }
    
    setEmpresaId(empId)

    // Buscar filiais
    const { data: filiaisData } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empId)
      .eq("ativa", true)
      .order("codigo")
    
    setFiliais(filiaisData || [])

    // Buscar fornecedores
    const { data: fornecedoresData } = await supabase
      .from("fornecedores")
      .select("id, razao_social")
      .eq("empresa_id", empId)
      .order("razao_social")
      .limit(500)
    
    setFornecedores(fornecedoresData || [])

    // Buscar dados auxiliares
    const { data: locaisData } = await supabase
      .from("locais_cobranca")
      .select("id, nome")
      .eq("ativo", true)
      .eq("empresa_id", empId)
      .order("nome")
    setLocaisCobranca(locaisData || [])

    const { data: formasData } = await supabase
      .from("formas_pagamento")
      .select("id, descricao")
      .eq("ativo", true)
      .eq("empresa_id", empId)
      .order("descricao")
    setFormasPagamento(formasData || [])

    const { data: despesasData } = await supabase
      .from("despesas")
      .select("id, descricao")
      .order("descricao")
    setTiposDespesa(despesasData || [])
    // Criar mapa de ID -> descricao para lookup na listagem
    const dMap: Record<string, string> = {}
    despesasData?.forEach(d => { dMap[d.id] = d.descricao })
    setDespesasMap(dMap)

    // Carregar contas iniciais - apenas das filiais da empresa (somente ativos)
    const filialIds = filiaisData?.map(f => f.id) || []
    if (filialIds.length > 0) {
  const { data: contasData } = await supabase
  .from("contas_pagar")
  .select("*, filiais(nome, codigo), locais_cobranca(nome)")
  .in("filial_id", filialIds)
  .eq("situacao", "ABERTO")
  .eq("ativo", true)
        .order("data_vencimento", { ascending: true })
      
      setContas(contasData || [])
    }

    setLoading(false)
  }

  // Aplicar filtros
  async function aplicarFiltros() {
    setLoading(true)
    
    // Pegar IDs das filiais da empresa
    const filialIds = filiais.map(f => f.id)
    if (filialIds.length === 0) {
      setContas([])
      setLoading(false)
      return
    }
    
  let query = supabase
  .from("contas_pagar")
  .select("*, filiais(nome, codigo), locais_cobranca(nome)")
  .in("filial_id", filialIds)
  .eq("ativo", !showArquivados)
    
    // Filtro de situação
    if (filtroSituacao === "ABERTO") {
      query = query.eq("situacao", "ABERTO")
    } else if (filtroSituacao === "LIQUIDADO") {
      query = query.eq("situacao", "LIQUIDADO")
    }
    
    // Filtro de filial específica
    if (filtroFilial !== "todas") {
      query = query.eq("filial_id", filtroFilial)
    }
    
    // Filtro de fornecedor
    if (filtroFornecedor) {
      query = query.eq("fornecedor_id", filtroFornecedor)
    }
    
    // Filtro de local de pagamento (campo é local_cobranca_id na tabela)
    if (filtroLocalPagamento) {
      query = query.eq("local_cobranca_id", filtroLocalPagamento)
    }
    
    // Filtro de forma de pagamento
    if (filtroFormaPagamento) {
      query = query.eq("forma_pagamento_id", filtroFormaPagamento)
    }
    
    // Filtro de tipo de despesa
    if (filtroTipoDespesa) {
      query = query.eq("tipo_despesa_id", filtroTipoDespesa)
    }
    
    // Filtro de vencimento
    if (filtroVencDe) {
      query = query.gte("data_vencimento", filtroVencDe)
    }
    if (filtroVencAte) {
      query = query.lte("data_vencimento", filtroVencAte)
    }
    
    // Ordenação
    if (filtroOrdem === "vencimento") {
      query = query.order("data_vencimento", { ascending: true })
    } else if (filtroOrdem === "documento") {
      query = query.order("documento", { ascending: true })
    } else if (filtroOrdem === "fornecedor") {
      query = query.order("fornecedor_nome", { ascending: true })
    }
    
    const { data } = await query
    
    let resultado = data || []
    
    // Filtro de texto (localizar)
    if (filtroLocalizar) {
      const termo = filtroLocalizar.toLowerCase()
      resultado = resultado.filter(c => 
        c.documento?.toLowerCase().includes(termo) ||
        c.fornecedor_nome?.toLowerCase().includes(termo) ||
        c.numero_nf?.toLowerCase().includes(termo)
      )
    }
    
    setContas(resultado)
    setSelectedId(null)
    setLoading(false)
  }

  // Carregar ao montar e quando filtros mudarem
  useEffect(() => {
    if (!loading) {
      aplicarFiltros()
    }
  }, [showArquivados])

  // Funcoes da calculadora
  function calcInputDigit(digit: string) {
    if (calcWaitingForOperand) {
      setCalcDisplay(digit)
      setCalcWaitingForOperand(false)
    } else {
      setCalcDisplay(calcDisplay === "0" ? digit : calcDisplay + digit)
    }
  }

  function calcInputDecimal() {
    if (calcWaitingForOperand) {
      setCalcDisplay("0,")
      setCalcWaitingForOperand(false)
      return
    }
    if (!calcDisplay.includes(",")) {
      setCalcDisplay(calcDisplay + ",")
    }
  }

  function calcClear() {
    setCalcDisplay("0")
    setCalcPrevValue(null)
    setCalcOperator(null)
    setCalcWaitingForOperand(false)
  }

  function calcPerformOperation(nextOperator: string) {
    const inputValue = parseFloat(calcDisplay.replace(",", "."))

    if (calcPrevValue === null) {
      setCalcPrevValue(inputValue)
    } else if (calcOperator) {
      const currentValue = calcPrevValue || 0
      let result = 0

      switch (calcOperator) {
        case "+": result = currentValue + inputValue; break
        case "-": result = currentValue - inputValue; break
        case "*": result = currentValue * inputValue; break
        case "/": result = inputValue !== 0 ? currentValue / inputValue : 0; break
        default: result = inputValue
      }

      setCalcDisplay(result.toFixed(2).replace(".", ","))
      setCalcPrevValue(result)
    }

    setCalcWaitingForOperand(true)
    setCalcOperator(nextOperator)
  }

  function calcEquals() {
    if (!calcOperator || calcPrevValue === null) return
    
    const inputValue = parseFloat(calcDisplay.replace(",", "."))
    let result = 0

    switch (calcOperator) {
      case "+": result = calcPrevValue + inputValue; break
      case "-": result = calcPrevValue - inputValue; break
      case "*": result = calcPrevValue * inputValue; break
      case "/": result = inputValue !== 0 ? calcPrevValue / inputValue : 0; break
    }

    setCalcDisplay(result.toFixed(2).replace(".", ","))
    setCalcPrevValue(null)
    setCalcOperator(null)
    setCalcWaitingForOperand(true)
  }

  function calcPercent() {
    const value = parseFloat(calcDisplay.replace(",", "."))
    setCalcDisplay((value / 100).toFixed(2).replace(".", ","))
  }

  // Gerar Fluxo de Caixa
  async function handleGerarFluxo() {
    try {
      const filialIds = filiais.map(f => f.id)
      const de = fluxoPeriodoDe
      const ate = fluxoPeriodoAte

      // Buscar debitos (contas a pagar em aberto) no periodo
      const { data: debitos } = await supabase
        .from("contas_pagar")
        .select("data_vencimento, valor_documento, valor_pago, descontos, juros, acrescimos")
        .in("filial_id", filialIds)
        .eq("ativo", true)
        .is("data_pagamento", null)
        .gte("data_vencimento", de)
        .lte("data_vencimento", ate)

      // Buscar creditos (contas a receber em aberto) no periodo
      const { data: creditos } = await supabase
        .from("contas_receber")
        .select("data_vencimento, valor_documento, valor_baixa")
        .in("filial_id", filialIds)
        .gte("data_vencimento", de)
        .lte("data_vencimento", ate)
        .or("situacao.eq.ABERTO,situacao.is.null")

      // Gerar array de dias no periodo
      const dias: any[] = []
      const dtInicio = new Date(de + "T12:00:00")
      const dtFim = new Date(ate + "T12:00:00")
      let saldoAcumulado = (parseFloat(fluxoSaldoBanco) || 0) + (parseFloat(fluxoSaldoTesouraria) || 0)

      for (let d = new Date(dtInicio); d <= dtFim; d.setDate(d.getDate() + 1)) {
        const dataStr = d.toISOString().split("T")[0]
        const diaSemana = d.getDay() // 0=domingo

        // Somar debitos do dia (valor_documento - descontos + juros + acrescimos - valor_pago)
        const debitoDia = (debitos || [])
          .filter(db => db.data_vencimento === dataStr)
          .reduce((s, db) => {
            const valorDoc = db.valor_documento || 0
            const descontos = (db as any).descontos || 0
            const juros = (db as any).juros || 0
            const acrescimos = (db as any).acrescimos || 0
            const valorPago = db.valor_pago || 0
            return s + (valorDoc - descontos + juros + acrescimos - valorPago)
          }, 0)

        // Somar creditos do dia
        const creditoDia = (creditos || [])
          .filter(cr => cr.data_vencimento === dataStr)
          .reduce((s, cr) => s + (cr.valor_documento - (cr.valor_baixa || 0)), 0)

        // Previsao de faturamento (0 em domingos se nao marcado)
        const previsaoFaturamento = (diaSemana === 0 && !fluxoFaturaDomingo) ? 0 : 0

        saldoAcumulado = saldoAcumulado + creditoDia - debitoDia + previsaoFaturamento

        dias.push({
          data: dataStr,
          diaSemana,
          creditos: creditoDia,
          debitos: debitoDia,
          previsaoFaturamento,
          saldoPrevisto: saldoAcumulado,
          isDomingo: diaSemana === 0,
        })
      }

      setFluxoGerado(dias)
      setDialogFluxo(false)
      setShowFluxoResultado(true)
    } catch (err) {
      console.error("Erro ao gerar fluxo:", err)
      alert("Erro ao gerar fluxo de caixa")
    }
  }

  // Atualizar previsao de faturamento e recalcular saldos
  function handleUpdatePrevisao(index: number, valor: number) {
    setFluxoGerado(prev => {
      const novo = [...prev]
      novo[index] = { ...novo[index], previsaoFaturamento: valor }
      // Recalcular saldos a partir do inicio
      let saldo = (parseFloat(fluxoSaldoBanco) || 0) + (parseFloat(fluxoSaldoTesouraria) || 0)
      for (let i = 0; i < novo.length; i++) {
        saldo = saldo + novo[i].creditos - novo[i].debitos + novo[i].previsaoFaturamento
        novo[i] = { ...novo[i], saldoPrevisto: saldo }
      }
      return novo
    })
  }

  // Gerar Relatorio PDF
  async function handleGerarRelatorio() {
    try {
      const filialIds = relFilial !== "todas" ? [relFilial] : filiais.map(f => f.id)
  let query = supabase
  .from("contas_pagar")
  .select("*, filiais(nome, codigo), locais_cobranca(nome)")
  .in("filial_id", filialIds)
  .eq("ativo", true)

      // Filtros do relatorio
      if (relFornecedor !== "todos") {
        query = query.eq("fornecedor_id", relFornecedor)
      }
      if (relSituacao === "aberto") {
        query = query.eq("situacao", "ABERTO")
      } else if (relSituacao === "liquidado") {
        query = query.eq("situacao", "LIQUIDADO")
      }
      if (relVencDe) {
        query = query.gte("data_vencimento", relVencDe)
      }
      if (relVencAte) {
        query = query.lte("data_vencimento", relVencAte)
      }
      if (relPagDe) {
        query = query.gte("data_pagamento", relPagDe)
      }
      if (relPagAte) {
        query = query.lte("data_pagamento", relPagAte)
      }
      if (relLocalPagamento !== "todos") {
        query = query.eq("local_cobranca_id", relLocalPagamento)
      }

      // Ordenacao conforme selecao
      const orderMap: Record<string, string> = {
        vencimento: "data_vencimento",
        pagamento: "data_pagamento",
        fornecedor: "fornecedor_nome",
        tipo_despesa: "tipo_despesa",
        local_cobranca: "local_cobranca_nome",
      }
      const orderCol = orderMap[relOrdem] || "data_vencimento"
      const { data: dados } = await query.order(orderCol, { ascending: true })
      if (!dados || dados.length === 0) {
        alert("Nenhum registro encontrado com os filtros selecionados.")
        return
      }

      // Gerar HTML do relatorio - valor a pagar = valor_documento - descontos + juros + acrescimos
      const totalGeral = dados.reduce((acc, c) => {
        const valorDoc = c.valor_documento || 0
        const descontos = c.descontos || 0
        const juros = c.juros || 0
        const acrescimos = (c as any).acrescimos || 0
        return acc + (valorDoc - descontos + juros + acrescimos)
      }, 0)
      const totalPago = dados.reduce((acc, c) => acc + (c.valor_pago || 0), 0)

      const linhas = dados.map(c => `
        <tr>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.filiais?.codigo || ""} - ${(c.filiais?.nome || "").substring(0, 15)}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.documento || ""}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.numero_nf || ""}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.data_emissao ? new Date(c.data_emissao + "T12:00:00").toLocaleDateString("pt-BR") : ""}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.data_vencimento ? new Date(c.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR") : ""}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;text-align:right;color:red;">${(c.valor_documento || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;text-align:right;">${((c.valor_documento || 0) - (c.descontos || 0) + (c.juros || 0) + ((c as any).acrescimos || 0)).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.fornecedor_nome || ""}</td>
          <td style="border:1px solid #ccc;padding:4px 6px;font-size:11px;">${c.situacao || ""}</td>
        </tr>
      `).join("")

      const filialLabel = relFilial !== "todas" ? (filiais.find(f => f.id === relFilial)?.nome || relFilial) : "Todas"
      const situacaoLabel = relSituacao === "aberto" ? "Aberto" : relSituacao === "liquidado" ? "Liquidado" : "Todos"
      const ordemLabels: Record<string, string> = {
        vencimento: "Data de Vencimento",
        pagamento: "Data de Pagamento",
        fornecedor: "Fornecedor",
        tipo_despesa: "Tipo de Despesa",
        local_cobranca: "Local de Cobranca",
      }
      const ordemLabel = ordemLabels[relOrdem] || "Data de Vencimento"

      const html = `
        <html>
        <head>
          <title>Relatorio Contas a Pagar</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            table { border-collapse: collapse; width: 100%; }
            th { background: #1e3a5f; color: white; padding: 6px; font-size: 11px; border: 1px solid #ccc; }
            @media print { body { margin: 10px; } }
          </style>
        </head>
        <body>
          <h2 style="text-align:center;margin-bottom:4px;">Relatorio de Contas a Pagar</h2>
          <p style="text-align:center;font-size:12px;color:#666;margin-top:0;">
            Filial: ${filialLabel} | Situacao: ${situacaoLabel} | Ordem: ${ordemLabel} | 
            Vencimento: ${relVencDe ? new Date(relVencDe + "T12:00:00").toLocaleDateString("pt-BR") : "---"} a ${relVencAte ? new Date(relVencAte + "T12:00:00").toLocaleDateString("pt-BR") : "---"}
            ${relPagDe ? " | Pagamento: " + new Date(relPagDe + "T12:00:00").toLocaleDateString("pt-BR") + " a " + (relPagAte ? new Date(relPagAte + "T12:00:00").toLocaleDateString("pt-BR") : "---") : ""}
          </p>
          <table>
            <thead>
              <tr>
                <th>Filial</th><th>Documento</th><th>No. NF</th><th>Emissao</th><th>Vencimento</th>
                <th>Vlr Docto</th><th>Vlr a Pagar</th><th>Fornecedor</th><th>Situacao</th>
              </tr>
            </thead>
            <tbody>${linhas}</tbody>
            <tfoot>
              <tr>
                <td colspan="5" style="border:1px solid #ccc;padding:6px;font-weight:bold;text-align:right;">TOTAIS (${dados.length} titulos)</td>
                <td style="border:1px solid #ccc;padding:6px;font-weight:bold;text-align:right;color:red;">${totalGeral.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                <td style="border:1px solid #ccc;padding:6px;font-weight:bold;text-align:right;">${totalPago.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                <td colspan="2" style="border:1px solid #ccc;padding:6px;"></td>
              </tr>
            </tfoot>
          </table>
          <p style="text-align:right;font-size:10px;color:#999;margin-top:10px;">Emitido em: ${new Date().toLocaleString("pt-BR")}</p>
        </body>
        </html>
      `

      const janela = window.open("", "_blank")
      if (janela) {
        janela.document.write(html)
        janela.document.close()
        janela.print()
      }
      setDialogRelatorio(false)
    } catch (err) {
      console.error("[v0] Erro ao gerar relatorio:", err)
      alert("Erro ao gerar o relatorio.")
    }
  }

  // Excluir (arquivar)
  async function handleExcluir() {
    if (!selectedId) {
      alert("Selecione um título para excluir")
      return
    }
    
    if (!confirm("Deseja arquivar este título? Ele ficará inativo mas poderá ser acessado pelo botão Arquivo.")) {
      return
    }
    
    await supabase
      .from("contas_pagar")
      .update({ ativo: false })
      .eq("id", selectedId)
    
    aplicarFiltros()
  }

  // Abrir diálogo de baixa
  function handleAbrirBaixa() {
    if (!selectedId) {
      alert("Selecione um título para baixar")
      return
    }
    
    const conta = contas.find(c => c.id === selectedId)
    if (conta) {
      setValorBaixa(conta.valor_documento.toString())
      setDataBaixa(new Date().toISOString().split("T")[0])
      setLocalCobranca("")
      setDialogBaixa(true)
    }
  }

  // Realizar baixa
  async function handleBaixar() {
    if (!selectedId || !localCobranca || !dataBaixa || !valorBaixa) {
      alert("Preencha todos os campos")
      return
    }
    
    const conta = contas.find(c => c.id === selectedId)
    if (!conta) return
    
    // VERIFICAR DUPLICACAO: Se o titulo ja foi baixado/liquidado, nao permitir nova baixa
    if (conta.situacao === "LIQUIDADO") {
      alert("Este titulo ja foi liquidado. Nao e possivel realizar baixa duplicada.")
      return
    }
    
    // VERIFICAR DUPLICACAO: Verificar se ja existe movimento de baixa para este titulo na mesma data
    const { data: movExistente } = await supabase
      .from("movimentos_cobranca")
      .select("id")
      .eq("titulo_id", selectedId)
      .eq("categoria", "CONTAS_PAGAR")
      .eq("data", dataBaixa)
      .limit(1)
    
    if (movExistente && movExistente.length > 0) {
      alert("Ja existe um movimento de baixa para este titulo na data selecionada. Verifique o extrato.")
      return
    }
    
    // Verificar se o caixa/tesouraria esta fechado para esta data E filial
    // O fechamento e por filial + local_cobranca + data
    let queryFechamento = supabase
      .from("tesouraria_fechamentos")
      .select("id, status")
      .eq("local_cobranca_id", localCobranca)
      .eq("data_fechamento", dataBaixa)
      .eq("status", "fechado")
    
    // Se a conta tem filial, verificar fechamento da filial especifica
    if (conta.filial_id) {
      queryFechamento = queryFechamento.eq("filial_id", conta.filial_id)
    }
    
    const { data: fechamento } = await queryFechamento.maybeSingle()
    
    if (fechamento) {
      alert("Nao e possivel realizar a baixa nesta data. O movimento do Local de Cobranca ja foi fechado para " + new Date(dataBaixa + "T12:00:00").toLocaleDateString("pt-BR") + ". Selecione outra data ou solicite a reabertura ao administrador.")
      return
    }
    
    const valorPago = parseFloat(valorBaixa)
    
    // Atualizar título (desmarcar selecionado_pagamento ao baixar)
    await supabase
      .from("contas_pagar")
      .update({
        valor_pago: valorPago,
        data_pagamento: dataBaixa,
        situacao: valorPago >= conta.valor_documento ? "LIQUIDADO" : "PARCIAL",
        selecionado_pagamento: false
      })
      .eq("id", selectedId)
    
    // Registrar movimento de saida no local de cobranca (DEBITO)
    if (localCobranca && empresaId) {
      // Buscar saldo anterior do local de cobranca
      const { data: localData } = await supabase
        .from("locais_cobranca")
        .select("saldo_atual")
        .eq("id", localCobranca)
        .single()
      
      const saldoAnterior = localData?.saldo_atual || 0
      const saldoPosterior = saldoAnterior - valorPago

      const filialIdBaixa = conta.filial_id || null
      
      // Buscar saldo por filial se disponivel
      let saldoAnteriorFilial = saldoAnterior
      if (filialIdBaixa) {
        const { data: saldoFilialData } = await supabase
          .from("saldos_local_cobranca")
          .select("saldo_atual")
          .eq("local_cobranca_id", localCobranca)
          .eq("filial_id", filialIdBaixa)
          .maybeSingle()
        if (saldoFilialData) {
          saldoAnteriorFilial = Number(saldoFilialData.saldo_atual) || 0
        }
      }
      const saldoPosteriorFilial = saldoAnteriorFilial - valorPago

      const { error: erroMov } = await supabase.from("movimentos_cobranca").insert({
        empresa_id: empresaId,
        local_cobranca_id: localCobranca,
        filial_id: filialIdBaixa,
        tipo: "DEBITO",
        valor: valorPago,
        saldo_anterior: saldoAnteriorFilial,
        saldo_posterior: saldoPosteriorFilial,
        data_movimento: `${dataBaixa}T12:00:00`,
        descricao: `Pgto titulo ${conta.documento || conta.numero_nf || ""} - ${conta.fornecedor_nome || ""} (CP#${selectedId})`,
        origem: "CONTAS_PAGAR",
        documento_id: null,
        operador_id: null,
      })

      if (erroMov) {
        console.error("Erro ao gravar movimento baixa:", erroMov.message)
      }

      // Atualizar saldo por filial
      if (filialIdBaixa) {
        await supabase
          .from("saldos_local_cobranca")
          .update({ saldo_atual: saldoPosteriorFilial })
          .eq("local_cobranca_id", localCobranca)
          .eq("filial_id", filialIdBaixa)
      }
      // Atualizar saldo global (soma de todas as filiais)
      const { data: todosSaldos } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_atual")
        .eq("local_cobranca_id", localCobranca)
      const somaGlobal = (todosSaldos || []).reduce((acc: number, s: any) => acc + (s.saldo_atual || 0), 0)
      await supabase
        .from("locais_cobranca")
        .update({ saldo_atual: somaGlobal })
        .eq("id", localCobranca)
    }
    
    setDialogBaixa(false)
    alert("Baixa realizada com sucesso!")
    aplicarFiltros()
  }

  // Abrir diálogo de baixa por data
  function handleAbrirBaixaData() {
    setPeriodoDe("")
    setPeriodoAte("")
    setTitulosBaixa([])
    setSelecionadosBaixa([])
    setDialogBaixaData(true)
  }

  // Buscar títulos para baixa por data
  async function buscarTitulosBaixaData() {
    if (!periodoDe || !periodoAte) {
      alert("Informe o período")
      return
    }
    
  const { data } = await supabase
  .from("contas_pagar")
  .select("*, filiais(nome, codigo), locais_cobranca(nome)")
  .eq("situacao", "ABERTO")
  .gte("data_vencimento", periodoDe)
  .lte("data_vencimento", periodoAte)
      .order("data_vencimento")
    
    setTitulosBaixa(data || [])
    setSelecionadosBaixa([])
  }

  // Baixar selecionados
  async function handleBaixarSelecionados() {
    if (selecionadosBaixa.length === 0) {
      alert("Selecione pelo menos um título")
      return
    }
    if (!localCobranca) {
      alert("Selecione o local da baixa")
      return
    }
    
    let titulosIgnorados = 0
    for (const id of selecionadosBaixa) {
      const titulo = titulosBaixa.find(t => t.id === id)
      if (titulo) {
        // VERIFICAR DUPLICACAO: Pular titulos ja liquidados
        if (titulo.situacao === "LIQUIDADO") {
          titulosIgnorados++
          continue
        }
        
        // VERIFICAR DUPLICACAO: Verificar se ja existe movimento para este titulo na data
        const { data: movExiste } = await supabase
          .from("movimentos_cobranca")
          .select("id")
          .eq("titulo_id", id)
          .eq("categoria", "CONTAS_PAGAR")
          .eq("data", dataBaixa)
          .limit(1)
        
        if (movExiste && movExiste.length > 0) {
          titulosIgnorados++
          continue
        }
        
        await supabase
          .from("contas_pagar")
          .update({
            valor_pago: titulo.valor_documento,
            data_pagamento: dataBaixa,
            situacao: "LIQUIDADO",
            local_cobranca_id: localCobranca || null,
            selecionado_pagamento: false,
          })
          .eq("id", id)

        // Registrar saida no local de cobranca (DEBITO)
        if (localCobranca && empresaId) {
          const filialIdTit = titulo.filial_id || null
          
          // Buscar saldo por filial
          let saldoAnt = 0
          if (filialIdTit) {
            const { data: sf } = await supabase
              .from("saldos_local_cobranca")
              .select("saldo_atual")
              .eq("local_cobranca_id", localCobranca)
              .eq("filial_id", filialIdTit)
              .maybeSingle()
            saldoAnt = Number(sf?.saldo_atual) || 0
          } else {
            const { data: ld } = await supabase
              .from("locais_cobranca")
              .select("saldo_atual")
              .eq("id", localCobranca)
              .single()
            saldoAnt = Number(ld?.saldo_atual) || 0
          }
          const saldoPost = saldoAnt - titulo.valor_documento

          await supabase.from("movimentos_cobranca").insert({
            empresa_id: empresaId,
            local_cobranca_id: localCobranca,
            filial_id: filialIdTit,
            tipo: "DEBITO",
            valor: titulo.valor_documento,
            saldo_anterior: saldoAnt,
            saldo_posterior: saldoPost,
            data_movimento: `${dataBaixa}T12:00:00`,
            descricao: `Pgto titulo ${titulo.documento || titulo.numero_nf || ""} - ${titulo.fornecedor_nome || ""} (CP#${id})`,
            origem: "CONTAS_PAGAR",
            documento_id: null,
            operador_id: null,
          })

          // Atualizar saldo por filial
          if (filialIdTit) {
            await supabase
              .from("saldos_local_cobranca")
              .update({ saldo_atual: saldoPost })
              .eq("local_cobranca_id", localCobranca)
              .eq("filial_id", filialIdTit)
          }
          // Atualizar saldo global
          const { data: ts } = await supabase
            .from("saldos_local_cobranca")
            .select("saldo_atual")
            .eq("local_cobranca_id", localCobranca)
          const sg = (ts || []).reduce((a: number, s: any) => a + (s.saldo_atual || 0), 0)
          await supabase
            .from("locais_cobranca")
            .update({ saldo_atual: sg })
            .eq("id", localCobranca)
        }
      }
    }
    
    setDialogBaixaData(false)
    const baixados = selecionadosBaixa.length - titulosIgnorados
    if (titulosIgnorados > 0) {
      alert(`${baixados} titulo(s) baixado(s) com sucesso!\n\n${titulosIgnorados} titulo(s) ignorado(s) (ja liquidados ou com movimento existente).`)
    } else {
      alert(`${baixados} titulo(s) baixado(s) com sucesso!`)
    }
    aplicarFiltros()
  }

  // Estornar titulo - reabrir ou alterar data de pagamento
  async function handleEstorno() {
    if (!selectedId) {
      alert("Selecione um titulo para estornar")
      return
    }
    
    const conta = contas.find(c => c.id === selectedId)
    if (!conta) return
    
    if (conta.situacao !== "LIQUIDADO" && !conta.data_pagamento) {
      alert("Este titulo ainda nao foi liquidado, nao ha necessidade de estorno")
      return
    }
    
    if (estornoOpcao === "reabrir") {
      // Reabrir o titulo - limpar pagamento
      const { error } = await supabase
        .from("contas_pagar")
        .update({
          valor_pago: 0,
          data_pagamento: null,
          situacao: "ABERTO",
        })
        .eq("id", selectedId)
      
      if (error) {
        alert("Erro ao estornar: " + error.message)
        return
      }
      
      alert("Titulo reaberto com sucesso!")
    } else {
      // Alterar data de pagamento
      if (!estornoNovaData) {
        alert("Informe a nova data de pagamento")
        return
      }
      
      const { error } = await supabase
        .from("contas_pagar")
        .update({
          data_pagamento: estornoNovaData,
        })
        .eq("id", selectedId)
      
      if (error) {
        alert("Erro ao alterar data: " + error.message)
        return
      }
      
      alert("Data de pagamento alterada com sucesso!")
    }
    
  setDialogEstorno(false)
  aplicarFiltros()
  }
  
  // Copiar titulo
  async function handleCopiar() {
    if (!selectedId) {
      alert("Selecione um titulo para copiar")
      return
    }
    
    const conta = contas.find(c => c.id === selectedId)
    if (!conta) return
    
    if (!copiarValor || !copiarVencimento) {
      alert("Preencha o valor e a data de vencimento")
      return
    }
    
    const valorNum = parseFloat(copiarValor.replace(",", "."))
    if (isNaN(valorNum) || valorNum <= 0) {
      alert("Informe um valor valido")
      return
    }
    
    try {
      // Criar copia do titulo com novo valor e vencimento
      const { error } = await supabase
        .from("contas_pagar")
        .insert({
          filial_id: conta.filial_id,
          documento: conta.documento + " (COPIA)",
          numero_nf: conta.numero_nf,
          fornecedor_id: conta.fornecedor_id,
          fornecedor_nome: conta.fornecedor_nome,
          data_emissao: new Date().toISOString().split("T")[0],
          data_vencimento: copiarVencimento,
          valor_documento: valorNum,
          valor_pago: 0,
          descontos: 0,
          juros: 0,
          acrescimos: 0,
          situacao: "ABERTO",
          ativo: true,
          local_cobranca_id: conta.local_cobranca_id || null,
          forma_pagamento_id: conta.forma_pagamento_id || null,
          tipo_despesa_id: conta.tipo_despesa_id || null,
        })
      
      if (error) {
        alert("Erro ao copiar titulo: " + error.message)
        return
      }
      
      alert("Titulo copiado com sucesso!")
      setDialogCopiar(false)
      setCopiarValor("")
      setCopiarVencimento("")
      aplicarFiltros()
    } catch (err) {
      alert("Erro ao copiar titulo")
    }
  }
  
  // Total a pagar = valor_documento - descontos + juros + acrescimos
const total = contas.reduce((sum, conta) => {
  const valorDoc = Number(conta.valor_documento) || 0
  const descontos = Number(conta.descontos) || 0
  const juros = Number(conta.juros) || 0
  const acrescimos = Number((conta as any).acrescimos) || 0
  return sum + (valorDoc - descontos + juros + acrescimos)
}, 0)
  const selectedConta = contas.find(c => c.id === selectedId)

  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      {/* Cabeçalho compacto */}
      <header className="flex-shrink-0 px-4 py-2 bg-background border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard?module=8&level=submenus" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Link>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-red-600" />
              Contas a Pagar
            </h1>
          </div>
        </div>
      </header>

      {/* Área principal */}
      <div className="flex-1 flex flex-col mx-3 my-2 rounded-lg border bg-card overflow-hidden min-h-0">
        {/* Filtros compactos em 2 linhas */}
        <div className="flex-shrink-0 px-3 py-2 border-b bg-muted/50">
          <div className="flex flex-col gap-2 text-xs">
            {/* Linha 1 */}
            <div className="grid grid-cols-5 gap-2">
              <div>
                <label className="font-medium mb-0.5 block">Filial</label>
                <select 
                  value={filtroFilial}
                  onChange={(e) => setFiltroFilial(e.target.value)}
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                >
                  <option value="todas">Todas</option>
                  {filiais.map((f) => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Situação</label>
                <select 
                  value={filtroSituacao}
                  onChange={(e) => setFiltroSituacao(e.target.value)}
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                >
                  <option value="ABERTO">Títulos em Aberto</option>
                  <option value="LIQUIDADO">Títulos Liquidados</option>
                  <option value="TODOS">Todos</option>
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Ordem</label>
                <select 
                  value={filtroOrdem}
                  onChange={(e) => setFiltroOrdem(e.target.value)}
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                >
                  <option value="vencimento">Vencimento</option>
                  <option value="documento">Documento</option>
                  <option value="fornecedor">Fornecedor</option>
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Fornecedor</label>
                <select 
                  value={filtroFornecedor}
                  onChange={(e) => setFiltroFornecedor(e.target.value)}
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                >
                  <option value="">Todos</option>
                  {fornecedores.map((f) => (
                    <option key={f.id} value={f.id}>{f.razao_social}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Localizar</label>
                <input 
                  type="text" 
                  value={filtroLocalizar}
                  onChange={(e) => setFiltroLocalizar(e.target.value)}
                  placeholder="Buscar..." 
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs" 
                />
              </div>
            </div>
            {/* Linha 2 - Filtros adicionais e Datas */}
            <div className="flex items-end gap-2">
              <div>
                <label className="font-medium mb-0.5 block">Local Pagamento</label>
                <select 
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                  value={filtroLocalPagamento}
                  onChange={(e) => setFiltroLocalPagamento(e.target.value)}
                >
                  <option value="">Todos</option>
                  {locaisCobranca.map((l) => (
                    <option key={l.id} value={l.id}>{l.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Forma Pagamento</label>
                <select 
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                  value={filtroFormaPagamento}
                  onChange={(e) => setFiltroFormaPagamento(e.target.value)}
                >
                  <option value="">Todas</option>
                  {formasPagamento.map((f) => (
                    <option key={f.id} value={f.id}>{f.descricao}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Tipo Despesa</label>
                <select 
                  className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs"
                  value={filtroTipoDespesa}
                  onChange={(e) => setFiltroTipoDespesa(e.target.value)}
                >
                  <option value="">Todos</option>
                  {tiposDespesa.map((d) => (
                    <option key={d.id} value={d.id}>{d.descricao}</option>
                  ))}
                </select>
              </div>
              <div className="ml-auto" />
              <div>
                <label className="font-medium mb-0.5 block">Vencimento De</label>
                <input 
                  type="date" 
                  value={filtroVencDe}
                  onChange={(e) => setFiltroVencDe(e.target.value)}
                  className="w-[130px] rounded border-2 border-gray-400 bg-background px-1 py-1 text-xs" 
                />
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Até</label>
                <input 
                  type="date" 
                  value={filtroVencAte}
                  onChange={(e) => setFiltroVencAte(e.target.value)}
                  className="w-[130px] rounded border-2 border-gray-400 bg-background px-1 py-1 text-xs" 
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Checkbox 
                  id="showInativos"
                  checked={showArquivados}
                  onCheckedChange={(checked) => setShowArquivados(checked === true)}
                />
                <label htmlFor="showInativos" className="text-xs cursor-pointer select-none text-muted-foreground">
                  Mostrar Inativos
                </label>
              </div>
              <div className="flex flex-col gap-1">
                <button 
                  onClick={() => {
                    setFiltroFilial("todas")
                    setFiltroSituacao("ABERTO")
                    setFiltroOrdem("vencimento")
                    setFiltroFornecedor("")
                    setFiltroLocalizar("")
                    setFiltroVencDe("")
                    setFiltroVencAte("")
                    setFiltroLocalPagamento("")
                    setFiltroFormaPagamento("")
                    setFiltroTipoDespesa("")
                    setShowArquivados(false)
                    setFiltroSomenteSelecPag(false)
                    // Limpar sessionStorage
                    if (typeof window !== "undefined") {
                      sessionStorage.removeItem("cp_filtroFilial")
                      sessionStorage.removeItem("cp_filtroSituacao")
                      sessionStorage.removeItem("cp_filtroOrdem")
                      sessionStorage.removeItem("cp_filtroFornecedor")
                      sessionStorage.removeItem("cp_filtroLocalizar")
                      sessionStorage.removeItem("cp_filtroVencDe")
                      sessionStorage.removeItem("cp_filtroVencAte")
                      sessionStorage.removeItem("cp_filtroLocalPagamento")
                      sessionStorage.removeItem("cp_filtroFormaPagamento")
                      sessionStorage.removeItem("cp_filtroTipoDespesa")
                      sessionStorage.removeItem("cp_filtroSomenteSelecPag")
                    }
                  }}
                  className="px-3 py-1 rounded border border-slate-300 text-slate-600 text-xs font-medium hover:bg-slate-100"
                >
                  Limpar
                </button>
                <button 
                  onClick={aplicarFiltros}
                  className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  Filtrar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Tabela */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* Cabeçalho da tabela */}
          <div className="flex-shrink-0 border-b bg-muted/50">
            <table className="w-full table-fixed">
              <thead>
                <tr>
                  <th className="px-2 py-1.5 text-center text-xs font-medium w-[40px]">
  <div className="flex flex-col items-center gap-0.5">
    <span>Pag</span>
    <Checkbox
      checked={filtroSomenteSelecPag}
      onCheckedChange={(checked) => setFiltroSomenteSelecPag(checked === true)}
      className="h-3 w-3"
      title="Filtrar apenas selecionados para pagamento"
    />
  </div>
</th>
                  <th className="px-1 py-1.5 text-center text-xs font-medium w-[30px]" title="Código de Barras/PIX">Pix</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[95px]">Filial</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[90px]">Documento</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[60px]">No. NF</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[80px]">Emissão</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[80px]">Vencimento</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[80px]">Pagamento</th>
                  <th className="px-2 py-1.5 text-right text-xs font-medium w-[85px]">Vlr Docto</th>
                  <th className="px-2 py-1.5 text-right text-xs font-medium w-[70px]">Descontos</th>
                  <th className="px-2 py-1.5 text-right text-xs font-medium w-[60px]">Juros</th>
                  <th className="px-2 py-1.5 text-right text-xs font-medium w-[85px]">Vlr Pago</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium w-[180px]">Fornecedor</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium">Local Pagamento</th>
                  <th className="px-2 py-1.5 text-left text-xs font-medium">Tipo Despesa</th>
                </tr>
              </thead>
            </table>
          </div>
          
          {/* Corpo da tabela com scroll */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden">
            <table className="w-full table-fixed">
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={15} className="px-2 py-4 text-center text-muted-foreground text-xs">
                      Carregando...
                    </td>
                  </tr>
                ) : contas.length === 0 ? (
                  <tr>
                    <td colSpan={15} className="px-2 py-4 text-center text-muted-foreground text-xs">
                      Nenhum título encontrado
                    </td>
                  </tr>
) : (
(filtroSomenteSelecPag ? contas.filter(c => c.selecionado_pagamento) : contas).map((conta, index) => {
  const corVencimento = getVencimentoColor(conta.data_vencimento)
  const isSelected = selectedId === conta.id
  return (
                      <tr 
                        key={conta.id} 
                        onClick={() => {
                          setSelectedId(conta.id)
                          setSelectedIndex(index)
                        }}
                        onDoubleClick={() => router.push(`/financeiro/contas-pagar/${conta.id}/editar`)}
                        className={`border-b cursor-pointer transition-colors ${corVencimento} ${isSelected ? "bg-blue-100 dark:bg-blue-900" : "hover:bg-muted/50"}`}
                      >
                        <td className="px-2 py-1 text-xs text-center w-[40px]" onClick={(e) => e.stopPropagation()}>
                          <Checkbox 
                            checked={conta.selecionado_pagamento === true}
                            onCheckedChange={async (checked) => {
                              await supabase
                                .from("contas_pagar")
                                .update({ selecionado_pagamento: checked === true })
                                .eq("id", conta.id)
                              setContas(contas.map(c => c.id === conta.id ? { ...c, selecionado_pagamento: checked === true } : c))
                            }}
                            className="border-2 border-green-600 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
                          />
                        </td>
                        <td className="px-1 py-1 text-xs text-center w-[30px]">
                          {conta.codigo_barras_pix && conta.codigo_barras_pix.trim() !== "" ? (
                            <Check className="h-4 w-4 text-green-600 mx-auto" />
                          ) : null}
                        </td>
                        <td className="px-2 py-1 text-xs font-medium w-[95px] truncate">
                          {conta.filiais ? `${conta.filiais.codigo} - ${conta.filiais.nome}` : "-"}
                        </td>
                        <td className="px-2 py-1 text-xs w-[90px] truncate">{conta.documento}</td>
                        <td className="px-2 py-1 text-xs w-[60px]">{conta.numero_nf}</td>
                        <td className="px-2 py-1 text-xs w-[80px]">{conta.data_emissao ? new Date(conta.data_emissao + "T12:00:00").toLocaleDateString("pt-BR") : ""}</td>
                        <td className="px-2 py-1 text-xs font-medium w-[80px]">{conta.data_vencimento ? new Date(conta.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR") : ""}</td>
                        <td className="px-2 py-1 text-xs w-[80px]">
                          {conta.data_pagamento ? new Date(conta.data_pagamento + "T12:00:00").toLocaleDateString("pt-BR") : "-"}
                        </td>
                        <td className="px-2 py-1 text-xs text-right font-medium w-[85px]">
                          {Number(conta.valor_documento).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-1 text-xs text-right text-blue-600 w-[70px]">
                          {Number(conta.descontos || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-1 text-xs text-right text-orange-600 w-[60px]">
                          {Number(conta.juros || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-1 text-xs text-right font-medium w-[85px]">
                          {conta.data_pagamento && conta.valor_pago > 0
                            ? Number(conta.valor_pago).toLocaleString("pt-BR", { minimumFractionDigits: 2 })
                            : ((Number(conta.valor_documento) || 0) - (Number(conta.descontos) || 0) + (Number(conta.juros) || 0) + (Number(conta.acrescimos) || 0)).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-2 py-1 text-xs truncate w-[180px]">{conta.fornecedor_nome}</td>
                        <td className="px-2 py-1 text-xs truncate">{conta.locais_cobranca?.nome || "-"}</td>
                        <td className="px-2 py-1 text-xs truncate">{conta.tipo_despesa_id ? despesasMap[conta.tipo_despesa_id] || "-" : "-"}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

  {/* Rodapé fixo */}
  <div className="flex-shrink-0 px-3 py-2 border-t bg-muted/30 flex items-center justify-between">
  <span className="text-xs text-muted-foreground">
  {filtroSomenteSelecPag ? contas.filter(c => c.selecionado_pagamento).length : contas.length} título(s){showArquivados ? " (inativos)" : ""}{filtroSomenteSelecPag ? " (filtro: selecionados)" : ""}
  </span>
  <div className="flex items-center gap-4">
  {/* Totais selecionados para painel mobile */}
  {(() => {
    const selecionados = contas.filter(c => c.selecionado_pagamento)
    const qtdSelecionados = selecionados.length
    const totalSelecionados = selecionados.reduce((sum, c) => sum + ((Number(c.valor_documento) || 0) - (Number(c.descontos) || 0) + (Number(c.juros) || 0) + (Number(c.acrescimos) || 0)), 0)
    if (qtdSelecionados > 0) {
      return (
        <div className="flex items-center gap-2 px-2 py-1 bg-green-100 rounded text-green-800">
          <span className="text-xs font-medium">{qtdSelecionados} selecionado(s):</span>
          <span className="text-xs font-bold">{totalSelecionados.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
        </div>
      )
    }
    return null
  })()}
  <div className="flex items-center gap-2">
  <span className="text-xs text-muted-foreground">Total:</span>
  <span className="text-sm font-bold">
  {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </span>
          </div>
          </div>
        </div>

        {/* Botões de ação */}
        <div className="flex-shrink-0 px-3 py-2 border-t bg-background flex gap-1.5">
          <Link href="/financeiro/contas-pagar/novo" className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700">
            Incluir
          </Link>
          <Link 
            href={selectedId ? `/financeiro/contas-pagar/${selectedId}/editar?returnUrl=${encodeURIComponent(`/financeiro/contas-pagar?filial=${filtroFilial}&situacao=${filtroSituacao}&ordem=${filtroOrdem}&fornecedor=${filtroFornecedor}&vencDe=${filtroVencDe}&vencAte=${filtroVencAte}`)}` : "#"}
            onClick={(e) => { if (!selectedId) { e.preventDefault(); alert("Selecione um título para editar") }}}
            className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            Editar
          </Link>
          <button onClick={handleExcluir} className="rounded bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700">
            Excluir
          </button>
          <button onClick={handleAbrirBaixa} className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700">
            Baixar
          </button>
          <button onClick={handleAbrirBaixaData} className="rounded bg-purple-600 px-3 py-1 text-xs font-medium text-white hover:bg-purple-700">
            Baixar Data
          </button>
        <button onClick={() => setDialogRelatorio(true)} className="rounded bg-orange-600 px-3 py-1 text-xs font-medium text-white hover:bg-orange-700">
          <FileText className="h-3 w-3 inline mr-1" />
          Relatório
        </button>
        <button 
          onClick={() => {
            if (!selectedId) { alert("Selecione um título para dividir"); return }
            const conta = contas.find(c => c.id === selectedId)
            if (conta?.situacao === "LIQUIDADO") { alert("Não é possível dividir título já liquidado"); return }
            setParcialValor("")
            setParcialDataVenc(conta?.data_vencimento?.split("T")[0] || new Date().toISOString().split("T")[0])
            setDialogParcial(true)
          }} 
          className="rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
        >
          Parcial
        </button>
        <button onClick={() => setDialogFluxo(true)} className="rounded bg-teal-600 px-3 py-1 text-xs font-medium text-white hover:bg-teal-700">
          <TrendingUp className="h-3 w-3 inline mr-1" />
          Fluxo de Caixa
        </button>
        <button 
          onClick={() => setDialogCalculadora(true)}
          className="rounded bg-slate-600 px-3 py-1 text-xs font-medium text-white hover:bg-slate-700"
          title="Abrir Calculadora"
        >
          <Calculator className="h-3 w-3 inline mr-1" />
          Calculadora
        </button>
        <button 
          onClick={() => {
            if (!selectedId) { alert("Selecione um titulo para estornar"); return }
            const conta = contas.find(c => c.id === selectedId)
            if (conta?.situacao !== "LIQUIDADO" && !conta?.data_pagamento) { alert("Este titulo ainda nao foi liquidado"); return }
            setEstornoOpcao("reabrir")
            setEstornoNovaData(conta?.data_pagamento || "")
            setDialogEstorno(true)
          }}
          className="rounded bg-rose-600 px-3 py-1 text-xs font-medium text-white hover:bg-rose-700"
        >
          Estorno
        </button>
        <button 
          onClick={() => {
            if (!selectedId) { alert("Selecione um titulo para copiar"); return }
            const conta = contas.find(c => c.id === selectedId)
            setCopiarValor(conta?.valor_documento?.toString() || "")
            setCopiarVencimento("")
            setDialogCopiar(true)
          }}
          className="rounded bg-violet-600 px-3 py-1 text-xs font-medium text-white hover:bg-violet-700"
        >
          Copiar
        </button>
        
        </div>
      </div>

      {/* Diálogo de Baixa */}
      <Dialog open={dialogBaixa} onOpenChange={setDialogBaixa}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Baixar Título</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Título Selecionado</Label>
              <p className="text-sm text-muted-foreground">
                {selectedConta?.documento} - {selectedConta?.fornecedor_nome}
              </p>
              <p className="text-sm font-medium">
                Valor: {selectedConta?.valor_documento.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </p>
            </div>
            <div>
              <Label>Local de Cobrança</Label>
              <Select value={localCobranca} onValueChange={setLocalCobranca}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {locaisCobranca.map((l) => (
                    <SelectItem key={l.id} value={l.id.toString()}>{l.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Data do Pagamento</Label>
              <Input type="date" value={dataBaixa} onChange={(e) => setDataBaixa(e.target.value)} />
            </div>
            <div>
              <Label>Valor Pago</Label>
              <Input 
                type="number" 
                step="0.01" 
                value={valorBaixa} 
                onChange={(e) => setValorBaixa(e.target.value)} 
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogBaixa(false)}>Cancelar</Button>
            <Button onClick={handleBaixar}>Confirmar Baixa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo de Baixa por Data */}
      <Dialog open={dialogBaixaData} onOpenChange={setDialogBaixaData}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Baixar Títulos por Data</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-4">
              <div>
                <Label>Período De</Label>
                <Input type="date" value={periodoDe} onChange={(e) => setPeriodoDe(e.target.value)} />
              </div>
              <div>
                <Label>Período Até</Label>
                <Input type="date" value={periodoAte} onChange={(e) => setPeriodoAte(e.target.value)} />
              </div>
              <div>
                <Label>Local da Baixa</Label>
                <Select value={localCobranca} onValueChange={setLocalCobranca}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.map((l) => (
                      <SelectItem key={l.id} value={l.id.toString()}>{l.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button onClick={buscarTitulosBaixaData} className="w-full">Buscar</Button>
              </div>
            </div>
            
            {titulosBaixa.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted">
                    <tr>
                      <th className="p-2 w-8">
                        <Checkbox 
                          checked={selecionadosBaixa.length === titulosBaixa.length}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelecionadosBaixa(titulosBaixa.map(t => t.id))
                            } else {
                              setSelecionadosBaixa([])
                            }
                          }}
                        />
                      </th>
                      <th className="p-2 text-left">Documento</th>
                      <th className="p-2 text-left">Vencimento</th>
                      <th className="p-2 text-right">Valor</th>
                      <th className="p-2 text-left">Fornecedor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {titulosBaixa.map((titulo) => (
                      <tr key={titulo.id} className="border-t">
                        <td className="p-2">
                          <Checkbox 
                            checked={selecionadosBaixa.includes(titulo.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelecionadosBaixa([...selecionadosBaixa, titulo.id])
                              } else {
                                setSelecionadosBaixa(selecionadosBaixa.filter(id => id !== titulo.id))
                              }
                            }}
                          />
                        </td>
                        <td className="p-2">{titulo.documento}</td>
                        <td className="p-2">{new Date(titulo.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR")}</td>
                        <td className="p-2 text-right">{titulo.valor_documento.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
                        <td className="p-2 truncate max-w-[200px]">{titulo.fornecedor_nome}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            
            {selecionadosBaixa.length > 0 && (
              <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                <span className="text-sm">{selecionadosBaixa.length} título(s) selecionado(s)</span>
                <span className="text-sm font-bold">
                  Total: {titulosBaixa
                    .filter(t => selecionadosBaixa.includes(t.id))
                    .reduce((sum, t) => sum + ((Number(t.valor_documento) || 0) - (Number(t.descontos) || 0) + (Number(t.juros) || 0) + (Number((t as any).acrescimos) || 0)), 0)
                    .toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogBaixaData(false)}>Cancelar</Button>
            <Button onClick={handleBaixarSelecionados} disabled={selecionadosBaixa.length === 0}>
              Baixar Selecionados
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialogo de Relatorio */}
      <Dialog open={dialogRelatorio} onOpenChange={setDialogRelatorio}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Relatorio de Contas a Pagar</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            {/* Linha 1: Filial e Fornecedor */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Filial</Label>
                <Select value={relFilial} onValueChange={setRelFilial}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas</SelectItem>
                    {filiais.map((f) => (
                      <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Fornecedor</Label>
                <Select value={relFornecedor} onValueChange={setRelFornecedor}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    {fornecedores.map((f) => (
                      <SelectItem key={f.id} value={f.id.toString()}>{f.razao_social}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Linha 2: Situacao e Local Pagamento */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Situacao</Label>
                <Select value={relSituacao} onValueChange={setRelSituacao}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="aberto">Aberto</SelectItem>
                    <SelectItem value="liquidado">Liquidado</SelectItem>
                    <SelectItem value="ambos">Ambos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Local de Pagamento</Label>
                <Select value={relLocalPagamento} onValueChange={setRelLocalPagamento}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    {locaisCobranca.map((l) => (
                      <SelectItem key={l.id} value={l.id.toString()}>{l.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Ordenacao */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Ordenar por</Label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "tipo_despesa", label: "Tipo Despesa" },
                  { value: "vencimento", label: "Dt. Vencimento" },
                  { value: "pagamento", label: "Dt. Pagamento" },
                  { value: "local_cobranca", label: "Local Cobranca" },
                  { value: "fornecedor", label: "Fornecedor" },
                ].map((opt) => (
                  <label key={opt.value} className={`flex items-center gap-1.5 text-xs cursor-pointer rounded-md border px-3 py-1.5 transition-colors ${relOrdem === opt.value ? "bg-blue-50 border-blue-500 text-blue-700 font-medium" : "border-input hover:bg-muted/50"}`}>
                    <input
                      type="radio"
                      name="relOrdem"
                      value={opt.value}
                      checked={relOrdem === opt.value}
                      onChange={(e) => setRelOrdem(e.target.value)}
                      className="accent-blue-600"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>

            {/* Periodos */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Vencimento De</Label>
                <Input type="date" value={relVencDe} onChange={(e) => setRelVencDe(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Vencimento Ate</Label>
                <Input type="date" value={relVencAte} onChange={(e) => setRelVencAte(e.target.value)} className="h-9" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Pagamento De</Label>
                <Input type="date" value={relPagDe} onChange={(e) => setRelPagDe(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Pagamento Ate</Label>
                <Input type="date" value={relPagAte} onChange={(e) => setRelPagAte(e.target.value)} className="h-9" />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogRelatorio(false)}>Cancelar</Button>
            <Button onClick={handleGerarRelatorio}>Gerar Relatorio</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Dialog Fluxo de Caixa - Parametros */}
      <Dialog open={dialogFluxo} onOpenChange={setDialogFluxo}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-teal-600" />
              Fluxo de Caixa
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Periodo De</Label>
                <Input type="date" value={fluxoPeriodoDe} onChange={(e) => setFluxoPeriodoDe(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Periodo Ate</Label>
                <Input type="date" value={fluxoPeriodoAte} onChange={(e) => setFluxoPeriodoAte(e.target.value)} className="h-9" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Saldo Inicial - Banco</Label>
                <Input type="number" step="0.01" placeholder="0,00" value={fluxoSaldoBanco} onChange={(e) => setFluxoSaldoBanco(e.target.value)} className="h-9" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Saldo Inicial - Tesouraria</Label>
                <Input type="number" step="0.01" placeholder="0,00" value={fluxoSaldoTesouraria} onChange={(e) => setFluxoSaldoTesouraria(e.target.value)} className="h-9" />
              </div>
            </div>
            <div className="flex items-center gap-2 p-3 border rounded-md bg-muted/30">
              <Checkbox
                id="fluxoDomingo"
                checked={fluxoFaturaDomingo}
                onCheckedChange={(v) => setFluxoFaturaDomingo(!!v)}
              />
              <Label htmlFor="fluxoDomingo" className="text-sm cursor-pointer">Faturamento aos Domingos?</Label>
            </div>
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogFluxo(false)}>Cancelar</Button>
            <Button onClick={handleGerarFluxo} className="bg-teal-600 hover:bg-teal-700">Gerar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resultado do Fluxo de Caixa */}
      <Dialog open={showFluxoResultado} onOpenChange={setShowFluxoResultado}>
        <DialogContent className="sm:max-w-[900px] max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-teal-600" />
              Fluxo de Caixa - {fluxoPeriodoDe && new Date(fluxoPeriodoDe + "T12:00:00").toLocaleDateString("pt-BR")} a {fluxoPeriodoAte && new Date(fluxoPeriodoAte + "T12:00:00").toLocaleDateString("pt-BR")}
            </DialogTitle>
            <p className="text-xs text-muted-foreground">
              Saldo Inicial: Banco R$ {(parseFloat(fluxoSaldoBanco) || 0).toLocaleString("pt-BR", {minimumFractionDigits: 2})} + Tesouraria R$ {(parseFloat(fluxoSaldoTesouraria) || 0).toLocaleString("pt-BR", {minimumFractionDigits: 2})} = R$ {((parseFloat(fluxoSaldoBanco) || 0) + (parseFloat(fluxoSaldoTesouraria) || 0)).toLocaleString("pt-BR", {minimumFractionDigits: 2})}
            </p>
          </DialogHeader>
          <div className="overflow-auto flex-1 border rounded-md">
            <table className="w-full text-xs">
              <thead className="bg-[#1e3a5f] text-white sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Data</th>
                  <th className="px-3 py-2 text-left font-medium">Dia</th>
                  <th className="px-3 py-2 text-right font-medium">Creditos (Recebimentos)</th>
                  <th className="px-3 py-2 text-right font-medium">Debitos (Pagamentos)</th>
                  <th className="px-3 py-2 text-right font-medium">Previsao Faturamento</th>
                  <th className="px-3 py-2 text-right font-medium">Saldo Previsto</th>
                </tr>
              </thead>
              <tbody>
                {fluxoGerado.map((dia, idx) => {
                  const diasSemana = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sab"]
                  const isDomingo = dia.diaSemana === 0
                  const saldoNeg = dia.saldoPrevisto < 0
                  return (
                    <tr
                      key={dia.data}
                      className={`border-b transition-colors ${isDomingo ? "bg-blue-50" : idx % 2 === 0 ? "bg-white" : "bg-gray-50"} hover:bg-yellow-50`}
                    >
                      <td className={`px-3 py-1.5 ${isDomingo ? "font-bold text-blue-700" : ""}`}>
                        {new Date(dia.data + "T12:00:00").toLocaleDateString("pt-BR")}
                      </td>
                      <td className={`px-3 py-1.5 ${isDomingo ? "font-bold text-blue-700" : ""}`}>
                        {diasSemana[dia.diaSemana]}
                      </td>
                      <td className="px-3 py-1.5 text-right text-green-700 font-medium">
                        {dia.creditos > 0 ? dia.creditos.toLocaleString("pt-BR", {minimumFractionDigits: 2}) : "-"}
                      </td>
                      <td className="px-3 py-1.5 text-right text-red-600 font-medium">
                        {dia.debitos > 0 ? dia.debitos.toLocaleString("pt-BR", {minimumFractionDigits: 2}) : "-"}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {isDomingo && !fluxoFaturaDomingo ? (
                          <span className="text-gray-400 italic">Dom</span>
                        ) : (
                          <input
                            id={`previsao-${idx}`}
                            type="number"
                            step="0.01"
                            value={dia.previsaoFaturamento || ""}
                            onChange={(e) => handleUpdatePrevisao(idx, parseFloat(e.target.value) || 0)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault()
                                // Encontrar proximo input editavel (pula domingos se nao fatura)
                                let next = idx + 1
                                while (next < fluxoGerado.length) {
                                  const proxDia = fluxoGerado[next]
                                  if (proxDia.diaSemana === 0 && !fluxoFaturaDomingo) {
                                    next++
                                    continue
                                  }
                                  break
                                }
                                if (next < fluxoGerado.length) {
                                  const el = document.getElementById(`previsao-${next}`)
                                  if (el) { el.focus(); (el as HTMLInputElement).select() }
                                } else {
                                  // Ultimo dia - focar no botao Imprimir
                                  const btn = document.getElementById("btn-imprimir-fluxo")
                                  if (btn) btn.focus()
                                }
                              }
                            }}
                            className="w-24 text-right border rounded px-2 py-0.5 text-xs focus:ring-1 focus:ring-teal-500 focus:border-teal-500"
                            placeholder="0,00"
                          />
                        )}
                      </td>
                      <td className={`px-3 py-1.5 text-right font-bold ${saldoNeg ? "text-red-600" : "text-green-700"}`}>
                        {dia.saldoPrevisto.toLocaleString("pt-BR", {minimumFractionDigits: 2})}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              {fluxoGerado.length > 0 && (
                <tfoot className="bg-gray-100 font-bold border-t-2 border-gray-300">
                  <tr>
                    <td className="px-3 py-2" colSpan={2}>TOTAIS</td>
                    <td className="px-3 py-2 text-right text-green-700">
                      {fluxoGerado.reduce((s, d) => s + d.creditos, 0).toLocaleString("pt-BR", {minimumFractionDigits: 2})}
                    </td>
                    <td className="px-3 py-2 text-right text-red-600">
                      {fluxoGerado.reduce((s, d) => s + d.debitos, 0).toLocaleString("pt-BR", {minimumFractionDigits: 2})}
                    </td>
                    <td className="px-3 py-2 text-right text-teal-700">
                      {fluxoGerado.reduce((s, d) => s + d.previsaoFaturamento, 0).toLocaleString("pt-BR", {minimumFractionDigits: 2})}
                    </td>
                    <td className={`px-3 py-2 text-right ${fluxoGerado[fluxoGerado.length - 1]?.saldoPrevisto < 0 ? "text-red-600" : "text-green-700"}`}>
                      {fluxoGerado[fluxoGerado.length - 1]?.saldoPrevisto.toLocaleString("pt-BR", {minimumFractionDigits: 2})}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowFluxoResultado(false)}>Fechar</Button>
            <Button id="btn-imprimir-fluxo" onClick={() => {
              const janela = window.open("", "_blank")
              if (!janela) return
              const html = `<html><head><title>Fluxo de Caixa</title><style>
                body{font-family:Arial;margin:20px}table{border-collapse:collapse;width:100%}
                th{background:#1e3a5f;color:white;padding:6px;font-size:11px;border:1px solid #ccc;text-align:right}
                th:first-child,th:nth-child(2){text-align:left}
                td{padding:4px 6px;font-size:10px;border:1px solid #ddd;text-align:right}
                td:first-child,td:nth-child(2){text-align:left}
                .neg{color:red}.pos{color:green}.dom{background:#e8f0fe;font-weight:bold}
                tfoot td{font-weight:bold;border-top:2px solid #333;background:#f0f0f0}
                @media print{body{margin:10px}}
              </style></head><body>
              <h2 style="text-align:center">Fluxo de Caixa</h2>
              <p style="text-align:center;font-size:11px;color:#666">
                Periodo: ${new Date(fluxoPeriodoDe+"T12:00:00").toLocaleDateString("pt-BR")} a ${new Date(fluxoPeriodoAte+"T12:00:00").toLocaleDateString("pt-BR")}
                | Saldo Inicial: R$ ${((parseFloat(fluxoSaldoBanco)||0)+(parseFloat(fluxoSaldoTesouraria)||0)).toLocaleString("pt-BR",{minimumFractionDigits:2})}
              </p>
              <table><thead><tr><th>Data</th><th>Dia</th><th>Creditos</th><th>Debitos</th><th>Prev. Faturamento</th><th>Saldo Previsto</th></tr></thead><tbody>
              ${fluxoGerado.map(d => {
                const diasSemana = ["Dom","Seg","Ter","Qua","Qui","Sex","Sab"]
                return `<tr class="${d.diaSemana===0?'dom':''}">
                  <td>${new Date(d.data+"T12:00:00").toLocaleDateString("pt-BR")}</td>
                  <td>${diasSemana[d.diaSemana]}</td>
                  <td class="pos">${d.creditos>0?d.creditos.toLocaleString("pt-BR",{minimumFractionDigits:2}):"-"}</td>
                  <td class="neg">${d.debitos>0?d.debitos.toLocaleString("pt-BR",{minimumFractionDigits:2}):"-"}</td>
                  <td>${d.previsaoFaturamento>0?d.previsaoFaturamento.toLocaleString("pt-BR",{minimumFractionDigits:2}):"-"}</td>
                  <td class="${d.saldoPrevisto<0?'neg':'pos'}">${d.saldoPrevisto.toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
                </tr>`
              }).join("")}
              </tbody><tfoot><tr><td colspan="2"><b>TOTAIS</b></td>
              <td class="pos">${fluxoGerado.reduce((s,d)=>s+d.creditos,0).toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
              <td class="neg">${fluxoGerado.reduce((s,d)=>s+d.debitos,0).toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
              <td>${fluxoGerado.reduce((s,d)=>s+d.previsaoFaturamento,0).toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
              <td class="${fluxoGerado[fluxoGerado.length-1]?.saldoPrevisto<0?'neg':'pos'}">${fluxoGerado[fluxoGerado.length-1]?.saldoPrevisto.toLocaleString("pt-BR",{minimumFractionDigits:2})}</td>
              </tr></tfoot></table></body></html>`
              janela.document.write(html)
              janela.document.close()
              janela.print()
            }} className="bg-teal-600 hover:bg-teal-700">Imprimir</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Diálogo de Pagamento Parcial */}
      <Dialog open={dialogParcial} onOpenChange={setDialogParcial}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-amber-600">Dividir Titulo - Pagamento Parcial</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Documento:</strong> {selectedConta?.documento}</p>
              <p><strong>Fornecedor:</strong> {selectedConta?.fornecedor_nome}</p>
              <p><strong>Valor Total:</strong> {(selectedConta?.valor_documento || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL"})}</p>
            </div>
            
            <div>
              <Label>Valor que sera pago agora</Label>
              <Input 
                type="number" 
                step="0.01" 
                placeholder="0,00"
                value={parcialValor} 
                onChange={(e) => setParcialValor(e.target.value)} 
              />
              {parcialValor && parseFloat(parcialValor) > 0 && parseFloat(parcialValor) < (selectedConta?.valor_documento || 0) && (
                <p className="text-xs text-muted-foreground mt-1">
                  Valor restante: {((selectedConta?.valor_documento || 0) - parseFloat(parcialValor)).toLocaleString("pt-BR", {style: "currency", currency: "BRL"})}
                </p>
              )}
            </div>
            
            <div>
              <Label>Data de vencimento do restante</Label>
              <Input 
                type="date" 
                value={parcialDataVenc} 
                onChange={(e) => setParcialDataVenc(e.target.value)} 
              />
            </div>
            
            <div className="p-3 bg-amber-50 rounded-lg text-sm text-amber-800">
              <strong>O que acontecera:</strong>
              <ul className="list-disc list-inside mt-1 space-y-1">
                <li>O titulo atual tera seu valor alterado para o valor a pagar</li>
                <li>Sera criado um novo titulo com o valor restante</li>
                <li>O novo titulo tera o documento com sufixo "p01"</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogParcial(false)}>Cancelar</Button>
            <Button 
              className="bg-amber-600 hover:bg-amber-700"
              onClick={async () => {
                const valorPagar = parseFloat(parcialValor) || 0
                const valorTotal = selectedConta?.valor_documento || 0
                const valorRestante = valorTotal - valorPagar
                
                if (valorPagar <= 0) {
                  alert("Informe o valor a ser pago")
                  return
                }
                if (valorPagar >= valorTotal) {
                  alert("O valor a pagar deve ser menor que o valor total do titulo")
                  return
                }
                if (!parcialDataVenc) {
                  alert("Informe a data de vencimento do restante")
                  return
                }
                
                try {
                  // 1. Atualizar o titulo original com o valor a pagar
                  await supabase
                    .from("contas_pagar")
                    .update({ 
                      valor_documento: valorPagar,
                      valor_complemento: valorRestante 
                    })
                    .eq("id", selectedId)
                  
                  // 2. Criar novo titulo com o restante
                  const docOriginal = selectedConta?.documento || "DOC"
                  const novoDoc = `${docOriginal}p01`
                  
                  await supabase
                    .from("contas_pagar")
                    .insert({
                      empresa_id: selectedConta?.empresa_id,
                      filial_id: selectedConta?.filial_id,
                      fornecedor_id: selectedConta?.fornecedor_id,
                      fornecedor_nome: selectedConta?.fornecedor_nome,
                      documento: novoDoc,
                      numero_nf: selectedConta?.numero_nf,
                      data_emissao: selectedConta?.data_emissao,
                      data_vencimento: parcialDataVenc,
                      valor_documento: valorRestante,
                      local_pagamento_id: selectedConta?.local_pagamento_id,
                      forma_pagamento_id: selectedConta?.forma_pagamento_id,
                      tipo_despesa_id: selectedConta?.tipo_despesa_id,
                      observacao: `Pagamento parcial do titulo ${docOriginal}. Valor original: R$ ${valorTotal.toFixed(2)}. Pago: R$ ${valorPagar.toFixed(2)}`,
                      situacao: "ABERTO",
                      ativo: true,
                      titulo_origem_id: selectedConta?.id,
                    })
                  
                  alert(`Titulo dividido com sucesso!\n\nTitulo original: R$ ${valorPagar.toFixed(2)}\nNovo titulo (${novoDoc}): R$ ${valorRestante.toFixed(2)}`)
                  setDialogParcial(false)
                  aplicarFiltros()
                } catch (err) {
                  console.error("Erro ao dividir titulo:", err)
                  alert("Erro ao dividir titulo")
                }
              }}
            >
              Confirmar Divisao
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Calculadora */}
      <Dialog open={dialogCalculadora} onOpenChange={setDialogCalculadora}>
        <DialogContent className="sm:max-w-[280px] p-4">
          <DialogHeader className="pb-2">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Calculator className="h-4 w-4 text-slate-600" />
              Calculadora
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <div className="bg-slate-100 rounded-lg p-3 text-right">
              <div className="text-2xl font-mono font-bold text-slate-800 overflow-hidden">
                {calcDisplay}
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1">
              <button onClick={calcClear} className="col-span-2 bg-red-100 hover:bg-red-200 text-red-700 font-semibold py-2 rounded text-sm">C</button>
              <button onClick={calcPercent} className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold py-2 rounded text-sm">%</button>
              <button onClick={() => calcPerformOperation("/")} className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 rounded text-sm">/</button>
              
              <button onClick={() => calcInputDigit("7")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">7</button>
              <button onClick={() => calcInputDigit("8")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">8</button>
              <button onClick={() => calcInputDigit("9")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">9</button>
              <button onClick={() => calcPerformOperation("*")} className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 rounded text-sm">x</button>
              
              <button onClick={() => calcInputDigit("4")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">4</button>
              <button onClick={() => calcInputDigit("5")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">5</button>
              <button onClick={() => calcInputDigit("6")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">6</button>
              <button onClick={() => calcPerformOperation("-")} className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 rounded text-sm">-</button>
              
              <button onClick={() => calcInputDigit("1")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">1</button>
              <button onClick={() => calcInputDigit("2")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">2</button>
              <button onClick={() => calcInputDigit("3")} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">3</button>
              <button onClick={() => calcPerformOperation("+")} className="bg-blue-500 hover:bg-blue-600 text-white font-semibold py-2 rounded text-sm">+</button>
              
              <button onClick={() => calcInputDigit("0")} className="col-span-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">0</button>
              <button onClick={calcInputDecimal} className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold py-2 rounded text-sm">,</button>
              <button onClick={calcEquals} className="bg-green-500 hover:bg-green-600 text-white font-semibold py-2 rounded text-sm">=</button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Estorno */}
      <Dialog open={dialogEstorno} onOpenChange={setDialogEstorno}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-rose-600">Estorno de Titulo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Titulo:</strong> {selectedConta?.documento}</p>
              <p><strong>Fornecedor:</strong> {selectedConta?.fornecedor_nome}</p>
              <p><strong>Valor:</strong> {selectedConta?.valor_documento.toLocaleString("pt-BR", {style: "currency", currency: "BRL"})}</p>
              <p><strong>Data Pagamento:</strong> {selectedConta?.data_pagamento ? new Date(selectedConta.data_pagamento + "T12:00:00").toLocaleDateString("pt-BR") : "-"}</p>
            </div>
            
            <div>
              <Label className="text-sm font-medium">O que deseja fazer?</Label>
              <div className="space-y-2 mt-2">
                <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted">
                  <input 
                    type="radio" 
                    name="estornoOpcao" 
                    checked={estornoOpcao === "reabrir"} 
                    onChange={() => setEstornoOpcao("reabrir")}
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="font-medium">Reabrir Titulo</p>
                    <p className="text-xs text-muted-foreground">Limpa o pagamento e volta o titulo para ABERTO</p>
                  </div>
                </label>
                <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted">
                  <input 
                    type="radio" 
                    name="estornoOpcao" 
                    checked={estornoOpcao === "alterarData"} 
                    onChange={() => setEstornoOpcao("alterarData")}
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="font-medium">Alterar Data de Pagamento</p>
                    <p className="text-xs text-muted-foreground">Mantem como liquidado mas altera a data</p>
                  </div>
                </label>
              </div>
            </div>
            
            {estornoOpcao === "alterarData" && (
              <div>
                <Label>Nova Data de Pagamento</Label>
                <Input 
                  type="date" 
                  value={estornoNovaData} 
                  onChange={(e) => setEstornoNovaData(e.target.value)} 
                />
              </div>
            )}
            
            <div className="p-3 bg-rose-50 rounded-lg text-sm text-rose-800">
              <strong>Atencao:</strong> Esta operacao {estornoOpcao === "reabrir" ? "vai reabrir o titulo para pagamento" : "vai alterar a data de pagamento registrada"}.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogEstorno(false)}>Cancelar</Button>
            <Button onClick={handleEstorno} className="bg-rose-600 hover:bg-rose-700">
              Confirmar Estorno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Copiar */}
      <Dialog open={dialogCopiar} onOpenChange={setDialogCopiar}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-violet-600">Copiar Titulo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Titulo Original:</strong> {selectedConta?.documento}</p>
              <p><strong>Fornecedor:</strong> {selectedConta?.fornecedor_nome}</p>
              <p><strong>Valor Original:</strong> {selectedConta?.valor_documento?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            </div>
            
            <div>
              <Label>Valor do Novo Titulo</Label>
              <Input 
                type="text"
                value={copiarValor} 
                onChange={(e) => setCopiarValor(e.target.value)} 
                placeholder="0,00"
              />
            </div>
            
            <div>
              <Label>Data de Vencimento</Label>
              <Input 
                type="date" 
                value={copiarVencimento} 
                onChange={(e) => setCopiarVencimento(e.target.value)} 
              />
            </div>
            
            <div className="p-3 bg-violet-50 rounded-lg text-sm text-violet-800">
              <strong>Informacao:</strong> Sera criada uma copia do titulo com os demais dados mantidos (fornecedor, tipo de despesa, local de pagamento, etc).
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogCopiar(false)}>Cancelar</Button>
            <Button onClick={handleCopiar} className="bg-violet-600 hover:bg-violet-700">
              Confirmar Copia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}
