"use client"

import type React from "react"
import { useCallback } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { getDataBrasil } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { useRouter } from "next/navigation"
import { AbrirCaixaDialog } from "./abrir-caixa-dialog"
import { AberturaCaixaUnificado } from "./abertura-caixa-unificado"
import { DescontoDialog } from "./desconto-dialog"
import { DescontoCupomDialog } from "./desconto-cupom-dialog"
import { ImportarPedidoDialog } from "./importar-pedido-dialog"
import { UtilitariosDialog } from "./utilitarios-dialog"
import { BuscaProdutoDialog, type Produto } from "@/components/shared/busca-produto-dialog"
import { LoginPDVDialog } from "./login-pdv-dialog"
import { useState, useEffect, useRef } from "react"
import { beepSucesso, beepErro, beepDuplo } from "@/hooks/use-beep"

import { FinalizarVendaDialog } from "./finalizar-venda-dialog"
import { CpfNotaDialog } from "./cpf-nota-dialog"
import { ComandasTouch } from "./comandas-touch"
import { RecebimentoConvenioDialog } from "./recebimento-convenio-dialog"
import { formatarComprovanteCancelamento } from "@/lib/print-queue"
import { imprimirCupomViaPasta } from "@/lib/filesystem-printer"

interface Operador {
  id: string
  nome: string
  codigo: string
  nivel_acesso: string
  perm_desconto: boolean
  perm_cancelamento_item: boolean
  perm_cancelamento_cupom: boolean
  limite_desconto_percentual?: number
  empresa_id: string
  filial_id?: string
  filial?: Filial
  /** Relação Supabase pode vir como objeto único ou lista */
  filiais?: Filial | Filial[]
}

interface Filial {
  id: string
  nome: string
  codigo: string
  cnpj?: string
  inscricao_estadual?: string
  logradouro?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  uf?: string
  cep?: string
  telefone?: string
}

interface Empresa {
  id?: string
  razao_social?: string
  nome_fantasia?: string
  cnpj?: string
  inscricao_estadual?: string
  endereco?: string
  bairro?: string
  cidade?: string
  uf?: string
  telefone?: string
  usar_nfce?: boolean
  logotipo?: string | null
}

interface Caixa {
  id: string
  numero: number
  status: string
  valor_abertura: number
  empresa_id?: string
  filial_id?: string
  data_abertura?: string
  divergencia_abertura?: boolean
}

interface FormaPagamento {
  id: string
  codigo: string
  descricao: string
  tipo: string
  permite_troco: boolean
}

interface ItemVenda {
  id: string
  produto_id: string
  codigo: string
  descricao_produto: string
  quantidade: number
  preco_unitario: number
  desconto: number
  preco_final: number
  preco_total?: number
  total?: number
  venda_id?: string | null
  codigo_produto?: string
  cfop?: string
  cst_icms?: string
  aliquota_icms?: number
  cst_pis?: string
  aliquota_pis?: number
  cst_cofins?: string
  aliquota_cofins?: number
  aliquota_ipi?: number
  cancelado?: boolean
  motivo_cancelamento?: string | null
  data_cancelamento?: string | null
  operador_cancelamento_id?: string | null
}

interface PDVInterfaceProps {
  operadorInicial?: Operador | null
  empresaInicial?: Empresa | null
  formasPagamento?: FormaPagamento[]
}

