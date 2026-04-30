"use client"

import type React from "react"
import { useState, useEffect, useRef, useCallback } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { beepSucesso, beepErro } from "@/hooks/use-beep"
import { Camera, X, Trash2, ShoppingCart, CreditCard, Send, Phone, MessageCircle, Plus, Minus, Delete, Check, Search, Menu, Percent, RefreshCw, User, LogOut, DollarSign, XCircle, Receipt, Settings, Banknote, FileText, Download } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { gerarCupomPDF, enviarCupomWhatsApp, gerarMensagemCupom } from "@/lib/cupom-pdf"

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
  logotipo?: string | null
  usar_nfce?: boolean
  cnpj?: string
  telefone?: string
}

interface Caixa {
  id: string
  numero: number
  status: string
  valor_abertura: number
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
  /** Alguns fluxos usam `descricao` no lugar do nome completo da coluna */
  descricao?: string
  quantidade: number
  preco_unitario: number
  desconto: number
  preco_final: number
  cancelado?: boolean
}

interface PDVMobileInterfaceProps {
  operadorInicial?: Operador | null
  empresaInicial?: Empresa | null
  formasPagamento?: FormaPagamento[]
  onSair?: () => void
}

export function PDVMobileInterface({ 
  operadorInicial, 
  empresaInicial, 
  formasPagamento: formasPagamentoInicial = [],
  onSair
}: PDVMobileInterfaceProps) {
  const supabase = createBrowserClient()
  
  // Estados principais
  const [operador, setOperador] = useState<Operador | null>(operadorInicial ?? null)
  const [empresa, setEmpresa] = useState<Empresa>(empresaInicial ?? {})
  // Filial pode vir do operador.filial (relacionamento) ou de operador.filial se foi setado manualmente
  const [filial, setFilial] = useState<Filial | null>(() => {
    if (operadorInicial?.filial) return operadorInicial.filial as Filial
    return null
  })
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>(formasPagamentoInicial)
  
  // Estados da venda
  const [itens, setItens] = useState<ItemVenda[]>([])
  const [vendaId, setVendaId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  
  // Estados do teclado numérico
  const [displayValue, setDisplayValue] = useState("")
  const [quantidade, setQuantidade] = useState("1")
  const [modoQuantidade, setModoQuantidade] = useState(false) // true = digitando quantidade antes de *
  
  // Estados do scanner de câmera
  const [showScanner, setShowScanner] = useState(false)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scanIntervalRef = useRef<NodeJS.Timeout | null>(null)
  
  // Estados de dialogs
  const [showFinalizarDialog, setShowFinalizarDialog] = useState(false)
  const [showEnviarCupomDialog, setShowEnviarCupomDialog] = useState(false)
  const [showLoginDialog, setShowLoginDialog] = useState(!operadorInicial)
  const [showAbrirCaixaDialog, setShowAbrirCaixaDialog] = useState(false)
  
  // Estados de finalização
  const [formaPagamentoSelecionada, setFormaPagamentoSelecionada] = useState<string>("")
  const [telefoneEnvio, setTelefoneEnvio] = useState("")
  const [enviandoCupom, setEnviandoCupom] = useState(false)
  const [cupomFinalizado, setCupomFinalizado] = useState<any>(null)
  
  // Estados para consulta de produtos (F4) e menu funcoes
  const [showConsultaProdutos, setShowConsultaProdutos] = useState(false)
  const [consultaBusca, setConsultaBusca] = useState("")
  const [consultaResultados, setConsultaResultados] = useState<any[]>([])
  const [consultaLoading, setConsultaLoading] = useState(false)
  const [showMenuFuncoes, setShowMenuFuncoes] = useState(false)
  
  // Login de operador
  const [loginCodigo, setLoginCodigo] = useState("")
  const [loginSenha, setLoginSenha] = useState("")
  const [loginError, setLoginError] = useState("")
  
  // Abertura de caixa
  const [valorAbertura, setValorAbertura] = useState("")
  
  // Sangria
  const [showSangriaDialog, setShowSangriaDialog] = useState(false)
  const [valorSangria, setValorSangria] = useState("")
  const [motivoSangria, setMotivoSangria] = useState("")
  
  // Configuracoes do PDV Mobile
  const [showConfigDialog, setShowConfigDialog] = useState(false)
  const [emitirNFCe, setEmitirNFCe] = useState(false)
  const [cpfConsumidor, setCpfConsumidor] = useState("")
  
  // Dados da NFCe emitida (guardados separadamente para garantir que estejam disponíveis)
  const [ultimaNfceEmitida, setUltimaNfceEmitida] = useState<{
    emitida: boolean
    numero: string
    serie: string
    chave: string
    qrcodeUrl: string
  } | null>(null)
  
  // Fechamento de caixa
  const [showFechamentoDialog, setShowFechamentoDialog] = useState(false)
  
  // Lista de cupons para cancelamento (F6)
  const [showListaCuponsDialog, setShowListaCuponsDialog] = useState(false)
  const [cuponsAbertos, setCuponsAbertos] = useState<any[]>([])
  const [loadingCupons, setLoadingCupons] = useState(false)
  
  // Selecao de filial para configuracoes
  const [filiaisDisponiveis, setFiliaisDisponiveis] = useState<any[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState("")
  
  // Estados para Troca
  const [showTrocaDialog, setShowTrocaDialog] = useState(false)
  const [trocaNumeroVenda, setTrocaNumeroVenda] = useState("")
  const [trocaVenda, setTrocaVenda] = useState<any>(null)
  const [trocaLoading, setTrocaLoading] = useState(false)
  
  // Estados para produto fracionado (FR)
  const [showQuantidadeFracaoDialog, setShowQuantidadeFracaoDialog] = useState(false)
  const [produtoFracaoPendente, setProdutoFracaoPendente] = useState<any>(null)
  const [quantidadeFracao, setQuantidadeFracao] = useState("")
  
  // Estados para produto com valor editável
  const [showValorEditavelDialog, setShowValorEditavelDialog] = useState(false)
  const [produtoValorEditavelPendente, setProdutoValorEditavelPendente] = useState<any>(null)
  const [quantidadeValorEditavel, setQuantidadeValorEditavel] = useState("1")
  const [valorEditavel, setValorEditavel] = useState("")
  
  // Total da venda
  const totalVenda = itens.reduce((acc, item) => acc + (item.cancelado ? 0 : item.preco_final), 0)
  
  // Verificar caixa ao carregar (quando operador ou filial mudar)
  useEffect(() => {
    if (operador?.id && (operador?.filial_id || filial?.id)) {
      verificarCaixa()
    }
  }, [operador, filial])
  
  // Inicializar emitirNFCe com base na configuracao da empresa
  useEffect(() => {
    if (empresa?.usar_nfce) {
      setEmitirNFCe(true)
    }
  }, [empresa])
  
  async function verificarCaixa() {
    // Usar filial_id do operador ou do estado filial
    const filialId = operador?.filial_id || filial?.id
    if (!filialId) return
    
    // 1. Verificar se há caixa fixado no localStorage para este operador/filial
    const caixaFixadoKey = `pdv_caixa_fixado_${operador?.id}_${filialId}`
    const caixaFixadoId = localStorage.getItem(caixaFixadoKey)
    
    if (caixaFixadoId) {
      // Verificar se o caixa fixado ainda está aberto
      const { data: caixaFixado } = await supabase
        .from("caixas")
        .select("*")
        .eq("id", caixaFixadoId)
        .eq("status", "ABERTO")
        .maybeSingle()
      
      if (caixaFixado) {
        setCaixa(caixaFixado)
        await carregarVendaAberta(caixaFixado.id)
        return
      } else {
        // Caixa fixado foi fechado, limpar localStorage
        localStorage.removeItem(caixaFixadoKey)
      }
    }
    
    // 2. Buscar caixa aberto pelo operador atual nesta filial
    const { data: caixaOperador } = await supabase
      .from("caixas")
      .select("*")
      .eq("filial_id", filialId)
      .eq("operador_atual_id", operador?.id)
      .eq("status", "ABERTO")
      .maybeSingle()
    
    if (caixaOperador) {
      setCaixa(caixaOperador)
      // Fixar este caixa para o operador
      localStorage.setItem(caixaFixadoKey, caixaOperador.id)
      await carregarVendaAberta(caixaOperador.id)
      return
    }
    
    // 3. Buscar qualquer caixa aberto na filial (sem operador ou do mesmo operador)
    const { data: caixaAberto } = await supabase
      .from("caixas")
      .select("*")
      .eq("filial_id", filialId)
      .eq("status", "ABERTO")
      .order("numero", { ascending: true })
      .limit(1)
      .maybeSingle()
    
    if (caixaAberto) {
      // Assumir este caixa e atualizar o operador
      await supabase
        .from("caixas")
        .update({ operador_atual_id: operador?.id })
        .eq("id", caixaAberto.id)
      
      setCaixa(caixaAberto)
      localStorage.setItem(caixaFixadoKey, caixaAberto.id)
      await carregarVendaAberta(caixaAberto.id)
    } else {
      setShowAbrirCaixaDialog(true)
    }
  }
  
  // Carregar venda ABERTA existente para o caixa
  async function carregarVendaAberta(caixaId: string) {
    const { data: vendaAberta } = await supabase
      .from("vendas")
      .select(`
        id, numero_cupom, valor_total, status,
        vendas_itens (
          id, produto_id, quantidade, preco_unitario, preco_final, preco_total, sequencia, cancelado,
          produtos (id, descricao, codigo_barras, preco_venda)
        )
      `)
      .eq("caixa_id", caixaId)
      .eq("status", "ABERTO")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
    
    if (vendaAberta) {
      setVendaId(vendaAberta.id)
      // Converter itens para o formato do PDV Mobile
      const itensConvertidos = (vendaAberta.vendas_itens || []).map((item: any) => ({
        id: item.id,
        produto_id: item.produto_id,
        descricao: item.produtos?.descricao || "Produto",
        codigo_barras: item.produtos?.codigo_barras || "",
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        preco_final: item.preco_final || item.preco_total,
        cancelado: item.cancelado || false,
      }))
      setItens(itensConvertidos)
    }
  }
  
  async function handleLogin() {
    setLoginError("")
    
    if (!loginCodigo || !loginSenha) {
      setLoginError("Informe codigo e senha")
      return
    }
    
    if (!empresa?.id) {
      setLoginError("Empresa nao identificada")
      return
    }
    
  // Buscar operador pelo codigo OU nome (igual ao PDV normal)
  const { data: operadores, error } = await supabase
    .from("operadores")
    .select("*, filiais(*)")
    .eq("empresa_id", empresa.id)
  
  // Verificar senha_pdv (campo usado pelos operadores de caixa)
  const op = operadores?.find(o => 
    (o.codigo?.toLowerCase() === loginCodigo.toLowerCase() || 
     o.nome?.toLowerCase() === loginCodigo.toLowerCase()) &&
    o.senha_pdv === loginSenha
  )
    
    if (error || !op) {
      setLoginError("Operador ou senha invalidos")
      beepErro()
      return
    }
    
    setOperador(op)
    setFilial(op.filiais || null)
    setShowLoginDialog(false)
    beepSucesso()
  }
  
  async function handleAbrirCaixa() {
    const filialId = operador?.filial_id || filial?.id
    if (!filialId) {
      alert("Filial nao identificada")
      return
    }
    
    const valor = parseFloat(valorAbertura.replace(",", ".")) || 0
    
    // Buscar proximo numero de caixa disponivel para esta filial
    const { data: ultimoCaixa } = await supabase
      .from("caixas")
      .select("numero")
      .eq("filial_id", filialId)
      .order("numero", { ascending: false })
      .limit(1)
      .maybeSingle()
    
    const proximoNumero = (ultimoCaixa?.numero || 0) + 1
    
    const { data: novoCaixa, error } = await supabase
      .from("caixas")
      .insert({
        numero: proximoNumero,
        filial_id: filialId,
        empresa_id: operador?.empresa_id,
        operador_atual_id: operador?.id,
        status: "ABERTO",
        valor_abertura: valor,
        data_abertura: new Date().toISOString(),
      })
      .select()
      .single()
    
    if (error) {
      alert("Erro ao abrir caixa: " + error.message)
      return
    }
    
    setCaixa(novoCaixa)
    // Fixar caixa no localStorage para este operador/filial
    const caixaFixadoKey = `pdv_caixa_fixado_${operador?.id}_${filialId}`
    localStorage.setItem(caixaFixadoKey, novoCaixa.id)
    setShowAbrirCaixaDialog(false)
    beepSucesso()
  }
  
  // Funções do teclado numérico
  function handleNumpadPress(value: string) {
    if (value === "C") {
      // Limpar
      setDisplayValue("")
      setQuantidade("1")
      setModoQuantidade(false)
    } else if (value === "CE") {
      // Apagar último caractere
      setDisplayValue(prev => prev.slice(0, -1))
    } else if (value === "*") {
      // Multiplicador - o que está no display vira quantidade
      if (displayValue) {
        setQuantidade(displayValue)
        setModoQuantidade(true)
        setDisplayValue("")
      }
    } else if (value === "OK") {
      // Buscar produto pelo código
      if (displayValue) {
        buscarProduto(displayValue)
      }
    } else {
      // Números
      setDisplayValue(prev => prev + value)
    }
  }
  
  async function buscarProduto(codigo: string) {
    if (!caixa) {
      alert("Caixa nao esta aberto")
      return
    }
    
    if (!operador?.empresa_id) {
      alert("Operador sem empresa vinculada")
      return
    }
    
    setLoading(true)
    console.log("[v0] PDV Mobile - Buscando produto:", codigo, "empresa_id:", operador.empresa_id)
    
    // Buscar por código de barras ou código interno (igual ao PDV normal)
    const { data: produto, error } = await supabase
      .from("produtos")
      .select("*")
      .eq("empresa_id", operador.empresa_id)
      .or(`codigo.eq.${codigo},codigo_barras.eq.${codigo}`)
      .eq("ativo", true)
      .maybeSingle()
    
    console.log("[v0] PDV Mobile - Resultado busca:", produto, "Erro:", error)
    
    if (error || !produto) {
      console.log("[v0] PDV Mobile - Produto nao encontrado para codigo:", codigo)
      alert(`Produto nao encontrado: ${codigo}`)
      beepErro()
      setLoading(false)
      return
    }
    
    console.log("[v0] PDV Mobile - Produto encontrado:", produto.descricao, "Preco:", produto.preco_venda)
    
    // Verificar se produto é fracionado (FR) e quantidade ainda é 1
    const qtdAtual = parseFloat(quantidade) || 1
    if (produto.unidade === "FR" && qtdAtual === 1) {
      setProdutoFracaoPendente(produto)
      setQuantidadeFracao("")
      setShowQuantidadeFracaoDialog(true)
      setLoading(false)
      return
    }
    
    // Verificar se produto tem valor editável no PDV
    if (produto.valor_editavel_pdv === true) {
      setProdutoValorEditavelPendente(produto)
      setQuantidadeValorEditavel("1")
      setValorEditavel("")
      setShowValorEditavelDialog(true)
      setLoading(false)
      return
    }
    
    // Adicionar item à venda
    await adicionarItem(produto)
    
    // Limpar display e resetar quantidade
    setDisplayValue("")
    setQuantidade("1")
    setModoQuantidade(false)
    setLoading(false)
    beepSucesso()
  }
  
  async function adicionarItem(produto: any) {
    const qtd = parseFloat(quantidade) || 1
    let preco = produto.preco_venda || 0
    let descricaoProduto = produto.descricao
    
    // Verificar se existe preco de oferta vigente (igual ao PDV desktop)
    const hoje = getDataBrasil().split("T")[0]
    const { data: ofertaData } = await supabase
      .from("tabelas_precos_itens")
      .select(`
        preco,
        preco_oferta,
        tabelas_precos!inner (
          id, nome, pdv_caixa, ativo, usar_periodo, data_inicio, data_fim
        )
      `)
      .eq("produto_id", produto.id)
      .eq("tabelas_precos.pdv_caixa", true)
      .eq("tabelas_precos.ativo", true)
    
    if (ofertaData && ofertaData.length > 0) {
      for (const oferta of ofertaData) {
        const tabela = oferta.tabelas_precos as any
        let vigente = false
        
        if (!tabela.usar_periodo) {
          vigente = true
        } else {
          const dataInicio = tabela.data_inicio
          const dataFim = tabela.data_fim
          if (dataInicio && dataFim) {
            vigente = hoje >= dataInicio && hoje <= dataFim
          } else if (dataInicio) {
            vigente = hoje >= dataInicio
          } else if (dataFim) {
            vigente = hoje <= dataFim
          }
        }
        
        const precoOferta = oferta.preco || oferta.preco_oferta || 0
        
        if (vigente && precoOferta > 0) {
          preco = precoOferta
          descricaoProduto = `${produto.descricao} (OFERTA)`
          break
        }
      }
    }
    
    const precoFinal = qtd * preco
    
    // Criar venda se não existir
    let currentVendaId = vendaId
    if (!currentVendaId) {
console.log("[v0] PDV Mobile - Criando nova venda...")
      const filialId = operador?.filial_id || filial?.id
      const { data: novaVenda, error: vendaError } = await supabase
        .from("vendas")
        .insert({
          empresa_id: operador?.empresa_id,
          filial_id: filialId,
          caixa_id: caixa?.id,
          operador_id: operador?.id,
          status: "ABERTO",
          data_venda: getDataBrasil(),
          valor_subtotal: 0,
          valor_desconto: 0,
          valor_acrescimo: 0,
          valor_total: 0,
        })
        .select()
        .single()
      
      if (vendaError || !novaVenda) {
        console.error("[v0] PDV Mobile - Erro ao criar venda:", vendaError)
        alert("Erro ao criar venda: " + (vendaError?.message || "Erro desconhecido"))
        return
      }
      
      console.log("[v0] PDV Mobile - Venda criada:", novaVenda.id)
      currentVendaId = novaVenda.id
      setVendaId(novaVenda.id)
    }
    
    // Inserir item - calcular sequencia baseado nos itens existentes
    const sequencia = itens.filter(i => !i.cancelado).length + 1
    
    const { data: novoItem, error: itemError } = await supabase
      .from("vendas_itens")
      .insert({
        venda_id: currentVendaId,
        produto_id: produto.id,
        quantidade: qtd,
        preco_unitario: preco,
        desconto: 0,
        preco_final: precoFinal,
        preco_total: precoFinal,
        sequencia: sequencia,
      })
      .select()
      .single()
    
    if (itemError) {
      console.error("[v0] PDV Mobile - Erro ao adicionar item:", itemError)
      alert("Erro ao adicionar item: " + itemError.message)
      return
    }
    
    console.log("[v0] PDV Mobile - Item adicionado com sucesso:", novoItem.id)
    
    // Adicionar ao estado local (usando descricaoProduto que inclui "(OFERTA)" se aplicavel)
    const itemLocal: ItemVenda = {
      id: novoItem.id,
      produto_id: produto.id,
      codigo: produto.codigo_barras || produto.codigo,
      descricao_produto: descricaoProduto,
      quantidade: qtd,
      preco_unitario: preco,
      desconto: 0,
      preco_final: precoFinal,
    }
    
    setItens(prev => [...prev, itemLocal])
  }
  
  // Scanner de câmera
  async function iniciarScanner() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" }
      })
      
      setCameraStream(stream)
      setShowScanner(true)
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
      }
      
      // Iniciar leitura contínua
      scanIntervalRef.current = setInterval(() => {
        capturarELer()
      }, 500)
      
    } catch (error) {
      console.error("Erro ao acessar camera:", error)
      alert("Nao foi possivel acessar a camera. Verifique as permissoes.")
    }
  }
  
  function pararScanner() {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop())
      setCameraStream(null)
    }
    
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current)
      scanIntervalRef.current = null
    }
    
    setShowScanner(false)
  }
  
  async function capturarELer() {
    if (!videoRef.current || !canvasRef.current) return
    
    const video = videoRef.current
    const canvas = canvasRef.current
    const context = canvas.getContext("2d")
    
    if (!context) return
    
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    context.drawImage(video, 0, 0)
    
    // Usar BarcodeDetector API nativa (disponível em Chrome/Edge)
    if ("BarcodeDetector" in window) {
      try {
        // @ts-ignore
        const barcodeDetector = new BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39"] })
        const barcodes = await barcodeDetector.detect(canvas)
        
        if (barcodes.length > 0) {
          const codigo = barcodes[0].rawValue
          pararScanner()
          beepSucesso()
          await buscarProduto(codigo)
        }
      } catch (e) {
        // Silenciar erros de detecção
      }
    }
  }
  
  // Finalizar venda
  async function handleFinalizarVenda() {
    if (!vendaId || !formaPagamentoSelecionada) {
      alert("Selecione a forma de pagamento")
      return
    }
    
    setLoading(true)
    
    // Inserir pagamento
    await supabase.from("vendas_pagamentos").insert({
      venda_id: vendaId,
      forma_pagamento_id: formaPagamentoSelecionada,
      valor: totalVenda,
    })
    
    // Atualizar status da venda
    const { data: vendaFinalizada } = await supabase
      .from("vendas")
      .update({
        status: "FINALIZADO",
        valor_total: totalVenda,
        data_finalizacao: new Date().toISOString(),
      })
      .eq("id", vendaId)
      .select()
      .single()
    
    let nfceEmitida = false
    let nfceNumero = ""
    let nfceChave = ""
    let nfceErro = ""
    let nfceQrcodeUrl = ""
    let nfceSerie = ""
    
    // Emitir NFCe se habilitado
    if (emitirNFCe && empresa?.usar_nfce) {
      // VALIDACAO: Verificar se filial está configurada
      if (!filial?.id) {
        nfceErro = "Filial nao identificada. Configure a filial para emitir NFCe."
        console.error("[v0] Erro NFCe: Filial nao configurada")
      } else {
        try {
          console.log("[v0] Emitindo NFCe para venda:", vendaId, "Filial:", filial.id)
          
          const resNFCe = await fetch("/api/nfce/emitir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            venda_id: vendaId,
            empresa_id: empresa.id,
            filial_id: filial?.id || null,
            cpf_cnpj_consumidor: cpfConsumidor || null,
          }),
        })
        
        const dataNFCe = await resNFCe.json()
        console.log("[v0] Resposta NFCe:", dataNFCe)
        
        if (dataNFCe.sucesso) {
          nfceEmitida = true
          // Campos retornados pela API: numero, chave_acesso, serie, qrcode_url
          nfceNumero = dataNFCe.numero?.toString() || dataNFCe.numero_nfce || ""
          nfceChave = dataNFCe.chave_acesso || dataNFCe.chave_nfe || ""
          nfceQrcodeUrl = dataNFCe.qrcode_url || ""
          nfceSerie = dataNFCe.serie?.toString() || "1"
          
          console.log("[v0] NFCe emitida - Numero:", nfceNumero, "Chave:", nfceChave)
          
          // Salvar dados da NFCe em estado E localStorage para garantir disponibilidade
          const nfceDataSalvar = {
            emitida: true,
            numero: nfceNumero,
            serie: nfceSerie,
            chave: nfceChave,
            qrcodeUrl: nfceQrcodeUrl,
          }
          setUltimaNfceEmitida(nfceDataSalvar)
          // Salvar no localStorage para acesso imediato (estado React pode demorar)
          localStorage.setItem("ultima_nfce_emitida", JSON.stringify(nfceDataSalvar))
          
          // Atualizar venda com dados da NFCe
          await supabase
            .from("vendas")
            .update({
              nfce_numero: nfceNumero,
              nfce_chave: nfceChave,
              nfce_protocolo: dataNFCe.protocolo || "",
              numero_cupom: `M${nfceNumero}`, // M = Mobile
            })
            .eq("id", vendaId)
        } else {
          nfceErro = dataNFCe.erro || "Erro ao emitir NFCe"
          console.error("[v0] Erro NFCe:", nfceErro)
        }
      } catch (err: any) {
          nfceErro = err.message || "Erro de conexao ao emitir NFCe"
          console.error("[v0] Erro emissao NFCe:", err)
        }
      }
    }
    
    setCupomFinalizado({
      ...vendaFinalizada,
      itens,
      empresa,
      filial,
      operador,
      formaPagamento: formasPagamento.find(f => f.id === formaPagamentoSelecionada),
      nfce_emitida: nfceEmitida,
      nfce_numero: nfceNumero,
      nfce_serie: nfceSerie,
      nfce_chave: nfceChave,
      nfce_qrcode_url: nfceQrcodeUrl,
      nfce_erro: nfceErro,
      numero_cupom: nfceEmitida ? `M${nfceNumero}` : `M${vendaFinalizada?.numero_cupom || Date.now()}`,
      origem: "MOBILE",
    })
    
    setShowFinalizarDialog(false)
    setShowEnviarCupomDialog(true)
    setLoading(false)
    beepSucesso()
    
    // Mostrar alerta se NFCe falhou
    if (emitirNFCe && !nfceEmitida && nfceErro) {
      setTimeout(() => {
        alert(`Aviso: NFCe nao foi emitida. ${nfceErro}`)
      }, 500)
    }
  }
  
