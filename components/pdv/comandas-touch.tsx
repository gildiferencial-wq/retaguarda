"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { X, Plus, Printer, Trash2, Check, RotateCcw, Search, Settings, Save } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"

interface ProdutoComanda {
  id: string
  produto_id: string
  codigo: string
  descricao: string
  descricao_abreviada: string
  preco: number
  subgrupo_id: string
  subgrupo_nome: string
}

interface ItemComanda {
  produto_id: string
  codigo: string
  descricao: string
  quantidade: number
  preco_unitario: number
  subtotal: number
}

interface Subgrupo {
  id: string
  codigo: string
  nome: string
  cor: string | null
  produtos: ProdutoComanda[]
}

interface ConfigCoresComanda {
  corHeader: string
  corFundoEsquerda: string
  corFundoDireita: string
  corBotaoEncerrar: string
  corNumeroComanda: string
  corTextoHeader: string
}

const CORES_PADRAO: ConfigCoresComanda = {
  corHeader: "#1e293b",
  corFundoEsquerda: "#ffffff",
  corFundoDireita: "#f1f5f9",
  corBotaoEncerrar: "#059669",
  corNumeroComanda: "#22c55e",
  corTextoHeader: "#ffffff"
}

interface Props {
  empresaId: string
  filialId: string
  filialNome: string
  operadorId: string
  operadorNome: string
  onClose: () => void
}