function PDVInterface({ operadorInicial, empresaInicial, formasPagamento: formasPagamentoInicial = [] }: PDVInterfaceProps) {
  useBlockBrowserKeys()
  const router = useRouter()
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [codigoBarras, setCodigoBarras] = useState("")
  const [itens, setItens] = useState<ItemVenda[]>([])
  const [vendaId, setVendaId] = useState<string | null>(null)
  const vendaIdRef = useRef<string | null>(null) // Ref sincrono para vendaId
  const [loading, setLoading] = useState(false)
  const [showFinalizarDialog, setShowFinalizarDialog] = useState(false)
  const [showAbrirCaixaDialog, setShowAbrirCaixaDialog] = useState(false) // Começa fechado, abre quando operador estiver carregado
  const [nfceHomologacao, setNfceHomologacao] = useState(false) // Aviso de NFCe em homologacao
  const [quantidade, setQuantidade] = useState("1")
  const inputRef = useRef<HTMLInputElement>(null)

  const [showDescontoDialog, setShowDescontoDialog] = useState(false)
  const [showDescontoCupomDialog, setShowDescontoCupomDialog] = useState(false)
  const [descontoCupom, setDescontoCupom] = useState(0)
  const [descontoTotalAplicado, setDescontoTotalAplicado] = useState(0) // Soma de todos os descontos
  

  
  // Estados para produto fracionado (FR)
  const [showQuantidadeFracaoDialog, setShowQuantidadeFracaoDialog] = useState(false)
  const [produtoFracaoPendente, setProdutoFracaoPendente] = useState<any>(null)
  const [quantidadeFracao, setQuantidadeFracao] = useState("")
  
  // Estados para produto com valor editável
  const [produtoValorEditavelPendente, setProdutoValorEditavelPendente] = useState<any>(null)
  const [quantidadeValorEditavel, setQuantidadeValorEditavel] = useState("1")
  
  const [permitirDescontoItem, setPermitirDescontoItem] = useState(true)
  const [permitirDescontoCupom, setPermitirDescontoCupom] = useState(true)
  const [showConsultaPrecoDialog, setConsultaPrecoOpen] = useState(false)
  const [showImportarPedidoDialog, setShowImportarPedidoDialog] = useState(false)
  const [pedidoOnlineId, setPedidoOnlineId] = useState<string | null>(null)
  const [pedidosPendentesCount, setPedidosPendentesCount] = useState(0)
  const [showUtilitariosDialog, setShowUtilitariosDialog] = useState(false)
  const [itemSelecionado, setItemSelecionado] = useState<ItemVenda | null>(null)
  const [descontoNoFechamento, setDescontoNoFechamento] = useState(0)
  const [nomeProdutoTemp, setNomeProdutoTemp] = useState<string | null>(null)
  const [venda, setVenda] = useState<any | null>(null)
  const [ultimoProdutoAdicionado, setUltimoProdutoAdicionado] = useState<ItemVenda | null>(null)

  const [empresa, setEmpresa] = useState<Empresa>(empresaInicial || { id: "", nome_fantasia: "", razao_social: "", logotipo: null })
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>(formasPagamentoInicial)
  const [operador, setOperador] = useState<Operador>(operadorInicial || {
    id: "",
    nome: "",
    codigo: "",
    nivel_acesso: "",
    perm_desconto: false,
    perm_cancelamento_item: false,
    perm_cancelamento_cupom: false,
    empresa_id: empresaInicial?.id || "",
  })
  const [statusVenda, setStatusVenda] = useState<"ABERTO" | "FINALIZADO" | "CANCELADO">("ABERTO")

  const [showCancelarItemDialog, setShowCancelarItemDialog] = useState(false)
  const [showCancelarCupomDialog, setShowCancelarCupomDialog] = useState(false)
  const [showReimprimirDialog, setShowReimprimirDialog] = useState(false)
  const [cuponsParaReimprimir, setCuponsParaReimprimir] = useState<any[]>([])
  const [ultimosCupons, setUltimosCupons] = useState<any[]>([])
  const [cupomParaCancelar, setCupomParaCancelar] = useState<string | null>(null)
  
  // Estados para produto com valor editável
  const [showValorEditavelDialog, setShowValorEditavelDialog] = useState(false)
  const [produtoValorEditavel, setProdutoValorEditavel] = useState<any>(null)
  const [valorEditavel, setValorEditavel] = useState("")
  const [qtdEditavel, setQtdEditavel] = useState("1")
  const [itemParaCancelar, setItemParaCancelar] = useState<string | null>(null)
  const [indiceNavegacao, setIndiceNavegacao] = useState(0)

  // Estados para Troca de Produto (Alt+T)
  const [showTrocaDialog, setShowTrocaDialog] = useState(false)
  
  // Estado para Recebimento de Convenio (Alt+V)
  const [showRecebimentoConvenioDialog, setShowRecebimentoConvenioDialog] = useState(false)
  const [showComandasTouch, setShowComandasTouch] = useState(false)
  const [usaComanda, setUsaComanda] = useState(false) // Parametro para habilitar comanda
  const [trocaCodigo, setTrocaCodigo] = useState("")
  const [trocaProduto, setTrocaProduto] = useState<any>(null)

  // Estado para CPF/CNPJ na nota (F7)
  const [showCpfDialog, setShowCpfDialog] = useState(false)
  const [cpfNota, setCpfNota] = useState<string>("")
  const [trocaPrecoNormal, setTrocaPrecoNormal] = useState(0)
  const [trocaPrecoOferta, setTrocaPrecoOferta] = useState<number | null>(null)
  const [trocaQuantidade, setTrocaQuantidade] = useState("1")
  const [trocaEscolhaPreco, setTrocaEscolhaPreco] = useState(false)
  const [trocaBuscando, setTrocaBuscando] = useState(false)

  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showLoginDialog, setShowLoginDialog] = useState(false) // Login agora e feito no AberturaCaixaUnificado
  const [filial, setFilial] = useState<Filial | null>(null)
  const [operadorLogado, setOperadorLogado] = useState(false)
  const [logoConfigPdv, setLogoConfigPdv] = useState<string | null>(null)

  // IMPORTANTE: Usar empresa_id do CAIXA para garantir consistencia
  // O caixa e a fonte correta da empresa para todas as operacoes do PDV
  const empresaId = caixa?.empresa_id || empresa?.id || ""

  // Cache de tabelas fiscais em memoria (pre-carregadas na abertura do PDV)
  const cfopCache = useRef<Map<string, string>>(new Map())
  const cstIcmsCache = useRef<Map<string, string>>(new Map())
  const cstPisCofinsCache = useRef<Map<string, string>>(new Map())

  // Funcao para obter o movimento_caixa_id do caixa ativo
  const getMovimentoCaixaId = async (): Promise<string | null> => {
    // Primeiro tentar do objeto caixa (se abertura salvou)
    if ((caixa as any)?.movimento_caixa_id) return (caixa as any).movimento_caixa_id
    // Tentar do localStorage
    const savedId = localStorage.getItem("pdv_movimento_caixa_id")
    if (savedId) return savedId
    // Buscar do banco - ultimo movimento ABERTURA do caixa atual
    if (!caixa?.id) return null
    const supabaseLocal = createBrowserClient()
    const { data: mov } = await supabaseLocal
      .from("movimentos_caixa")
      .select("id")
      .eq("caixa_id", caixa.id)
      .eq("tipo", "ABERTURA")
      .order("data_movimento", { ascending: false })
      .limit(1)
      .maybeSingle()
    if (mov?.id) {
      localStorage.setItem("pdv_movimento_caixa_id", mov.id)
    }
    return mov?.id || null
  }
  
  // Verificar se ja existe um caixa ABERTO para este numero de caixa E FILIAL
  // Isso evita pedir login/valor toda vez que o usuario retorna ao PDV
  // IMPORTANTE: Agora filtra também por filial_id para evitar usar caixa de outra filial
  useEffect(() => {
    const verificarCaixaAberto = async () => {
      if (caixa) return // Ja tem caixa, nao precisa buscar
      
      const numeroCaixaConfig = localStorage.getItem("pdv_caixa_numero")
      const numeroCaixa = numeroCaixaConfig ? parseInt(numeroCaixaConfig, 10) : 1
      const filialIdLocal = localStorage.getItem("pdv_filial_id")
      const empresaIdLocal = empresa?.id
      
      if (!empresaIdLocal) return
      
      const supabase = createBrowserClient()
      
      // Buscar caixa ABERTO para este numero E FILIAL (para evitar usar caixa de outra filial)
      let query = supabase
        .from("caixas")
        .select("*, empresas(*)")
        .eq("empresa_id", empresaIdLocal)
        .eq("numero", numeroCaixa)
        .eq("status", "ABERTO")
        .order("data_abertura", { ascending: false })
        .limit(1)
      
      // Se temos filial_id salva, filtrar apenas caixas dessa filial
      if (filialIdLocal) {
        query = query.eq("filial_id", filialIdLocal)
      }
      
      const { data: caixasAbertos } = await query
      const caixaAberto = caixasAbertos?.[0]
      
      if (caixaAberto) {
        // Caixa aberto encontrado - setar o caixa mas NAO fazer login automatico
        // O operador precisa fazer login novamente para acessar o PDV
        // Isso garante seguranca quando o operador sai e outra pessoa tenta acessar
        setCaixa(caixaAberto)
        // Salvar caixa_id no localStorage para filtros
        if (caixaAberto?.id) {
          localStorage.setItem("pdv_caixa_id", caixaAberto.id)
        }
        // NAO setamos operadorLogado = true aqui
        // O componente AberturaCaixaUnificado vai pedir login e, ao confirmar,
        // vai detectar que o caixa ja esta aberto e pular a etapa de valor
      }
    }
    
    verificarCaixaAberto()
  }, [empresa?.id, caixa])

  // Pre-carregar tabelas fiscais em cache (CFOP, CST ICMS, CST PIS/COFINS)
  // Isso elimina 4 queries por item registrado no PDV
  useEffect(() => {
    if (!empresaId) return
    const carregarTabelasFiscais = async () => {
      const supabase = createBrowserClient()
      const [cfopRes, cstIcmsRes, cstPisCofinsRes] = await Promise.all([
        supabase.from("cfop").select("id, codigo"),
        supabase.from("cst_icms").select("id, codigo"),
        supabase.from("cst_pis_cofins").select("id, codigo"),
      ])
      if (cfopRes.data) {
        cfopCache.current = new Map(cfopRes.data.map(r => [r.id, r.codigo]))
      }
      if (cstIcmsRes.data) {
        cstIcmsCache.current = new Map(cstIcmsRes.data.map(r => [r.id, r.codigo]))
      }
      if (cstPisCofinsRes.data) {
        cstPisCofinsCache.current = new Map(cstPisCofinsRes.data.map(r => [r.id, r.codigo]))
      }
    }
    carregarTabelasFiscais()
  }, [empresaId])

  // Carregar configuracoes do PDV (logo e politicas de desconto)
  useEffect(() => {
  const carregarConfigPdv = async () => {
  if (!empresaId) return
  
  const supabase = createBrowserClient()
  const { data: config } = await supabase
  .from("configuracoes_pdv")
  .select("logo_url, permitir_desconto_item, permitir_desconto_cupom")
  .eq("empresa_id", empresaId)
  .maybeSingle()
  
  if (config) {
  if (config.logo_url) setLogoConfigPdv(config.logo_url)
  setPermitirDescontoItem(config.permitir_desconto_item ?? true)
  setPermitirDescontoCupom(config.permitir_desconto_cupom ?? true)
  }
  }
  
  carregarConfigPdv()
  }, [empresaId])

  const subtotalOriginal = itens.filter((item) => !item.cancelado).reduce((sum, item) => sum + (item.preco_unitario * item.quantidade), 0)
  const subtotal = itens.filter((item) => !item.cancelado).reduce((sum, item) => sum + item.preco_final, 0)
  const totalDesconto = itens
  .filter((item) => !item.cancelado)
  .reduce((sum, item) => sum + item.desconto * item.quantidade, 0)

  const createClient = () => createBrowserClient()
  
  // PRE-CRIAR VENDA para acelerar primeiro produto (de 10s para <1s)
  const preCriarVendaEmBackground = async (caixaData: any, operadorData: any, filialData: any) => {
    if (vendaIdRef.current) return // Já tem venda pré-criada
    if (!caixaData?.id) {
      console.log("[v0] Não foi possível pré-criar venda: caixa não definido")
      return
    }
    
    try {
      const supabase = createBrowserClient()
      const empresaIdLocal = caixaData?.empresa_id || empresaId
      
      // Buscar movimento_caixa_id - IMPORTANTE: sem isso o fechamento de caixa não funciona
      // Tentar buscar com status ABERTO ou aberto (case insensitive)
      let movCaixaId = null
      const { data: movCaixa, error: errorMov } = await supabase
        .from("movimentos_caixa")
        .select("id, status")
        .eq("caixa_id", caixaData.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
      
      if (movCaixa && (movCaixa.status === "ABERTO" || movCaixa.status === "aberto")) {
        movCaixaId = movCaixa.id
      }
      
      // Se não encontrou movimento aberto, NÃO criar venda pré-criada
      // Deixa o fluxo normal criar com o movimento correto
      if (!movCaixaId) {
        console.log("[v0] Não foi possível pré-criar venda: movimento_caixa não encontrado ou não está aberto. caixa_id:", caixaData.id)
        return
      }
      
      // Gerar numero do cupom
      let numeroCupom = null
      try {
        const respCupom = await fetch("/api/vendas/gerar-numero-cupom", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            empresa_id: empresaIdLocal,
            filial_id: filialData?.id || caixaData?.filial_id,
            caixa_numero: caixaData?.numero || 1
          })
        })
        if (respCupom.ok) {
          const dadosCupom = await respCupom.json()
          numeroCupom = dadosCupom.numero_cupom
        }
      } catch (e) {
        console.error("[v0] Erro ao gerar numero do cupom em background:", e)
      }
      
      // Criar venda em background COM movimento_caixa_id
      const { data: novaVenda, error: errorVenda } = await supabase
        .from("vendas")
        .insert({
          empresa_id: empresaIdLocal,
          caixa_id: caixaData?.id,
          operador_id: operadorData?.id,
          data_venda: getDataBrasil(),
          status: "ABERTO",
          valor_subtotal: 0,
          valor_desconto: 0,
          valor_acrescimo: 0,
          valor_total: 0,
          numero_cupom: numeroCupom,
          filial_id: filialData?.id || caixaData?.filial_id,
          movimento_caixa_id: movCaixaId,
        })
        .select()
        .single()
      
      if (!errorVenda && novaVenda) {
        vendaIdRef.current = novaVenda.id
        setVendaId(novaVenda.id)
        setVenda(novaVenda)
        setStatusVenda("ABERTO")
        console.log("[v0] Venda pré-criada em background com cupom:", numeroCupom, "mov_caixa_id:", movCaixaId)
      } else if (errorVenda) {
        console.error("[v0] Erro ao criar venda pré-criada:", errorVenda)
      }
    } catch (e) {
      console.error("[v0] Erro ao pré-criar venda:", e)
    }
  }

  const buscarItensVenda = async () => {
    if (!vendaId) {
      setItens([])
      return
    }
    const supabase = createClient()
    const { data: itensDaVenda, error } = await supabase
      .from("vendas_itens")
      .select("*")
      .eq("venda_id", vendaId)
      .order("sequencia")

    if (error) {
      console.error("Erro ao buscar itens da venda:", error)
      return
    }
    setItens(itensDaVenda || [])
  }

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {})
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false))
    }
  }, [])

  // Manter foco sempre no campo de codigo
  const manterFocoNoCampo = useCallback(() => {
  if (!showFinalizarDialog && !showDescontoDialog && !showDescontoCupomDialog && !showConsultaPrecoDialog &&
  !showImportarPedidoDialog && !showUtilitariosDialog && !showCancelarItemDialog &&
  !showLoginDialog && !showAbrirCaixaDialog && !showCancelarCupomDialog && !showTrocaDialog && !showQuantidadeFracaoDialog && !showValorEditavelDialog && !showCpfDialog) {
  setTimeout(() => inputRef.current?.focus(), 50)
  }
  }, [showFinalizarDialog, showDescontoDialog, showDescontoCupomDialog, showConsultaPrecoDialog,
  showImportarPedidoDialog, showUtilitariosDialog, showCancelarItemDialog,
  showLoginDialog, showAbrirCaixaDialog, showCancelarCupomDialog, showCpfDialog])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // BLOQUEAR ESC - PDV nao pode ter ESC alterando tela
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        // Manter foco no campo de codigo
        manterFocoNoCampo()
        return
      }

      // Alt+T - Troca de produto
      if (e.altKey && e.key.toLowerCase() === "t") {
        e.preventDefault()
        e.stopPropagation()
        if (statusVenda === "ABERTO") {
          setTrocaCodigo("")
          setTrocaProduto(null)
          setTrocaPrecoOferta(null)
          setTrocaEscolhaPreco(false)
          setTrocaQuantidade("1")
          setShowTrocaDialog(true)
        } else {
          alert("A troca so pode ser feita com um cupom aberto.")
        }
        return
      }

      // Alt+V - Recebimento de Convenio (somente se nao houver produtos registrados)
      if (e.altKey && e.key.toLowerCase() === "v") {
        e.preventDefault()
        e.stopPropagation()
        const itensAtivos = itens.filter(i => !i.cancelado)
        if (itensAtivos.length === 0) {
          setShowRecebimentoConvenioDialog(true)
        } else {
          alert("O recebimento de convenio so pode ser feito quando nao houver produtos registrados no cupom.")
        }
        return
      }

      // Alt+S - Sair do PDV e voltar ao painel principal
      if (e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault()
        e.stopPropagation()
        const confirmar = window.confirm(
          "Deseja realmente sair do PDV?\n\nATENCAO: Se houver uma venda em andamento, ela sera mantida como pendente."
        )
        if (confirmar) {
          // Marcar que está voltando do PDV para evitar redirecionamento automático
          sessionStorage.setItem("voltando_do_pdv", "true")
          router.push("/dashboard?module=1&level=submenus&submenu=0")
        }
        return
      }

      // Alt+C - Abrir tela de Comandas Touch (somente se habilitado nos parametros)
      if (e.altKey && e.key.toLowerCase() === "c" && usaComanda) {
        e.preventDefault()
        e.stopPropagation()
        setShowComandasTouch(true)
        return
      }

      // AUTO-FOCUS: Quando digitar numero ou * e nao estar no input correto, redirecionar
      const isProductKey = /^[0-9*]$/.test(e.key)
      const activeEl = document.activeElement as HTMLElement
      const isInCorrectInput = activeEl === inputRef.current
      const isAnyDialogOpen = showFinalizarDialog || showUtilitariosDialog || showCancelarCupomDialog || showCancelarItemDialog || showDescontoDialog || showDescontoCupomDialog || showConsultaPrecoDialog || showImportarPedidoDialog || showTrocaDialog || showQuantidadeFracaoDialog || showValorEditavelDialog || showCpfDialog
      
      if (isProductKey && !isInCorrectInput && !isAnyDialogOpen) {
        // Foca no input de produto e deixa o caractere ser digitado
        if (inputRef.current) {
          inputRef.current.focus()
          // Se nao estava em nenhum input, redireciona
          if (activeEl?.tagName !== "INPUT") {
            return
          }
        }
      }

      // Ignorar se estiver digitando em um input (exceto F1-F11 que sempre devem funcionar)
      const isFunctionKey =
        e.key.startsWith("F") && Number.parseInt(e.key.substring(1)) >= 1 && Number.parseInt(e.key.substring(1)) <= 11
      
      // Bloquear comportamento padrão do navegador para F1 (ajuda)
      if (e.key === "F1") {
        e.preventDefault()
        e.stopPropagation()
      }
      if (
        !isFunctionKey &&
        !e.altKey &&
        ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "TEXTAREA")
      ) {
        return
      }

  switch (e.key) {
  case "F1":
  e.preventDefault()
  e.stopPropagation()
  reimprimirCupom()
  break
  case "F11":
  e.preventDefault()
  e.stopPropagation()
  toggleFullscreen()
  break
  case "F2":
          e.preventDefault()
          e.stopPropagation()
          if (itens.filter((i) => !i.cancelado).length > 0 && statusVenda === "ABERTO") {
            finalizarVenda()
          }
          break
        case "F3":
          e.preventDefault()
          e.stopPropagation()
          if (statusVenda === "ABERTO" && itens.filter((i) => !i.cancelado).length > 0) {
            handleDesconto()
          }
          break
        case "F4":
          // Não capturar F4 se a tela de comandas está aberta
          if (showComandasTouch) return
          e.preventDefault()
          e.stopPropagation()
          setConsultaPrecoOpen(true)
          break
        case "F5":
          e.preventDefault()
          e.stopPropagation()
          abrirGaveta()
          break
        case "F6":
          e.preventDefault()
          e.stopPropagation()
          setShowImportarPedidoDialog(true)
          break
        case "F7":
          e.preventDefault()
          e.stopPropagation()
          setShowCpfDialog(true)
          break
        case "F8":
          e.preventDefault()
          e.stopPropagation()
          if (statusVenda === "ABERTO" && itens.length > 0) {
            setShowCancelarItemDialog(true)
          } else {
            alert("F8 so funciona com cupom aberto e itens no carrinho")
          }
          break
  case "F9":
  e.preventDefault()
  e.stopPropagation()
  // F9 agora abre dialog com últimos 5 cupons para o supervisor selecionar
  cancelarCupom()
  break
        case "F10":
          e.preventDefault()
          e.stopPropagation()
          setShowUtilitariosDialog(true)
          break
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [itens, itemSelecionado, vendaId, statusVenda, showFinalizarDialog, showCancelarItemDialog, showUtilitariosDialog, showDescontoDialog, showDescontoCupomDialog, showConsultaPrecoDialog, showImportarPedidoDialog, showCancelarCupomDialog, showTrocaDialog, showQuantidadeFracaoDialog, showValorEditavelDialog, showCpfDialog, toggleFullscreen, router],
  )

  useEffect(() => {
    inputRef.current?.focus()
  }, [itens])
  
  // Manter foco CONSTANTE no campo de código - verificar a cada 500ms
  useEffect(() => {
    const interval = setInterval(() => {
      // Verificar se algum dialog está aberto checando elementos no DOM
      const dialogAberto = document.querySelector('[role="dialog"]') || 
                          document.getElementById("input-qtd-editavel") ||
                          document.getElementById("input-qtd-fracao") ||
                          document.getElementById("input-valor-editavel")
      
      // Só forçar foco se nenhum dialog estiver aberto
      if (!dialogAberto && !showFinalizarDialog && !showDescontoDialog && !showDescontoCupomDialog && 
          !showConsultaPrecoDialog && !showImportarPedidoDialog && !showUtilitariosDialog && 
          !showCancelarItemDialog && !showLoginDialog && !showAbrirCaixaDialog && !showCancelarCupomDialog && !showTrocaDialog && !showQuantidadeFracaoDialog && !showValorEditavelDialog && !showCpfDialog) {
        const activeElement = document.activeElement
        // Se o foco não está no campo de código, forçar
        if (activeElement !== inputRef.current && inputRef.current) {
          inputRef.current.focus()
        }
      }
    }, 500)
    
    return () => clearInterval(interval)
  }, [showFinalizarDialog, showDescontoDialog, showDescontoCupomDialog, showConsultaPrecoDialog,
      showImportarPedidoDialog, showUtilitariosDialog, showCancelarItemDialog, showLoginDialog, 
      showAbrirCaixaDialog, showCancelarCupomDialog, showTrocaDialog, showQuantidadeFracaoDialog, showValorEditavelDialog, showCpfDialog, showComandasTouch])

  // Focar no campo de quantidade quando o dialog de Valor Editavel abrir
  useEffect(() => {
    if (showValorEditavelDialog) {
      // Forçar foco múltiplas vezes para garantir que pegue após o interval de 500ms
      const focusInput = () => {
        const inputQtd = document.getElementById("input-qtd-editavel") as HTMLInputElement
        if (inputQtd) {
          inputQtd.focus()
          inputQtd.select()
        }
      }
      // Tentar imediatamente e depois em intervalos para garantir
      focusInput()
      const t1 = setTimeout(focusInput, 50)
      const t2 = setTimeout(focusInput, 150)
      const t3 = setTimeout(focusInput, 300)
      const t4 = setTimeout(focusInput, 550)
      return () => {
        clearTimeout(t1)
        clearTimeout(t2)
        clearTimeout(t3)
        clearTimeout(t4)
      }
    }
  }, [showValorEditavelDialog])

  // Focar no campo de quantidade quando o dialog de Fracao (FR) abrir
  useEffect(() => {
    if (showQuantidadeFracaoDialog) {
      // Forçar foco múltiplas vezes para garantir que pegue após o interval de 500ms
      const focusInput = () => {
        const inputQtd = document.getElementById("input-qtd-fracao") as HTMLInputElement
        if (inputQtd) {
          inputQtd.focus()
          inputQtd.select()
        }
      }
      // Tentar imediatamente e depois em intervalos para garantir
      focusInput()
      const t1 = setTimeout(focusInput, 50)
      const t2 = setTimeout(focusInput, 150)
      const t3 = setTimeout(focusInput, 300)
      const t4 = setTimeout(focusInput, 550)
      return () => {
        clearTimeout(t1)
        clearTimeout(t2)
        clearTimeout(t3)
        clearTimeout(t4)
      }
    }
  }, [showQuantidadeFracaoDialog])
  
  // Verificacao de data: compara data local com servidor a cada 5 minutos
  const [alertaData, setAlertaData] = useState<string | null>(null)
  useEffect(() => {
    if (!caixa) return
    const verificarData = async () => {
      try {
        const res = await fetch("/api/data-servidor")
        const { data_br, data_internet } = await res.json()
        const dataLocal = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
        const dataRef = data_internet || data_br
        if (dataRef !== dataLocal) {
          setAlertaData(`DATA INCORRETA! Maquina: ${dataLocal} | Data correta (internet): ${dataRef}. AJUSTE O RELOGIO DO COMPUTADOR!`)
        } else {
          setAlertaData(null)
        }
      } catch { /* ignora erro de rede */ }
    }
    verificarData()
    const interval = setInterval(verificarData, 5 * 60 * 1000) // 5 minutos
    return () => clearInterval(interval)
  }, [caixa])

  // Polling: verificar pedidos online pendentes a cada 30 segundos
  // FILTRADO POR FILIAL - cada filial ve apenas seus pedidos/comandas
  useEffect(() => {
    if (!empresaId || !caixa) return
    const verificarPedidos = async () => {
      const supabase = createBrowserClient()
      let query = supabase
        .from("pedidos_online")
        .select("id", { count: "exact", head: true })
        .eq("empresa_id", empresaId)
        .eq("status", "PENDENTE")
      
      // Filtrar por filial se disponivel - cada filial ve apenas seus pedidos
      if (filial?.id) {
        query = query.eq("filial_id", filial.id)
      }
      
      const { count } = await query
      setPedidosPendentesCount(count || 0)
    }
    verificarPedidos()
    const interval = setInterval(verificarPedidos, 30000)
    return () => clearInterval(interval)
  }, [empresaId, caixa, filial?.id])

  // Verificar se NFCe está habilitada e em homologação
  useEffect(() => {
    const verificarNfceHomologacao = () => {
      const usarNfce = localStorage.getItem("pdv_usar_nfce") === "true"
      const ambienteNfce = localStorage.getItem("pdv_ambiente_nfce")
      
      // Se usa NFCe e ambiente é homologação (2), mostrar aviso
      if (usarNfce && ambienteNfce === "2") {
        setNfceHomologacao(true)
      } else {
        setNfceHomologacao(false)
      }
    }
    
    verificarNfceHomologacao()
    
    // Verificar também quando a janela ganha foco (caso tenha mudado em outro lugar)
    window.addEventListener("focus", verificarNfceHomologacao)
    return () => window.removeEventListener("focus", verificarNfceHomologacao)
  }, [])

  // Entrar automaticamente em tela cheia ao abrir o PDV
  useEffect(() => {
    const enterFullscreen = async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen()
          setIsFullscreen(true)
        }
      } catch {
        // Navegador pode bloquear fullscreen sem interacao do usuario
      }
    }
    // Pequeno delay para garantir que o componente montou
    const timer = setTimeout(enterFullscreen, 500)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = !!document.fullscreenElement
      setIsFullscreen(isFs)
      // Se saiu do fullscreen (ex: ESC nativo do browser), tentar re-entrar
      if (!isFs) {
        setTimeout(async () => {
          try {
            await document.documentElement.requestFullscreen()
            setIsFullscreen(true)
          } catch {
            // Ignorar se nao conseguir
          }
        }, 300)
      }
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange)
  }, [])

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  useEffect(() => {
    if (!showCancelarItemDialog) return

    const handleCancelarItemKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        console.log("[v0] ESC pressionado - Fechando dialog de cancelamento")
        setShowCancelarItemDialog(false)
        setItemParaCancelar(null)
        setIndiceNavegacao(0)
        return
      }

      if (e.key === "ArrowDown") {
        e.preventDefault()
        setIndiceNavegacao((prev) => {
          const novoIndice = prev < itens.length - 1 ? prev + 1 : prev
          setItemParaCancelar(itens[novoIndice]?.id || null)
          return novoIndice
        })
      }

      if (e.key === "ArrowUp") {
        e.preventDefault()
        setIndiceNavegacao((prev) => {
          const novoIndice = prev > 0 ? prev - 1 : prev
          setItemParaCancelar(itens[novoIndice]?.id || null)
          return novoIndice
        })
      }

      if (e.key === "Enter" && itemParaCancelar) {
        e.preventDefault()
        const motivo = prompt("Motivo do cancelamento:")
        if (motivo && motivo.trim() !== "") {
          cancelarItem(itemParaCancelar, motivo).then((sucesso) => {
            if (sucesso) {
              setShowCancelarItemDialog(false)
              setItemParaCancelar(null)
              setIndiceNavegacao(0)
              buscarItensVenda()
            }
          })
        }
      }
    }

    window.addEventListener("keydown", handleCancelarItemKeyDown)
    return () => window.removeEventListener("keydown", handleCancelarItemKeyDown)
  }, [showCancelarItemDialog, itens, itemParaCancelar])

  useEffect(() => {
    if (showCancelarItemDialog && itens.length > 0) {
      setIndiceNavegacao(0)
      setItemParaCancelar(itens[0].id)
    }
  }, [showCancelarItemDialog])

  // Ref para evitar processamento duplicado de códigos
  const processandoCodigoRef = useRef(false)
  const ultimoCodigoProcessadoRef = useRef<{ codigo: string; timestamp: number } | null>(null)

  const handleCodigoBarrasSubmit = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      
      // Proteção contra submits duplicados em menos de 500ms
      const agora = Date.now()
      if (ultimoCodigoProcessadoRef.current && 
          ultimoCodigoProcessadoRef.current.codigo === codigoBarras &&
          agora - ultimoCodigoProcessadoRef.current.timestamp < 500) {
        console.log("[v0] Submit duplicado bloqueado:", codigoBarras)
        setCodigoBarras("")
        return
      }
      
      // Proteção contra processamento paralelo
      if (processandoCodigoRef.current) {
        console.log("[v0] Processamento em andamento, ignorando:", codigoBarras)
        return
      }
      
      processandoCodigoRef.current = true
      ultimoCodigoProcessadoRef.current = { codigo: codigoBarras, timestamp: agora }

      try {
        // Verificar se contém asterisco para quantidade
        if (codigoBarras.includes("*")) {
          const partes = codigoBarras.split("*")
          if (partes.length === 2) {
            const quantidade = Number.parseInt(partes[0].trim())
            const codigo = partes[1].trim()

            if (quantidade > 0 && codigo) {
              console.log("[v0] Entrada com quantidade:", { quantidade, codigo })
              await buscarProduto(codigo, quantidade)
              setCodigoBarras("")
              return
            }
          }
        }

        // Busca normal sem quantidade (padrão = 1)
        await buscarProduto(codigoBarras, 1)
        setCodigoBarras("")
      } finally {
        processandoCodigoRef.current = false
      }
    }
  }

  const buscarProduto = async (codigo: string, quantidade = 1) => {
    if (!codigo.trim()) return

    // Se a venda anterior foi finalizada, resetar para nova venda
    if (statusVenda === "FINALIZADO" || statusVenda === "CANCELADO") {
      vendaIdRef.current = null
      setVendaId(null)
      setVenda(null)
      setStatusVenda("ABERTO")
      setCpfNota("") // Limpar CPF da venda anterior
    }

    console.log("[v0] Buscando produto:", { codigo, quantidade })
    setLoading(true)

    try {
      const supabase = createClient()

      // Buscar produto por código ou código de barras
      const { data: produtoData, error: errorProduto } = await supabase
        .from("produtos")
        .select("*")
        .eq("empresa_id", empresaId)
        .or(`codigo.eq.${codigo},codigo_barras.eq.${codigo}`)
        .eq("ativo", true)
        .single()

      if (errorProduto || !produtoData) {
        console.error("[v0] Produto não encontrado:", errorProduto)
        beepErro() // BEEP de erro - produto não encontrado
        alert("Produto não encontrado")
        return
      }

      console.log("[v0] Produto encontrado:", produtoData)

      // Se produto é fracionado (FR) e quantidade ainda é 1, abrir diálogo para informar quantidade
      if (produtoData.unidade === "FR" && quantidade === 1) {
        setProdutoFracaoPendente(produtoData)
        setQuantidadeFracao("")
        setShowQuantidadeFracaoDialog(true)
        setLoading(false)
        return
      }

      // Se produto tem valor editável no PDV (ex: Produto Diversos), abrir diálogo
      if (produtoData.valor_editavel_pdv === true) {
        setProdutoValorEditavelPendente(produtoData)
        setQuantidadeValorEditavel("1")
        setValorEditavel("")
        setShowValorEditavelDialog(true)
        setLoading(false)
        return
      }

      // Mostrar nome do produto temporariamente
      setNomeProdutoTemp(produtoData.descricao)
      setTimeout(() => setNomeProdutoTemp(null), 3000)

      // Codigos fiscais do cache em memoria (pre-carregado na abertura do PDV)
      const cfopCodigo = (produtoData.cfop_id && cfopCache.current.get(produtoData.cfop_id)) || "5102"
      const cstIcmsCodigo = (produtoData.cst_icms_id && cstIcmsCache.current.get(produtoData.cst_icms_id)) || "00"
      const cstPisCodigo = (produtoData.cst_pis_id && cstPisCofinsCache.current.get(produtoData.cst_pis_id)) || "01"
      const cstCofinsCodigo = (produtoData.cst_cofins_id && cstPisCofinsCache.current.get(produtoData.cst_cofins_id)) || "01"

      // Usar venda pré-criada se existir (OTIMIZAÇÃO: primeiro produto instantâneo)
      let currentVendaId = vendaIdRef.current || vendaId
      if (!currentVendaId) {
        // Fallback: criar venda se não foi pré-criada
        // Gerar numero do cupom
        let numeroCupom = null
        try {
          const respCupom = await fetch("/api/vendas/gerar-numero-cupom", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              empresa_id: empresaId,
              filial_id: filial?.id,
              caixa_numero: caixa?.numero || 1
            })
          })
          if (respCupom.ok) {
            const dadosCupom = await respCupom.json()
            numeroCupom = dadosCupom.numero_cupom
          }
        } catch (e) {
          console.error("[v0] Erro ao gerar numero do cupom:", e)
        }

        const movCaixaId = await getMovimentoCaixaId()
        const { data: novaVenda, error: errorVenda } = await supabase
          .from("vendas")
          .insert({
            empresa_id: empresaId,
            caixa_id: caixa?.id,
            operador_id: operador.id,
            data_venda: getDataBrasil(),
            status: "ABERTO",
            valor_subtotal: 0,
            valor_desconto: 0,
            valor_acrescimo: 0,
            valor_total: 0,
            numero_cupom: numeroCupom,
            filial_id: filial?.id,
            movimento_caixa_id: movCaixaId,
          })
          .select()
          .single()

        if (errorVenda) throw errorVenda

        currentVendaId = novaVenda.id
        vendaIdRef.current = currentVendaId // Atualiza ref sincronamente
        setVendaId(currentVendaId)
        setVenda(novaVenda)
        setStatusVenda("ABERTO")
        console.log("[v0] Nova venda criada com cupom:", numeroCupom, "movimento:", movCaixaId)
      }

      // Verificar se existe preco de oferta vigente para este produto
      let precoUnitario = produtoData.preco_venda
      let descricaoProduto = produtoData.descricao
      
  // Buscar preco de oferta no PDV - usando o campo "preco" que e o campo obrigatorio
  const hoje = getDataBrasil().split("T")[0]
      console.log("[v0] Buscando oferta para produto_id:", produtoData.id, "data:", hoje)
      
      const { data: ofertaData, error: ofertaError } = await supabase
        .from("tabelas_precos_itens")
        .select(`
          preco,
          preco_oferta,
          tabelas_precos!inner (
            id,
            nome,
            pdv_caixa,
            ativo,
            usar_periodo,
            data_inicio,
            data_fim
          )
        `)
        .eq("produto_id", produtoData.id)
        .eq("tabelas_precos.pdv_caixa", true)
        .eq("tabelas_precos.ativo", true)
      
      console.log("[v0] Ofertas encontradas:", ofertaData, "erro:", ofertaError)
      
      if (ofertaData && ofertaData.length > 0) {
        for (const oferta of ofertaData) {
          const tabela = oferta.tabelas_precos as any
          let vigente = false
          
          console.log("[v0] Verificando tabela:", tabela.nome, "usar_periodo:", tabela.usar_periodo, "inicio:", tabela.data_inicio, "fim:", tabela.data_fim)
          
          if (!tabela.usar_periodo) {
            vigente = true
          } else {
            const dataInicio = tabela.data_inicio
            const dataFim = tabela.data_fim
            if (dataInicio && dataFim) {
              vigente = hoje >= dataInicio && hoje <= dataFim
            } else if (dataInicio && !dataFim) {
              vigente = hoje >= dataInicio
            } else if (!dataInicio && dataFim) {
              vigente = hoje <= dataFim
            }
          }
          
          // Usar preco ou preco_oferta (o que tiver valor)
          const precoOferta = oferta.preco || oferta.preco_oferta || 0
          
          console.log("[v0] Tabela", tabela.nome, "vigente:", vigente, "precoOferta:", precoOferta)
          
          if (vigente && precoOferta > 0) {
            precoUnitario = precoOferta
            descricaoProduto = `${produtoData.descricao} (OFERTA)`
            console.log("[v0] OFERTA APLICADA! Preco:", precoUnitario)
            break
          }
        }
      }
      
      const precoTotal = precoUnitario * quantidade
      const precoFinal = precoTotal // sem desconto por enquanto

      // Adicionar item à venda
      const novoItem = {
        venda_id: currentVendaId,
        sequencia: itens.length + 1,
        produto_id: produtoData.id,
        codigo_produto: produtoData.codigo,
        descricao_produto: descricaoProduto,
        quantidade: quantidade,
        preco_unitario: precoUnitario,
        preco_total: precoTotal,
        desconto: 0,
        acrescimo: 0,
        preco_final: precoFinal,
        cfop: cfopCodigo,
        cst_icms: cstIcmsCodigo,
        cst_pis: cstPisCodigo,
        cst_cofins: cstCofinsCodigo,
        aliquota_icms: produtoData.aliquota_icms || 0,
        aliquota_pis: produtoData.aliquota_pis || 0,
        aliquota_cofins: produtoData.aliquota_cofins || 0,
        aliquota_ipi: produtoData.aliquota_ipi || 0,
        custo_unitario: produtoData.preco_custo || 0,
        custo_final: produtoData.custo_final || produtoData.preco_custo || 0,
      }

      const { data: itemInserido, error: errorItem } = await supabase
        .from("vendas_itens")
        .insert(novoItem)
        .select()
        .single()

      if (errorItem) throw errorItem

      console.log("[v0] Item adicionado:", itemInserido)
      
      // BEEP de sucesso - produto registrado!
      beepSucesso()

      // Atualizar lista de itens com venda_id garantido
      const itemComVendaId = { ...itemInserido, venda_id: itemInserido.venda_id || currentVendaId }
      let novosItens = [...itens, itemComVendaId]

      // Se ha desconto aplicado no cupom, re-ratear entre todos os itens (incluindo o novo)
      if (descontoTotalAplicado > 0) {
        const itensAtivos = novosItens.filter((i) => !i.cancelado)
        const totalOriginal = itensAtivos.reduce((acc, i) => acc + (i.preco_unitario * i.quantidade), 0)
        
        if (totalOriginal > 0) {
          const percentualTotal = (descontoTotalAplicado / totalOriginal) * 100
          novosItens = novosItens.map((item) => {
            if (item.cancelado) return item
            const totalItemOriginal = item.preco_unitario * item.quantidade
            const proporcao = totalItemOriginal / totalOriginal
            const descontoItem = descontoTotalAplicado * proporcao
            return {
              ...item,
              desconto_percentual: percentualTotal,
              desconto_valor: descontoItem,
              total: totalItemOriginal - descontoItem
            }
          })
        }
      }

      setItens(novosItens)

      // Atualizar totais da venda
      const novoSubtotal = novosItens.filter((i) => !i.cancelado).reduce((sum, i) => sum + (i.preco_unitario * i.quantidade), 0)
      const novoTotal = novoSubtotal - descontoTotalAplicado + (venda?.valor_acrescimo || 0)

      const { error: errorUpdate } = await supabase
        .from("vendas")
        .update({
          valor_subtotal: novoSubtotal,
          valor_total: novoTotal,
        })
        .eq("id", currentVendaId)

      if (errorUpdate) throw errorUpdate

      setVenda({ ...venda, valor_subtotal: novoSubtotal, valor_total: novoTotal })
      setUltimoProdutoAdicionado(itemInserido)
    } catch (err) {
      console.error("[v0] Erro ao adicionar item:", err)
      alert(`Erro ao adicionar item: ${err instanceof Error ? err.message : "Erro desconhecido"}`)
    } finally {
      setLoading(false)
    }
  }



  const atualizarQuantidade = async (itemId: string, novaQuantidade: number) => {
    if (novaQuantidade <= 0) return

    const supabase = createClient()
    const item = itens.find((i) => i.id === itemId)
    if (!item) return

    const novoPrecoFinal = item.preco_unitario * novaQuantidade - item.desconto * novaQuantidade

    const { error } = await supabase
      .from("vendas_itens")
      .update({
        quantidade: novaQuantidade,
        preco_total: item.preco_unitario * novaQuantidade,
        preco_final: novoPrecoFinal,
      })
      .eq("id", itemId)

    if (error) {
      alert("Erro ao atualizar quantidade")
      return
    }

    setItens(
      itens.map((i) =>
        i.id === itemId
          ? {
              ...i,
              quantidade: novaQuantidade,
              preco_final: novoPrecoFinal,
            }
          : i,
      ),
    )
  }

  // Função para confirmar quantidade de produto fracionado (FR)
  const confirmarQuantidadeFracao = async () => {
    if (!produtoFracaoPendente || !quantidadeFracao) return
    
    // Validar quantidade - deve ter no máximo 2 casas decimais
    const qtdNum = Number.parseFloat(quantidadeFracao.replace(",", "."))
    if (Number.isNaN(qtdNum) || qtdNum <= 0) {
      alert("Quantidade inválida")
      return
    }
    
    // Arredondar para 2 casas decimais
    const qtdArredondada = Math.round(qtdNum * 100) / 100
    
    setShowQuantidadeFracaoDialog(false)
    
    // Usar os dados do produto já buscado (sem fazer nova busca)
    // Seguindo o mesmo padrão de buscarProdutoComPrecoCustomizado
    const produtoData = produtoFracaoPendente
    const precoUnitario = produtoData.preco_venda || 0
    
    await buscarProdutoComPrecoCustomizado(produtoData, qtdArredondada, precoUnitario)
    
    setProdutoFracaoPendente(null)
    setQuantidadeFracao("")
  }

  // Função para adicionar produto com preço customizado (Produto Diversos)
  const buscarProdutoComPrecoCustomizado = async (produtoData: any, quantidade: number, precoCustomizado: number) => {
    if (!produtoData) return

    // Se a venda anterior foi finalizada, resetar para nova venda
    if (statusVenda === "FINALIZADO" || statusVenda === "CANCELADO") {
      vendaIdRef.current = null
      setVendaId(null)
      setVenda(null)
      setStatusVenda("ABERTO")
    }

    console.log("[v0] Adicionando produto com preço customizado:", { produtoData, quantidade, precoCustomizado })
    setLoading(true)

    try {
      const supabase = createClient()

      // Mostrar nome do produto temporariamente
      setNomeProdutoTemp(produtoData.descricao)
      setTimeout(() => setNomeProdutoTemp(null), 3000)

      // Codigos fiscais do cache em memoria (pre-carregado na abertura do PDV)
      const cfopCodigo = (produtoData.cfop_id && cfopCache.current.get(produtoData.cfop_id)) || "5102"
      const cstIcmsCodigo = (produtoData.cst_icms_id && cstIcmsCache.current.get(produtoData.cst_icms_id)) || "00"
      const cstPisCodigo = (produtoData.cst_pis_id && cstPisCofinsCache.current.get(produtoData.cst_pis_id)) || "01"
      const cstCofinsCodigo = (produtoData.cst_cofins_id && cstPisCofinsCache.current.get(produtoData.cst_cofins_id)) || "01"

      // Usar venda pré-criada se existir (OTIMIZAÇÃO: primeiro produto instantâneo)
      let currentVendaId = vendaIdRef.current || vendaId
      if (!currentVendaId) {
        // Fallback: criar venda se não foi pré-criada
        // Gerar numero do cupom
        let numeroCupom = null
        try {
          const respCupom = await fetch("/api/vendas/gerar-numero-cupom", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              empresa_id: empresaId,
              filial_id: filial?.id,
              caixa_numero: caixa?.numero || 1
            })
          })
          if (respCupom.ok) {
            const dadosCupom = await respCupom.json()
            numeroCupom = dadosCupom.numero_cupom
          }
        } catch (e) {
          console.error("[v0] Erro ao gerar numero do cupom:", e)
        }

        const movCaixaId2 = await getMovimentoCaixaId()
        const { data: novaVenda, error: errorVenda } = await supabase
          .from("vendas")
          .insert({
            empresa_id: empresaId,
            caixa_id: caixa?.id,
            operador_id: operador.id,
            data_venda: getDataBrasil(),
            status: "ABERTO",
            valor_subtotal: 0,
            valor_desconto: 0,
            valor_acrescimo: 0,
            valor_total: 0,
            numero_cupom: numeroCupom,
            filial_id: filial?.id,
            movimento_caixa_id: movCaixaId2,
          })
          .select()
          .single()

        if (errorVenda) throw errorVenda

        currentVendaId = novaVenda.id
        vendaIdRef.current = currentVendaId
        setVendaId(currentVendaId)
        setVenda(novaVenda)
        setStatusVenda("ABERTO")
        console.log("[v0] Nova venda criada com cupom:", numeroCupom)
      }

      // Usar o preço customizado informado pelo usuário
      const precoUnitario = precoCustomizado
      const precoTotal = precoUnitario * quantidade
      const precoFinal = precoTotal

      // Adicionar item à venda
      const novoItem = {
        venda_id: currentVendaId,
        sequencia: itens.length + 1,
        produto_id: produtoData.id,
        codigo_produto: produtoData.codigo,
        descricao_produto: produtoData.descricao,
        quantidade: quantidade,
        preco_unitario: precoUnitario,
        preco_total: precoTotal,
        desconto: 0,
        acrescimo: 0,
        preco_final: precoFinal,
        cfop: cfopCodigo,
        cst_icms: cstIcmsCodigo,
        cst_pis: cstPisCodigo,
        cst_cofins: cstCofinsCodigo,
        aliquota_icms: produtoData.aliquota_icms || 0,
        aliquota_pis: produtoData.aliquota_pis || 0,
        aliquota_cofins: produtoData.aliquota_cofins || 0,
        aliquota_ipi: produtoData.aliquota_ipi || 0,
        custo_unitario: produtoData.preco_custo || 0,
        custo_final: produtoData.custo_final || produtoData.preco_custo || 0,
      }

      const { data: itemInserido, error: errorItem } = await supabase
        .from("vendas_itens")
        .insert(novoItem)
        .select()
        .single()

      if (errorItem) throw errorItem

      console.log("[v0] Item com preco customizado adicionado:", itemInserido)

      // Atualizar lista de itens com venda_id garantido
      const itemComVendaId = { ...itemInserido, venda_id: itemInserido.venda_id || currentVendaId }
      let novosItens = [...itens, itemComVendaId]

      // Se ha desconto aplicado no cupom, re-ratear entre todos os itens (incluindo o novo)
      if (descontoTotalAplicado > 0) {
        const itensAtivos = novosItens.filter((i) => !i.cancelado)
        const totalOriginal = itensAtivos.reduce((acc, i) => acc + (i.preco_unitario * i.quantidade), 0)
        
        if (totalOriginal > 0) {
          const percentualTotal = (descontoTotalAplicado / totalOriginal) * 100
          novosItens = novosItens.map((item) => {
            if (item.cancelado) return item
            const totalItemOriginal = item.preco_unitario * item.quantidade
            const proporcao = totalItemOriginal / totalOriginal
            const descontoItem = descontoTotalAplicado * proporcao
            return {
              ...item,
              desconto_percentual: percentualTotal,
              desconto_valor: descontoItem,
              total: totalItemOriginal - descontoItem
            }
          })
        }
      }

      setItens(novosItens)

      // Atualizar totais da venda
      const novoSubtotal = novosItens.filter((i) => !i.cancelado).reduce((sum, i) => sum + (i.preco_unitario * i.quantidade), 0)
      const novoTotal = novoSubtotal - descontoTotalAplicado + (venda?.valor_acrescimo || 0)

      const { error: errorUpdate } = await supabase
        .from("vendas")
        .update({
          valor_subtotal: novoSubtotal,
          valor_total: novoTotal,
        })
        .eq("id", currentVendaId)

      if (errorUpdate) throw errorUpdate

      setVenda({ ...venda, valor_subtotal: novoSubtotal, valor_total: novoTotal })
      setUltimoProdutoAdicionado(itemInserido)
    } catch (err) {
      console.error("[v0] Erro ao adicionar item com preço customizado:", err)
      alert(`Erro ao adicionar item: ${err instanceof Error ? err.message : "Erro desconhecido"}`)
    } finally {
      setLoading(false)
    }
  }

  // Função para confirmar quantidade e valor de produto com valor editável (Produto Diversos)
  const confirmarValorEditavel = async () => {
    if (!produtoValorEditavelPendente || !valorEditavel) return
    
    const qtdNum = Number.parseFloat(quantidadeValorEditavel.replace(",", "."))
    const valorNum = Number.parseFloat(valorEditavel.replace(",", "."))
    
    if (Number.isNaN(qtdNum) || qtdNum <= 0) {
      alert("Quantidade inválida")
      return
    }
    if (Number.isNaN(valorNum) || valorNum <= 0) {
      alert("Valor inválido")
      return
    }
    
    setShowValorEditavelDialog(false)
    
    // Chamar buscarProduto com preço customizado
    await buscarProdutoComPrecoCustomizado(
      produtoValorEditavelPendente, 
      Math.round(qtdNum * 100) / 100, 
      Math.round(valorNum * 100) / 100
    )
    
    setProdutoValorEditavelPendente(null)
    setQuantidadeValorEditavel("1")
    setValorEditavel("")
  }
  
  const handleDesconto = () => {
    console.log("[v0] handleDesconto chamado:", {
      itemSelecionado: itemSelecionado?.id,
      totalItens: itens.length,
      permitirDescontoItem,
      permitirDescontoCupom,
      permDesconto: operador?.perm_desconto,
    })

    // Verificar se operador tem permissao de desconto
    if (!operador?.perm_desconto) {
      alert("Operador nao tem permissao para dar desconto")
      return
    }

    const itensAtivos = itens.filter((i) => !i.cancelado)
    if (itensAtivos.length > 0) {
      // Se tem item selecionado E desconto no item esta habilitado
      if (itemSelecionado && permitirDescontoItem) {
        setShowDescontoDialog(true)
        console.log("[v0] Abrindo dialog de desconto no ITEM:", itemSelecionado.codigo)
      } else if (permitirDescontoCupom) {
        // Desconto no cupom habilitado
        setShowDescontoCupomDialog(true)
        console.log("[v0] Abrindo dialog de desconto no CUPOM")
      } else if (itemSelecionado && !permitirDescontoItem) {
        alert("Desconto no item individual esta desabilitado. Use F3 no fechamento do cupom (F2).")
      } else {
        alert("Desconto no cupom esta desabilitado nas configuracoes.")
      }
    } else {
      console.log("[v0] Nenhum item no carrinho para aplicar desconto")
    }
  }

  // Funcao para aplicar desconto no cupom (rateio proporcional nos itens)
  function aplicarDescontoCupom(valorDesconto: number, percentualDesconto: number) {
    const itensAtivos = itens.filter((i) => !i.cancelado)
    const totalOriginal = itensAtivos.reduce((acc, i) => acc + (i.preco_unitario * i.quantidade), 0)
    
    if (totalOriginal <= 0) return
    
    // Calcular desconto total acumulado (soma com descontos anteriores)
    const novoDescontoTotal = descontoTotalAplicado + valorDesconto
    const percentualTotal = (novoDescontoTotal / totalOriginal) * 100
    
  // Verificar limite de desconto do operador
  const limiteOperador = operador?.limite_desconto_percentual || 100
    if (percentualTotal > limiteOperador) {
      alert(`Desconto total (${percentualTotal.toFixed(2)}%) ultrapassa o limite do operador (${limiteOperador}%).\n\nDesconto ja aplicado: R$ ${descontoTotalAplicado.toFixed(2)}`)
      return
    }
    
    // Ratear o desconto TOTAL proporcionalmente entre os itens
    const novosItens = itens.map((item) => {
      if (item.cancelado) return item
      
      const totalItemOriginal = item.preco_unitario * item.quantidade
      const proporcao = totalItemOriginal / totalOriginal
      const descontoItem = novoDescontoTotal * proporcao
      
      return {
        ...item,
        desconto_percentual: percentualTotal,
        desconto_valor: descontoItem,
        total: totalItemOriginal - descontoItem
      }
    })
    
    setItens(novosItens)
    setDescontoCupom(novoDescontoTotal)
    setDescontoTotalAplicado(novoDescontoTotal)
    console.log("[v0] Desconto ACUMULADO de R$", novoDescontoTotal.toFixed(2), "aplicado no cupom (", percentualTotal.toFixed(2), "%)")
  }

  const abrirGaveta = async () => {
    const supabase = createClient()

    try {
      // Registrar abertura de gaveta
      const { error } = await supabase.from("movimentacoes_caixa").insert({
  caixa_id: caixa?.id,
  tipo: "ABERTURA_GAVETA",
  operador_id: "",
  data_hora: getDataBrasil(),
  })

      if (error) throw error

      // Aqui seria enviado comando para impressora
      console.log("[v0] Comando de abertura de gaveta enviado")
      alert("Gaveta aberta!")
    } catch (err) {
      console.error("[v0] Erro ao abrir gaveta:", err)
      alert("Erro ao abrir gaveta")
    }
  }

  const cancelarItem = async (itemId: string, motivo: string) => {
    const supabase = createClient()

    const { error } = await supabase
  .from("vendas_itens")
  .update({
  cancelado: true,
  data_cancelamento: getDataBrasil(),
  operador_cancelamento_id: operador.id,
  motivo_cancelamento: motivo,
  })
      .eq("id", itemId)

    if (error) {
      console.error("[v0] Erro ao cancelar item:", error)
      alert("Erro ao cancelar item: " + error.message)
      return false
    }

    // Atualizar item na lista
    setItens((prevItens) =>
      prevItens.map((item) =>
        item.id === itemId
          ? {
  ...item,
  cancelado: true,
  motivo_cancelamento: motivo,
  data_cancelamento: getDataBrasil(),
  operador_cancelamento_id: operador.id,
  }
          : item,
      ),
    )

    // IMPORTANTE: Recalcular e atualizar valor_total da venda no banco
    const currentVendaId = vendaIdRef.current || vendaId
    if (currentVendaId) {
      const novoTotal = itens
        .filter((i) => !i.cancelado && i.id !== itemId)
        .reduce((sum, i) => sum + i.preco_final, 0)

      const { error: erroUpdate } = await supabase
        .from("vendas")
        .update({ valor_total: novoTotal })
        .eq("id", currentVendaId)

      if (erroUpdate) {
        console.error("[v0] Erro ao atualizar valor_total da venda:", erroUpdate)
      }
    }
    
    // Zerar desconto quando item for cancelado (conforme regra de negocio)
    if (descontoTotalAplicado > 0) {
      setDescontoTotalAplicado(0)
      setDescontoCupom(0)
      // Recalcular totais dos itens sem desconto
      setItens((prevItens) => {
        const itensAtualizados = prevItens.map((item) => {
          if (item.cancelado || item.id === itemId) return item
          return {
            ...item,
            desconto_percentual: 0,
            desconto_valor: 0,
            total: item.preco_unitario * item.quantidade
          }
        })
        
        // Atualizar valor_total da venda no banco SEM desconto
        const totalSemDesconto = itensAtualizados
          .filter((i) => !i.cancelado && i.id !== itemId)
          .reduce((sum, i) => sum + (i.preco_unitario * i.quantidade), 0)
        
        const currentVId = vendaIdRef.current || vendaId
        if (currentVId) {
          supabase
            .from("vendas")
            .update({ valor_total: totalSemDesconto, valor_desconto: 0 })
            .eq("id", currentVId)
            .then(({ error: e }) => {
              if (e) console.error("[v0] Erro ao atualizar total sem desconto:", e)
            })
        }
        
        return itensAtualizados
      })
      alert("Desconto foi zerado pois um item foi cancelado.")
    }
    
    return true
  }

  const cancelarCupom = async () => {
    // F9 - Abrir dialog com os últimos 5 cupons finalizados deste caixa
    try {
      const caixaIdAtual = caixa?.id || localStorage.getItem("pdv_caixa_id")
      const url = `/api/vendas/ultimos-cupons?status=FINALIZADO&limit=5${caixaIdAtual ? `&caixa_id=${caixaIdAtual}` : ""}`
      
      const response = await fetch(url)
      const data = await response.json()
      
      if (!response.ok) {
        alert("Erro ao buscar cupons: " + (data.error || "Erro desconhecido"))
        return
      }
      
      if (data.cupons && data.cupons.length > 0) {
        setUltimosCupons(data.cupons)
        setShowCancelarCupomDialog(true)
      } else {
        alert("Nenhum cupom finalizado encontrado para cancelar neste caixa.")
      }
    } catch (err) {
      console.error("[v0] Erro ao buscar cupons:", err)
      alert("Erro ao buscar cupons para cancelar.")
    }
  }

  // F1 - Reimprimir Cupom (somente FINALIZADOS - cancelados nao aparecem)
  const reimprimirCupom = async () => {
    try {
      const caixaIdAtual = caixa?.id || localStorage.getItem("pdv_caixa_id")
      const url = `/api/vendas/ultimos-cupons?status=FINALIZADO&limit=5${caixaIdAtual ? `&caixa_id=${caixaIdAtual}` : ""}`
      
      const response = await fetch(url)
      const data = await response.json()
      
      if (!response.ok) {
        alert("Erro ao buscar cupons: " + (data.error || "Erro desconhecido"))
        return
      }
      
      if (data.cupons && data.cupons.length > 0) {
        setCuponsParaReimprimir(data.cupons)
        setShowReimprimirDialog(true)
      } else {
        alert("Nenhum cupom encontrado para reimprimir neste caixa.")
      }
    } catch (err) {
      console.error("[v0] Erro ao buscar cupons:", err)
      alert("Erro ao buscar cupons para reimprimir.")
    }
  }

  const executarReimpressao = async (cupom: any) => {
    const modoImpressao = localStorage.getItem("pdv_modo_impressao")
    
    // Se for modo pastalocal, usar a funcao de impressao via pasta
    if (modoImpressao === "pastalocal") {
      try {
        const numeroArquivo = `REIMP_${(cupom.numero_cupom || 0).toString().padStart(6, "0")}`
        
        // Buscar XML na tabela notas_fiscais pelo venda_id OU pela chave de acesso
        const supabase = (await import("@/lib/supabase/client")).createBrowserClient()
        
        // Tentar buscar por venda_id primeiro
        type NFAssinatura = {
          xml_assinado?: string | null
          chave_acesso?: string | null
          protocolo_autorizacao?: string | null
          numero?: string | number | null
          serie?: string | number | null
          qrcode_url?: string | null
        }
        let notaFiscal: NFAssinatura | null = null
        const { data: nfPorVenda } = await supabase
          .from("notas_fiscais")
          .select("xml_assinado, chave_acesso, protocolo_autorizacao, numero, serie, qrcode_url")
          .eq("venda_id", cupom.id)
          .eq("status", "AUTORIZADA")
          .single()
        
        if (nfPorVenda?.xml_assinado) {
          notaFiscal = nfPorVenda
        } else if (cupom.nfce_chave || cupom.nfce_chave_acesso) {
          // Tentar buscar pela chave de acesso
          const chave = cupom.nfce_chave || cupom.nfce_chave_acesso
          const { data: nfPorChave } = await supabase
            .from("notas_fiscais")
            .select("xml_assinado, chave_acesso, protocolo_autorizacao, numero, serie, qrcode_url")
            .eq("chave_acesso", chave)
            .eq("status", "AUTORIZADA")
            .single()
          if (nfPorChave?.xml_assinado) {
            notaFiscal = nfPorChave
          }
        }
        
        if (notaFiscal?.xml_assinado) {
          // Encontrou XML da NFC-e - cupom FISCAL - salvar como XML
          await imprimirCupomViaPasta(numeroArquivo, notaFiscal.xml_assinado, "xml")
        } else if (notaFiscal?.chave_acesso) {
          // Tem nota fiscal mas sem XML - gerar DANFE NFC-e em TXT
          const { formatarCupomTexto } = await import("@/lib/print-queue")
          const cupomTxt = formatarCupomTexto({
            empresa: {
              razao_social: empresa?.razao_social || "",
              cnpj: empresa?.cnpj || "",
              inscricao_estadual: empresa?.inscricao_estadual,
              endereco: empresa?.endereco,
              bairro: empresa?.bairro,
              cidade: empresa?.cidade,
              uf: empresa?.uf
            },
            filial: filial ? {
              nome_fantasia: filial.nome,
              endereco: filial.logradouro,
              bairro: filial.bairro,
              cidade: filial.cidade,
              uf: filial.uf
            } : undefined,
            venda: {
              numero: cupom.numero_cupom,
              data_venda: cupom.data_venda,
              valor_subtotal: cupom.valor_subtotal || cupom.valor_total,
              valor_desconto: cupom.valor_desconto || 0,
              valor_total: cupom.valor_total
            },
            itens: (cupom.vendas_itens || []).map((item: any, idx: number) => ({
              produto: { descricao: item.produtos?.descricao || item.descricao_produto || "" },
              descricao_produto: item.produtos?.descricao || item.descricao_produto || "",
              quantidade: Number(item.quantidade),
              preco_unitario: Number(item.preco_unitario),
              valor_total: Number(item.preco_total || 0),
              codigo: item.produtos?.codigo || ""
            })),
            pagamentos: (cupom.vendas_pagamentos || []).map((p: any) => ({
              forma: p.formas_pagamento?.descricao || "PAGAMENTO",
              valor: Number(p.valor)
            })),
            operador: { nome: cupom.operadores?.nome || operador?.nome || "" },
            caixa: { numero: cupom.caixas?.numero || caixa?.numero || 1 },
            troco: 0,
            nfce: {
              chave_acesso: notaFiscal.chave_acesso ?? undefined,
              protocolo: notaFiscal.protocolo_autorizacao ?? undefined,
              numero:
                notaFiscal.numero === null || notaFiscal.numero === undefined
                  ? undefined
                  : Number(notaFiscal.numero),
              qrcode_url: notaFiscal.qrcode_url ?? undefined,
            }
          })
          await imprimirCupomViaPasta(numeroArquivo, cupomTxt + "\n\n*** REIMPRESSAO ***\n", "txt")
        } else {
          // NAO FISCAL - usar TXT
          const { gerarCupomVendaNaoFiscal } = await import("@/lib/pdv/geradores-txt")
          
          const empresaData = {
            razao_social: empresa?.razao_social || empresa?.nome_fantasia || "EMPRESA",
            cnpj: empresa?.cnpj || "",
            inscricao_estadual: empresa?.inscricao_estadual,
            endereco: empresa?.endereco,
            bairro: empresa?.bairro,
            cidade: empresa?.cidade,
            uf: empresa?.uf
          }
          const filialData = filial ? {
            nome_fantasia: filial.nome,
            endereco: filial.logradouro,
            bairro: filial.bairro,
            cidade: filial.cidade,
            uf: filial.uf
          } : null
          const vendaData = {
            numero: cupom.numero_cupom || 0,
            data_venda: cupom.data_venda,
            valor_subtotal: cupom.valor_subtotal || cupom.valor_total,
            valor_desconto: cupom.valor_desconto || 0,
            valor_acrescimo: cupom.valor_acrescimo || 0,
            valor_total: cupom.valor_total
          }
          const itensData = (cupom.vendas_itens || []).filter((item: any) => !item.cancelado).map((item: any, idx: number) => ({
            sequencia: idx + 1,
            codigo_produto: item.produtos?.codigo || "",
            descricao: item.produtos?.descricao || item.descricao_produto || "",
            quantidade: Number(item.quantidade),
            unidade: item.produtos?.unidade || "UN",
            preco_unitario: Number(item.preco_unitario),
            valor_total: Number(item.preco_total || item.preco_final || 0)
          }))
          const operadorData = { nome: cupom.operadores?.nome || operador?.nome || "", codigo: cupom.operadores?.codigo || operador?.codigo || "" }
          const pagamentosData = (cupom.vendas_pagamentos || []).map((pag: any) => {
            const formaPag = formasPagamento.find((f: any) => f.id === pag.forma_pagamento_id)
            return {
              forma: formaPag?.descricao?.toUpperCase() || pag.formas_pagamento?.descricao?.toUpperCase() || "PAGAMENTO",
              valor: Number(pag.valor)
            }
          })
          const caixaData = { numero: cupom.caixas?.numero || caixa?.numero || 1 }
          const numeroControle = String(cupom.numero_cupom || 0).padStart(6, "0")
          
          const cupomTxt = gerarCupomVendaNaoFiscal(
            empresaData,
            filialData,
            vendaData,
            itensData,
            operadorData,
            pagamentosData,
            caixaData,
            numeroControle
          )
          await imprimirCupomViaPasta(numeroArquivo, cupomTxt + "\n\n*** REIMPRESSAO ***\n", "txt")
        }
        
        setShowReimprimirDialog(false)
        return // IMPORTANTE: sai da funcao para nao executar o iframe
      } catch (err) {
        console.error("Erro ao reimprimir via pasta:", err)
        // Se falhar, continua para tentar via iframe
      }
    }
    
    // Tentar modo USB/Serial se configurado
    if (modoImpressao === "usb" || modoImpressao === "serial") {
      try {
        const escPosModule = await import("@/lib/escpos-printer")
        const printer = escPosModule.getImpressoraConectada()
        const gerarCupomFn = escPosModule.gerarCupomEscPos
        
        if (printer && gerarCupomFn) {
          const cupomEscPos = gerarCupomFn({
            empresa: {
              razao_social: empresa?.razao_social ?? empresa?.nome_fantasia ?? "",
              nome_fantasia: empresa?.nome_fantasia,
              cnpj: empresa?.cnpj ?? "",
              inscricao_estadual: empresa?.inscricao_estadual,
              telefone: empresa?.telefone,
            },
            filial: filial || undefined,
            venda: {
              numero: cupom.numero_cupom || 0,
              data_venda: cupom.data_venda,
              valor_subtotal: cupom.valor_subtotal || cupom.valor_total,
              valor_desconto: cupom.valor_desconto || 0,
              valor_total: cupom.valor_total,
            },
            itens: (cupom.vendas_itens || []).filter((item: any) => !item.cancelado).map((item: any) => ({
              descricao: item.produtos?.descricao || item.descricao_produto || "",
              quantidade: Number(item.quantidade),
              preco_unitario: Number(item.preco_unitario),
              valor_total: Number(item.preco_total || item.preco_final || 0),
            })),
            pagamentos: (cupom.vendas_pagamentos || []).map((pag: any) => {
              const formaPag = formasPagamento.find((f: any) => f.id === pag.forma_pagamento_id)
              return { forma: formaPag?.descricao || "PAGAMENTO", valor: Number(pag.valor) }
            }),
            operador: {
              nome: cupom.operadores?.nome || operador?.nome || "",
              codigo: cupom.operadores?.codigo ?? operador?.codigo ?? "",
            },
            caixa: { numero: cupom.caixas?.numero || caixa?.numero || 1 },
          })
          
          // Adicionar texto de reimpressao
          cupomEscPos.textLine("--------------------------------")
          cupomEscPos.textLine("      *** REIMPRESSAO ***")
          cupomEscPos.cut()
          
          await printer.sendRaw(cupomEscPos.getBuffer())
          setShowReimprimirDialog(false)
          return
        }
      } catch (err) {
        console.error("[v0] Erro ao reimprimir via USB/Serial:", err)
        // Continua para iframe
      }
    }
    
    // Usar iframe oculto (modo dialog/silenciosa - mostra caixa de dialogo do Windows a menos que Chrome esteja em modo Kiosk)
    const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString("pt-BR")
    const formatTime = (dateString: string) => new Date(dateString).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    const linhaTracejada = "----------------------------------------"
    const valorTributos = cupom.valor_total * 0.45
    
    // Verificar se e NFC-e (cupom fiscal)
    const ehNFCe = cupom.nfce_status === "AUTORIZADA" && cupom.nfce_chave_acesso
    const chaveAcesso = cupom.nfce_chave_acesso || ""
    const protocolo = cupom.nfce_protocolo || ""
    const qrcodeUrl = cupom.nfce_qrcode_url || ""
    
    // CPF/CNPJ do consumidor
    const cpfCnpjConsumidor = cupom.cpf_cnpj_consumidor || ""
    const cpfCnpjFormatado = cpfCnpjConsumidor.length === 11 
      ? cpfCnpjConsumidor.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
      : cpfCnpjConsumidor.length === 14 
        ? cpfCnpjConsumidor.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
        : cpfCnpjConsumidor
    
    // Filtrar itens cancelados - itens cancelados NAO devem aparecer na reimpressao
    const itensAtivos = (cupom.vendas_itens || []).filter((item: any) => !item.cancelado)
    const itensHtml = itensAtivos.map((item: any, index: number) => `
      <div style="display:flex;justify-content:space-between;font-size:9px;">
        <span style="width:18px">${String(index + 1).padStart(2, "0")}</span>
        <span style="flex:1;max-width:100px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${(item.produtos?.descricao || item.descricao_produto || "").substring(0, 12)}</span>
        <span style="width:55px;text-align:right">${Number(item.quantidade).toFixed(0)}x ${formatCurrency(item.preco_unitario)}</span>
        <span style="width:50px;text-align:right">${formatCurrency(item.preco_total || item.preco_final || 0)}</span>
      </div>
    `).join("") || ""
    
    const pagamentosHtml = cupom.vendas_pagamentos?.map((pag: any) => {
      const formaPag = formasPagamento.find((f: any) => f.id === pag.forma_pagamento_id)
      const nomeFormaPag = formaPag?.descricao?.toUpperCase() || pag.formas_pagamento?.descricao?.toUpperCase() || "PAGAMENTO"
      return `
      <div style="display:flex;justify-content:space-between;font-size:10px;">
        <span>${nomeFormaPag}</span>
        <span>${formatCurrency(pag.valor)}</span>
      </div>
    `}).join("") || ""
    
    // Bloco de NFC-e com QR Code (se for cupom fiscal)
    const nfceHtml = ehNFCe ? `
      <div style="font-size:8px;margin-top:3px">${linhaTracejada}</div>
      <div style="text-align:center;font-size:9px;font-weight:bold">NFC-e - DOCUMENTO FISCAL</div>
      <div style="text-align:center;font-size:8px">Consulte pela Chave de Acesso em:</div>
      <div style="text-align:center;font-size:7px;word-break:break-all">www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica</div>
      <div style="text-align:center;margin:5px 0">
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(qrcodeUrl || `https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?chNFe=${chaveAcesso}`)}" 
             style="width:120px;height:120px" alt="QR Code NFC-e" />
      </div>
      <div style="font-size:7px;text-align:center;word-break:break-all">
        <strong>Chave de Acesso:</strong><br/>
        ${chaveAcesso.replace(/(.{4})/g, "$1 ").trim()}
      </div>
      <div style="font-size:7px;text-align:center;margin-top:2px">
        <strong>Protocolo:</strong> ${protocolo}
      </div>
      ${cpfCnpjFormatado ? `
        <div style="font-size:8px;text-align:center;margin-top:3px">
          <strong>Consumidor:</strong> CPF/CNPJ: ${cpfCnpjFormatado}
        </div>
      ` : `
        <div style="font-size:8px;text-align:center;margin-top:3px">
          Consumidor nao identificado
        </div>
      `}
    ` : (cpfCnpjFormatado ? `
      <div style="font-size:8px;margin-top:3px">${linhaTracejada}</div>
      <div style="font-size:8px;text-align:center">
        <strong>CPF/CNPJ na Nota:</strong> ${cpfCnpjFormatado}
      </div>
    ` : "")
    
    const cupomHtml = `
      <!-- Cabecalho -->
      <div style="text-align:center;margin-bottom:2px">
        <div style="font-size:12px">${empresa?.nome_fantasia || empresa?.razao_social || "EMPRESA"}</div>
        ${filial?.nome ? `<div style="font-size:9px">${filial.nome}</div>` : ""}
        ${filial?.logradouro ? `<div style="font-size:9px">${filial.logradouro}${filial.numero ? `, ${filial.numero}` : ""}${filial.bairro ? ` - ${filial.bairro}` : ""}</div>` : ""}
        ${filial?.cidade ? `<div style="font-size:9px">${filial.cidade}${filial.uf ? `/${filial.uf}` : ""}${filial.cep ? ` - ${filial.cep}` : ""}</div>` : ""}
        ${filial?.telefone ? `<div style="font-size:9px">Fone: ${filial.telefone}</div>` : ""}
        <div style="display:flex;justify-content:space-between;font-size:8px;margin-top:2px">
          <span>CNPJ: ${filial?.cnpj || empresa?.cnpj || ""}</span>
          <span>IE: ${filial?.inscricao_estadual || empresa?.inscricao_estadual || "ISENTO"}</span>
        </div>
      </div>
      ${ehNFCe ? `<div style="text-align:center;font-size:9px;font-weight:bold;background:#000;color:#fff;padding:2px">DANFE NFC-e - Doc Auxiliar da NF-e Consumidor</div>` : ""}
      <div style="font-size:9px">${linhaTracejada}</div>
      <div style="font-size:9px"># |COD|DESC| QTD| VLR R$| V.ITEM</div>
      <div style="font-size:9px">${linhaTracejada}</div>
      ${itensHtml}
      <div style="margin-top:4px;border-top:1px solid #000;padding-top:2px">
        <div style="display:flex;justify-content:space-between;font-size:10px"><span>SUBTOTAL</span><span>${formatCurrency(cupom.valor_subtotal || cupom.valor_total)}</span></div>
        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:bold"><span>TOTAL</span><span>${formatCurrency(cupom.valor_total)}</span></div>
      </div>
      <div style="margin-top:4px">
        <div style="font-size:9px;font-weight:bold">FORMA DE PAGAMENTO</div>
        ${pagamentosHtml}
      </div>
      <div style="font-size:8px;margin-top:2px">${linhaTracejada}</div>
      <div style="text-align:center;font-size:8px">Tributos aprox: R$ ${formatCurrency(valorTributos)}</div>
      <div style="text-align:center;font-size:10px;margin:2px 0">OBRIGADO E VOLTE SEMPRE</div>
      ${nfceHtml}
      <div style="font-size:8px">${linhaTracejada}</div>
      <div style="font-size:8px">
        <div style="display:flex;justify-content:space-between">
          <span>CTRL:${String(cupom.numero_cupom || 0).toString().padStart(6, "0")}</span>
          <span>Op:${(cupom.operadores?.nome || "").substring(0, 10).toUpperCase()}</span>
        </div>
        <div style="display:flex;justify-content:space-between">
          <span>PDV:${String(cupom.caixas?.numero || 1).padStart(2, "0")}</span>
          <span>${formatDate(cupom.data_venda)} ${formatTime(cupom.data_venda)}</span>
        </div>
      </div>
      <div style="font-size:8px;margin-top:3px">${linhaTracejada}</div>
      <div style="text-align:center;font-size:10px;font-weight:bold;margin-top:5px">*** REIMPRESSAO ***</div>
    `
    
    // Usar iframe oculto (igual ao cupom normal)
    const iframe = document.createElement("iframe")
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0"
    document.body.appendChild(iframe)
    
    const doc = iframe.contentDocument || iframe.contentWindow?.document
    if (doc) {
      doc.open()
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Cupom-${cupom.numero_cupom || cupom.id}</title>
            <style>
              @page { size: 80mm auto; margin: 0mm; }
              @media print { html, body { width: 80mm !important; margin: 0 !important; padding: 0 !important; } }
              * { box-sizing: border-box; font-family: 'Courier New', Courier, monospace !important; font-weight: bold !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              body { font-size: 12px; line-height: 1.4; margin: 0; padding: 2mm; width: 80mm; }
            </style>
          </head>
          <body>${cupomHtml}</body>
        </html>
      `)
      doc.close()
      
      setTimeout(() => {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
        setTimeout(() => {
          try { document.body.removeChild(iframe) } catch {}
        }, 2000)
      }, 250)
    }
    
    setShowReimprimirDialog(false)
  }
  
  const confirmarCancelamentoCupom = async (cupomId: string) => {
    const motivo = prompt("Motivo do cancelamento (minimo 15 caracteres):")
    if (!motivo || motivo.trim().length < 15) {
      alert("Informe o motivo do cancelamento (minimo 15 caracteres)")
      return
    }
    
    // Usar API para cancelar (evita problemas de RLS)
    // A API tambem cancela a NFC-e na SEFAZ se existir
    try {
      const response = await fetch("/api/vendas/cancelar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendaId: cupomId, motivo }),
      })
      
      const data = await response.json()
      
      if (!response.ok || data.error) {
        console.error("[v0] Erro ao cancelar:", data.error)
        alert("Erro ao cancelar cupom: " + (data.error || "Erro desconhecido"))
        return
      }

      // Imprimir comprovante de cancelamento
      try {
        const modoImpressao = localStorage.getItem("pdv_modo_impressao")
        
        // Buscar dados da venda cancelada para o comprovante
        const supabase = createBrowserClient()
        const { data: vendaCancelada } = await supabase
          .from("vendas")
          .select("numero_cupom, data_venda, valor_total")
          .eq("id", cupomId)
          .single()
        
        if (vendaCancelada && empresa) {
          if (modoImpressao === "pastalocal") {
            const comprovanteTxt = formatarComprovanteCancelamento({
              empresa: {
                razao_social: empresa.razao_social || empresa.nome_fantasia || "Empresa",
                cnpj: empresa.cnpj || "",
                inscricao_estadual: empresa.inscricao_estadual,
                endereco: empresa.endereco,
                bairro: empresa.bairro,
                cidade: empresa.cidade,
                uf: empresa.uf
              },
              filial: filial ? {
                nome_fantasia: filial.nome,
                endereco: filial.logradouro,
                bairro: filial.bairro,
                cidade: filial.cidade,
                uf: filial.uf
              } : null,
              vendaOriginal: {
                numero: vendaCancelada.numero_cupom || 0,
                data_venda: vendaCancelada.data_venda,
                valor_total: vendaCancelada.valor_total
              },
              operador: { nome: operador.nome, codigo: operador.codigo },
              caixa: { numero: caixa?.numero || 1 },
              motivo: motivo,
              supervisorAutorizou: undefined
            })
            
            const numeroArquivo = `CANCEL_${(vendaCancelada.numero_cupom || 0).toString().padStart(6, "0")}`
            await imprimirCupomViaPasta(numeroArquivo, comprovanteTxt, "txt")
          } else {
            // Impressao direta via navegador - IGUAL ao cupom normal
            const formatCurrency = (value: number) => value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            const formatDate = (dateString: string) => new Date(dateString).toLocaleDateString("pt-BR")
            const formatTime = (dateString: string) => new Date(dateString).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
            const linhaTracejada = "........................................"
            const agora = new Date()
            
            const printWindow = window.open("", "_blank", "width=302,height=600")
            if (printWindow) {
              printWindow.document.write(`
                <html>
                  <head>
                    <title>Cancelamento-${vendaCancelada.numero_cupom || 0}</title>
                    <style>
                      @page { size: 80mm auto; margin: 0; }
                      @media print { html, body { width: 80mm; margin: 0; padding: 0; } }
                      body { font-family: 'Courier New', monospace; font-size: 10px; line-height: 1.2; margin: 0; padding: 2mm; width: 80mm; font-weight: bold; }
                    </style>
                  </head>
                  <body>
                    <div style="text-align:center;margin-bottom:2px">
                      <div style="font-size:12px">${empresa?.nome_fantasia || empresa?.razao_social || "EMPRESA"}</div>
                      ${filial?.nome ? `<div style="font-size:9px">${filial.nome}</div>` : ""}
                      <div style="display:flex;justify-content:space-between;font-size:8px;margin-top:2px">
                        <span>CNPJ: ${filial?.cnpj || empresa?.cnpj || ""}</span>
                        <span>IE: ${filial?.inscricao_estadual || empresa?.inscricao_estadual || "ISENTO"}</span>
                      </div>
                    </div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                    <div style="text-align:center;font-size:12px;font-weight:bold;background:#000;color:#fff;padding:4px">*** CANCELAMENTO DE CUPOM ***</div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                    <div style="margin:8px 0">
                      <div style="font-size:10px"><strong>Data Cancel.:</strong> ${formatDate(agora.toISOString())} ${formatTime(agora.toISOString())}</div>
                    </div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                    <div style="text-align:center;font-size:10px;font-weight:bold">DADOS DO CUPOM CANCELADO</div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                    <div style="margin:4px 0">
                      <div style="display:flex;justify-content:space-between;font-size:10px">
                        <span>Numero:</span>
                        <span>${vendaCancelada.numero_cupom || 0}</span>
                      </div>
                      <div style="display:flex;justify-content:space-between;font-size:10px">
                        <span>Data Original:</span>
                        <span>${formatDate(vendaCancelada.data_venda)} ${formatTime(vendaCancelada.data_venda)}</span>
                      </div>
                      <div style="display:flex;justify-content:space-between;font-size:10px">
                        <span>Valor:</span>
                        <span>R$ ${formatCurrency(vendaCancelada.valor_total)}</span>
                      </div>
                    </div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                    <div style="margin:4px 0">
                      <div style="font-size:9px"><strong>Motivo:</strong></div>
                      <div style="font-size:9px">${motivo}</div>
                    </div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                    <div style="margin:8px 0">
                      <div style="font-size:9px"><strong>Operador:</strong> ${operador.codigo}-${operador.nome.substring(0, 15)}</div>
                      <div style="font-size:9px"><strong>Caixa:</strong> ${String(caixa?.numero || 1).padStart(3, "0")}</div>
                    </div>
                    <div style="margin-top:20px;text-align:center">
                      <div style="border-top:1px solid #000;width:70%;margin:0 auto;padding-top:4px;font-size:8px">Assinatura do Responsavel</div>
                    </div>
                    <div style="font-size:8px;margin-top:10px">${linhaTracejada}</div>
                    <div style="text-align:center;font-size:8px">${formatDate(agora.toISOString())} ${formatTime(agora.toISOString())}</div>
                    <div style="font-size:8px">${linhaTracejada}</div>
                  </body>
                </html>
              `)
              printWindow.document.close()
              printWindow.focus()
              setTimeout(() => { printWindow.print(); printWindow.close() }, 250)
            }
          }
        }
      } catch (errPrint) {
        console.error("[v0] Erro ao imprimir comprovante cancelamento:", errPrint)
        // Nao bloqueia o fluxo
      }
      
      // Mostrar resultado do cancelamento da NFC-e
      if (data.tinha_nfce) {
        if (data.nfce_cancelada) {
          alert("Cupom cancelado com sucesso!\n\nNFC-e cancelada na SEFAZ.")
        } else if (data.nfce_erro) {
          alert(`Cupom cancelado, porem a NFC-e NAO foi cancelada na SEFAZ.\n\nMotivo: ${data.nfce_erro}\n\nFaca o cancelamento manual no portal da SEFAZ.`)
        }
      } else {
        alert("Cupom cancelado com sucesso!")
      }
    } catch (err) {
      console.error("[v0] Erro ao cancelar cupom:", err)
      alert("Erro ao cancelar cupom")
      return
    }

    // Se o cupom cancelado e o atual, limpar tela
    if (cupomId === vendaId) {
      setStatusVenda("CANCELADO")
      setItens([])
      vendaIdRef.current = null
      setVendaId(null)
      setCodigoBarras("")
      setDescontoNoFechamento(0)
      setDescontoTotalAplicado(0)
      setDescontoCupom(0)
      setItemSelecionado(null)
      setUltimoProdutoAdicionado(null)
    }
    
    setShowCancelarCupomDialog(false)
    setCupomParaCancelar(null)
  }

  const finalizarVenda = () => {
    // Usar o ref que e sincrono, ou o estado
    let vendaIdAtual = vendaIdRef.current || vendaId
    
    // Se ainda nao temos, tentar recuperar do primeiro item
    if (!vendaIdAtual && itens.length > 0) {
      const primeiroItem = itens[0] as any
      // Tentar diferentes nomes de campo
      const idFromItem = primeiroItem?.venda_id || primeiroItem?.vendaId || primeiroItem?.id_venda
      if (idFromItem) {
        vendaIdAtual = idFromItem
        vendaIdRef.current = vendaIdAtual
        setVendaId(vendaIdAtual)
      }
    }
    
    // Verificar se temos itens ativos
    const itensAtivos = itens.filter((i) => !i.cancelado)
    if (itensAtivos.length === 0) {
      alert("Adicione itens antes de finalizar a venda")
      return
    }
    
    // Se ainda nao temos vendaId mas temos itens, algo esta errado
    // Vamos pegar o venda_id do banco consultando o item
    if (!vendaIdAtual) {
      // Ultima tentativa: usar qualquer venda_id dos itens
      for (const item of itens) {
        const itemAny = item as any
        if (itemAny.venda_id) {
          vendaIdAtual = itemAny.venda_id
          vendaIdRef.current = vendaIdAtual
          setVendaId(vendaIdAtual)
          break
        }
      }
    }
    
    if (!vendaIdAtual) {
      // Montar mensagem detalhada do que está faltando
      const problemas: string[] = []
      if (!vendaId && !vendaIdRef.current) problemas.push("- ID da venda nao foi gerado")
      if (!caixa?.id) problemas.push("- Caixa nao foi aberto")
      if (!operador.id) problemas.push("- Operador nao esta logado")
      if (!filial?.id) problemas.push("- Filial nao foi selecionada")
      if (!empresaId) problemas.push("- Empresa nao identificada")
      
      const msgDetalhada = problemas.length > 0 
        ? `Erro: Venda nao foi criada corretamente.\n\nProblemas identificados:\n${problemas.join("\n")}\n\nSolucao: Faca logout e login novamente, ou recarregue a pagina.`
        : "Erro: Venda nao foi criada corretamente. Tente adicionar o produto novamente."
      
      alert(msgDetalhada)
      return
    }
    
    setShowFinalizarDialog(true)
  }

  const handleFinalizarVendaSuccess = () => {
    // Venda finalizada - limpar tudo para evitar que cupom volte ao recarregar
    setShowFinalizarDialog(false)
    setItens([]) // Limpa itens da tela
    setCodigoBarras("")
    setDescontoNoFechamento(0)
    setDescontoTotalAplicado(0)
    setDescontoCupom(0)
    setItemSelecionado(null)
    setUltimoProdutoAdicionado(null)
setStatusVenda("FINALIZADO")
  // IMPORTANTE: Limpar vendaId para evitar que a venda seja recarregada ao voltar ao PDV
  // O F9 vai buscar os últimos cupons do caixa diretamente do banco
  setVendaId(null)
  vendaIdRef.current = null
  setVenda(null)
  
  // PRE-CRIAR próxima venda em background para manter performance
  setTimeout(() => {
    preCriarVendaEmBackground(caixa, operador, filial)
  }, 500)
  }

  /** DescontoDialog já persiste em `vendas_itens`; aqui só sincroniza estado e totais da venda. */
  const handleDescontoSucesso = async (itemId: string, descontoValor?: number, tipoDesconto?: "PERCENTUAL" | "VALOR") => {
    console.log("[v0] Desconto aplicado com sucesso:", { itemId, descontoValor, tipoDesconto })

    const supabase = createClient()

    const { data: itemOriginal, error: errorFetch } = await supabase
      .from("vendas_itens")
      .select("*")
      .eq("id", itemId)
      .single()

    if (errorFetch || !itemOriginal) {
      console.error("[v0] Erro ao buscar item após desconto:", errorFetch)
      alert("Erro ao processar desconto.")
      return
    }

    setItens((prevItens) => {
      const next = prevItens.map((i) =>
        i.id === itemId
          ? {
              ...i,
              desconto: Number(itemOriginal.desconto ?? 0),
              preco_final: Number(itemOriginal.preco_final ?? 0),
              preco_total:
                itemOriginal.preco_total != null ? Number(itemOriginal.preco_total) : i.preco_total,
            }
          : i,
      )
      const lineSubtotal = (row: ItemVenda) =>
        Number(row.preco_total != null ? row.preco_total : row.quantidade * row.preco_unitario)
      const currentSubtotal = next.reduce((sum, item) => sum + lineSubtotal(item), 0)
      const currentTotalDiscount = next.reduce((sum, item) => sum + Number(item.desconto || 0), 0)
      const currentTotal = currentSubtotal - currentTotalDiscount
      const vid = vendaIdRef.current ?? vendaId
      queueMicrotask(() => {
        if (!vid) return
        void supabase
          .from("vendas")
          .update({
            valor_subtotal: currentSubtotal,
            valor_desconto: currentTotalDiscount,
            valor_total: currentTotal,
          })
          .eq("id", vid)
      })
      return next
    })

    setShowDescontoDialog(false)
    setItemSelecionado(null)
  }

  const carregarDados = async () => {
    const supabase = createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      // IMPORTANTE: A empresa já veio correta do servidor (empresaInicial)
      // Não devemos sobrescrever com dados do operador pois pode estar vazia ou incorreta
      
      // Usar a empresa que já foi passada do servidor (empresaInicial)
      const empresaIdCorreta = empresaInicial?.id
      
      if (!empresaIdCorreta) {
        console.error("[v0] Empresa não foi passada do servidor!")
        return
      }
      
      // Buscar operador APENAS da empresa correta (não de qualquer empresa)
      const { data: operadorData } = await supabase
        .from("operadores")
        .select("*, empresas(razao_social, nome_fantasia, logotipo)")
        .eq("auth_user_id", user.id)
        .eq("empresa_id", empresaIdCorreta)
        .maybeSingle()

      if (operadorData) {
        setOperador({
          id: operadorData.id,
          nome: operadorData.nome,
          codigo: operadorData.codigo,
          empresa_id: operadorData.empresa_id,
          perm_desconto: operadorData.perm_desconto,
          perm_cancelamento_item: operadorData.perm_cancelamento_item,
          perm_cancelamento_cupom: operadorData.perm_cancelamento_cupom,
          nivel_acesso: operadorData.nivel_acesso,
        })

        // Atualizar apenas o logotipo se não tiver na empresaInicial
        if (operadorData.empresas?.logotipo && !empresaInicial?.logotipo) {
          setEmpresa((prev) => ({
            ...prev,
            logotipo: operadorData.empresas.logotipo,
          }))
        }
      }
      
      // Buscar parametros da empresa correta (usa_comanda, etc)
      const { data: parametros } = await supabase
        .from("parametros_compartilhamento")
        .select("usa_comanda, usa_producao")
        .eq("empresa_id", empresaIdCorreta)
        .maybeSingle()
      
      if (parametros) {
        setUsaComanda(parametros.usa_comanda === true)
      }
    }
  }

  useEffect(() => {
    carregarDados()
  }, [])

  useEffect(() => {
    // Se o caixa ainda não foi aberto e o operador já está carregado, tentar abrir o dialog de abrir caixa
    if (!caixa && operador.id) {
      setShowAbrirCaixaDialog(true)
    }
  }, [operador, caixa])

  useEffect(() => {
    const buscarVendaAberta = async () => {
      if (!operador.id || !caixa?.id || !caixa?.data_abertura) return

      const supabase = createClient()

      // Buscar venda ABERTO deste operador neste caixa na sessao atual (apos data_abertura do caixa)
      const { data: vendaAberta, error } = await supabase
        .from("vendas")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("caixa_id", caixa.id)
        .eq("operador_id", operador.id)
        .eq("status", "ABERTO")
        .gte("data_venda", caixa.data_abertura) // Apenas vendas DEPOIS da abertura do caixa atual
        .order("data_venda", { ascending: false })
        .limit(1)
        .single()

      if (!error && vendaAberta) {
        // Verificar se a venda nao e muito antiga (mais de 1 hora sem finalizacao)
        const dataVenda = new Date(vendaAberta.data_venda)
        const agora = new Date()
        const diffHoras = (agora.getTime() - dataVenda.getTime()) / (1000 * 60 * 60)
        
        // Se a venda tiver mais de 2 horas sem atividade, nao carrega (evita lixo)
        if (diffHoras > 2) {
          console.log("[v0] Venda muito antiga, ignorando:", vendaAberta.id)
          return
        }
        
        console.log("[v0] Venda aberta encontrada:", vendaAberta.id)
        setVendaId(vendaAberta.id)
        vendaIdRef.current = vendaAberta.id
        setVenda(vendaAberta)
        setStatusVenda("ABERTO")

        // Buscar os itens da venda
        const { data: itensDaVenda } = await supabase
          .from("vendas_itens")
          .select("*")
          .eq("venda_id", vendaAberta.id)
          .eq("cancelado", false) // Apenas itens nao cancelados
          .order("sequencia")

        if (itensDaVenda && itensDaVenda.length > 0) {
          setItens(itensDaVenda)
        }
      }
    }

    buscarVendaAberta()
  }, [operador.id, caixa?.id, caixa?.data_abertura, empresaId])

  // Se nao tem caixa OU operador nao esta logado, abrir dialog de abertura
  // Isso garante que sempre pede login quando o operador volta ao PDV
  if (!caixa || !operadorLogado) {
    return (
      <div className="min-h-screen" style={{ backgroundColor: "#006699" }}>
        {/* Dialog de abertura abre automaticamente - sem tela "Caixa Fechado" */}
        <AberturaCaixaUnificado
          open={true}
          empresaId={empresa?.id || ""}
          empresaNome={empresa?.nome_fantasia || empresa?.razao_social}
          caixaExistente={caixa} // Passa caixa existente para pular etapa de valor
  onSuccess={(novoCaixa, novoOperador, novaFilial) => {
    setCaixa(novoCaixa)
    // Salvar caixa_id no localStorage para filtros
    if (novoCaixa?.id) {
      localStorage.setItem("pdv_caixa_id", novoCaixa.id)
    }
    setOperador(novoOperador)
    setOperadorLogado(true) // Marcar operador como logado
    if (novaFilial) {
              setFilial(novaFilial)
            }
    // PRE-CRIAR VENDA em background para acelerar primeiro produto
    preCriarVendaEmBackground(novoCaixa, novoOperador, novaFilial)
          }}
          onCancel={() => router.push("/dashboard?module=1&level=submenus&submenu=0")}
        />
      </div>
    )
  }

  return (
    <div className={`h-screen flex flex-col bg-gray-50 ${isFullscreen ? "fixed inset-0 z-50" : ""}`}>
  {/* Header */}
      <div className="text-center py-2 text-white flex-shrink-0" style={{ backgroundColor: "#004d73" }}>
        <h1 className="text-2xl font-bold tracking-wide">{empresa.nome_fantasia || "LOJAO CARAIBEIRAS"}</h1>
      </div>
      
      {/* Aviso NFCe em Homologação */}
      {nfceHomologacao && (
        <div className="bg-amber-500 text-white text-center py-2 px-4 flex-shrink-0 animate-pulse">
          <p className="font-bold text-lg">
            NFCe em HOMOLOGACAO - Notas emitidas NAO tem valor fiscal
          </p>
        </div>
      )}
      
      {/* Alerta de Data Incorreta */}
      {alertaData && (
        <div className="bg-red-600 text-white text-center py-2 px-4 flex-shrink-0 animate-pulse">
          <p className="font-bold text-sm">{alertaData}</p>
        </div>
      )}

      {/* Notificação de Divergência na Abertura */}
      {caixa?.divergencia_abertura && (
        <div className="bg-amber-500 text-white text-center py-1.5 px-4 flex-shrink-0 flex items-center justify-center gap-2">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span className="text-sm font-medium">ATENCAO: Este caixa foi aberto com divergencia de valor inicial. Consulte as ocorrencias.</span>
        </div>
      )}

      {/* Status do Caixa e Filial - Compacto */}
      <div className="py-1 mx-4 mt-1 bg-white rounded shadow flex-shrink-0 flex items-center justify-between px-4">
        <div className="flex-1" />
        <div className="flex items-center justify-center gap-4">
          <h2 className="text-lg font-bold">{nomeProdutoTemp || `CAIXA ${caixa.numero} - ${caixa.status}`}</h2>
          {caixa?.divergencia_abertura && (
            <span className="text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full font-medium animate-pulse">
              DIVERGENCIA
            </span>
          )}
          {filial && (
            <span className="text-sm text-blue-600 font-semibold">
              | Filial: {filial.codigo} - {filial.nome}
            </span>
          )}
        </div>
        <div className="flex-1 flex justify-end">
          <button
            onClick={() => {
              const confirmar = window.confirm(
                "Deseja realmente sair do PDV?\n\nATENCAO: Se houver uma venda em andamento, ela sera mantida como pendente."
              )
              if (confirmar) {
                sessionStorage.setItem("voltando_do_pdv", "true")
                router.push("/dashboard?module=1&level=submenus&submenu=0")
              }
            }}
            className="text-xs bg-gray-600 hover:bg-gray-700 text-white px-3 py-1 rounded flex items-center gap-1"
            title="Sair do PDV (Alt+S)"
          >
            <span className="font-bold">Alt+S</span> Sair
          </button>
        </div>
      </div>

      {/* Layout Principal - Conforme desenho à mão */}
      <div className="flex-1 grid grid-cols-12 gap-4 p-4 overflow-hidden relative">
        {/* PAINEL ESQUERDO - Digite código, Qtd/Preço/Total Item, Total, Logo */}
        <div className="col-span-5 flex flex-col gap-3 overflow-hidden relative">
          {/* Overlay do Finalizar Venda */}
          {showFinalizarDialog && (vendaIdRef.current || vendaId || itens[0]?.venda_id) && (
            <div className="absolute inset-0 z-50 flex flex-col">
              <div className="flex-1 overflow-hidden">
                <FinalizarVendaDialog
                  vendaId={(vendaIdRef.current ?? vendaId ?? itens[0]?.venda_id)!}
                  valorTotal={descontoTotalAplicado > 0 ? subtotalOriginal - descontoTotalAplicado : subtotalOriginal}
                  valorSubtotal={subtotalOriginal}
                  valorDesconto={descontoTotalAplicado}
                  valorAcrescimo={0}
                  itens={itens}
                  empresa={empresaInicial}
                  filial={filial}
                  operador={operador}
                  caixa={caixa}
  formasPagamentoInicial={formasPagamento}
  pedidoOnlineId={pedidoOnlineId}
  cpfNota={cpfNota}
  onClose={() => setShowFinalizarDialog(false)}
  onSuccess={() => { handleFinalizarVendaSuccess(); setPedidoOnlineId(null) }}
                  onDescontoAplicado={(valorDescTotal, percDesc) => {
                    // O FinalizarVendaDialog envia o TOTAL ACUMULADO do desconto
                    // Setar diretamente nos states do PDV principal
                    setDescontoCupom(valorDescTotal)
                    setDescontoTotalAplicado(valorDescTotal)
                  }}
                />
              </div>
            </div>
          )}

  {/* Dialog CPF/CNPJ na Nota (F7) */}
  <CpfNotaDialog
    open={showCpfDialog}
    onClose={() => setShowCpfDialog(false)}
    onConfirm={(cpf) => {
      setCpfNota(cpf)
      setShowCpfDialog(false)
    }}
    onRemover={() => setCpfNota("")}
    cpfAtual={cpfNota}
  />

{/* Tela de Comandas Touch (Alt+C) */}
      {showComandasTouch && operador && operador.empresa_id && (
        <ComandasTouch
          empresaId={operador.empresa_id}
      filialId={operador.filial_id || ""}
      filialNome={(Array.isArray(operador.filiais) ? operador.filiais[0] : operador.filiais)?.nome || operador.filial?.nome || ""}
      operadorId={operador.id}
      operadorNome={operador.nome}
      onClose={() => setShowComandasTouch(false)}
    />
  )}

  {/* Recebimento de Convenio (Alt+V) */}
  <RecebimentoConvenioDialog
    open={showRecebimentoConvenioDialog}
    onOpenChange={setShowRecebimentoConvenioDialog}
    empresaId={empresaId}
    filialId={caixa?.filial_id || operador?.filial_id || ""}
    caixaId={caixa?.id || ""}
    operadorId={operador?.id || ""}
    formasPagamento={formasPagamento}
    onRecebimentoConfirmado={(dados) => {
      alert(`Recebimento de convenio registrado com sucesso!\n\nCliente: ${dados.clienteNome}\nValor: R$ ${dados.valorRecebido.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`)
      setShowRecebimentoConvenioDialog(false)
    }}
  />

  {/* 1. Campo Digite o Código - APENAS numeros e * (para quantidade) */}
  <div className="flex-shrink-0 bg-white rounded-lg border-2 p-3" style={{ borderColor: "#004d73" }}>
  <Input
  ref={inputRef}
  type="text"
  inputMode="numeric"
  pattern="[0-9*]*"
  value={codigoBarras}
  onChange={(e) => {
  // Permitir APENAS numeros e asterisco (*) para quantidade - SEM LETRAS
  const value = e.target.value.replace(/[^0-9*]/g, "")
  setCodigoBarras(value)
  }}
  onKeyDown={(e) => {
  // Bloquear letras no keydown também
  if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
    e.preventDefault()
    return
  }
  handleCodigoBarrasSubmit(e)
  }}
  onBlur={(e) => {
  // Manter foco SEMPRE no campo - não permitir sair
  e.preventDefault()
  manterFocoNoCampo()
  }}
  onMouseDown={(e) => {
  // Garantir que cliques retornem foco aqui
  e.currentTarget.focus()
  }}
  className="h-12 text-lg bg-white border-2 text-center font-mono"
  style={{ borderColor: "#004d73" }}
  placeholder="Digite o código"
  autoFocus
  autoComplete="off"
  />
  </div>

          {/* 2. Linha com Qtd | Preço | Total Item */}
          <div className="grid grid-cols-3 gap-2 flex-shrink-0">
            <div className="bg-white rounded-lg border-2 p-2" style={{ borderColor: "#004d73" }}>
              <label className="block font-bold mb-1 text-xs text-center" style={{ color: "#003366" }}>
                Qtd
              </label>
              <div className="h-12 flex items-center justify-center text-xl font-bold">
                {itens.length > 0 && itens.find((i) => !i.cancelado)
                  ? itens
                      .filter((i) => !i.cancelado)
                      [itens.filter((i) => !i.cancelado).length - 1].quantidade
                  : quantidade}
              </div>
            </div>
            <div className="bg-white rounded-lg border-2 p-2" style={{ borderColor: "#004d73" }}>
              <label className="block font-bold mb-1 text-xs text-center" style={{ color: "#003366" }}>
                Preço
              </label>
              <div className="h-12 flex items-center justify-center text-xl font-bold">
                {itens.length > 0 && itens.find((i) => !i.cancelado)
                  ? itens
                      .filter((i) => !i.cancelado)
                      [itens.filter((i) => !i.cancelado).length - 1].preco_unitario.toFixed(2)
                  : "0"}
              </div>
            </div>
            <div className="bg-white rounded-lg border-2 p-2" style={{ borderColor: "#004d73" }}>
              <label className="block font-bold mb-1 text-xs text-center" style={{ color: "#003366" }}>
                Total Item
              </label>
              <div className="h-12 flex items-center justify-center text-xl font-bold">
                {itens.length > 0 && itens.find((i) => !i.cancelado)
                  ? itens
                      .filter((i) => !i.cancelado)
                      [itens.filter((i) => !i.cancelado).length - 1].preco_final.toFixed(2)
                  : "0"}
              </div>
            </div>
          </div>

          {/* 3. Total Geral */}
          <div className="flex-shrink-0 bg-white rounded-lg border-2 p-3" style={{ borderColor: "#004d73" }}>
            <label className="block font-bold mb-2 text-sm text-center" style={{ color: "#003366" }}>
              TOTAL
            </label>
            <div className="h-16 flex items-center justify-center">
              <span className="text-5xl font-bold" style={{ color: "#cc0000" }}>
                {subtotal.toFixed(2).replace(".", ",")}
              </span>
            </div>
          </div>

          {/* Desconto (se houver) */}
          {totalDesconto > 0 && (
            <div className="flex-shrink-0 bg-yellow-50 rounded-lg border-4 border-yellow-500 p-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-yellow-800">Desconto:</span>
                <span className="text-2xl font-bold text-yellow-600">
                  R$ {totalDesconto.toFixed(2).replace(".", ",")}
                </span>
              </div>
            </div>
          )}

{/* 4. Área do Logo (ocupa espaço restante) */}
          <div className="flex-1 min-h-[120px] bg-white rounded-lg border-2 flex items-center justify-center overflow-hidden" style={{ borderColor: "#004d73" }}>
            {!showFinalizarDialog && (
              (logoConfigPdv || empresa.logotipo) ? (
                <img
                  src={[logoConfigPdv, empresa.logotipo ?? undefined].filter(Boolean)[0] as string}
                  alt="Logo da Empresa"
                  className="max-w-[80%] max-h-[80%] object-contain"
                  style={{ maxWidth: "300px", maxHeight: "200px" }}
                  onError={(e) => {
                    // Se falhar ao carregar, esconder a imagem
                    console.log("[v0] Erro ao carregar logo:", logoConfigPdv || empresa.logotipo)
                    e.currentTarget.style.display = "none"
                  }}
                />
              ) : (
                <div className="text-center p-4">
                  <svg viewBox="0 0 200 200" className="w-32 h-32 mx-auto">
                    <ellipse cx="100" cy="100" rx="95" ry="95" fill="#006699" />
                    <ellipse cx="100" cy="100" rx="80" ry="80" fill="#0088cc" />
                    <path d="M50 80 L150 80 L140 130 L60 130 Z" fill="white" stroke="#004d73" strokeWidth="2" />
                    <circle cx="70" cy="145" r="8" fill="#333" />
                    <circle cx="130" cy="145" r="8" fill="#333" />
                    <line x1="30" y1="60" x2="50" y2="80" stroke="white" strokeWidth="3" />
                  </svg>
                  <p className="text-gray-400 text-sm mt-2">Logo Empresa</p>
                </div>
              )
            )}
          </div>

          {/* Info Operador/Data (compacto) */}
          <div className="flex-shrink-0 bg-white rounded-lg border-2 p-2" style={{ borderColor: "#004d73" }}>
            <div className="flex justify-between items-center text-xs">
              <div>
                <span className="font-bold">{new Date().toLocaleDateString("pt-BR")}</span>
                <span className="ml-2">{new Date().toLocaleTimeString("pt-BR")}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">PDV:</span>
                <span>{caixa?.numero || "1"}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold">Operador:</span>
                <span>{operador.nome}</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-xs">Online</span>
              </div>
            </div>
          </div>
        </div>

        {/* PAINEL DIREITO - Produtos/Registro + Filial embaixo */}
        <div className="col-span-7 flex flex-col gap-3 overflow-hidden">
          {/* Lista de Produtos */}
          <div className="flex-1 bg-white rounded-lg border-2 flex flex-col overflow-hidden" style={{ borderColor: "#004d73" }}>
            {/* Header da tabela */}
            <div className="flex-shrink-0 px-3 py-2 border-b-2" style={{ backgroundColor: "#e6f2ff", borderColor: "#004d73" }}>
              <span className="font-bold text-lg" style={{ color: "#003366" }}>Produtos</span>
            </div>
            
            {/* Lista de itens */}
            <div className="flex-1 overflow-auto min-h-0">
              {itens.length === 0 || itens.every((i) => i.cancelado) ? (
                <div className="relative flex items-center justify-center h-full p-8">
                  <div className="text-center">
                    <p className="text-gray-400 text-xl mb-2">Registro</p>
                    <p className="text-gray-300 text-sm">Aguardando itens...</p>
                  </div>
                </div>
              ) : (
                <table className="w-full border-collapse">
                  <thead className="sticky top-0 bg-white shadow-sm z-10">
                    <tr className="border-b-2 border-gray-300" style={{ backgroundColor: "#f0f7ff" }}>
                      <th className="text-center p-2 text-[#003366] font-bold text-sm w-16">Item</th>
                      <th className="text-left p-2 text-[#003366] font-bold text-sm w-24">Código</th>
                      <th className="text-left p-2 text-[#003366] font-bold text-sm">Descrição</th>
                      <th className="text-right p-2 text-[#003366] font-bold text-sm w-20">Qtd</th>
                      <th className="text-right p-2 text-[#003366] font-bold text-sm w-28">Preço Unit.</th>
                      <th className="text-right p-2 text-[#003366] font-bold text-sm w-28">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {itens.map((item, index, arr) => (
                        <tr 
                          key={item.id} 
                          className={`border-b border-gray-200 transition-colors ${
                            item.cancelado 
                              ? "bg-red-50 opacity-60" 
                              : "hover:bg-blue-50"
                          }`}
                          style={{
                            animation: !item.cancelado && index === arr.length - 1 ? 'slideInFromLeft 0.3s ease-out' : 'none',
                          }}
                        >
                          <td className={`p-2 text-sm font-semibold text-center ${item.cancelado ? "text-red-400 line-through" : "text-gray-700"}`}>
                            {String(index + 1).padStart(3, "0")}
                          </td>
                          <td className={`p-2 text-sm ${item.cancelado ? "text-red-400 line-through" : "text-gray-600"}`}>{item.codigo_produto}</td>
                          <td className={`p-2 text-sm font-medium ${item.cancelado ? "text-red-400 line-through" : "text-gray-900"}`}>
                            {item.descricao_produto}
                            {item.cancelado && <span className="ml-2 text-red-500 font-bold text-xs no-underline inline-block" style={{textDecoration: "none"}}>CANCELADO</span>}
                          </td>
                          <td className={`p-2 text-sm text-right ${item.cancelado ? "text-red-400 line-through" : "text-gray-700"}`}>{item.quantidade.toFixed(3)}</td>
                          <td className={`p-2 text-sm text-right ${item.cancelado ? "text-red-400 line-through" : "text-gray-700"}`}>
                            R$ {item.preco_unitario.toFixed(2).replace(".", ",")}
                          </td>
                          <td className={`p-2 text-sm text-right font-bold ${item.cancelado ? "text-red-400 line-through" : "text-blue-600"}`}>
                            R$ {item.cancelado ? "0,00" : item.preco_final.toFixed(2).replace(".", ",")}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Filial Info (embaixo direita) */}
          <div className="flex-shrink-0 bg-white rounded-lg border-2 p-3" style={{ borderColor: "#004d73" }}>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm" style={{ color: "#003366" }}>Filial:</span>
                <span className="font-bold">{filial?.codigo || "001"} - {filial?.nome || "Principal"}</span>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <span className="text-gray-500">
                  Qtde Itens: <span className="font-bold text-blue-600">{itens.filter(i => !i.cancelado).length}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Rodapé fixo na parte inferior */}
      <div className="bg-white border-t-2 flex-shrink-0" style={{ borderColor: "#004d73" }}>
        <div className="flex justify-between items-center px-3 py-1 text-xs">
          <button
            onClick={finalizarVenda}
            disabled={itens.filter((i) => !i.cancelado).length === 0 || statusVenda !== "ABERTO"}
            className="px-2 py-1 hover:bg-gray-100 disabled:opacity-50 font-semibold"
          >
            F2-Fechar Cupom
          </button>
          <button
            onClick={handleDesconto}
            disabled={itens.filter((i) => !i.cancelado).length === 0 || statusVenda !== "ABERTO"}
            className="px-2 py-1 hover:bg-gray-100 disabled:opacity-50 font-semibold"
          >
            F3-Descontos
          </button>
          <button onClick={() => setConsultaPrecoOpen(true)} className="px-2 py-1 hover:bg-gray-100 font-semibold">
            F4-Consultar Preço
          </button>
          <button onClick={abrirGaveta} className="px-2 py-1 hover:bg-gray-100 font-semibold">
            F5-Abrir Gaveta
          </button>
          <button
  onClick={() => setShowImportarPedidoDialog(true)}
  className="px-2 py-1 hover:bg-gray-100 font-semibold relative"
  >
  F6-Importar Pedido
  {pedidosPendentesCount > 0 && (
    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-bold animate-pulse">
      {pedidosPendentesCount}
    </span>
  )}
  </button>
          <button
            onClick={() => setShowCpfDialog(true)}
            className={`px-2 py-1 hover:bg-gray-100 font-semibold ${cpfNota ? "text-green-700 bg-green-50 rounded" : ""}`}
          >
            {cpfNota ? `F7-CPF: ${cpfNota.substring(0, 3)}...${cpfNota.substring(cpfNota.length - 2)}` : "F7-CPF/CNPJ"}
          </button>
          <button
            onClick={() => setShowCancelarItemDialog(true)}
            disabled={itens.filter((i) => !i.cancelado).length === 0 || statusVenda !== "ABERTO"}
            className="px-2 py-1 hover:bg-gray-100 disabled:opacity-50 font-semibold"
          >
            F8-Cancelar Item
          </button>
  <button
  onClick={cancelarCupom}
  className="px-2 py-1 hover:bg-gray-100 font-semibold"
  >
  F9-Cancelar Cupom
  </button>
          <button onClick={() => setShowUtilitariosDialog(true)} className="px-2 py-1 hover:bg-gray-100 font-semibold">
            F10-Utilitarios
          </button>
          {usaComanda && (
            <button
              onClick={() => setShowComandasTouch(true)}
              className="px-2 py-1 hover:bg-amber-100 font-semibold text-amber-700"
            >
              Alt+C Comanda
            </button>
          )}
          {/* Adicionando botão para tela cheia */}
          <button onClick={toggleFullscreen} className="px-2 py-1 hover:bg-gray-100 font-semibold">
            {isFullscreen ? "F11-Sair Tela Cheia" : "F11-Tela Cheia"}
          </button>
          <button
            onClick={() => {
              if (statusVenda === "ABERTO") {
                setTrocaCodigo(""); setTrocaProduto(null); setTrocaPrecoOferta(null); setTrocaEscolhaPreco(false); setTrocaQuantidade("1"); setShowTrocaDialog(true)
              }
            }}
            className="px-2 py-1 hover:bg-orange-50 font-semibold text-orange-600"
          >
            Alt+T Troca
          </button>
          <span className="text-gray-500 font-mono">Versao 2.09.14</span>
        </div>
      </div>

      {showDescontoDialog && itemSelecionado && (
        <DescontoDialog
          open={showDescontoDialog}
          onClose={() => {
            setShowDescontoDialog(false)
            setItemSelecionado(null)
          }}
          item={itemSelecionado}
          operador={operador}
          onSuccess={handleDescontoSucesso}
        />
      )}

      <DescontoCupomDialog
        open={showDescontoCupomDialog}
        onOpenChange={setShowDescontoCupomDialog}
        totalCupom={itens
          .filter((i) => !i.cancelado)
          .reduce((acc, i) => acc + Number(i.total ?? i.preco_total ?? i.preco_final ?? 0), 0)}
        onAplicarDesconto={aplicarDescontoCupom}
      />

      {showConsultaPrecoDialog && (
        <BuscaProdutoDialog
          open={showConsultaPrecoDialog}
          onClose={() => setConsultaPrecoOpen(false)}
          empresaId={empresaId}
          titulo="F4 - Consultar Preco / Adicionar Produto"
          mostrarEstoque={true}
          mostrarQuantidade={true}
          onSelectProduto={async (produto: Produto, quantidade: number) => {
            setNomeProdutoTemp(produto.descricao)
            setTimeout(() => setNomeProdutoTemp(null), 3000)

            // Verificar se a oferta esta ativa (com data valida)
            let preco = produto.preco_venda || 0
            if (produto.preco_oferta && produto.preco_oferta > 0) {
              const hoje = new Date()
              hoje.setHours(0, 0, 0, 0)
              const inicio = produto.data_inicio_oferta ? new Date(produto.data_inicio_oferta) : null
              const fim = produto.data_fim_oferta ? new Date(produto.data_fim_oferta) : null
              const inicioValido = !inicio || inicio <= hoje
              const fimValido = !fim || fim >= hoje
              if (inicioValido && fimValido) {
                preco = produto.preco_oferta
              }
            }
            
            // Criar venda se ainda nao existir
            let currentVendaId = vendaIdRef.current || vendaId
            
            // Criar nova venda se nao existir
            if (!currentVendaId) {
              // Validar dados obrigatorios
              if (!caixa?.id) {
                alert("Erro: Caixa nao esta aberto. Abra o caixa primeiro.")
                return
              }
              if (!operador.id) {
                alert("Erro: Operador nao esta logado. Faca login novamente.")
                return
              }
              if (!empresaId) {
                alert("Erro: Empresa nao identificada. Recarregue a pagina.")
                return
              }
              
              const supabase = createBrowserClient()
              const movCaixaId3 = await getMovimentoCaixaId()
              const { data: novaVenda, error: errorVenda } = await supabase
                .from("vendas")
                .insert({
                  empresa_id: empresaId,
                  caixa_id: caixa.id,
                  operador_id: operador.id,
                  status: "ABERTO",
                  valor_subtotal: 0,
                  valor_desconto: 0,
                  valor_acrescimo: 0,
                  valor_total: 0,
                  data_venda: getDataBrasil(),
                  filial_id: filial?.id,
                  movimento_caixa_id: movCaixaId3,
                })
                .select()
                .single()

              if (!errorVenda && novaVenda) {
                currentVendaId = novaVenda.id
                vendaIdRef.current = currentVendaId
                setVendaId(currentVendaId)
                setVenda(novaVenda)
                setStatusVenda("ABERTO")
              } else {
                alert("Erro ao criar venda: " + (errorVenda?.message || "Erro desconhecido"))
                return
              }
            }

            // Inserir item no banco
            const supabase = createBrowserClient()
            const { data: itemInserido, error: errorItem } = await supabase
              .from("vendas_itens")
              .insert({
                venda_id: currentVendaId,
                produto_id: produto.id,
                codigo_produto: produto.codigo,
                descricao_produto: produto.descricao,
                quantidade: quantidade,
                preco_unitario: preco,
                preco_total: preco * quantidade,
                desconto: 0,
                acrescimo: 0,
                preco_final: preco * quantidade,
                sequencia: itens.length + 1,
              })
              .select()
              .single()

            if (errorItem) {
              alert("Erro ao adicionar produto: " + errorItem.message)
              return
            }

            // Garantir que o item tenha o venda_id
            const itemComVendaId = { 
              ...itemInserido, 
              venda_id: currentVendaId
            }
            
            // Garantir que vendaIdRef esta atualizado e status ABERTO
            if (currentVendaId) {
              vendaIdRef.current = currentVendaId
              setStatusVenda("ABERTO")
            }
            
            setItens([...itens, itemComVendaId])
            setCodigoBarras("")
            setConsultaPrecoOpen(false)
            inputRef.current?.focus()
          }}
        />
      )}

      {showImportarPedidoDialog && (
        <ImportarPedidoDialog
          open={showImportarPedidoDialog}
          onClose={() => setShowImportarPedidoDialog(false)}
          empresaId={empresaId}
          filialId={filial?.id}
          caixaId={caixa?.id || ""}
          operadorId={operador.id}
          onImportarItens={async (itensImportados, pedidoId, observacoes) => {
            setPedidoOnlineId(pedidoId)
            console.log("[v0] Iniciando importacao - Itens recebidos:", itensImportados)
            try {
              const supabase = createClient()

              // 1. Criar venda se nao existir
              let currentVendaId = vendaIdRef.current
              if (!currentVendaId) {
                let numeroCupom = null
                try {
                  const respCupom = await fetch("/api/vendas/gerar-numero-cupom", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ empresa_id: empresaId, filial_id: filial?.id, caixa_numero: caixa?.numero || 1 })
                  })
                  if (respCupom.ok) {
                    const dadosCupom = await respCupom.json()
                    numeroCupom = dadosCupom.numero_cupom
                  }
                } catch (e) { console.error("[v0] Erro ao gerar cupom:", e) }

                const movCaixaId = await getMovimentoCaixaId()
                const { data: novaVenda, error: errorVenda } = await supabase
                  .from("vendas")
                  .insert({
                    empresa_id: empresaId, caixa_id: caixa?.id, operador_id: operador.id,
                    data_venda: getDataBrasil(), status: "ABERTO",
                    valor_subtotal: 0, valor_desconto: 0, valor_acrescimo: 0, valor_total: 0,
                    numero_cupom: numeroCupom, filial_id: filial?.id, movimento_caixa_id: movCaixaId,
                  })
                  .select().single()
                if (errorVenda) throw errorVenda
                currentVendaId = novaVenda.id
                vendaIdRef.current = currentVendaId
                setVendaId(currentVendaId)
                setVenda(novaVenda)
                setStatusVenda("ABERTO")
              }

              // 2. Buscar todos os produtos do pedido de uma vez (por codigo OU por produto_id)
              const codigos = itensImportados.map(item => item.codigo).filter(Boolean)
              const produtoIds = itensImportados.map(item => item.produto_id).filter(Boolean)
              
              let produtosData: any[] = []
              
              // Buscar por produto_id primeiro (mais confiavel)
              if (produtoIds.length > 0) {
                const { data: porId } = await supabase
                  .from("produtos")
                  .select("*")
                  .eq("empresa_id", empresaId)
                  .eq("ativo", true)
                  .in("id", produtoIds)
                if (porId) produtosData = [...porId]
              }
              
              // Se nao encontrou por id, tenta por codigo
              if (produtosData.length === 0 && codigos.length > 0) {
                const { data: porCodigo } = await supabase
                  .from("produtos")
                  .select("*")
                  .eq("empresa_id", empresaId)
                  .eq("ativo", true)
                  .in("codigo", codigos)
                if (porCodigo) produtosData = [...porCodigo]
              }

              if (!produtosData || produtosData.length === 0) {
                console.error("[v0] Nenhum produto encontrado. IDs:", produtoIds, "Codigos:", codigos)
                throw new Error("Nenhum produto encontrado para importar. Verifique se os produtos estao ativos.")
              }

              // Mapear por id e codigo para lookup rapido
              const produtosPorId: Record<string, any> = {}
              const produtosPorCodigo: Record<string, any> = {}
              for (const p of produtosData) {
                produtosPorId[p.id] = p
                if (p.codigo) produtosPorCodigo[p.codigo] = p
                if (p.codigo_barras) produtosPorCodigo[p.codigo_barras] = p
              }

              // 3. Buscar ofertas PDV para todos os produtos
              const produtoIdsParaOfertas = produtosData.map(p => p.id)
              const hoje = getDataBrasil().split("T")[0]
              const { data: ofertasData } = await supabase
                .from("tabelas_precos_itens")
                .select("produto_id, preco, preco_oferta, tabelas_precos!inner(id, nome, pdv_caixa, ativo, usar_periodo, data_inicio, data_fim)")
                .in("produto_id", produtoIdsParaOfertas)
                .eq("tabelas_precos.pdv_caixa", true)
                .eq("tabelas_precos.ativo", true)

              // Mapear ofertas vigentes por produto_id
              const ofertasPorProduto: Record<string, number> = {}
              if (ofertasData) {
                for (const oferta of ofertasData) {
                  const tabela = oferta.tabelas_precos as any
                  let vigente = false
                  if (!tabela.usar_periodo) { vigente = true }
                  else {
                    const di = tabela.data_inicio, df = tabela.data_fim
                    if (di && df) vigente = hoje >= di && hoje <= df
                    else if (di) vigente = hoje >= di
                    else if (df) vigente = hoje <= df
                  }
                  const precoOferta = oferta.preco || oferta.preco_oferta || 0
                  if (vigente && precoOferta > 0 && !ofertasPorProduto[oferta.produto_id]) {
                    ofertasPorProduto[oferta.produto_id] = precoOferta
                  }
                }
              }

              // 4. Buscar codigos fiscais para todos os produtos em paralelo
              const cfopIds = [...new Set(produtosData.map(p => p.cfop_id).filter(Boolean))]
              const cstIcmsIds = [...new Set(produtosData.map(p => p.cst_icms_id).filter(Boolean))]
              const cstPisIds = [...new Set(produtosData.map(p => p.cst_pis_id).filter(Boolean))]
              const cstCofinsIds = [...new Set(produtosData.map(p => p.cst_cofins_id).filter(Boolean))]

              const [cfopRes, cstIcmsRes, cstPisRes, cstCofinsRes] = await Promise.all([
                cfopIds.length > 0 ? supabase.from("cfop").select("id, codigo").in("id", cfopIds) : Promise.resolve({ data: [] }),
                cstIcmsIds.length > 0 ? supabase.from("cst_icms").select("id, codigo").in("id", cstIcmsIds) : Promise.resolve({ data: [] }),
                cstPisIds.length > 0 ? supabase.from("cst_pis_cofins").select("id, codigo").in("id", cstPisIds) : Promise.resolve({ data: [] }),
                cstCofinsIds.length > 0 ? supabase.from("cst_pis_cofins").select("id, codigo").in("id", cstCofinsIds) : Promise.resolve({ data: [] }),
              ])

              const cfopMap: Record<string, string> = {}
              const cstIcmsMap: Record<string, string> = {}
              const cstPisMap: Record<string, string> = {}
              const cstCofinsMap: Record<string, string> = {}
              if (cfopRes.data) for (const c of cfopRes.data) cfopMap[c.id] = c.codigo
              if (cstIcmsRes.data) for (const c of cstIcmsRes.data) cstIcmsMap[c.id] = c.codigo
              if (cstPisRes.data) for (const c of cstPisRes.data) cstPisMap[c.id] = c.codigo
              if (cstCofinsRes.data) for (const c of cstCofinsRes.data) cstCofinsMap[c.id] = c.codigo

              // 5. Montar e inserir todos os itens de uma vez
              // Pegar sequencia atual
              const { data: itensExistentes } = await supabase
                .from("vendas_itens")
                .select("sequencia")
                .eq("venda_id", currentVendaId)
                .order("sequencia", { ascending: false })
                .limit(1)
              let seqInicial = (itensExistentes && itensExistentes.length > 0) ? itensExistentes[0].sequencia + 1 : 1

              const itensParaInserir: Record<string, unknown>[] = []
              for (const itemImport of itensImportados) {
                // Buscar primeiro por produto_id, depois por codigo
                const prod = produtosPorId[itemImport.produto_id] || produtosPorCodigo[itemImport.codigo]
                if (!prod) {
                  console.warn("[v0] Produto nao encontrado - ID:", itemImport.produto_id, "Codigo:", itemImport.codigo)
                  continue
                }

                // REGRA: Usar o preco que veio do pedido online (App) - o App tem precos exclusivos
                const precoUnit = itemImport.preco_unitario > 0 ? itemImport.preco_unitario : prod.preco_venda
                const isPrecoApp = precoUnit !== prod.preco_venda
                const desc = isPrecoApp ? `${prod.descricao} (APP)` : prod.descricao
                const precoTotal = precoUnit * itemImport.quantidade

                itensParaInserir.push({
                  venda_id: currentVendaId,
                  sequencia: seqInicial++,
                  produto_id: prod.id,
                  codigo_produto: prod.codigo,
                  descricao_produto: desc,
                  quantidade: itemImport.quantidade,
                  preco_unitario: precoUnit,
                  preco_total: precoTotal,
                  desconto: 0, acrescimo: 0,
                  preco_final: precoTotal,
                  cfop: cfopMap[prod.cfop_id] || "5102",
                  cst_icms: cstIcmsMap[prod.cst_icms_id] || "00",
                  cst_pis: cstPisMap[prod.cst_pis_id] || "01",
                  cst_cofins: cstCofinsMap[prod.cst_cofins_id] || "01",
                  aliquota_icms: prod.aliquota_icms || 0,
                  aliquota_pis: prod.aliquota_pis || 0,
                  aliquota_cofins: prod.aliquota_cofins || 0,
                  aliquota_ipi: prod.aliquota_ipi || 0,
                  custo_unitario: prod.preco_custo || 0,
                  custo_final: prod.custo_final || prod.preco_custo || 0,
                })
              }

              if (itensParaInserir.length === 0) {
                throw new Error("Nenhum produto valido encontrado no pedido")
              }

              // Inserir todos de uma vez
              const { error: errInsert } = await supabase.from("vendas_itens").insert(itensParaInserir)
              if (errInsert) throw errInsert

              // 6. Recarregar todos os itens do banco para o state
              const { data: todosItens } = await supabase
                .from("vendas_itens")
                .select("*")
                .eq("venda_id", currentVendaId)
                .order("sequencia", { ascending: true })

              if (todosItens) {
                setItens(todosItens)
                const subtotal = todosItens.filter((i: any) => !i.cancelado).reduce((sum: number, i: any) => sum + (i.preco_unitario * i.quantidade), 0)
                const total = subtotal - descontoTotalAplicado
                setVenda((prev: any) => prev ? { ...prev, valor_subtotal: subtotal, valor_total: total } : prev)
                await supabase.from("vendas").update({ valor_subtotal: subtotal, valor_total: total }).eq("id", currentVendaId)
              }

              beepSucesso()
              if (observacoes) {
                alert(`Observacao do cliente: ${observacoes}`)
              }
            } catch (err: any) {
              console.error("[v0] Erro ao importar pedido:", err)
              alert("Erro ao importar: " + (err.message || "Erro desconhecido"))
            }
            setShowImportarPedidoDialog(false)
          }}
        />
      )}

      {showUtilitariosDialog && (
        <UtilitariosDialog
          open={showUtilitariosDialog}
          onClose={() => setShowUtilitariosDialog(false)}
          operador={operador}
          caixa={caixa}
          onAtualizarCaixa={(novoCaixa) => setCaixa(novoCaixa)}
        />
      )}

      {showCancelarItemDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center" style={{ zIndex: 9999 }}>
          <div
            className="bg-white rounded-lg border-4 border-red-600 overflow-hidden flex flex-col shadow-2xl"
            style={{
              width: "98vw",
              height: "98vh",
            }}
          >
            <div className="bg-red-600 text-white px-6 py-3 flex-shrink-0">
              <h2 className="text-2xl font-bold">Cancelar Item da Venda</h2>
              <p className="text-sm mt-1">
                Use <kbd className="px-2 py-1 bg-white text-red-600 rounded font-mono">↑↓</kbd> para navegar |
                <kbd className="px-2 py-1 bg-white text-red-600 rounded font-mono ml-1">ENTER</kbd> para confirmar |
                <kbd className="px-2 py-1 bg-white text-red-600 rounded font-mono ml-1">ESC</kbd> para cancelar
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 bg-blue-600 shadow-md z-10">
                  <tr>
                    <th className="text-center p-3 text-white font-bold text-base w-20">Item</th>
                    <th className="text-left p-3 text-white font-bold text-base w-40">Código</th>
                    <th className="text-left p-3 text-white font-bold text-base">Descrição do Produto</th>
                    <th className="text-right p-3 text-white font-bold text-base w-24">Qtd</th>
                    <th className="text-right p-3 text-white font-bold text-base w-32">Preço Unit.</th>
                    <th className="text-right p-3 text-white font-bold text-base w-40">Total Item</th>
                  </tr>
                </thead>
                <tbody>
                  {itens.map((item, index) => (
                    <tr
                      key={item.id}
                      className={`border-b-2 transition-all ${
                        item.cancelado
                          ? "bg-gray-100 opacity-60 cursor-not-allowed"
                          : itemParaCancelar === item.id
                            ? "bg-red-100 border-l-8 border-l-red-600 ring-4 ring-red-300 cursor-pointer"
                            : "bg-white hover:bg-blue-50 border-l-4 border-l-transparent cursor-pointer"
                      }`}
                      onClick={() => {
                        if (item.cancelado) return
                        setItemParaCancelar(item.id)
                        setIndiceNavegacao(index)
                      }}
                    >
                      <td className="p-3 text-center">
                        <span
                          className={`text-lg font-bold ${item.cancelado ? "text-gray-400 line-through" : itemParaCancelar === item.id ? "text-red-600" : "text-gray-700"}`}
                        >
                          {String(index + 1).padStart(3, "0")}
                        </span>
                      </td>
                      <td className={`p-3 font-mono text-base ${item.cancelado ? "text-gray-400 line-through" : "text-gray-700"}`}>{item.codigo_produto}</td>
                      <td className={`p-3 font-medium text-base ${item.cancelado ? "text-gray-400 line-through" : "text-gray-900"}`}>
                        {item.descricao_produto}
                        {item.cancelado && (
                          <span className="ml-3 text-red-500 font-bold text-sm no-underline" style={{ textDecoration: "none" }}>CANCELADO</span>
                        )}
                        {!item.cancelado && itemParaCancelar === item.id && (
                          <span className="ml-3 text-red-600 font-bold text-sm">← SELECIONADO</span>
                        )}
                      </td>
                      <td className={`p-3 text-right text-base ${item.cancelado ? "text-gray-400 line-through" : "text-gray-700"}`}>{item.quantidade.toFixed(3)}</td>
                      <td className={`p-3 text-right text-base ${item.cancelado ? "text-gray-400 line-through" : "text-gray-700"}`}>
                        R$ {item.preco_unitario.toFixed(2).replace(".", ",")}
                      </td>
                      <td className={`p-3 text-right font-bold text-lg ${item.cancelado ? "text-gray-400 line-through" : "text-gray-900"}`}>
                        R$ {item.preco_final.toFixed(2).replace(".", ",")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex-shrink-0 bg-gray-50 border-t-4 border-red-600 px-6 py-4 flex justify-between items-center">
              <span className="text-red-600 font-bold text-lg">
                {itemParaCancelar
                  ? "✓ Item selecionado - Pressione ENTER para confirmar cancelamento"
                  : "Selecione um item para cancelar"}
              </span>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    setShowCancelarItemDialog(false)
                    setItemParaCancelar(null)
                    setIndiceNavegacao(0)
                  }}
                  className="text-base"
                >
                  ESC - Cancelar
                </Button>
                {itemParaCancelar && (
                  <Button
                    variant="destructive"
                    size="lg"
                    onClick={async () => {
                      const motivoCancelamento = prompt("Digite o motivo do cancelamento:")
                      if (!motivoCancelamento) return

                      try {
                        const supabase = createClient()
                        const { error } = await supabase
                          .from("vendas_itens")
                          .update({
                            cancelado: true,
                            motivo_cancelamento: motivoCancelamento,
                            data_cancelamento: getDataBrasil(),
                            operador_cancelamento_id: operador.id,
                          })
                          .eq("id", itemParaCancelar)

                        if (error) throw error

                        alert("Item cancelado com sucesso!")
                        setShowCancelarItemDialog(false)
                        setItemParaCancelar(null)
                        setIndiceNavegacao(0)
                        buscarItensVenda()
                      } catch (err) {
                        console.error("[v0] Erro ao cancelar item:", err)
                        alert("Erro ao cancelar item: " + (err as Error).message)
                      }
                    }}
                    className="text-base font-bold"
                  >
                    ENTER - Confirmar Cancelamento
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

  {/* Dialog de Quantidade Fracionada (FR) */}
      <Dialog open={showQuantidadeFracaoDialog && !!produtoFracaoPendente} onOpenChange={(open) => {
        if (!open) {
          setShowQuantidadeFracaoDialog(false)
          setProdutoFracaoPendente(null)
          setQuantidadeFracao("")
        }
      }}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden" onOpenAutoFocus={(e) => {
          e.preventDefault()
          setTimeout(() => {
            const input = document.getElementById("input-qtd-fracao") as HTMLInputElement
            if (input) {
              input.focus()
              input.select()
            }
          }, 50)
        }}>
            <div className="bg-blue-600 text-white px-6 py-4">
              <h2 className="text-xl font-bold">Produto Fracionado</h2>
              <p className="text-sm opacity-90">{produtoFracaoPendente?.descricao}</p>
            </div>
            <div className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Informe a quantidade (aceita decimais com 2 casas)
                </label>
                <input
                  id="input-qtd-fracao"
                  type="text"
                  className="w-full px-4 py-3 text-2xl font-bold text-center border-2 border-blue-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  placeholder="0,00"
                  value={quantidadeFracao}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    // Permitir apenas números, vírgula e ponto
                    const valor = e.target.value.replace(/[^0-9.,]/g, "")
                    setQuantidadeFracao(valor)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      confirmarQuantidadeFracao()
                    } else if (e.key === "Escape") {
                      setShowQuantidadeFracaoDialog(false)
                      setProdutoFracaoPendente(null)
                      setQuantidadeFracao("")
                    }
                  }}
                />
                <p className="text-xs text-gray-500 mt-2 text-center">
                  Preço unitário: R$ {produtoFracaoPendente?.preco_venda?.toFixed(2).replace(".", ",")}
                </p>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 bg-transparent"
                  onClick={() => {
                    setShowQuantidadeFracaoDialog(false)
                    setProdutoFracaoPendente(null)
                    setQuantidadeFracao("")
                  }}
                >
                  Cancelar (ESC)
                </Button>
                <Button
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                  onClick={confirmarQuantidadeFracao}
                  disabled={!quantidadeFracao || Number.parseFloat(quantidadeFracao.replace(",", ".")) <= 0}
                >
                  Confirmar (Enter)
                </Button>
              </div>
            </div>
        </DialogContent>
      </Dialog>

  {/* Dialog de Valor Editável (Produto Diversos) */}
  <Dialog open={showValorEditavelDialog && !!produtoValorEditavelPendente} onOpenChange={(open) => {
    if (!open) {
      setShowValorEditavelDialog(false)
      setProdutoValorEditavelPendente(null)
    }
  }}>
    <DialogContent className="sm:max-w-md p-0 overflow-hidden" onOpenAutoFocus={(e) => {
      e.preventDefault()
      setTimeout(() => {
        const input = document.getElementById("input-qtd-editavel") as HTMLInputElement
        if (input) {
          input.focus()
          input.select()
        }
      }, 50)
    }}>
        <div className="bg-orange-600 text-white px-6 py-4">
          <h2 className="text-xl font-bold">Produto com Valor Editavel</h2>
          <p className="text-sm opacity-90">{produtoValorEditavelPendente?.descricao}</p>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Quantidade</label>
            <input
              id="input-qtd-editavel"
              type="text"
              className="w-full px-4 py-3 text-xl font-bold text-center border-2 border-orange-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600"
              placeholder="1"
              value={quantidadeValorEditavel}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const valor = e.target.value.replace(/[^0-9.,]/g, "")
                setQuantidadeValorEditavel(valor)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  const inputValor = document.getElementById("input-valor-editavel") as HTMLInputElement
                  if (inputValor) {
                    inputValor.focus()
                    inputValor.select()
                  }
                } else if (e.key === "Escape") {
                  setShowValorEditavelDialog(false)
                  setProdutoValorEditavelPendente(null)
                }
              }}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Valor Unitario (R$)</label>
            <input
              id="input-valor-editavel"
              type="text"
              className="w-full px-4 py-3 text-2xl font-bold text-center border-2 border-orange-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-600"
              placeholder="0,00"
              value={valorEditavel}
              onFocus={(e) => e.target.select()}
              onChange={(e) => {
                const valor = e.target.value.replace(/[^0-9.,]/g, "")
                setValorEditavel(valor)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  const btnConfirmar = document.getElementById("btn-confirmar-valor-editavel") as HTMLButtonElement
                  if (btnConfirmar && !btnConfirmar.disabled) {
                    btnConfirmar.click()
                  }
                } else if (e.key === "Escape") {
                  setShowValorEditavelDialog(false)
                  setProdutoValorEditavelPendente(null)
                }
              }}
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1 bg-transparent"
              onClick={() => {
                setShowValorEditavelDialog(false)
                setProdutoValorEditavelPendente(null)
              }}
            >
              Cancelar (ESC)
            </Button>
            <Button
              id="btn-confirmar-valor-editavel"
              className="flex-1 bg-orange-600 hover:bg-orange-700"
              onClick={confirmarValorEditavel}
              disabled={!valorEditavel || Number.parseFloat(valorEditavel.replace(",", ".")) <= 0}
            >
              Confirmar (Enter)
            </Button>
          </div>
        </div>
    </DialogContent>
  </Dialog>
  
  {/* Dialog de Reimprimir Cupom - F1 */}
  {showReimprimirDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-3xl overflow-hidden">
            <div className="bg-blue-600 text-white px-6 py-4">
              <h2 className="text-xl font-bold">F1 - Reimprimir Cupom</h2>
              <p className="text-sm opacity-90">Selecione o cupom que deseja reimprimir</p>
            </div>
            <div className="p-4 max-h-[400px] overflow-y-auto">
              <table className="w-full">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="p-3 text-left text-sm font-semibold">Caixa</th>
                    <th className="p-3 text-left text-sm font-semibold">Cupom</th>
                    <th className="p-3 text-left text-sm font-semibold">Data/Hora</th>
                    <th className="p-3 text-left text-sm font-semibold">Operador</th>
                    <th className="p-3 text-right text-sm font-semibold">Valor</th>
                    <th className="p-3 text-center text-sm font-semibold">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {cuponsParaReimprimir.map((cupom) => (
                    <tr key={cupom.id} className="border-b hover:bg-blue-50">
                      <td className="p-3 font-mono font-bold">Cx {cupom.caixas?.numero || '?'}</td>
                      <td className="p-3 text-sm">{cupom.numero_cupom || '-'}</td>
                      <td className="p-3 text-sm">
                        {new Date(cupom.data_venda).toLocaleDateString('pt-BR')} {new Date(cupom.data_venda).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="p-3 text-sm">{cupom.operadores?.nome || 'N/A'}</td>
                      <td className="p-3 text-right font-bold text-green-600">
                        R$ {Number(cupom.valor_total).toFixed(2).replace('.', ',')}
                      </td>
                      <td className="p-3 text-center">
                        <Button
                          size="sm"
                          className="bg-blue-600 hover:bg-blue-700"
                          onClick={() => executarReimpressao(cupom)}
                        >
                          Reimprimir
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="bg-gray-100 px-6 py-4 flex justify-end">
              <Button variant="outline" onClick={() => setShowReimprimirDialog(false)}>
                Fechar (ESC)
              </Button>
            </div>
          </div>
        </div>
      )}

  {/* Dialog de Cancelar Cupom - Lista últimos 5 cupons */}
  {showCancelarCupomDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-3xl overflow-hidden">
            <div className="bg-red-600 text-white px-6 py-4">
              <h2 className="text-xl font-bold">F9 - Cancelar Cupom</h2>
              <p className="text-sm opacity-90">Selecione o cupom que deseja cancelar</p>
            </div>
            
  <div className="p-4 max-h-[400px] overflow-y-auto">
  <table className="w-full">
  <thead className="bg-gray-100">
  <tr>
  <th className="p-3 text-left text-sm font-semibold">Caixa</th>
  <th className="p-3 text-left text-sm font-semibold">Data/Hora</th>
  <th className="p-3 text-left text-sm font-semibold">Operador</th>
  <th className="p-3 text-right text-sm font-semibold">Valor</th>
  <th className="p-3 text-center text-sm font-semibold">Ação</th>
  </tr>
  </thead>
  <tbody>
  {ultimosCupons.map((cupom) => (
  <tr
  key={cupom.id}
  className={`border-b hover:bg-red-50 cursor-pointer ${cupomParaCancelar === cupom.id ? 'bg-red-100' : ''}`}
  onClick={() => setCupomParaCancelar(cupom.id)}
  >
  <td className="p-3 font-mono font-bold text-lg">Cx {cupom.caixas?.numero || '?'}</td>
  <td className="p-3 text-sm">
  {new Date(cupom.data_venda).toLocaleDateString('pt-BR')} {new Date(cupom.data_venda).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
  </td>
  <td className="p-3 text-sm">{cupom.operadores?.nome || 'N/A'}</td>
  <td className="p-3 text-right font-bold text-green-600">
  R$ {Number(cupom.valor_total).toFixed(2).replace('.', ',')}
  </td>
                      <td className="p-3 text-center">
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            confirmarCancelamentoCupom(cupom.id)
                          }}
                        >
                          Cancelar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="bg-gray-100 px-6 py-4 flex justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCancelarCupomDialog(false)
                  setCupomParaCancelar(null)
                }}
              >
                Fechar (ESC)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog de Troca de Produto (Alt+T) */}
      {showTrocaDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-orange-600 text-white p-4">
              <h2 className="text-xl font-bold">Troca de Produto (Alt+T)</h2>
              <p className="text-orange-100 text-sm mt-1">Digite o codigo do produto a ser devolvido</p>
            </div>

            <div className="p-6 space-y-4">
              {/* Busca do produto */}
              {!trocaProduto && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Codigo ou codigo de barras..."
                      value={trocaCodigo}
                      onChange={(e) => setTrocaCodigo(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === "Enter" && trocaCodigo.trim()) {
                          e.preventDefault()
                          setTrocaBuscando(true)
                          try {
                            const supabase = createClient()
                            const { data: prod } = await supabase
                              .from("produtos")
                              .select("*")
                              .eq("empresa_id", empresaId)
                              .or(`codigo.eq.${trocaCodigo.trim()},codigo_barras.eq.${trocaCodigo.trim()}`)
                              .eq("ativo", true)
                              .single()
                            if (!prod) {
                              alert("Produto nao encontrado")
                              return
                            }
                            setTrocaProduto(prod)
                            setTrocaPrecoNormal(prod.preco_venda || 0)

                            // Verificar se tem oferta vigente
                            const hoje = new Date().toISOString().split("T")[0]
                            const { data: ofertaData } = await supabase
                              .from("tabela_preco_itens")
                              .select("preco, preco_oferta, tabelas_precos!inner(nome, usar_periodo, data_inicio, data_fim)")
                              .eq("produto_id", prod.id)
                              .gt("preco", 0)
                            
                            let precoOfertaEncontrado: number | null = null
                            if (ofertaData && ofertaData.length > 0) {
                              for (const oferta of ofertaData) {
                                const tabela = oferta.tabelas_precos as any
                                let vigente = false
                                if (!tabela.usar_periodo) {
                                  vigente = true
                                } else {
                                  const di = tabela.data_inicio
                                  const df = tabela.data_fim
                                  if (di && df) vigente = hoje >= di && hoje <= df
                                  else if (di) vigente = hoje >= di
                                  else if (df) vigente = hoje <= df
                                }
                                const p = oferta.preco || oferta.preco_oferta || 0
                                if (vigente && p > 0 && p !== prod.preco_venda) {
                                  precoOfertaEncontrado = p
                                  break
                                }
                              }
                            }

                            if (precoOfertaEncontrado && precoOfertaEncontrado !== prod.preco_venda) {
                              setTrocaPrecoOferta(precoOfertaEncontrado)
                              setTrocaEscolhaPreco(true)
                            } else {
                              setTrocaPrecoOferta(null)
                              setTrocaEscolhaPreco(false)
                            }
                          } catch {
                            alert("Erro ao buscar produto")
                          } finally {
                            setTrocaBuscando(false)
                          }
                        }
                        if (e.key === "Escape") {
                          setShowTrocaDialog(false)
                        }
                      }}
                      autoFocus
                      className="flex-1 border-2 border-gray-300 rounded-lg px-4 py-3 text-lg focus:border-orange-500 focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        if (trocaCodigo.trim()) {
                          const evt = new KeyboardEvent("keydown", { key: "Enter" })
                          document.querySelector<HTMLInputElement>("[placeholder*='codigo de barras']")?.dispatchEvent(evt)
                        }
                      }}
                      disabled={trocaBuscando}
                      className="bg-orange-600 text-white px-6 py-3 rounded-lg font-bold hover:bg-orange-700 disabled:opacity-50"
                    >
                      {trocaBuscando ? "..." : "Buscar"}
                    </button>
                  </div>
                  <p className="text-sm text-gray-500">Pressione ENTER para buscar</p>
                </div>
              )}

              {/* Produto encontrado - escolha de preco */}
              {trocaProduto && (
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-xl p-4 border-2">
                    <p className="font-bold text-lg text-gray-900">{trocaProduto.descricao}</p>
                    <p className="text-sm text-gray-500 mt-1">Codigo: {trocaProduto.codigo}</p>
                  </div>

                  {/* Se tem oferta, perguntar qual preco */}
                  {trocaEscolhaPreco && trocaPrecoOferta ? (
                    <div className="space-y-3">
                      <p className="font-bold text-orange-600 text-center text-lg">Este produto esta em OFERTA!</p>
                      <p className="text-center text-gray-600">Qual valor deseja praticar na troca?</p>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => {
                            setTrocaPrecoNormal(trocaPrecoNormal)
                            setTrocaEscolhaPreco(false)
                            setTrocaPrecoOferta(null)
                          }}
                          className="border-2 border-blue-500 rounded-xl p-4 text-center hover:bg-blue-50 transition-colors"
                        >
                          <p className="text-sm text-gray-500 font-medium">Preco Normal</p>
                          <p className="text-2xl font-bold text-blue-600">
                            R$ {trocaPrecoNormal.toFixed(2).replace(".", ",")}
                          </p>
                        </button>
                        <button
                          onClick={() => {
                            setTrocaPrecoNormal(trocaPrecoOferta!)
                            setTrocaEscolhaPreco(false)
                            setTrocaPrecoOferta(null)
                          }}
                          className="border-2 border-red-500 rounded-xl p-4 text-center hover:bg-red-50 transition-colors"
                        >
                          <p className="text-sm text-gray-500 font-medium">Preco Oferta</p>
                          <p className="text-2xl font-bold text-red-600">
                            R$ {trocaPrecoOferta.toFixed(2).replace(".", ",")}
                          </p>
                        </button>
                      </div>
                    </div>
                  ) : trocaProduto && !trocaEscolhaPreco ? (
                    <div className="space-y-4">
                      <div className="text-center">
                        <p className="text-sm text-gray-500">Valor da devolucao por unidade</p>
                        <p className="text-3xl font-bold text-orange-600">
                          R$ {trocaPrecoNormal.toFixed(2).replace(".", ",")}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 justify-center">
                        <label className="font-medium text-gray-700">Quantidade:</label>
                        <input
                          type="number"
                          min="1"
                          value={trocaQuantidade}
                          onChange={(e) => setTrocaQuantidade(e.target.value)}
                          className="w-24 border-2 rounded-lg px-3 py-2 text-center text-lg font-bold focus:border-orange-500 focus:outline-none"
                          autoFocus
                        />
                      </div>
                      <div className="bg-orange-50 border-2 border-orange-200 rounded-xl p-4 text-center">
                        <p className="text-sm text-orange-600 font-medium">Credito total da troca</p>
                        <p className="text-3xl font-bold text-orange-700">
                          R$ {(trocaPrecoNormal * Number(trocaQuantidade || 0)).toFixed(2).replace(".", ",")}
                        </p>
                      </div>

                      <button
                        onClick={async () => {
                          const qtd = Number(trocaQuantidade)
                          if (qtd <= 0) { alert("Quantidade invalida"); return }
                          
                          try {
                            const supabase = createClient()
                            // Criar venda se nao existir
                            let currentVendaId = vendaId
                            if (!currentVendaId) {
                              let numeroCupom = null
                              try {
                                const resp = await fetch("/api/vendas/gerar-numero-cupom", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ empresa_id: empresaId, filial_id: filial?.id, caixa_numero: caixa?.numero || 1 })
                                })
                                if (resp.ok) { const d = await resp.json(); numeroCupom = d.numero_cupom }
                              } catch {}
                              const movCaixaId = await getMovimentoCaixaId()
                              const { data: nv } = await supabase.from("vendas").insert({
                                empresa_id: empresaId, caixa_id: caixa?.id, operador_id: operador.id,
                                filial_id: filial?.id, status: "ABERTO", data_venda: getDataBrasil(),
                                valor_total: 0, valor_subtotal: 0, numero_cupom: numeroCupom,
                                movimento_caixa_id: movCaixaId
                              }).select().single()
                              if (nv) { currentVendaId = nv.id; setVendaId(nv.id); vendaIdRef.current = nv.id; setVenda(nv) }
                            }
                            if (!currentVendaId) { alert("Erro ao criar venda"); return }

// Inserir item negativo (troca/devolucao)
  const novoItem = {
  venda_id: currentVendaId,
  sequencia: itens.length + 1,
  produto_id: trocaProduto.id,
  codigo_produto: trocaProduto.codigo,
  descricao_produto: `TROCA: ${trocaProduto.descricao}`,
  quantidade: qtd,
  preco_unitario: -trocaPrecoNormal,
  preco_total: -(trocaPrecoNormal * qtd),
  desconto: 0, acrescimo: 0,
  preco_final: -(trocaPrecoNormal * qtd),
  cfop: "1202", cst_icms: "00", cst_pis: "01", cst_cofins: "01",
  custo_unitario: trocaProduto.preco_custo || 0,
  custo_final: trocaProduto.custo_final || trocaProduto.preco_custo || 0,
  }
                            const { data: itemIns, error: errItem } = await supabase.from("vendas_itens").insert(novoItem).select().single()
                            if (errItem) throw errItem

                            // Atualizar itens e totais
                            const novosItens = [...itens, { ...itemIns, venda_id: currentVendaId }]
                            setItens(novosItens)
                            const subtotal = novosItens.filter(i => !i.cancelado).reduce((s, i) => s + i.preco_total, 0)
                            const total = subtotal - descontoTotalAplicado
                            setVenda((prev: any) => prev ? { ...prev, valor_subtotal: subtotal, valor_total: total } : prev)
                            await supabase.from("vendas").update({
                              valor_subtotal: subtotal,
                              valor_total: total,
                              tem_troca: true,
                              valor_troca: trocaPrecoNormal * qtd,
                            }).eq("id", currentVendaId)

                            // Registrar troca na tabela vales_troca
                            try {
                              await supabase.from("vales_troca").insert({
                                empresa_id: empresaId,
                                filial_id: filial?.id || null,
                                venda_id: currentVendaId,
                                numero_cupom: venda?.numero_cupom || null,
                                operador: operador?.nome || null,
                                valor_total: trocaPrecoNormal * qtd,
                                produtos: [{
                                  produto_id: trocaProduto.id,
                                  codigo: trocaProduto.codigo,
                                  descricao: trocaProduto.descricao,
                                  quantidade: qtd,
                                  preco_unitario: trocaPrecoNormal,
                                  preco_total: trocaPrecoNormal * qtd,
                                  em_ordem: true,
                                }],
                                status: "APLICADO",
                              })
                            } catch (errTroca) {
                              console.error("[v0] Erro ao registrar vale troca:", errTroca)
                            }
                            
                            // ATUALIZAR ESTOQUE - Devolucao do produto (se em condicoes de venda)
                            // Incrementar estoque do produto devolvido
                            try {
                              // Buscar estoque atual na filial
                              const { data: estoqueAtual } = await supabase
                                .from("produtos_estoque")
                                .select("id, quantidade")
                                .eq("produto_id", trocaProduto.id)
                                .eq("filial_id", filial?.id)
                                .maybeSingle()
                              
                              if (estoqueAtual) {
                                // Atualizar estoque existente
                                await supabase
                                  .from("produtos_estoque")
                                  .update({ quantidade: estoqueAtual.quantidade + qtd })
                                  .eq("id", estoqueAtual.id)
                              } else {
                                // Criar novo registro de estoque
                                await supabase
                                  .from("produtos_estoque")
                                  .insert({
                                    produto_id: trocaProduto.id,
                                    filial_id: filial?.id,
                                    empresa_id: empresaId,
                                    quantidade: qtd,
                                  })
                              }
                              
                              // Registrar movimento de estoque com tipo TROCA
                              await supabase.from("movimentos_estoque").insert({
                                empresa_id: empresaId,
                                filial_id: filial?.id || null,
                                produto_id: trocaProduto.id,
                                tipo: "ENTRADA",
                                quantidade: qtd,
                                motivo: "TROCA",
                                documento: venda?.numero_cupom || currentVendaId,
                                observacao: `Devolucao por troca - Cupom ${venda?.numero_cupom || ""}`,
                                operador_id: operador?.id,
                                data_movimento: getDataBrasil(),
                              })
                              
                              console.log("[v0] Estoque atualizado com sucesso - Troca de produto")
                            } catch (errEstoque) {
                              console.error("[v0] Erro ao atualizar estoque da troca:", errEstoque)
                              // Nao bloquear a troca se falhar o estoque
                            }

                            beepSucesso()
                            setShowTrocaDialog(false)
                          } catch (err) {
                            alert("Erro ao registrar troca: " + (err as Error).message)
                          }
                        }}
                        className="w-full bg-orange-600 text-white py-4 rounded-xl font-bold text-lg hover:bg-orange-700 transition-colors"
                      >
                        Confirmar Troca
                      </button>
                    </div>
                  ) : null}

                  {trocaEscolhaPreco && (
                    <button
                      onClick={() => { setTrocaProduto(null); setTrocaCodigo(""); setTrocaEscolhaPreco(false) }}
                      className="w-full text-center text-sm text-gray-500 hover:text-gray-700 py-2"
                    >
                      Buscar outro produto
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="bg-gray-100 px-6 py-4 flex justify-between items-center">
              <p className="text-xs text-gray-500">Atalho: Alt+T</p>
              <button
                onClick={() => setShowTrocaDialog(false)}
                className="bg-gray-200 hover:bg-gray-300 px-6 py-2 rounded-lg font-bold text-gray-700 transition-colors"
              >
                Fechar (ESC)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog de Login do PDV - SEMPRE aparece primeiro */}
      {showLoginDialog && (
        <LoginPDVDialog
          open={showLoginDialog}
          empresaId={empresaId}
          empresaNome={empresaInicial?.razao_social || empresaInicial?.nome_fantasia}
          onSuccess={(operadorLogado, filialSelecionada) => {
            setOperador(operadorLogado)
            setFilial(filialSelecionada)
            setOperadorLogado(true)
            setShowLoginDialog(false)
            // Após login bem sucedido, mostrar dialog de abrir caixa
            setShowAbrirCaixaDialog(true)
          }}
        />
      )}
    </div>
  )
}

export default PDVInterface
export { PDVInterface }