// Enviar cupom via WhatsApp
  async function handleEnviarCupom() {
  if (!telefoneEnvio || telefoneEnvio.length < 10) {
  alert("Informe um numero de telefone valido")
  return
  }
  
  setEnviandoCupom(true)
  
  // Usar dados da NFCe: localStorage (mais confiável) > estado > cupomFinalizado
  let nfceData = ultimaNfceEmitida
  if (!nfceData?.emitida) {
    // Tentar do localStorage (mais confiável pois setState pode não ter atualizado)
    try {
      const nfceLocalStorage = localStorage.getItem("ultima_nfce_emitida")
      if (nfceLocalStorage) {
        nfceData = JSON.parse(nfceLocalStorage)
      }
    } catch (e) {}
  }
  if (!nfceData?.emitida) {
    nfceData = {
      emitida: cupomFinalizado?.nfce_emitida === true,
      numero: cupomFinalizado?.nfce_numero || "",
      serie: cupomFinalizado?.nfce_serie || "1",
      chave: cupomFinalizado?.nfce_chave || "",
      qrcodeUrl: cupomFinalizado?.nfce_qrcode_url || "",
    }
  }
  
  // Gerar dados do cupom para a mensagem
  const dadosCupom = {
    empresa_nome: empresa?.nome_fantasia || empresa?.razao_social || "Empresa",
    empresa_cnpj: empresa?.cnpj || filial?.cnpj || "",
    empresa_endereco: filial?.logradouro ? `${filial.logradouro}, ${filial.numero || "S/N"} - ${filial.bairro || ""} - ${filial.cidade || ""}/${filial.uf || ""}` : "",
    empresa_telefone: filial?.telefone || empresa?.telefone || "",
    numero_cupom: nfceData.emitida ? `M${nfceData.numero}` : cupomFinalizado?.numero_cupom || `M${Date.now()}`,
    data_venda: `${new Date().toLocaleDateString("pt-BR")} ${new Date().toLocaleTimeString("pt-BR")}`,
    operador: operador?.nome || "",
    caixa: caixa?.numero?.toString() || "",
    itens: itens.filter(i => !i.cancelado).map(i => ({
      descricao: i.descricao_produto || i.descricao || "",
      quantidade: i.quantidade,
      preco_unitario: i.preco_unitario,
      preco_total: i.preco_final || i.quantidade * i.preco_unitario,
    })),
    subtotal: totalVenda,
    desconto: 0,
    acrescimo: 0,
    total: totalVenda,
    forma_pagamento: formasPagamento.find(f => f.id === formaPagamentoSelecionada)?.descricao || "",
    consumidor_cpf_cnpj: cpfConsumidor || "",
    emitiu_nfce: nfceData.emitida,
    nfce_numero: nfceData.numero,
    nfce_serie: nfceData.serie,
    nfce_chave: nfceData.chave,
    nfce_qrcode_url: nfceData.qrcodeUrl,
    origem: "MOBILE" as const,
  }
  
  // Gerar mensagem usando a funcao utilitaria
  const mensagem = gerarMensagemCupom(dadosCupom)
  
  // Enviar pelo WhatsApp
  enviarCupomWhatsApp(telefoneEnvio, mensagem)
  
  setEnviandoCupom(false)
  setShowEnviarCupomDialog(false)
  
  // Aguardar o WhatsApp abrir antes de limpar a venda
  setTimeout(() => {
    novaVenda()
  }, 500)
  }
  
  // Funcao de Sangria
  async function realizarSangria() {
    const valor = parseFloat(valorSangria.replace(",", "."))
    if (isNaN(valor) || valor <= 0) {
      alert("Informe um valor valido para a sangria")
      return
    }
    
    if (!caixa?.id) {
      alert("Caixa nao aberto")
      return
    }
    
    const { error } = await supabase.from("sangrias").insert({
      caixa_id: caixa.id,
      valor,
      motivo: motivoSangria || "Sangria realizada pelo PDV Mobile",
      operador_id: operador?.id,
      empresa_id: operador?.empresa_id,
    })
    
    if (error) {
      alert("Erro ao realizar sangria: " + error.message)
      return
    }
    
    alert(`Sangria de R$ ${valor.toFixed(2)} realizada com sucesso!`)
    setValorSangria("")
    setMotivoSangria("")
    setShowSangriaDialog(false)
    beepSucesso()
  }
  