export function ComandasTouch({ empresaId, filialId, filialNome, operadorId, operadorNome, onClose }: Props) {
  const [subgrupos, setSubgrupos] = useState<Subgrupo[]>([])
  const [subgrupoAtivo, setSubgrupoAtivo] = useState<string | null>(null)
  const [produtosVisiveis, setProdutosVisiveis] = useState<ProdutoComanda[]>([])
  const [itens, setItens] = useState<ItemComanda[]>([])
  const [quantidade, setQuantidade] = useState("1")
  const [numeroComanda, setNumeroComanda] = useState<string | null>(null)
  const [comandaId, setComandaId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [modo, setModo] = useState<"aguardando" | "lancando">("aguardando")
  const [itemSelecionado, setItemSelecionado] = useState<string | null>(null)
  const [showComandasAbertas, setShowComandasAbertas] = useState(false)
  const [comandasAbertas, setComandasAbertas] = useState<any[]>([])
  const [codigoBusca, setCodigoBusca] = useState("")
  const [showConsultaProduto, setShowConsultaProduto] = useState(false)
  const [termoBusca, setTermoBusca] = useState("")
  const [resultadosBusca, setResultadosBusca] = useState<ProdutoComanda[]>([])
  const [paginaProdutos, setPaginaProdutos] = useState(0)
  const [showConfigCores, setShowConfigCores] = useState(false)
  const [cores, setCores] = useState<ConfigCoresComanda>(CORES_PADRAO)
  const [showEditarQtdDialog, setShowEditarQtdDialog] = useState(false)
  const [qtdEditando, setQtdEditando] = useState("")
  const [comandaCancelando, setComandaCancelando] = useState<string | null>(null)
  const [motivoCancelamento, setMotivoCancelamento] = useState("")
  const [showCancelarDialog, setShowCancelarDialog] = useState(false)
  const [comandaParaCancelar, setComandaParaCancelar] = useState<any>(null)
  const PRODUTOS_POR_PAGINA = 12
  const quantidadeRef = useRef<HTMLInputElement>(null)
  const codigoBuscaRef = useRef<HTMLInputElement>(null)
  const consultaInputRef = useRef<HTMLInputElement>(null)

  // Carregar configurações de cores salvas
  useEffect(() => {
    const coresSalvas = localStorage.getItem("comanda_cores")
    if (coresSalvas) {
      try {
        setCores({ ...CORES_PADRAO, ...JSON.parse(coresSalvas) })
      } catch (e) {
        console.error("Erro ao carregar cores:", e)
      }
    }
  }, [])

  // Salvar cores
  const salvarCores = () => {
    localStorage.setItem("comanda_cores", JSON.stringify(cores))
    setShowConfigCores(false)
    toast.success("Configuração de cores salva")
  }

  // Carregar subgrupos marcados com gerar_botao_comanda = true
  useEffect(() => {
    carregarSubgruposComanda()
  }, [empresaId])

  const carregarSubgruposComanda = async () => {
    setLoading(true)
    const supabase = createClient()

    try {
      // Buscar subgrupos com gerar_botao_comanda = true
      const { data: subgruposData, error: subgruposError } = await supabase
        .from("subgrupos")
        .select("id, codigo, descricao, cor_botao_comanda")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .eq("gerar_botao_comanda", true)
        .order("codigo")

      if (subgruposError) throw subgruposError

      if (!subgruposData || subgruposData.length === 0) {
        toast.warning("Nenhum subgrupo configurado para a tela de Comanda. Configure em Cadastros > Subgrupos marcando 'Gerar Botao na Comanda'.")
        setLoading(false)
        return
      }

      // Converter para o formato esperado
      const subgruposList: Subgrupo[] = subgruposData.map(sg => ({
        id: sg.id,
        codigo: sg.codigo,
        nome: sg.descricao,
        cor: sg.cor_botao_comanda,
        produtos: []
      }))

      setSubgrupos(subgruposList)

      // Selecionar primeiro subgrupo e carregar seus produtos
      if (subgruposList.length > 0) {
        setSubgrupoAtivo(subgruposList[0].id)
        await carregarProdutosSubgrupo(subgruposList[0].id)
      }
} catch (err: any) {
      console.error("Erro ao carregar subgrupos:", err)
      toast.error("Erro ao carregar subgrupos: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  // Carregar produtos de um subgrupo especifico
  const carregarProdutosSubgrupo = async (subgrupoId: string) => {
    const supabase = createClient()

    try {
      // Buscar produtos do subgrupo
      const { data: produtosData, error } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda")
        .eq("empresa_id", empresaId)
        .eq("subgrupo_id", subgrupoId)
        .eq("ativo", true)
        .order("descricao")

      if (error) throw error

      // Converter para o formato esperado
      const produtosList: ProdutoComanda[] = (produtosData || []).map(p => {
        const descCompleta = p.descricao || ""
        const descAbrev = descCompleta.length > 20 ? descCompleta.substring(0, 18) + ".." : descCompleta
        
        return {
          id: p.id,
          produto_id: p.id,
          codigo: p.codigo,
          descricao: descCompleta,
          descricao_abreviada: descAbrev,
          preco: Number(p.preco_venda) || 0,
          subgrupo_id: subgrupoId,
          subgrupo_nome: ""
        }
      })

      setProdutosVisiveis(produtosList)
    } catch (err: any) {
      console.error("Erro ao carregar produtos:", err)
      toast.error("Erro ao carregar produtos: " + err.message)
    }
  }

  // Selecionar subgrupo
  const selecionarSubgrupo = async (subgrupoId: string) => {
    setSubgrupoAtivo(subgrupoId)
    setPaginaProdutos(0) // Resetar página ao mudar subgrupo
    await carregarProdutosSubgrupo(subgrupoId)
  }

  // Cancelar comanda e registrar ocorrencia
  const cancelarComanda = async () => {
    if (!comandaParaCancelar || !motivoCancelamento.trim()) {
      toast.warning("Informe o motivo do cancelamento")
      return
    }

    setComandaCancelando(comandaParaCancelar.id)
    const supabase = createClient()

    try {
      // 1. Atualizar status da comanda para CANCELADO
      const { error: erroUpdate } = await supabase
        .from("pedidos_online")
        .update({ 
          status: "CANCELADO",
          updated_at: new Date().toISOString()
        })
        .eq("id", comandaParaCancelar.id)

      if (erroUpdate) throw erroUpdate

      // 2. Registrar na tabela de ocorrencias
      const { error: erroOcorrencia } = await supabase
        .from("ocorrencias")
        .insert({
          empresa_id: empresaId,
          operador_id: operadorId,
          tipo: "CANCELAMENTO_COMANDA",
          descricao: `Comanda *${comandaParaCancelar.numero_pedido?.toString().padStart(3, "0")} cancelada. Motivo: ${motivoCancelamento}`,
          valor_envolvido: comandaParaCancelar.valor_total || 0,
          data_ocorrencia: new Date().toISOString()
        })

      if (erroOcorrencia) {
        console.error("Erro ao registrar ocorrencia:", erroOcorrencia)
        // Continua mesmo com erro na ocorrencia
      }

      toast.success(`Comanda *${comandaParaCancelar.numero_pedido?.toString().padStart(3, "0")} cancelada com sucesso!`)

      // Atualizar lista de comandas abertas
      setComandasAbertas(prev => prev.filter(c => c.id !== comandaParaCancelar.id))
      
      // Fechar dialogs
      setShowCancelarDialog(false)
      setMotivoCancelamento("")
      setComandaParaCancelar(null)

    } catch (err: any) {
      console.error("Erro ao cancelar comanda:", err)
      toast.error("Erro ao cancelar: " + err.message)
    } finally {
      setComandaCancelando(null)
    }
  }

  // Buscar comandas abertas - FILTRADO POR FILIAL
  const buscarComandasAbertas = async () => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from("pedidos_online")
      .select("id, numero_pedido, cliente_nome, valor_total, created_at, filial_id")
      .eq("empresa_id", empresaId)
      .eq("filial_id", filialId)
      .eq("origem", "COMANDA")
      .eq("status", "PENDENTE")
      .order("numero_pedido", { ascending: false })
      .limit(50)
    
    if (!error && data) {
      setComandasAbertas(data)
    }
    setShowComandasAbertas(true)
  }

  // Abrir comanda existente
  const abrirComanda = async (comanda: any) => {
    const supabase = createClient()
    
    // Buscar itens da comanda
    const { data: itensData } = await supabase
      .from("pedidos_online_itens")
      .select("produto_id, quantidade, preco_unitario, subtotal, produtos(codigo, descricao)")
      .eq("pedido_online_id", comanda.id)
    
    if (itensData) {
      const itensFormatados: ItemComanda[] = itensData.map((i: any) => ({
        produto_id: i.produto_id,
        codigo: i.produtos?.codigo || "",
        descricao: i.produtos?.descricao || "",
        quantidade: i.quantidade,
        preco_unitario: i.preco_unitario,
        subtotal: i.subtotal
      }))
      setItens(itensFormatados)
    }
    
    setComandaId(comanda.id)
    setNumeroComanda(`*${comanda.numero_pedido.toString().padStart(3, "0")}`)
    setModo("lancando")
    setShowComandasAbertas(false)
    toast.success(`Comanda *${comanda.numero_pedido.toString().padStart(3, "0")} reaberta`)
  }

  // Alterar quantidade do item selecionado - usa qtdEditando do diálogo
  const alterarQuantidadeItem = async () => {
    if (!itemSelecionado || !comandaId) return
    
    // Usar qtdEditando que vem do diálogo
    const novaQtd = Number(qtdEditando) || 1
    if (novaQtd <= 0) {
      toast.warning("Quantidade deve ser maior que zero")
      return
    }
    
    const item = itens.find(i => i.produto_id === itemSelecionado)
    if (!item) return
    
    const novoSubtotal = novaQtd * item.preco_unitario
    const supabase = createClient()
    
    await supabase
      .from("pedidos_online_itens")
      .update({ quantidade: novaQtd, subtotal: novoSubtotal })
      .eq("pedido_online_id", comandaId)
      .eq("produto_id", itemSelecionado)
    
    setItens(prev => prev.map(i => 
      i.produto_id === itemSelecionado 
        ? { ...i, quantidade: novaQtd, subtotal: novoSubtotal }
        : i
    ))
    
    // Atualizar total do pedido
    const novoTotal = itens.reduce((acc, i) => 
      i.produto_id === itemSelecionado 
        ? acc + novoSubtotal 
        : acc + i.subtotal, 0)
    await supabase
      .from("pedidos_online")
      .update({ valor_total: novoTotal })
      .eq("id", comandaId)
    
    setItemSelecionado(null)
    setQuantidade("1")
    setQtdEditando("")
    toast.success("Quantidade alterada")
  }

  // Excluir item selecionado
  const excluirItemSelecionado = async () => {
    if (!itemSelecionado) return
    await removerItem(itemSelecionado)
    setItemSelecionado(null)
  }

  // Buscar produto por código ou código de barras (suporta formato QTD*CODIGO)
  const buscarProdutoPorCodigo = async (entrada: string) => {
    if (!entrada.trim()) return
    
    let qtdParaAdicionar = 1
    let codigoParaBuscar = entrada.trim()
    
    // Verificar formato QTD*CODIGO (ex: 4*55)
    if (entrada.includes("*")) {
      const partes = entrada.split("*")
      const qtd = Number.parseInt(partes[0])
      const codigo = partes[1]
      if (!isNaN(qtd) && qtd > 0 && codigo) {
        qtdParaAdicionar = qtd
        codigoParaBuscar = codigo
      }
    }
    
    const supabase = createClient()
    const { data, error } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, descricao_resumida, preco_venda, subgrupo_id")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .or(`codigo.eq.${codigoParaBuscar},codigo_barras.eq.${codigoParaBuscar}`)
      .single()

    if (error || !data) {
      toast.error(`Produto com codigo "${codigoParaBuscar}" nao encontrado`)
      return
    }

    const produto: ProdutoComanda = {
      id: data.id,
      produto_id: data.id,
      codigo: data.codigo,
      descricao: data.descricao,
      descricao_abreviada: data.descricao_resumida || data.descricao.substring(0, 20),
      preco: data.preco_venda || 0,
      subgrupo_id: data.subgrupo_id || "",
      subgrupo_nome: ""
    }

    // Passar quantidade diretamente para evitar problema de timing do setState
    await adicionarProduto(produto, qtdParaAdicionar)
    setQuantidade("1")
    setCodigoBusca("")
    codigoBuscaRef.current?.focus()
  }

  // Consulta de produtos (F4)
  const consultarProdutos = async (termo: string) => {
    if (!termo.trim()) {
      setResultadosBusca([])
      return
    }

    const supabase = createClient()
    const { data } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, descricao_resumida, preco_venda, subgrupo_id")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .or(`codigo.ilike.%${termo}%,descricao.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`)
      .limit(20)

    if (data) {
      const produtos: ProdutoComanda[] = data.map(p => ({
        id: p.id,
        produto_id: p.id,
        codigo: p.codigo,
        descricao: p.descricao,
        descricao_abreviada: p.descricao_resumida || p.descricao.substring(0, 20),
        preco: p.preco_venda || 0,
        subgrupo_id: p.subgrupo_id || "",
        subgrupo_nome: ""
      }))
      setResultadosBusca(produtos)
    }
  }

  // Atalhos de teclado - captura com prioridade alta para impedir que vá para o PDV
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Se o foco está em um input/textarea, não interceptar (deixar digitar normalmente)
      const target = e.target as HTMLElement
      const isInputField = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable
      
      if (isInputField) {
        // Apenas Escape fecha os modais quando digitando em inputs
        if (e.key === "Escape") {
          if (showConsultaProduto) {
            e.preventDefault()
            setShowConsultaProduto(false)
            setTermoBusca("")
            setResultadosBusca([])
          }
          if (showEditarQtdDialog) {
            e.preventDefault()
            setShowEditarQtdDialog(false)
          }
          if (showCancelarDialog) {
            e.preventDefault()
            setShowCancelarDialog(false)
          }
        }
        return // Deixar o input receber a digitação normalmente
      }
      
      // Ignorar se diálogos de input estão abertos (deixar digitar no input)
      if (showConsultaProduto || showEditarQtdDialog || showCancelarDialog) {
        if (e.key === "Escape") {
          e.preventDefault()
          if (showConsultaProduto) {
            setShowConsultaProduto(false)
            setTermoBusca("")
            setResultadosBusca([])
          }
          if (showEditarQtdDialog) {
            setShowEditarQtdDialog(false)
          }
          if (showCancelarDialog) {
            setShowCancelarDialog(false)
          }
          return
        }
        // Se o modal F4 está aberto, direcionar digitação para o input de consulta
        if (showConsultaProduto && consultaInputRef.current) {
          consultaInputRef.current.focus()
        }
        return
      }
      
      // F4 - Consulta de produtos (apenas se em modo lancando)
      if (e.key === "F4" && modo === "lancando") {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        setShowConsultaProduto(true)
        return
      }
      
      // Escape - Fechar modais ou voltar
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        e.stopImmediatePropagation()
        if (showComandasAbertas) {
          setShowComandasAbertas(false)
        }
        return
      }
      
      // Se estiver em modo lancando, capturar digitacao numerica
      if (modo === "lancando") {
        // Asterisco - definir quantidade (ex: digitar "3" depois "*" = quantidade 3)
        if (e.key === "*") {
          e.preventDefault()
          e.stopPropagation()
          e.stopImmediatePropagation()
          // Se tem números no codigoBusca, usar como quantidade
          if (codigoBusca && /^\d+$/.test(codigoBusca)) {
            setQuantidade(codigoBusca)
            setCodigoBusca("")
          }
          return
        }
        
        // Teclas numericas - direcionar para campo de busca
        if (/^[0-9]$/.test(e.key)) {
          e.preventDefault()
          e.stopPropagation()
          e.stopImmediatePropagation()
          codigoBuscaRef.current?.focus()
          setCodigoBusca(prev => prev + e.key)
          return
        }
        
        // Enter - buscar produto
        if (e.key === "Enter" && codigoBusca.trim()) {
          e.preventDefault()
          e.stopPropagation()
          e.stopImmediatePropagation()
          buscarProdutoPorCodigo(codigoBusca)
          return
        }
        
        // Backspace - apagar do campo de busca
        if (e.key === "Backspace") {
          e.preventDefault()
          e.stopPropagation()
          e.stopImmediatePropagation()
          setCodigoBusca(prev => prev.slice(0, -1))
          codigoBuscaRef.current?.focus()
          return
        }
      }
      
      // Bloquear outras teclas de irem para o PDV
      e.stopPropagation()
      e.stopImmediatePropagation()
    }
    // Adicionar com capture: true para capturar antes do PDV
    window.addEventListener("keydown", handleKeyDown, true)
    return () => window.removeEventListener("keydown", handleKeyDown, true)
  }, [modo, showConsultaProduto, showComandasAbertas, codigoBusca, showEditarQtdDialog, showCancelarDialog])

  // Focar no input quando modal F4 abrir
  useEffect(() => {
    if (showConsultaProduto) {
      // Delay maior para garantir que o modal renderizou
      setTimeout(() => {
        if (consultaInputRef.current) {
          consultaInputRef.current.focus()
          consultaInputRef.current.select()
        }
      }, 200)
    }
  }, [showConsultaProduto])

  // Novo pedido - gerar numero de comanda
  const novoPedido = async () => {
    toast.info("Criando comanda...")
    
    // Validar dados obrigatórios
    if (!filialId || filialId.trim() === "") {
      toast.error(`Filial não identificada (filialId: ${filialId}). Feche e abra novamente o PDV.`)
      return
    }
    
    if (!empresaId || empresaId.trim() === "") {
      toast.error(`Empresa não identificada (empresaId: ${empresaId}). Feche e abra novamente o PDV.`)
      return
    }
    
    const supabase = createClient()

    try {
      // Incrementar sequencia da filial
      const { data: filial, error: filialError } = await supabase
        .from("filiais")
        .select("sequencia_comanda")
        .eq("id", filialId)
        .single()

      if (filialError) {
        toast.error(`Erro ao buscar filial: ${filialError.message}`)
        return
      }

      const novaSeq = (filial.sequencia_comanda || 0) + 1

      const { error: updateError } = await supabase
        .from("filiais")
        .update({ sequencia_comanda: novaSeq })
        .eq("id", filialId)
      
      if (updateError) {
        toast.error(`Erro ao atualizar sequência: ${updateError.message}`)
        return
      }

      const numComanda = `*${novaSeq.toString().padStart(3, "0")}`
      
      // Criar o pedido no banco PRIMEIRO - incluindo numero_pedido para exibir corretamente no PDV
      const { data: pedido, error: pedidoError } = await supabase
        .from("pedidos_online")
        .insert({
          empresa_id: empresaId,
          filial_id: filialId,
          numero_pedido: novaSeq, // Número da comanda (sem o asterisco)
          cliente_nome: `COMANDA ${numComanda}`,
          cliente_telefone: "000000000",
          status: "PENDENTE",
          valor_total: 0,
          origem: "COMANDA",
        })
        .select("id")
        .single()

      if (pedidoError) {
        console.error("Erro pedido:", pedidoError)
        toast.error(`Erro: ${pedidoError.message || pedidoError.details || JSON.stringify(pedidoError)}`)
        return
      }

      // Setar comandaId ANTES de setar modo para "lancando"
      setComandaId(pedido.id)
      setNumeroComanda(numComanda)
      setItens([])
      setQuantidade("1")
      setItemSelecionado(null)
      setModo("lancando") // Modo por último para garantir que comandaId já está setado
      
      toast.success(`Comanda ${numComanda} aberta`)

      // Focar no campo de código
      setTimeout(() => codigoBuscaRef.current?.focus(), 100)
    } catch (err: any) {
      console.error("Erro ao criar comanda:", err)
      toast.error("Erro inesperado: " + (err?.message || JSON.stringify(err)))
    }
  }

  // Adicionar produto a comanda
  const adicionarProduto = async (produto: ProdutoComanda, qtdOverride?: number) => {
    if (modo !== "lancando" || !comandaId) {
      toast.warning("Clique em 'Novo Pedido' primeiro")
      return
    }

    const qtd = qtdOverride || Number(quantidade) || 1
    const subtotal = qtd * produto.preco

    // Verificar se produto ja existe na comanda
    const existente = itens.find(i => i.produto_id === produto.produto_id)

    const supabase = createClient()

    if (existente) {
      // Atualizar quantidade
      const novaQtd = existente.quantidade + qtd
      const novoSubtotal = novaQtd * produto.preco

      // Atualizar no banco
      await supabase
        .from("pedidos_online_itens")
        .update({ quantidade: novaQtd, subtotal: novoSubtotal })
        .eq("pedido_online_id", comandaId)
        .eq("produto_id", produto.produto_id)

      setItens(prev =>
        prev.map(i =>
          i.produto_id === produto.produto_id
            ? { ...i, quantidade: novaQtd, subtotal: novoSubtotal }
            : i
        )
      )
    } else {
      // Inserir novo item
      await supabase
        .from("pedidos_online_itens")
        .insert({
          pedido_online_id: comandaId,
          produto_id: produto.produto_id,
          quantidade: qtd,
          preco_unitario: produto.preco,
          subtotal,
        })

      setItens(prev => [
        ...prev,
        {
          produto_id: produto.produto_id,
          codigo: produto.codigo,
          descricao: produto.descricao,
          quantidade: qtd,
          preco_unitario: produto.preco,
          subtotal,
        },
      ])
    }

    // Recalcular total do pedido a partir dos itens atualizados
    const itensAtualizados = existente
      ? itens.map(i => i.produto_id === produto.produto_id ? { ...i, quantidade: i.quantidade + qtd, subtotal: (i.quantidade + qtd) * produto.preco } : i)
      : [...itens, { produto_id: produto.produto_id, codigo: produto.codigo, descricao: produto.descricao, quantidade: qtd, preco_unitario: produto.preco, subtotal }]
    const novoTotal = itensAtualizados.reduce((acc, i) => acc + i.subtotal, 0)
    await supabase
      .from("pedidos_online")
      .update({ valor_total: novoTotal })
      .eq("id", comandaId)

    // Reset quantidade e manter foco
    setQuantidade("1")
    setTimeout(() => quantidadeRef.current?.select(), 50)
  }

  // Remover item
  const removerItem = async (produtoId: string) => {
    if (!comandaId) return
    const supabase = createClient()

    await supabase
      .from("pedidos_online_itens")
      .delete()
      .eq("pedido_online_id", comandaId)
      .eq("produto_id", produtoId)

    setItens(prev => prev.filter(i => i.produto_id !== produtoId))
    toast.info("Item removido")
  }

  // Total da comanda
  const totalComanda = itens.reduce((acc, i) => acc + i.subtotal, 0)
  const totalItens = itens.reduce((acc, i) => acc + i.quantidade, 0)

  // Encerrar comanda SEM impressao - apenas salva e fecha
  const encerrarComanda = async (comImpressao: boolean = false) => {
    if (!comandaId || itens.length === 0) {
      toast.warning("Adicione itens antes de encerrar")
      return
    }

    setSalvando(true)
    const supabase = createClient()

    try {
      // Atualizar total final
      await supabase
        .from("pedidos_online")
        .update({ valor_total: totalComanda })
        .eq("id", comandaId)

      // Imprimir APENAS se solicitado pelo usuario
      if (comImpressao) {
        imprimirComanda()
      }

      toast.success(`Comanda ${numeroComanda} ${comImpressao ? "encerrada e impressa" : "finalizada"} com sucesso!`)

      // Resetar para novo pedido
      setNumeroComanda(null)
      setComandaId(null)
      setItens([])
      setModo("aguardando")
      setQuantidade("1")
    } catch (err: any) {
      console.error("Erro ao encerrar comanda:", err)
      toast.error("Erro ao encerrar: " + err.message)
    } finally {
      setSalvando(false)
    }
  }

  // Impressao da comanda - GRANDE e DESTACADA
  const imprimirComanda = () => {
    const printWindow = window.open("", "_blank", "width=400,height=700")
    if (!printWindow) return

    const itensHtml = itens.map(i => `
      <tr>
        <td style="padding:4px 6px;border-bottom:1px dashed #999;font-size:14px">${i.descricao}</td>
        <td style="padding:4px 6px;text-align:center;border-bottom:1px dashed #999;font-size:14px;font-weight:bold">${i.quantidade}</td>
        <td style="padding:4px 6px;text-align:right;border-bottom:1px dashed #999;font-size:14px">${i.subtotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
      </tr>
    `).join("")

    printWindow.document.write(`
      <html>
      <head><title>Comanda ${numeroComanda}</title></head>
      <body style="font-family:Arial,sans-serif;width:300px;margin:0 auto;padding:15px">
        <!-- NUMERO DA COMANDA - BEM GRANDE NO TOPO -->
        <div style="text-align:center;margin-bottom:15px;padding:20px 10px;border:4px solid #000;border-radius:10px;background:#f5f5f5">
          <div style="font-size:72px;font-weight:900;letter-spacing:6px;color:#000">${numeroComanda}</div>
        </div>
        
        <div style="text-align:center;margin-bottom:15px">
          <div style="font-size:16px;font-weight:bold">${filialNome}</div>
          <div style="font-size:12px;color:#666;margin-top:4px">${new Date().toLocaleString("pt-BR")}</div>
          <div style="font-size:11px;color:#666">Operador: ${operadorNome}</div>
        </div>
        
        <hr style="border:2px solid #000;margin:10px 0">
        
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr style="font-weight:bold;border-bottom:2px solid #000">
              <td style="padding:6px;font-size:13px">PRODUTO</td>
              <td style="padding:6px;text-align:center;font-size:13px">QTD</td>
              <td style="padding:6px;text-align:right;font-size:13px">VALOR</td>
            </tr>
          </thead>
          <tbody>${itensHtml}</tbody>
        </table>
        
        <hr style="border:2px solid #000;margin:15px 0">
        
        <!-- TOTAL - BEM GRANDE E DESTACADO -->
        <div style="text-align:center;padding:15px;border:3px solid #000;border-radius:8px;background:#000;color:#fff;margin-bottom:15px">
          <div style="font-size:16px;margin-bottom:5px">TOTAL A PAGAR</div>
          <div style="font-size:48px;font-weight:900;letter-spacing:2px">${totalComanda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</div>
        </div>
        
        <!-- NUMERO DA COMANDA REPETIDO NO RODAPE -->
        <div style="text-align:center;margin-top:20px;padding:15px;border:3px dashed #000;border-radius:8px">
          <div style="font-size:14px;color:#666;margin-bottom:5px">COMANDA</div>
          <div style="font-size:56px;font-weight:900;letter-spacing:4px">${numeroComanda}</div>
        </div>
        
        <div style="text-align:center;font-size:12px;color:#666;margin-top:15px;padding:10px;background:#f9f9f9;border-radius:5px">
          Apresente esta comanda no caixa para pagamento
        </div>
      </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.print()
    printWindow.close()
  }

  // Teclado numerico - verifica se diálogo de edição está aberto
  const teclarNumero = (num: string) => {
    // Se o diálogo de editar quantidade está aberto, atualiza qtdEditando
    if (showEditarQtdDialog) {
      if (num === "C") {
        setQtdEditando("1")
      } else if (num === "BS") {
        setQtdEditando(prev => prev.length > 1 ? prev.slice(0, -1) : "1")
      } else if (num === "*") {
        // Asterisco não faz nada no modo editar
        return
      } else {
        setQtdEditando(prev => prev === "1" || prev === "0" ? num : prev + num)
      }
    } else {
      // Comportamento normal - atualiza quantidade principal
      if (num === "C") {
        setQuantidade("1")
        setCodigoBusca("")
      } else if (num === "BS") {
        // Se tem codigoBusca, apagar dele primeiro
        if (codigoBusca) {
          setCodigoBusca(prev => prev.slice(0, -1))
        } else {
          setQuantidade(prev => prev.length > 1 ? prev.slice(0, -1) : "1")
        }
      } else if (num === "*") {
        // Asterisco: se tem números no codigoBusca, mover para quantidade
        if (codigoBusca && /^\d+$/.test(codigoBusca)) {
          setQuantidade(codigoBusca)
          setCodigoBusca("")
        }
      } else {
        // Números vão para codigoBusca
        setCodigoBusca(prev => prev + num)
      }
      setTimeout(() => codigoBuscaRef.current?.focus(), 50)
    }
  }

  // Keyboard handler global
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        if (modo === "lancando" && itens.length > 0) {
          if (window.confirm("Deseja encerrar a comanda atual?")) {
            encerrarComanda()
          }
        } else {
          onClose()
        }
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [modo, itens])

  const formatMoeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

  if (loading) {
    return (
      <div 
        className="fixed inset-0 bg-background z-50 flex items-center justify-center"
        onKeyDown={(e) => e.stopPropagation()}
        onKeyUp={(e) => e.stopPropagation()}
        tabIndex={-1}
      >
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Carregando produtos...</p>
        </div>
      </div>
    )
  }

  return (
    <div 
      className="fixed inset-0 bg-background z-50 flex flex-col"
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
      tabIndex={-1}
    >
      {/* Header - cores configuráveis */}
      <div 
        className="px-4 py-3 flex items-center justify-between shrink-0 shadow-lg"
        style={{ backgroundColor: cores.corHeader, color: cores.corTextoHeader }}
      >
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-bold tracking-wide">Lancar Comandas <span className="text-xs opacity-60 ml-1">v2.6</span></h1>
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-sm">
            <span>{filialNome}</span>
            <span className="opacity-50">|</span>
            <span>Op: {operadorNome}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {numeroComanda && (
            <div 
              className="px-3 py-1 rounded-lg font-bold text-base tracking-wider shadow-md"
              style={{ backgroundColor: cores.corNumeroComanda, color: "#fff" }}
            >
              {numeroComanda}
            </div>
          )}
          <Button 
            variant="ghost" 
            size="sm" 
            className="hover:bg-white/10 rounded-lg" 
            style={{ color: cores.corTextoHeader }}
            onClick={() => setShowConfigCores(true)}
            title="Configurar cores da tela"
          >
            <Settings className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="hover:bg-white/10 rounded-lg" 
            style={{ color: cores.corTextoHeader }}
            onClick={onClose}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Esquerda - Lista de itens da comanda */}
        <div 
          className="w-[380px] min-w-[320px] max-w-[420px] border-r flex flex-col"
          style={{ backgroundColor: cores.corFundoEsquerda }}
        >
          {/* Campo de código/código de barras - SEMPRE VISÍVEL quando em modo lancando */}
          {modo === "lancando" && (
            <div className="flex gap-2 p-2 bg-slate-100 border-b shrink-0">
              <Input
                ref={codigoBuscaRef}
                type="text"
                placeholder="QTD*CODIGO ou codigo de barras + Enter"
                value={codigoBusca}
                onChange={(e) => {
                  e.stopPropagation()
                  const valor = e.target.value
                  // Se digitou "*", pegar números antes como quantidade
                  if (valor.endsWith("*")) {
                    const numeros = valor.slice(0, -1)
                    if (numeros && /^\d+$/.test(numeros)) {
                      setQuantidade(numeros)
                      setCodigoBusca("")
                      return
                    }
                  }
                  setCodigoBusca(valor)
                }}
                onKeyDown={(e) => {
                  e.stopPropagation() // Impedir que vá para o PDV
                  if (e.key === "Enter") {
                    e.preventDefault()
                    buscarProdutoPorCodigo(codigoBusca)
                  }
                }}
                className="flex-1 h-10"
              />
              <Button
                variant="outline"
                className="h-10 px-3"
                onClick={() => setShowConsultaProduto(true)}
                title="Consultar Produtos (F4)"
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* Itens */}
          <div className="flex-1 overflow-y-auto p-2">
            {modo === "aguardando" ? (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                Clique em 'Novo Pedido' para comecar
              </div>
            ) : itens.length === 0 ? (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                Selecione produtos a direita ou digite o codigo
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b-2 text-left">
                    <th className="py-1 px-1">Produto</th>
                    <th className="py-1 px-1 text-center w-14">Qtd</th>
                    <th className="py-1 px-1 text-right w-20">Preco</th>
                    <th className="py-1 px-1 text-right w-24">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {itens.map((item) => (
                    <tr 
                      key={item.produto_id} 
                      onClick={() => setItemSelecionado(item.produto_id === itemSelecionado ? null : item.produto_id)}
                      className={`border-b cursor-pointer transition-colors ${
                        itemSelecionado === item.produto_id 
                          ? "bg-blue-100 border-blue-300" 
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-2 px-1 text-xs">{item.descricao}</td>
                      <td className="py-2 px-1 text-center font-bold">{item.quantidade}</td>
                      <td className="py-2 px-1 text-right text-xs">{formatMoeda(item.preco_unitario)}</td>
                      <td className="py-2 px-1 text-right font-semibold">{formatMoeda(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
</table>
            )}
          </div>

          {/* Resumo e acoes - sempre visível */}
          <div className="border-t bg-slate-50 p-2 space-y-2 shrink-0 min-h-fit">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Quantidade Itens</span>
              <span className="text-2xl font-bold text-primary">{totalItens}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Total da Comanda</span>
              <span className="text-2xl font-bold text-green-600">{formatMoeda(totalComanda)}</span>
            </div>

            {/* Botões de ação do item selecionado */}
            {itemSelecionado && modo === "lancando" && (
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  className="flex-1 h-10 border-blue-500 text-blue-600 hover:bg-blue-50"
                  onClick={() => {
                    const item = itens.find(i => i.produto_id === itemSelecionado)
                    if (item) {
                      setQtdEditando(String(item.quantidade))
                      setShowEditarQtdDialog(true)
                    }
                  }}
                >
                  <Check className="h-4 w-4 mr-1" />
                  Alterar Qtd
                </Button>
                <Button 
                  variant="outline" 
                  className="flex-1 h-10 border-red-500 text-red-600 hover:bg-red-50"
                  onClick={excluirItemSelecionado}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Excluir
                </Button>
              </div>
            )}

            <div className="flex gap-2 relative z-50">
              {modo === "aguardando" ? (
                <>
                  <Button 
                    type="button"
                    className="flex-1 h-12 text-base cursor-pointer" 
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      novoPedido()
                    }}
                  >
                    <Plus className="h-5 w-5 mr-2" />
                    Novo Pedido
                  </Button>
                  <Button type="button" variant="outline" className="h-12 cursor-pointer" onClick={buscarComandasAbertas}>
                    <RotateCcw className="h-5 w-5" />
                  </Button>
                </>
              ) : (
                <>
<Button
                  className="flex-1 h-12 text-base text-white"
                  style={{ backgroundColor: cores.corBotaoEncerrar }}
                  onClick={() => encerrarComanda(false)}
                  disabled={salvando || itens.length === 0}
                  >
                  <Save className="h-5 w-5 mr-2" />
                  {salvando ? "Salvando..." : "Finalizar"}
                  </Button>
                  <Button
                  className="h-12 text-base text-white bg-blue-600 hover:bg-blue-700"
                  onClick={() => encerrarComanda(true)}
                  disabled={salvando || itens.length === 0}
                  title="Finalizar e Imprimir"
                  >
                  <Printer className="h-5 w-5" />
                  </Button>
                  <Button variant="outline" className="h-12" onClick={buscarComandasAbertas} title="Comandas Abertas">
                    <RotateCcw className="h-5 w-5" />
                  </Button>
                </>
              )}
            </div>
            
            <Button variant="ghost" className="w-full h-10 text-muted-foreground" onClick={onClose}>
              Voltar ao PDV
            </Button>
          </div>
        </div>

        {/* Direita - Subgrupos + Produtos + Teclado */}
        <div 
          className="flex-1 min-w-0 flex flex-col overflow-hidden"
          style={{ backgroundColor: cores.corFundoDireita }}
        >
          {/* Subgrupos - scroll horizontal para mostrar todos */}
          <div className="flex gap-2 px-3 pt-2 pb-3 shrink-0 bg-white border-b shadow-sm overflow-x-auto scrollbar-thick max-w-full">
            {subgrupos.map((sg) => {
              const corBase = sg.cor || "#3b82f6" // Azul padrao
              const isAtivo = subgrupoAtivo === sg.id
              return (
<button
                  key={sg.id}
                  onClick={() => selecionarSubgrupo(sg.id)}
                  style={{
                    backgroundColor: isAtivo ? corBase : "#fff",
                    borderColor: corBase,
                    color: isAtivo ? "#fff" : corBase
                  }}
                  className="py-2 px-4 rounded-lg font-bold text-sm border-2 transition-all duration-200 hover:opacity-90 active:scale-95 whitespace-nowrap min-w-[100px] flex-shrink-0"
                >
                  {sg.nome}
                </button>
              )
            })}
            </div>

          {/* Produtos - grid 4x3 = 12 botoes (botoes maiores) */}
          <div className="flex-1 p-3 overflow-y-auto flex flex-col">
            {/* Paginação - mostrar apenas se houver mais de 12 produtos */}
            {produtosVisiveis.length > PRODUTOS_POR_PAGINA && (
              <div className="flex items-center justify-between mb-2 px-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPaginaProdutos(p => Math.max(0, p - 1))}
                  disabled={paginaProdutos === 0}
                  className="h-8 px-3"
                >
                  Anterior
                </Button>
                <span className="text-sm text-muted-foreground">
                  Pagina {paginaProdutos + 1} de {Math.ceil(produtosVisiveis.length / PRODUTOS_POR_PAGINA)} ({produtosVisiveis.length} produtos)
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPaginaProdutos(p => Math.min(Math.ceil(produtosVisiveis.length / PRODUTOS_POR_PAGINA) - 1, p + 1))}
                  disabled={paginaProdutos >= Math.ceil(produtosVisiveis.length / PRODUTOS_POR_PAGINA) - 1}
                  className="h-8 px-3"
                >
                  Proximo
                </Button>
              </div>
            )}
            <div className="grid grid-cols-4 gap-2 flex-1">
              {produtosVisiveis
                .slice(paginaProdutos * PRODUTOS_POR_PAGINA, (paginaProdutos + 1) * PRODUTOS_POR_PAGINA)
                .map((prod) => (
                <button
                  key={prod.id}
                  onClick={() => adicionarProduto(prod)}
                  disabled={modo !== "lancando"}
                  className={`p-3 rounded-xl border-2 text-left transition-all duration-200 flex flex-col justify-between shadow-sm ${
                    modo === "lancando"
                      ? "bg-white border-slate-200 hover:border-emerald-400 hover:shadow-lg hover:scale-102 active:scale-98 active:bg-emerald-50 cursor-pointer"
                      : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                  }`}
                >
                  <span className="text-sm font-semibold leading-tight block text-slate-700">
                    {prod.descricao_abreviada}
                  </span>
                  <div className="mt-2">
                    <span className="text-lg font-bold text-emerald-600">
                      {formatMoeda(prod.preco)}
                    </span>
                  </div>
                </button>
              ))}
              {/* Preencher slots vazios ate 12 */}
              {Array.from({ length: Math.max(0, PRODUTOS_POR_PAGINA - Math.min(PRODUTOS_POR_PAGINA, produtosVisiveis.length - paginaProdutos * PRODUTOS_POR_PAGINA)) }).map((_, i) => (
                <div key={`empty-prod-${i}`} className="p-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50" />
              ))}
            </div>
          </div>

          {/* Teclado numerico + Quantidade */}
          <div className="border-t bg-white p-2 shrink-0 overflow-x-auto">
            <div className="flex gap-3 items-start min-w-fit">
              {/* Quantidade display */}
              <div className="flex flex-col items-center gap-1">
                <span className="text-xs font-semibold text-muted-foreground uppercase">Quantidade</span>
                <input
                  ref={quantidadeRef}
                  type="text"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value.replace(/[^0-9]/g, "") || "1")}
                  className="w-20 h-14 text-center text-3xl font-bold border-2 border-primary rounded-lg bg-amber-50"
                />
              </div>

              {/* Teclado numerico */}
              <div className="grid grid-cols-5 gap-1 flex-1">
                <button onClick={() => teclarNumero("C")} className="h-11 bg-red-100 hover:bg-red-200 rounded text-sm font-bold text-red-700 border border-red-300">Esc</button>
                <button onClick={() => teclarNumero("7")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">7</button>
                <button onClick={() => teclarNumero("8")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">8</button>
                <button onClick={() => teclarNumero("9")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">9</button>
                <button onClick={() => teclarNumero("*")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">*</button>

                <button className="h-11 bg-slate-50 rounded text-xs font-bold border border-slate-200 text-slate-400">Tab</button>
                <button onClick={() => teclarNumero("4")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">4</button>
                <button onClick={() => teclarNumero("5")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">5</button>
                <button onClick={() => teclarNumero("6")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">6</button>
                <button onClick={() => teclarNumero("BS")} className="h-11 bg-amber-100 hover:bg-amber-200 rounded text-lg font-bold border border-amber-300 text-amber-700">{"<"}</button>

                <button onClick={() => teclarNumero("BS")} className="h-11 bg-slate-50 hover:bg-slate-100 rounded text-xs font-bold border border-slate-200">Back</button>
                <button onClick={() => teclarNumero("1")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">1</button>
                <button onClick={() => teclarNumero("2")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">2</button>
                <button onClick={() => teclarNumero("3")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300">3</button>
                <button
                  onClick={() => { /* confirmar - equivalente a Enter */ }}
                  className="h-11 bg-green-500 hover:bg-green-600 rounded text-sm font-bold text-white border border-green-600 row-span-1"
                >
                  Enter
                </button>

                <button className="h-11 bg-slate-50 rounded text-xs font-bold border border-slate-200 text-slate-400">Del</button>
                <button onClick={() => teclarNumero("0")} className="h-11 bg-slate-100 hover:bg-slate-200 rounded text-lg font-bold border border-slate-300 col-span-2">0</button>
                <button className="h-11 bg-slate-50 rounded text-xs border border-slate-200" />
                <button className="h-11 bg-slate-50 rounded text-xs border border-slate-200" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Comandas Abertas */}
      {showComandasAbertas && (
        <div className="fixed inset-0 bg-black/50 z-60 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-2xl w-[500px] max-h-[600px] flex flex-col">
            <div className="bg-slate-800 text-white px-6 py-4 rounded-t-xl flex justify-between items-center">
              <h2 className="text-lg font-bold">Comandas Abertas</h2>
              <Button variant="ghost" size="sm" className="text-white hover:bg-slate-700" onClick={() => setShowComandasAbertas(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4">
              {comandasAbertas.length === 0 ? (
                <div className="text-center text-muted-foreground py-10">
                  Nenhuma comanda aberta
                </div>
              ) : (
                <div className="space-y-2">
                  {comandasAbertas.map(c => (
                    <div
                      key={c.id}
                      className="w-full p-4 border-2 rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors flex justify-between items-center"
                    >
                      <button
                        onClick={() => abrirComanda(c)}
                        className="flex-1 text-left"
                      >
                        <div className="font-bold text-xl text-blue-600">*{c.numero_pedido?.toString().padStart(3, "0")}</div>
                        <div className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString("pt-BR")}</div>
                      </button>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="font-bold text-lg text-emerald-600">{formatMoeda(c.valor_total || 0)}</div>
                        </div>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-10 w-10 border-red-300 bg-red-50 text-red-600 hover:text-white hover:bg-red-600"
                          onClick={(e) => {
                            e.stopPropagation()
                            setComandaParaCancelar(c)
                            setShowCancelarDialog(true)
                          }}
                          title="Cancelar comanda"
                        >
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="border-t p-4">
              <Button variant="outline" className="w-full" onClick={() => setShowComandasAbertas(false)}>
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Consulta Produtos (F4) */}
      {showConsultaProduto && (
        <div 
          className="fixed inset-0 bg-black/50 flex items-center justify-center" 
          style={{ zIndex: 9999 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowConsultaProduto(false)
            }
          }}
        >
          <div 
            className="bg-white rounded-xl shadow-2xl w-[600px] max-h-[500px] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-blue-600 text-white px-6 py-4 rounded-t-xl flex justify-between items-center">
              <h2 className="text-lg font-bold">Consultar Produtos (F4)</h2>
              <Button variant="ghost" size="sm" className="text-white hover:bg-blue-700" onClick={() => setShowConsultaProduto(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>
            
            <div className="p-4 border-b">
              <input
                ref={consultaInputRef}
                type="text"
                className="w-full px-4 py-3 text-lg border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Digite QTD*CODIGO, código ou descrição..."
                value={termoBusca}
                autoFocus
                autoComplete="off"
                onChange={(e) => {
                  setTermoBusca(e.target.value)
                  consultarProdutos(e.target.value)
                }}
                onKeyDown={async (e) => {
                  e.stopPropagation()
                  if (e.key === "Enter") {
                    e.preventDefault()
                    // Verificar formato QTD*CODIGO
                    const termo = termoBusca.trim()
                    let qtdParaAdicionar = 1
                    let codigoParaBuscar = termo
                    
                    if (termo.includes("*")) {
                      const partes = termo.split("*")
                      const qtd = Number.parseInt(partes[0])
                      const codigo = partes[1]
                      if (!isNaN(qtd) && qtd > 0 && codigo) {
                        qtdParaAdicionar = qtd
                        codigoParaBuscar = codigo
                      }
                    }
                    
                    // Buscar produto pelo código exato
                    const supabase = createClient()
                    const { data, error } = await supabase
                      .from("produtos")
                      .select("id, codigo, codigo_barras, descricao, descricao_resumida, preco_venda, subgrupo_id")
                      .eq("empresa_id", empresaId)
                      .eq("ativo", true)
                      .or(`codigo.eq.${codigoParaBuscar},codigo_barras.eq.${codigoParaBuscar}`)
                      .single()
                    
                    if (error || !data) {
                      toast.error(`Produto com codigo "${codigoParaBuscar}" nao encontrado`)
                      return
                    }
                    
                    const produto: ProdutoComanda = {
                      id: data.id,
                      produto_id: data.id,
                      codigo: data.codigo,
                      descricao: data.descricao,
                      descricao_abreviada: data.descricao_resumida || data.descricao.substring(0, 20),
                      preco: data.preco_venda || 0,
                      subgrupo_id: data.subgrupo_id || "",
                      subgrupo_nome: ""
                    }
                    
                    // Setar quantidade antes de adicionar
                    setQuantidade(qtdParaAdicionar.toString())
                    await adicionarProduto(produto)
                    setQuantidade("1")
                    setShowConsultaProduto(false)
                    setTermoBusca("")
                    setResultadosBusca([])
                  }
                }}
                className="w-full h-12 text-lg"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Digite QTD*CODIGO (ex: 4*55) ou apenas o codigo/descricao e pressione Enter
              </p>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2">
              {resultadosBusca.length === 0 ? (
                <div className="text-center text-muted-foreground py-10">
                  {termoBusca ? "Nenhum produto encontrado" : "Digite para pesquisar..."}
                </div>
              ) : (
                <div className="space-y-1">
                  {resultadosBusca.map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        adicionarProduto(p)
                        setShowConsultaProduto(false)
                        setTermoBusca("")
                        setResultadosBusca([])
                      }}
                      className="w-full p-3 border rounded-lg hover:border-blue-400 hover:bg-blue-50 transition-colors flex justify-between items-center text-left"
                    >
                      <div>
                        <div className="font-mono text-sm text-muted-foreground">{p.codigo}</div>
                        <div className="font-semibold">{p.descricao}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-lg text-green-600">{formatMoeda(p.preco)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
            
            <div className="border-t p-4 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => {
                setShowConsultaProduto(false)
                setTermoBusca("")
                setResultadosBusca([])
              }}>
                Fechar (Esc)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Configuração de Cores */}
      <Dialog open={showConfigCores} onOpenChange={setShowConfigCores}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Configurar Cores da Tela</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Cor do Header</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={cores.corHeader}
                    onChange={(e) => setCores({ ...cores, corHeader: e.target.value })}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={cores.corHeader}
                    onChange={(e) => setCores({ ...cores, corHeader: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Texto do Header</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={cores.corTextoHeader}
                    onChange={(e) => setCores({ ...cores, corTextoHeader: e.target.value })}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={cores.corTextoHeader}
                    onChange={(e) => setCores({ ...cores, corTextoHeader: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Fundo Esquerda</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={cores.corFundoEsquerda}
                    onChange={(e) => setCores({ ...cores, corFundoEsquerda: e.target.value })}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={cores.corFundoEsquerda}
                    onChange={(e) => setCores({ ...cores, corFundoEsquerda: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Fundo Direita</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={cores.corFundoDireita}
                    onChange={(e) => setCores({ ...cores, corFundoDireita: e.target.value })}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={cores.corFundoDireita}
                    onChange={(e) => setCores({ ...cores, corFundoDireita: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Número da Comanda</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={cores.corNumeroComanda}
                    onChange={(e) => setCores({ ...cores, corNumeroComanda: e.target.value })}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={cores.corNumeroComanda}
                    onChange={(e) => setCores({ ...cores, corNumeroComanda: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Botão Finalizar</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={cores.corBotaoEncerrar}
                    onChange={(e) => setCores({ ...cores, corBotaoEncerrar: e.target.value })}
                    className="w-12 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    value={cores.corBotaoEncerrar}
                    onChange={(e) => setCores({ ...cores, corBotaoEncerrar: e.target.value })}
                    className="flex-1"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t flex justify-between">
              <Button variant="outline" onClick={() => setCores(CORES_PADRAO)}>
                Restaurar Padrão
              </Button>
              <Button onClick={salvarCores}>
                <Save className="h-4 w-4 mr-2" />
                Salvar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Cancelar Comanda */}
      <Dialog open={showCancelarDialog} onOpenChange={setShowCancelarDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600">Cancelar Comanda</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {comandaParaCancelar && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-sm text-red-800">
                  Tem certeza que deseja cancelar a comanda{" "}
                  <span className="font-bold">*{comandaParaCancelar.numero_pedido?.toString().padStart(3, "0")}</span>
                  {comandaParaCancelar.valor_total > 0 && (
                    <> no valor de <span className="font-bold">{formatMoeda(comandaParaCancelar.valor_total)}</span></>
                  )}
                  ?
                </p>
                <p className="text-xs text-red-600 mt-2">
                  Esta acao sera registrada na tabela de ocorrencias.
                </p>
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="motivoCancelamento">Motivo do Cancelamento *</Label>
              <Input
                id="motivoCancelamento"
                placeholder="Informe o motivo..."
                value={motivoCancelamento}
                onChange={(e) => setMotivoCancelamento(e.target.value)}
                autoFocus
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowCancelarDialog(false)
                  setMotivoCancelamento("")
                  setComandaParaCancelar(null)
                }}
              >
                Voltar
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={cancelarComanda}
                disabled={!!comandaCancelando || !motivoCancelamento.trim()}
              >
                {comandaCancelando ? "Cancelando..." : "Confirmar Cancelamento"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Quantidade */}
      <Dialog open={showEditarQtdDialog} onOpenChange={setShowEditarQtdDialog}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Alterar Quantidade</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nova Quantidade</Label>
<Input
  type="number"
  min="1"
  value={qtdEditando}
  onChange={(e) => setQtdEditando(e.target.value)}
  onKeyDown={(e) => {
  if (e.key === "Enter") {
  e.preventDefault()
  const novaQtd = Number(qtdEditando)
  if (novaQtd > 0) {
  alterarQuantidadeItem()
  setShowEditarQtdDialog(false)
  }
  }
  }}
  onFocus={(e) => e.target.select()}
  autoFocus
  className="text-center text-2xl h-14"
  />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowEditarQtdDialog(false)}>
                Cancelar
              </Button>
<Button
  className="flex-1"
  onClick={() => {
  const novaQtd = Number(qtdEditando)
  if (novaQtd > 0) {
  alterarQuantidadeItem()
  setShowEditarQtdDialog(false)
  }
  }}
  disabled={!qtdEditando || Number(qtdEditando) <= 0}
  >
  Confirmar
  </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