// Buscar cupons ABERTOS do caixa para cancelamento
  async function buscarCuponsParaCancelar() {
    if (!caixa?.id) {
      alert("Caixa nao aberto")
      return
    }
    
    setLoadingCupons(true)
    setShowListaCuponsDialog(true)
    
    const { data: cupons } = await supabase
      .from("vendas")
      .select(`
        id, numero_cupom, valor_total, data_venda, status,
        vendas_itens (id, quantidade, preco_final, produtos:produto_id(descricao))
      `)
      .eq("caixa_id", caixa.id)
      .in("status", ["ABERTO", "FINALIZADO"])
      .order("data_venda", { ascending: false })
      .limit(20)
    
    setCuponsAbertos(cupons || [])
    setLoadingCupons(false)
  }
  
  // Cancelar cupom selecionado da lista
  async function cancelarCupomSelecionado(cupomId: string, numeroCupom: number) {
    if (!confirm(`Deseja realmente cancelar o cupom #${numeroCupom}?`)) {
      return
    }
    
    await supabase.from("vendas").update({ status: "C" }).eq("id", cupomId)
    
    // Se o cupom cancelado for o atual, limpar a tela
    if (cupomId === vendaId) {
      novaVenda()
    }
    
    // Atualizar lista
    setCuponsAbertos(prev => prev.filter(c => c.id !== cupomId))
    alert(`Cupom #${numeroCupom} cancelado com sucesso!`)
    beepSucesso()
  }
  
  // Cancelar cupom atual (se houver)
  async function cancelarCupomAtual() {
    const itensAtivos = itens.filter(i => !i.cancelado)
    
    if (!vendaId && itensAtivos.length === 0) {
      // Se nao tem venda atual, abrir lista de cupons
      buscarCuponsParaCancelar()
      return
    }
    
    if (!confirm("Deseja realmente cancelar a venda atual?")) {
      return
    }
    
    if (vendaId) {
      await supabase.from("vendas").update({ status: "C" }).eq("id", vendaId)
    }
    
    novaVenda()
    alert("Cupom cancelado com sucesso!")
    beepSucesso()
  }
  
  function novaVenda() {
    setItens([])
    setVendaId(null)
    setDisplayValue("")
    setQuantidade("1")
    setModoQuantidade(false)
    setFormaPagamentoSelecionada("")
    setTelefoneEnvio("")
    setCupomFinalizado(null)
    setShowEnviarCupomDialog(false)
    setCpfConsumidor("")
    setUltimaNfceEmitida(null) // Limpar dados da NFCe para próxima venda
    localStorage.removeItem("ultima_nfce_emitida") // Limpar também do localStorage
  }
  
  function cancelarItem(itemId: string) {
    setItens(prev => prev.map(item => 
      item.id === itemId ? { ...item, cancelado: true } : item
    ))
  }
  
  // Confirmar quantidade de produto fracionado (FR)
  async function confirmarQuantidadeFracao() {
    if (!produtoFracaoPendente || !quantidadeFracao) return
    
    const qtdNum = parseFloat(quantidadeFracao.replace(",", "."))
    if (isNaN(qtdNum) || qtdNum <= 0) {
      alert("Quantidade inválida")
      return
    }
    
    const qtdArredondada = Math.round(qtdNum * 100) / 100
    setShowQuantidadeFracaoDialog(false)
    
    // Adicionar item com a quantidade informada
    setQuantidade(qtdArredondada.toString())
    await adicionarItem(produtoFracaoPendente)
    
    // Limpar
    setProdutoFracaoPendente(null)
    setQuantidadeFracao("")
    setQuantidade("1")
    setDisplayValue("")
    setModoQuantidade(false)
    beepSucesso()
  }
  
  // Confirmar quantidade e valor de produto com valor editável
  async function confirmarValorEditavel() {
    if (!produtoValorEditavelPendente || !valorEditavel) return
    
    const qtdNum = parseFloat(quantidadeValorEditavel.replace(",", "."))
    const valorNum = parseFloat(valorEditavel.replace(",", "."))
    
    if (isNaN(qtdNum) || qtdNum <= 0) {
      alert("Quantidade inválida")
      return
    }
    if (isNaN(valorNum) || valorNum <= 0) {
      alert("Valor inválido")
      return
    }
    
    setShowValorEditavelDialog(false)
    
    // Adicionar item com preço customizado
    const qtdArredondada = Math.round(qtdNum * 100) / 100
    const valorArredondado = Math.round(valorNum * 100) / 100
    
    // Criar produto temporário com preço customizado
    const produtoComPreco = {
      ...produtoValorEditavelPendente,
      preco_venda: valorArredondado
    }
    
    setQuantidade(qtdArredondada.toString())
    await adicionarItem(produtoComPreco)
    
    // Limpar
    setProdutoValorEditavelPendente(null)
    setQuantidadeValorEditavel("1")
    setValorEditavel("")
    setQuantidade("1")
    setDisplayValue("")
    setModoQuantidade(false)
    beepSucesso()
  }
  
  // Buscar venda para troca
  async function buscarVendaTroca() {
    if (!trocaNumeroVenda) return
    
    setTrocaLoading(true)
    const { data, error } = await supabase
      .from("vendas")
      .select("*, vendas_itens(*)")
      .eq("numero_venda", trocaNumeroVenda)
      .eq("empresa_id", operador?.empresa_id)
      .single()
    
    if (error || !data) {
      alert("Venda não encontrada!")
      setTrocaLoading(false)
      return
    }
    
    setTrocaVenda(data)
    setTrocaLoading(false)
  }
  
  // Gerar vale de troca
  async function gerarValeTroca() {
    if (!trocaVenda) return
    
    try {
      const { data: vale, error } = await supabase
        .from("vales_troca")
        .insert({
          venda_original_id: trocaVenda.id,
          empresa_id: operador?.empresa_id,
          valor: trocaVenda.valor_total,
          operador_id: operador?.id,
          status: "ATIVO",
        })
        .select()
        .single()
      
      if (error) throw error
      
      alert(`Vale de troca gerado! Código: ${vale.codigo}`)
      setShowTrocaDialog(false)
      setTrocaNumeroVenda("")
      setTrocaVenda(null)
    } catch (err) {
      console.error("[v0] Erro ao gerar vale:", err)
      alert("Erro ao gerar vale de troca")
    }
  }
  
  // Consulta de produtos (F4)
  async function handleConsultaProdutos() {
    if (!consultaBusca.trim()) return
    
    setConsultaLoading(true)
    const { data: produtos } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, preco_venda, estoque_atual")
      .eq("empresa_id", operador?.empresa_id)
      .or(`descricao.ilike.%${consultaBusca}%,codigo.ilike.%${consultaBusca}%,codigo_barras.ilike.%${consultaBusca}%`)
      .eq("ativo", true)
      .limit(20)
    
    setConsultaResultados(produtos || [])
    setConsultaLoading(false)
  }
  
  // Adicionar produto da consulta
  async function selecionarProdutoConsulta(produto: any) {
    await adicionarItem(produto)
    setShowConsultaProdutos(false)
    setConsultaBusca("")
    setConsultaResultados([])
    beepSucesso()
  }
  
  // Teclado numérico visual
  const teclas = [
    ["7", "8", "9", "C"],
    ["4", "5", "6", "CE"],
    ["1", "2", "3", "*"],
    ["0", "00", ".", "OK"],
  ]
  
  // Se não logado, mostrar login
  if (showLoginDialog) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
          <h1 className="text-xl font-bold text-center mb-6">PDV Mobile</h1>
          <p className="text-sm text-slate-500 text-center mb-6">{empresa.nome_fantasia || empresa.razao_social}</p>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Codigo do Operador</label>
              <Input
                type="text"
                value={loginCodigo}
                onChange={(e) => setLoginCodigo(e.target.value)}
                placeholder="Digite seu codigo"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Senha</label>
              <Input
                type="password"
                value={loginSenha}
                onChange={(e) => setLoginSenha(e.target.value)}
                placeholder="Digite sua senha"
                className="mt-1"
              />
            </div>
            
            {loginError && (
              <p className="text-sm text-red-500 text-center">{loginError}</p>
            )}
            
            <Button onClick={handleLogin} className="w-full">
              Entrar
            </Button>
          </div>
        </div>
      </div>
    )
  }
  
  // Dialog de abertura de caixa
  if (showAbrirCaixaDialog) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
          <h1 className="text-xl font-bold text-center mb-2">Abrir Caixa</h1>
          <p className="text-sm text-slate-500 text-center mb-6">Operador: {operador?.nome}</p>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Valor de Abertura (R$)</label>
              <Input
                type="text"
                inputMode="decimal"
                value={valorAbertura}
                onChange={(e) => setValorAbertura(e.target.value)}
                placeholder="0,00"
                className="mt-1 text-center text-xl"
              />
            </div>
            
            <Button onClick={handleAbrirCaixa} className="w-full">
              Abrir Caixa
            </Button>
          </div>
        </div>
      </div>
    )
  }
  
  function handleSairPDV() {
    if (itens.filter(i => !i.cancelado).length > 0) {
      if (!confirm("Voce tem itens no cupom. Deseja realmente sair?")) {
        return
      }
    }
    if (onSair) {
      onSair()
    } else {
      // Se nao tem onSair, tentar fechar janela
      if (window.opener) {
        window.close()
      } else {
        window.location.href = "/auth/login"
      }
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Header com nome da empresa */}
      <div className="bg-blue-700 text-white py-1 text-center">
        <p className="text-sm font-semibold truncate px-2">
          {empresa?.nome_fantasia || empresa?.razao_social || "Empresa"}
        </p>
      </div>
      
      {/* Header principal */}
      <header className="bg-blue-600 text-white p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={handleSairPDV}
            className="text-white hover:bg-blue-700 p-1 h-auto"
          >
            <X className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold">PDV Mobile</h1>
            <p className="text-xs opacity-80">{operador?.nome} | Caixa {caixa?.numero}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold">R$ {totalVenda.toFixed(2)}</p>
          <p className="text-xs opacity-80">{itens.filter(i => !i.cancelado).length} item(ns)</p>
        </div>
      </header>
      
      {/* Lista de itens */}
      <div className="flex-1 overflow-y-auto p-2 max-h-[30vh]">
        {itens.length === 0 ? (
          <div className="flex items-center justify-center h-full text-slate-400">
            <div className="text-center">
              <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Nenhum item adicionado</p>
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            {itens.map((item, index) => (
              <div 
                key={item.id} 
                className={`bg-white rounded-lg p-2 flex items-center justify-between shadow-sm ${item.cancelado ? "opacity-50 line-through" : ""}`}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.descricao_produto}</p>
                  <p className="text-xs text-slate-500">{item.quantidade}x R$ {item.preco_unitario.toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-blue-600">R$ {item.preco_final.toFixed(2)}</span>
                  {!item.cancelado && (
                    <button 
                      onClick={() => cancelarItem(item.id)}
                      className="p-1 text-red-500 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Display do teclado */}
      <div className="bg-slate-800 text-white p-3">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm opacity-70">
            {modoQuantidade ? `Qtd: ${quantidade} x` : "Codigo:"}
          </span>
          <div className="flex gap-1">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={iniciarScanner}
              className="bg-green-600 hover:bg-green-700 text-white border-0 px-2"
            >
              <Camera className="h-4 w-4 mr-1" /> Ler
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowConsultaProdutos(true)}
              className="bg-blue-600 hover:bg-blue-700 text-white border-0 px-2"
            >
              <Search className="h-4 w-4 mr-1" /> F4
            </Button>
          </div>
        </div>
        <div className="bg-slate-700 rounded-lg p-3 text-right">
          <span className="text-3xl font-mono">{displayValue || "0"}</span>
        </div>
      </div>
      
      {/* Teclado numérico */}
      <div className="bg-slate-200 p-2 grid grid-cols-4 gap-1">
        {teclas.flat().map((tecla) => (
          <button
            key={tecla}
            onClick={() => handleNumpadPress(tecla)}
            disabled={loading}
            className={`
              p-4 text-xl font-bold rounded-lg active:scale-95 transition-transform
              ${tecla === "OK" ? "bg-green-600 text-white" : ""}
              ${tecla === "C" ? "bg-red-500 text-white" : ""}
              ${tecla === "CE" ? "bg-orange-500 text-white" : ""}
              ${tecla === "*" ? "bg-blue-500 text-white" : ""}
              ${!["OK", "C", "CE", "*"].includes(tecla) ? "bg-white text-slate-800" : ""}
              ${loading ? "opacity-50" : ""}
            `}
          >
            {tecla}
          </button>
        ))}
      </div>
      
      {/* Botões de ação: Finalizar (F2), F10 e Funções */}
      <div className="p-2 bg-slate-300 flex gap-2">
        <Button 
          onClick={() => setShowFinalizarDialog(true)}
          disabled={itens.filter(i => !i.cancelado).length === 0}
          className="flex-1 py-6 text-lg bg-green-600 hover:bg-green-700"
        >
          <CreditCard className="h-5 w-5 mr-1" />
          F2
        </Button>
        <Button 
          onClick={novaVenda}
          className="py-6 px-4 bg-orange-600 hover:bg-orange-700"
        >
          <RefreshCw className="h-5 w-5" />
        </Button>
        <Button 
          onClick={() => setShowMenuFuncoes(true)}
          className="py-6 px-4 bg-slate-600 hover:bg-slate-700"
        >
          <Menu className="h-5 w-5 mr-1" />
          Funcoes
        </Button>
      </div>
      
      {/* Scanner de câmera */}
      <Dialog open={showScanner} onOpenChange={pararScanner}>
        <DialogContent className="max-w-[95vw] p-2">
          <DialogHeader className="pb-2">
            <DialogTitle className="flex items-center justify-between">
              <span>Leitor de Codigo de Barras</span>
              <Button variant="ghost" size="sm" onClick={pararScanner}>
                <X className="h-5 w-5" />
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div className="relative">
            <video 
              ref={videoRef} 
              className="w-full rounded-lg"
              playsInline
              muted
            />
            <canvas ref={canvasRef} className="hidden" />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-64 h-24 border-2 border-green-500 rounded-lg" />
            </div>
          </div>
          <p className="text-center text-sm text-slate-500">
            Aponte a camera para o codigo de barras
          </p>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Finalizar Venda */}
      <Dialog open={showFinalizarDialog} onOpenChange={setShowFinalizarDialog}>
        <DialogContent className="max-w-[95vw]">
          <DialogHeader>
            <DialogTitle>Finalizar Venda</DialogTitle>
            <DialogDescription>Total: R$ {totalVenda.toFixed(2)}</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Forma de Pagamento</label>
              <Select value={formaPagamentoSelecionada} onValueChange={setFormaPagamentoSelecionada}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {formasPagamento.map(fp => (
                    <SelectItem key={fp.id} value={fp.id}>{fp.descricao}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {emitirNFCe && (
              <div>
                <label className="text-sm font-medium">CPF/CNPJ do Consumidor (opcional)</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={cpfConsumidor}
                  onChange={(e) => setCpfConsumidor(e.target.value.replace(/\D/g, ""))}
                  placeholder="Digite o CPF ou CNPJ"
                  className="mt-1"
                  maxLength={14}
                />
                <p className="text-xs text-muted-foreground mt-1">Deixe em branco para consumidor final</p>
              </div>
            )}
          </div>
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowFinalizarDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleFinalizarVenda} disabled={!formaPagamentoSelecionada || loading}>
              <Check className="h-4 w-4 mr-1" />
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
{/* Dialog Enviar Cupom */}
      <Dialog open={showEnviarCupomDialog} onOpenChange={() => {}}>
        <DialogContent className="max-w-[95vw]">
          {(() => {
            // Ler dados da NFCe: localStorage > estado > cupomFinalizado
            let nfce = ultimaNfceEmitida
            if (!nfce?.emitida) {
              try {
                const ls = localStorage.getItem("ultima_nfce_emitida")
                if (ls) nfce = JSON.parse(ls)
              } catch (e) {}
            }
            if (!nfce?.emitida && cupomFinalizado?.nfce_emitida) {
              nfce = {
                emitida: true,
                numero: cupomFinalizado.nfce_numero,
                serie: cupomFinalizado.nfce_serie,
                chave: cupomFinalizado.nfce_chave,
                qrcodeUrl: cupomFinalizado.nfce_qrcode_url,
              }
            }
            const nfceEmitida = nfce?.emitida === true
            
            return (
              <>
                <DialogHeader>
                  <DialogTitle className={nfceEmitida ? "text-green-600" : emitirNFCe ? "text-orange-600" : "text-green-600"}>
                    {nfceEmitida ? "CUPOM FISCAL EMITIDO!" : "Venda Finalizada!"}
                  </DialogTitle>
                  <DialogDescription>
                    {nfceEmitida 
                      ? `NFCe ${nfce?.numero} emitida com sucesso!` 
                      : emitirNFCe 
                        ? cupomFinalizado?.nfce_erro || "NFCe nao emitida - Cupom sem valor fiscal"
                        : "Cupom nao fiscal - Deseja enviar?"}
                  </DialogDescription>
                </DialogHeader>
                
                <div className="text-center py-4">
                  <p className="text-3xl font-bold text-green-600 mb-2">R$ {totalVenda.toFixed(2)}</p>
                  <p className="text-sm text-muted-foreground">
                    Cupom #{nfceEmitida ? `M${nfce?.numero}` : cupomFinalizado?.numero_cupom || vendaId?.slice(-6)}
                  </p>
                  
                  {/* Exibir dados da NFCe quando emitida */}
                  {nfceEmitida && nfce && (
                    <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg text-left">
                      <p className="text-xs font-semibold text-green-800 mb-1">DADOS DA NFCe:</p>
                      <p className="text-xs text-green-700">
                        <strong>Numero:</strong> {nfce.numero} | 
                        <strong> Serie:</strong> {nfce.serie || "1"}
                      </p>
                      <p className="text-xs text-green-700 break-all mt-1">
                        <strong>Chave:</strong> {nfce.chave}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )
          })()}
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Numero do WhatsApp</label>
              <Input
                type="tel"
                inputMode="numeric"
                value={telefoneEnvio}
                onChange={(e) => setTelefoneEnvio(e.target.value)}
                placeholder="(11) 99999-9999"
                className="mt-1 text-center text-lg"
              />
            </div>
            
            {/* Botao para enviar PDF direto via WhatsApp */}
            <Button
              className="w-full bg-green-600 hover:bg-green-700"
              disabled={enviandoCupom || telefoneEnvio.length < 10}
              onClick={async () => {
                if (!telefoneEnvio || telefoneEnvio.length < 10) {
                  alert("Informe um numero de telefone valido")
                  return
                }
                
                setEnviandoCupom(true)
                
                try {
                  // Usar dados da NFCe: localStorage > estado > cupomFinalizado
                  let nfceData = ultimaNfceEmitida
                  if (!nfceData?.emitida) {
                    try {
                      const nfceLS = localStorage.getItem("ultima_nfce_emitida")
                      if (nfceLS) nfceData = JSON.parse(nfceLS)
                    } catch (e) {}
                  }
                  if (!nfceData?.emitida) {
                    nfceData = {
                      emitida: cupomFinalizado?.nfce_emitida === true,
                      numero: cupomFinalizado?.nfce_numero || "",
                      serie: cupomFinalizado?.nfce_serie || "1",
                      chave: cupomFinalizado?.nfce_chave || "",
                      qrcodeUrl: cupomFinalizado?.nfce_qrcode_url || "",
                    }
                  }
                  
                  const dadosCupom = {
                    empresa_nome: empresa?.nome_fantasia || empresa?.razao_social || "Empresa",
                    empresa_cnpj: (empresa as any)?.cnpj || filial?.cnpj || "",
                    empresa_endereco: filial?.logradouro ? `${filial.logradouro}, ${filial.numero || "S/N"} - ${filial.bairro || ""} - ${filial.cidade || ""}/${filial.uf || ""}` : "",
                    empresa_telefone: filial?.telefone || (empresa as any)?.telefone || "",
                    numero_cupom: nfceData.emitida ? `M${nfceData.numero}` : cupomFinalizado?.numero_cupom || `M${Date.now()}`,
                    data_venda: new Date().toLocaleString("pt-BR"),
                    operador: operador?.nome || "",
                    caixa: caixa?.numero?.toString() || "",
                    itens: itens.filter(i => !i.cancelado).map(i => ({
                      descricao: i.descricao_produto || (i as any).descricao || "",
                      quantidade: i.quantidade,
                      preco_unitario: i.preco_unitario,
                      preco_total: i.preco_final || i.quantidade * i.preco_unitario,
                    })),
                    subtotal: totalVenda,
                    desconto: 0,
                    acrescimo: 0,
                    total: totalVenda,
                    forma_pagamento: formasPagamento.find(f => f.id === formaPagamentoSelecionada)?.descricao || "",
                    consumidor_cpf_cnpj: cpfConsumidor || "",
                    emitiu_nfce: nfceData.emitida,
                    nfce_numero: nfceData.numero,
                    nfce_serie: nfceData.serie,
                    nfce_chave: nfceData.chave,
                    nfce_qrcode_url: nfceData.qrcodeUrl,
                    origem: "MOBILE" as const,
                  }
                  
                  // Gerar PDF
                  console.log("[v0] Gerando PDF do cupom...")
                  const pdfBlob = await gerarCupomPDF(dadosCupom)
                  console.log("[v0] PDF gerado, tamanho:", pdfBlob.size)
                  
                  // Converter para base64 para enviar pela API
                  const reader = new FileReader()
                  reader.readAsDataURL(pdfBlob)
                  reader.onloadend = async () => {
                    const base64data = reader.result as string
                    console.log("[v0] PDF convertido para base64, tamanho:", base64data.length)
                    
                    // Chamar API para fazer upload do PDF e gerar link
                    console.log("[v0] Chamando API /api/whatsapp/enviar-pdf...")
                    const response = await fetch("/api/whatsapp/enviar-pdf", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        telefone: telefoneEnvio,
                        pdf_base64: base64data,
                        nome_arquivo: `cupom_${cupomFinalizado?.numero_cupom || Date.now()}.pdf`,
                        mensagem: `*${empresa?.nome_fantasia || empresa?.razao_social}*\nCupom #${cupomFinalizado?.numero_cupom || vendaId?.slice(-6)}\nTotal: *R$ ${totalVenda.toFixed(2)}*`,
                      }),
                    })
                    
                    console.log("[v0] API response status:", response.status)
                    
                    if (response.ok) {
                      const data = await response.json()
                      console.log("[v0] API sucesso, URL:", data.whatsapp_url)
                      // Abrir WhatsApp com link do PDF
                      const whatsWin = window.open(data.whatsapp_url, "_blank")
                      if (!whatsWin) {
                        // Se bloqueado, tentar com link direto
                        window.location.href = data.whatsapp_url
                      }
                    } else {
                      const errorData = await response.text()
                      console.error("[v0] API falhou:", errorData)
                      // Se API falhar, abrir WhatsApp Web com mensagem de texto
                      const mensagem = gerarMensagemCupom(dadosCupom)
                      enviarCupomWhatsApp(telefoneEnvio, mensagem)
                    }
                    
                    setEnviandoCupom(false)
                    setShowEnviarCupomDialog(false)
                    // Aguardar um momento para o WhatsApp abrir antes de limpar
                    setTimeout(() => {
                      novaVenda()
                    }, 500)
                  }
                } catch (error) {
                  // Fallback: enviar mensagem de texto
                  const dadosCupom = {
                    empresa_nome: empresa?.nome_fantasia || empresa?.razao_social || "Empresa",
                    empresa_cnpj: (empresa as any)?.cnpj || "",
                    numero_cupom: cupomFinalizado?.numero_cupom || 0,
                    data_venda: new Date().toLocaleString("pt-BR"),
                    operador: operador?.nome || "",
                    caixa: caixa?.numero?.toString() || "",
                    itens: itens.filter(i => !i.cancelado).map(i => ({
                      descricao: i.descricao_produto || (i as any).descricao || "",
                      quantidade: i.quantidade,
                      preco_unitario: i.preco_unitario,
                      preco_total: i.preco_final || i.quantidade * i.preco_unitario,
                    })),
                    subtotal: totalVenda,
                    desconto: 0,
                    acrescimo: 0,
                    total: totalVenda,
                    forma_pagamento: formasPagamento.find(f => f.id === formaPagamentoSelecionada)?.descricao || "",
                    consumidor_cpf_cnpj: cpfConsumidor || "",
                    emitiu_nfce: emitirNFCe,
                  }
                  const mensagem = gerarMensagemCupom(dadosCupom)
                  enviarCupomWhatsApp(telefoneEnvio, mensagem)
                  setEnviandoCupom(false)
                  setShowEnviarCupomDialog(false)
                  setTimeout(() => {
                    novaVenda()
                  }, 500)
                }
              }}
            >
              <Send className="h-4 w-4 mr-2" />
              {enviandoCupom ? "Enviando..." : "Enviar PDF via WhatsApp"}
            </Button>
            
            {/* Botao para baixar PDF */}
            <Button
              variant="outline"
              className="w-full"
              onClick={async () => {
                // Usar dados da NFCe: localStorage > estado > cupomFinalizado
                let nfceDataPdf = ultimaNfceEmitida
                if (!nfceDataPdf?.emitida) {
                  try {
                    const nfceLS = localStorage.getItem("ultima_nfce_emitida")
                    if (nfceLS) nfceDataPdf = JSON.parse(nfceLS)
                  } catch (e) {}
                }
                if (!nfceDataPdf?.emitida) {
                  nfceDataPdf = {
                    emitida: cupomFinalizado?.nfce_emitida === true,
                    numero: cupomFinalizado?.nfce_numero || "",
                    serie: cupomFinalizado?.nfce_serie || "1",
                    chave: cupomFinalizado?.nfce_chave || "",
                    qrcodeUrl: cupomFinalizado?.nfce_qrcode_url || "",
                  }
                }
                
                const dadosCupom = {
                  empresa_nome: empresa?.nome_fantasia || empresa?.razao_social || "Empresa",
                  empresa_cnpj: (empresa as any)?.cnpj || filial?.cnpj || "",
                  empresa_endereco: filial?.logradouro ? `${filial.logradouro}, ${filial.numero || "S/N"} - ${filial.bairro || ""} - ${filial.cidade || ""}/${filial.uf || ""}` : "",
                  empresa_telefone: filial?.telefone || (empresa as any)?.telefone || "",
                  numero_cupom: nfceDataPdf.emitida ? `M${nfceDataPdf.numero}` : cupomFinalizado?.numero_cupom || `M${Date.now()}`,
                  data_venda: new Date().toLocaleString("pt-BR"),
                  operador: operador?.nome || "",
                  caixa: caixa?.numero?.toString() || "",
                  itens: itens.filter(i => !i.cancelado).map(i => ({
                    descricao: i.descricao_produto || (i as any).descricao || "",
                    quantidade: i.quantidade,
                    preco_unitario: i.preco_unitario,
                    preco_total: i.preco_final || i.quantidade * i.preco_unitario,
                  })),
                  subtotal: totalVenda,
                  desconto: 0,
                  acrescimo: 0,
                  total: totalVenda,
                  forma_pagamento: formasPagamento.find(f => f.id === formaPagamentoSelecionada)?.descricao || "",
                  consumidor_cpf_cnpj: cpfConsumidor || "",
                  emitiu_nfce: nfceDataPdf.emitida,
                  nfce_numero: nfceDataPdf.numero,
                  nfce_serie: nfceDataPdf.serie,
                  nfce_chave: nfceDataPdf.chave,
                  nfce_qrcode_url: nfceDataPdf.qrcodeUrl,
                  origem: "MOBILE" as const,
                }
                
                const pdfBlob = await gerarCupomPDF(dadosCupom)
                const url = URL.createObjectURL(pdfBlob)
                const a = document.createElement("a")
                a.href = url
                a.download = `cupom_${cupomFinalizado?.numero_cupom || Date.now()}.pdf`
                a.click()
                URL.revokeObjectURL(url)
              }}
            >
              <Download className="h-4 w-4 mr-2" />
              Baixar Cupom em PDF
            </Button>
          </div>
          
          <DialogFooter className="flex-col gap-2">
            <Button 
              variant="outline" 
              onClick={novaVenda}
              className="w-full"
            >
              Nao Enviar - Nova Venda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Consulta de Produtos (F4) */}
      <Dialog open={showConsultaProdutos} onOpenChange={setShowConsultaProdutos}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Consulta de Produtos (F4)
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex gap-2">
            <Input
              placeholder="Buscar por nome, codigo ou barras..."
              value={consultaBusca}
              onChange={(e) => setConsultaBusca(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleConsultaProdutos()}
              autoFocus
            />
            <Button onClick={handleConsultaProdutos} disabled={consultaLoading}>
              {consultaLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
          
          <div className="flex-1 overflow-y-auto mt-2 space-y-2 max-h-[50vh]">
            {consultaResultados.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                Digite para buscar produtos
              </p>
            ) : (
              consultaResultados.map((prod) => (
                <div 
                  key={prod.id}
                  onClick={() => selecionarProdutoConsulta(prod)}
                  className="p-3 border rounded-lg cursor-pointer hover:bg-accent transition-colors"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-medium">{prod.descricao}</p>
                      <p className="text-xs text-muted-foreground">
                        Cod: {prod.codigo} | Barras: {prod.codigo_barras || "-"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-600">
                        R$ {Number(prod.preco_venda || 0).toFixed(2)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Est: {prod.estoque_atual || 0}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Menu de Funcoes */}
      <Dialog open={showMenuFuncoes} onOpenChange={setShowMenuFuncoes}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Menu className="h-5 w-5" />
              Funcoes do PDV
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                setShowConsultaProdutos(true)
                setShowMenuFuncoes(false)
              }}
            >
              <Search className="h-5 w-5" />
              F4 Consulta
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                const ultimoItem = itens.filter(i => !i.cancelado).pop()
                if (ultimoItem) cancelarItem(ultimoItem.id)
                setShowMenuFuncoes(false)
              }}
            >
              <Trash2 className="h-5 w-5 text-red-500" />
              F5 Cancel Item
            </Button>
            
<Button
  variant="outline"
  className="h-16 flex-col gap-1 text-xs"
  onClick={() => {
  cancelarCupomAtual()
  setShowMenuFuncoes(false)
  }}
  >
  <XCircle className="h-5 w-5 text-red-600" />
  F6 Cancel Cupom
  </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                setShowSangriaDialog(true)
                setShowMenuFuncoes(false)
              }}
            >
              <Banknote className="h-5 w-5 text-green-600" />
              F7 Sangria
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                if (cupomFinalizado) {
                  setShowEnviarCupomDialog(true)
                } else {
                  alert("Nenhum cupom para reenviar")
                }
                setShowMenuFuncoes(false)
              }}
            >
              <Receipt className="h-5 w-5 text-blue-500" />
              F8 Reenviar
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                setShowFechamentoDialog(true)
                setShowMenuFuncoes(false)
              }}
            >
              <DollarSign className="h-5 w-5 text-purple-500" />
              F9 Fechamento
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                novaVenda()
                setShowMenuFuncoes(false)
              }}
            >
              <RefreshCw className="h-5 w-5 text-orange-500" />
              F10 Nova Venda
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                setShowTrocaDialog(true)
                setShowMenuFuncoes(false)
              }}
            >
              <RefreshCw className="h-5 w-5 text-amber-500" />
              Troca
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                setShowConfigDialog(true)
                setShowMenuFuncoes(false)
              }}
            >
              <Settings className="h-5 w-5 text-slate-500" />
              Configuracoes
            </Button>
            
            <Button
              variant="outline"
              className="h-16 flex-col gap-1 text-xs"
              onClick={() => {
                onSair?.()
                setShowMenuFuncoes(false)
              }}
            >
              <LogOut className="h-5 w-5 text-slate-500" />
              Sair
            </Button>
          </div>
          
          <p className="text-xs text-muted-foreground text-center mt-2">
            Operador: {operador?.nome} | Caixa: {caixa?.numero || "-"} | {emitirNFCe ? "NFCe: Ativo" : "NFCe: Inativo"}
          </p>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Sangria */}
      <Dialog open={showSangriaDialog} onOpenChange={setShowSangriaDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-green-600" />
              Sangria de Caixa
            </DialogTitle>
            <DialogDescription>Retire dinheiro do caixa</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>Valor da Sangria</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="0,00"
                value={valorSangria}
                onChange={(e) => setValorSangria(e.target.value)}
                className="text-lg"
              />
            </div>
            <div>
              <Label>Motivo (opcional)</Label>
              <Input
                placeholder="Ex: Pagamento de fornecedor"
                value={motivoSangria}
                onChange={(e) => setMotivoSangria(e.target.value)}
              />
            </div>
          </div>
          
          <DialogFooter className="flex gap-2 mt-4">
            <Button variant="outline" onClick={() => setShowSangriaDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={realizarSangria} className="bg-green-600 hover:bg-green-700">
              Confirmar Sangria
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Configuracoes */}
      <Dialog open={showConfigDialog} onOpenChange={setShowConfigDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Configuracoes do PDV Mobile
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="emitir-nfce" className="font-medium">Emitir NFCe</Label>
                <p className="text-xs text-muted-foreground">
                  Cupom fiscal eletronico
                </p>
              </div>
              <Switch
                id="emitir-nfce"
                checked={emitirNFCe}
                onCheckedChange={setEmitirNFCe}
              />
            </div>
            
            <div className="p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-700">
                <strong>Caixa:</strong> {caixa?.numero || "-"}
                {caixa?.id && (
                  <span className="ml-2 text-xs bg-blue-200 px-1 rounded">Fixado</span>
                )}
              </p>
              <p className="text-sm text-blue-700">
                <strong>Operador:</strong> {operador?.nome}
              </p>
              <p className="text-sm text-blue-700">
                <strong>Filial:</strong> {filial?.nome || filial?.codigo || "-"}
              </p>
            </div>
            
            {/* Opcao de trocar caixa */}
            <div className="border-t pt-4">
              <p className="text-xs text-muted-foreground mb-2">
                O caixa fica fixado para este operador ate ser fechado.
                Se precisar trocar de caixa, clique abaixo:
              </p>
              <Button 
                variant="outline" 
                size="sm"
                className="w-full"
                onClick={() => {
                  const filialId = operador?.filial_id || filial?.id
                  const caixaFixadoKey = `pdv_caixa_fixado_${operador?.id}_${filialId}`
                  localStorage.removeItem(caixaFixadoKey)
                  setCaixa(null)
                  setShowConfigDialog(false)
                  setShowAbrirCaixaDialog(true)
                }}
              >
                Trocar de Caixa
              </Button>
            </div>
          </div>
          
          <DialogFooter>
            <Button onClick={() => setShowConfigDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Fechamento de Caixa */}
      <Dialog open={showFechamentoDialog} onOpenChange={setShowFechamentoDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-purple-500" />
              Fechamento de Caixa
            </DialogTitle>
            <DialogDescription>Resumo do caixa atual</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="p-4 bg-slate-100 rounded-lg space-y-2">
              <p className="text-sm">
                <strong>Caixa:</strong> {caixa?.numero || "-"}
              </p>
              <p className="text-sm">
                <strong>Valor Abertura:</strong> R$ {(caixa?.valor_abertura || 0).toFixed(2)}
              </p>
              <p className="text-sm">
                <strong>Operador:</strong> {operador?.nome}
              </p>
            </div>
            
            <p className="text-sm text-muted-foreground text-center">
              Para fechamento completo, acesse o sistema pelo computador.
            </p>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFechamentoDialog(false)}>
              Fechar
            </Button>
            <Button 
              onClick={() => {
                window.open(`/caixa/fechamento?caixa_id=${caixa?.id}`, "_blank")
              }}
              className="bg-purple-600 hover:bg-purple-700"
            >
              Abrir Fechamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Lista de Cupons para Cancelamento */}
      <Dialog open={showListaCuponsDialog} onOpenChange={setShowListaCuponsDialog}>
        <DialogContent className="max-w-md max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Cupons para Cancelamento
            </DialogTitle>
            <DialogDescription>
              Selecione um cupom para cancelar
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-2 max-h-[50vh] overflow-y-auto">
            {loadingCupons ? (
              <p className="text-center py-4 text-muted-foreground">Carregando cupons...</p>
            ) : cuponsAbertos.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">Nenhum cupom encontrado</p>
            ) : (
              cuponsAbertos.map((cupom) => (
                <div
                  key={cupom.id}
                  className={`p-3 border rounded-lg ${cupom.status === "C" ? "bg-red-50 border-red-200" : "bg-white"}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">
                        Cupom #{cupom.numero_cupom || "S/N"}
                        {cupom.status === "C" && <span className="text-red-500 ml-2">(Cancelado)</span>}
                        {cupom.status === "FINALIZADO" && <span className="text-green-500 ml-2">(Finalizado)</span>}
                        {cupom.status === "ABERTO" && <span className="text-blue-500 ml-2">(Aberto)</span>}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(cupom.data_venda).toLocaleString("pt-BR")}
                      </p>
                      <p className="text-sm font-medium text-green-600">
                        R$ {(cupom.valor_total || 0).toFixed(2)}
                      </p>
                      {cupom.vendas_itens && cupom.vendas_itens.length > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {cupom.vendas_itens.length} item(ns)
                        </p>
                      )}
                    </div>
                    {cupom.status !== "C" && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => cancelarCupomSelecionado(cupom.id, cupom.numero_cupom)}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Cancelar
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowListaCuponsDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Quantidade Fracao (FR) */}
      <Dialog open={showQuantidadeFracaoDialog} onOpenChange={setShowQuantidadeFracaoDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Produto Fracionado</DialogTitle>
            <DialogDescription>
              {produtoFracaoPendente?.descricao}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>Quantidade (kg, litros, etc)</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={quantidadeFracao}
                onChange={(e) => setQuantidadeFracao(e.target.value)}
                placeholder="Ex: 0.500"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && confirmarQuantidadeFracao()}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Preço: R$ {(produtoFracaoPendente?.preco_venda || 0).toFixed(2)} / {produtoFracaoPendente?.unidade}
              </p>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowQuantidadeFracaoDialog(false)
              setProdutoFracaoPendente(null)
              setQuantidadeFracao("")
            }}>
              Cancelar
            </Button>
            <Button onClick={confirmarQuantidadeFracao}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Valor Editavel */}
      <Dialog open={showValorEditavelDialog} onOpenChange={setShowValorEditavelDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Produto com Valor Editável</DialogTitle>
            <DialogDescription>
              {produtoValorEditavelPendente?.descricao}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>Quantidade</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={quantidadeValorEditavel}
                onChange={(e) => setQuantidadeValorEditavel(e.target.value)}
                placeholder="1"
              />
            </div>
            <div>
              <Label>Valor Unitário (R$)</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={valorEditavel}
                onChange={(e) => setValorEditavel(e.target.value)}
                placeholder="0.00"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && confirmarValorEditavel()}
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowValorEditavelDialog(false)
              setProdutoValorEditavelPendente(null)
              setQuantidadeValorEditavel("1")
              setValorEditavel("")
            }}>
              Cancelar
            </Button>
            <Button onClick={confirmarValorEditavel}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Troca */}
      <Dialog open={showTrocaDialog} onOpenChange={setShowTrocaDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              Geração de Troca
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="flex-1">
                <Label>Número da Venda / Cupom</Label>
                <Input
                  value={trocaNumeroVenda}
                  onChange={(e) => setTrocaNumeroVenda(e.target.value)}
                  placeholder="Digite o número da venda"
                  onKeyDown={(e) => e.key === "Enter" && buscarVendaTroca()}
                />
              </div>
              <Button onClick={buscarVendaTroca} disabled={trocaLoading} className="mt-6">
                <Search className="h-4 w-4" />
              </Button>
            </div>
            
            {trocaVenda && (
              <div className="border rounded-lg p-4 space-y-4">
                <div>
                  <h3 className="font-bold">Venda #{trocaVenda.numero_venda}</h3>
                  <p className="text-sm text-muted-foreground">
                    Data: {new Date(trocaVenda.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                
                <div className="border-t pt-2">
                  <p className="font-medium mb-2">Itens:</p>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {trocaVenda.vendas_itens?.map((item: any) => (
                      <div key={item.id} className="flex justify-between text-sm">
                        <span>{item.descricao_produto}</span>
                        <span>R$ {(item.preco_final || 0).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="border-t pt-2 flex justify-between items-center">
                  <span className="font-bold">Total:</span>
                  <span className="text-xl font-bold text-green-600">
                    R$ {(trocaVenda.valor_total || 0).toFixed(2)}
                  </span>
                </div>
                
                <Button onClick={gerarValeTroca} className="w-full" size="lg">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Gerar Vale de Troca
                </Button>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowTrocaDialog(false)
              setTrocaNumeroVenda("")
              setTrocaVenda(null)
            }}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
