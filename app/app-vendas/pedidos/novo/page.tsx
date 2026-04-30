"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ArrowLeft, Plus, Trash2, Send, Package, Minus, Search, Gift, ShoppingCart, Home, Users, MessageSquare, X, MessageCircle, FileText, Loader2 } from "lucide-react"
import jsPDF from "jspdf"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

interface Cliente {
  id: number
  razao_social: string
  nome_razao_social?: string
  fantasia?: string
  endereco: string
  bairro: string
  cidade: string
  tabela_preco_padrao?: string
  saldo_credito_vendedor?: number
}

interface TabelaFlutuante {
  id: string
  letra: string
  descricao: string
  percentual_acrescimo: number
}

interface CondicaoFaturamento {
  id: string
  codigo: number
  descricao: string
  quantidade_parcelas: number
  intervalo_dias: number
  entrada: boolean
  percentual_entrada: number
  valor_minimo: number
  ativo: boolean
}

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  imagens: string[] | null
  imagem_url?: string | null
  estoque?: number
}

interface Combo {
  id: number
  codigo?: string
  nome: string
  descricao?: string
  valor_total_original: number
  valor_final: number
  desconto_percentual?: number
  imagem_principal?: string | null
  composicoes_itens: {
    quantidade: number
    produto_id: string
    produtos: Produto
  }[]
}

interface ItemPedido {
  produto_id: string
  codigo: string
  descricao: string
  quantidade: number
  preco_unitario: number
  desconto_percentual: number
  valor_total: number
  imagens: string[] | null
  combo_id?: number  // Se veio de um combo
  combo_nome?: string
}

export default function NovoPedidoPage() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [combos, setCombos] = useState<Combo[]>([])
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null)
  const [itens, setItens] = useState<ItemPedido[]>([])
  const [prazo, setPrazo] = useState("30")
  const [diasRecebimento, setDiasRecebimento] = useState("")
  const [horarioRecebimento, setHorarioRecebimento] = useState("")
  const [observacao, setObservacao] = useState("")
  const [representanteId, setRepresentanteId] = useState<number | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [buscaProduto, setBuscaProduto] = useState("")
  const [buscaCombo, setBuscaCombo] = useState("")
  const [mostrarCombos, setMostrarCombos] = useState(false)
  const [comboSelecionado, setComboSelecionado] = useState<Combo | null>(null)
  const [dialogCombo, setDialogCombo] = useState(false)
  const [etapa, setEtapa] = useState<"cliente" | "produtos" | "resumo">("cliente")
  const [pedidoEnviado, setPedidoEnviado] = useState<any>(null)
  const [enviandoPedido, setEnviandoPedido] = useState(false)
  const [gerandoPDF, setGerandoPDF] = useState(false)
  const [dialogConfirmarEnvio, setDialogConfirmarEnvio] = useState(false)
  const [dialogSucesso, setDialogSucesso] = useState(false)
  const [pedidoCriado, setPedidoCriado] = useState<{id: string, codigo: string} | null>(null)
  const [empresaData, setEmpresaData] = useState<any>(null)
  
  // Tabelas flutuantes e condicoes
  const [tabelasFlutuantes, setTabelasFlutuantes] = useState<TabelaFlutuante[]>([])
  const [condicoesFaturamento, setCondicoesFaturamento] = useState<CondicaoFaturamento[]>([])
  const [tabelaSelecionada, setTabelaSelecionada] = useState<string>("A")
  const [condicaoSelecionada, setCondicaoSelecionada] = useState<string>("")
  const [saldoCreditoVendedor, setSaldoCreditoVendedor] = useState<number>(0)
  
  // Estado para teclado numerico de quantidade
  const [dialogQuantidade, setDialogQuantidade] = useState(false)
  const [produtoParaQuantidade, setProdutoParaQuantidade] = useState<Produto | null>(null)
  const [quantidadeDigitada, setQuantidadeDigitada] = useState("")
  
  // Estados para condição de faturamento na finalização
  const [mensagemRepresentante, setMensagemRepresentante] = useState("")
  const [prazoPersonalizado, setPrazoPersonalizado] = useState(false)
  const [prazoPersonalizadoDias, setPrazoPersonalizadoDias] = useState(0)
  
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (repData) {
      const rep = JSON.parse(repData)
      setRepresentanteId(rep.id)
      setEmpresaId(rep.empresa_id)
      loadDados(rep.id, rep.empresa_id)
    }

    // Carregar configuracoes do pedido (condicao e tabela selecionadas no dashboard)
    const pedidoConfig = localStorage.getItem("pedido_config")
    if (pedidoConfig) {
      const config = JSON.parse(pedidoConfig)
      if (config.condicao_faturamento_id) {
        setCondicaoSelecionada(config.condicao_faturamento_id)
      }
      if (config.tabela_preco) {
        setTabelaSelecionada(config.tabela_preco)
      }
      // Prazo personalizado
      if (config.prazo_personalizado && config.prazo_personalizado_dias) {
        setPrazoPersonalizado(true)
        setPrazoPersonalizadoDias(config.prazo_personalizado_dias)
      }
      // Limpar apos usar
      localStorage.removeItem("pedido_config")
    }
  }, [])

  // Carregar cliente da URL quando disponivel
  useEffect(() => {
    const clienteId = searchParams.get("cliente")
    if (clienteId && clientes.length > 0) {
      const cliente = clientes.find(c => c.id === Number(clienteId))
      if (cliente) {
        setClienteSelecionado(cliente)
        setEtapa("produtos") // Pular para produtos ja que cliente foi selecionado
      }
    }
  }, [searchParams, clientes])

  async function loadDados(repId: number, empId?: string) {
    const supabase = createClient()

    // Carregar dados da empresa
    if (empId) {
      const { data: empresa } = await supabase
        .from("empresas")
        .select("*")
        .eq("id", empId)
        .single()
      if (empresa) setEmpresaData(empresa)
    }

    // Carregar clientes do representante de duas fontes:
    // 1. Tabela clientes_representantes (vinculos)
    const { data: clientesRep } = await supabase
      .from("clientes_representantes")
      .select("cliente_id")
      .eq("representante_id", repId)
      .eq("ativo", true)

    const clienteIdsVinculados = clientesRep?.map((c: any) => c.cliente_id) || []

    // 2. Clientes onde vendedor_id = repId
    const { data: clientesDireto } = await supabase
      .from("clientes")
      .select("id, nome_razao_social, fantasia, endereco, bairro, cidade")
      .eq("vendedor_id", repId)
      .eq("ativo", true)

    const idsClientesDireto = clientesDireto?.map((c: any) => c.id) || []
    const todosClienteIds = [...new Set([...clienteIdsVinculados, ...idsClientesDireto])]

    if (todosClienteIds.length > 0) {
      const { data: clientesData } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, fantasia, endereco, bairro, cidade, tabela_preco_padrao, saldo_credito_vendedor")
        .in("id", todosClienteIds)

      if (clientesData) {
        setClientes(clientesData.map((c: any) => ({
          ...c,
          razao_social: c.nome_razao_social || c.fantasia
        })))
      }
    }

    // Carregar produtos
    let queryProdutos = supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, imagens, imagem_url")
      .eq("ativo", true)
    
    if (empId) {
      queryProdutos = queryProdutos.eq("empresa_id", empId)
    }
    
    const { data: produtosData } = await queryProdutos.order("descricao")

    if (produtosData) {
      const produtosComEstoque = await Promise.all(
        produtosData.map(async (p) => {
          const { data: est } = await supabase
            .from("estoque_produtos")
            .select("quantidade_disponivel")
            .eq("produto_id", p.id)
            .single()
          return { ...p, estoque: est?.quantidade_disponivel || 0 }
        }),
      )
      setProdutos(produtosComEstoque)
    }

    // Carregar combos ativos
    const { data: combosData } = await supabase
      .from("composicoes")
      .select(`
        *,
        composicoes_itens(
          quantidade,
          produto_id,
          produtos(id, codigo, descricao, preco_venda, imagens, imagem_url)
        )
      `)
      .eq("ativa", true)
      .order("nome")

    if (combosData) {
      setCombos(combosData as any)
    }
    
    // Carregar tabelas flutuantes
    if (empId) {
      const { data: tabelasData } = await supabase
        .from("tabelas_precos_flutuantes")
        .select("id, letra, descricao, percentual_acrescimo")
        .eq("empresa_id", empId)
        .eq("ativo", true)
        .order("letra")
      
      if (tabelasData) {
        setTabelasFlutuantes(tabelasData)
      }
    }
    
    // Carregar condicoes de faturamento
    const { data: condicoesData } = await supabase
      .from("condicoes_faturamento")
      .select("id, codigo, descricao, quantidade_parcelas, intervalo_dias, entrada, percentual_entrada, valor_minimo, ativo")
      .eq("ativo", true)
      .order("codigo")
    
    if (condicoesData) {
      setCondicoesFaturamento(condicoesData)
    }
    
    // Calcular saldo de credito total do vendedor
    const { data: creditosData } = await supabase
      .from("vendedores")
      .select("saldo_credito_total")
      .eq("id", repId)
      .single()
    
    if (creditosData) {
      setSaldoCreditoVendedor(creditosData.saldo_credito_total || 0)
    }
  }

  // Funcao para calcular o preco com acrescimo da tabela flutuante selecionada
  function calcularPrecoComAcrescimo(precoBase: number): number {
    const tabela = tabelasFlutuantes.find(t => t.letra === tabelaSelecionada)
    if (tabela && tabela.percentual_acrescimo > 0) {
      return precoBase * (1 + tabela.percentual_acrescimo / 100)
    }
    return precoBase
  }

  function adicionarItem(produto: Produto, comboId?: number, comboNome?: string) {
    const precoComAcrescimo = calcularPrecoComAcrescimo(produto.preco_venda)
    
    const novoItem: ItemPedido = {
      produto_id: produto.id,
      codigo: produto.codigo,
      descricao: produto.descricao,
      quantidade: 1,
      preco_unitario: precoComAcrescimo,
      desconto_percentual: 0,
      valor_total: precoComAcrescimo,
      imagens: produto.imagens,
      combo_id: comboId,
      combo_nome: comboNome,
    }

    setItens([...itens, novoItem])
  }

  function adicionarCombo(combo: Combo) {
    // Adicionar todos os produtos do combo com tarja identificadora
    // Combos nao aplicam acrescimo de tabela, usam preco original com desconto do combo
    const novosItens: ItemPedido[] = combo.composicoes_itens.map(item => ({
      produto_id: item.produtos.id,
      codigo: item.produtos.codigo,
      descricao: item.produtos.descricao,
      quantidade: item.quantidade,
      preco_unitario: item.produtos.preco_venda,
      desconto_percentual: combo.desconto_percentual || 0,
      valor_total: item.produtos.preco_venda * item.quantidade * (1 - (combo.desconto_percentual || 0) / 100),
      imagens: item.produtos.imagens,
      combo_id: combo.id,
      combo_nome: combo.nome,
    }))

    setItens([...itens, ...novosItens])
    setDialogCombo(false)
    setComboSelecionado(null)
  }

  function atualizarItem(index: number, campo: string, valor: any) {
    const novosItens = [...itens]
    novosItens[index] = { ...novosItens[index], [campo]: valor }

    const item = novosItens[index]
    const valorSemDesconto = item.quantidade * item.preco_unitario
    const valorDesconto = valorSemDesconto * (item.desconto_percentual / 100)
    item.valor_total = valorSemDesconto - valorDesconto

    setItens(novosItens)
  }

  function removerItem(index: number) {
    setItens(itens.filter((_, i) => i !== index))
  }

  // Funcoes do teclado numerico
  function abrirTecladoQuantidade(produto: Produto) {
    setProdutoParaQuantidade(produto)
    // Sempre inicia vazio para o usuario digitar direto
    setQuantidadeDigitada("")
    setDialogQuantidade(true)
  }

  function digitarNumero(num: string) {
    // Apenas concatena o numero digitado
    setQuantidadeDigitada(prev => prev + num)
  }

  function apagarNumero() {
    setQuantidadeDigitada(prev => prev.slice(0, -1))
  }

  function limparQuantidade() {
    setQuantidadeDigitada("")
  }

  function confirmarQuantidade() {
    if (!produtoParaQuantidade) return
    
    const quantidade = parseInt(quantidadeDigitada) || 0
    
    if (quantidade === 0) {
      // Remover o item se quantidade for 0
      const index = itens.findIndex(i => i.produto_id === produtoParaQuantidade.id && !i.combo_id)
      if (index >= 0) {
        removerItem(index)
      }
    } else {
      // Verificar se o produto ja existe no carrinho
      const index = itens.findIndex(i => i.produto_id === produtoParaQuantidade.id && !i.combo_id)
      
      if (index >= 0) {
        // Atualizar quantidade
        atualizarItem(index, "quantidade", quantidade)
      } else {
        // Adicionar novo item com a quantidade digitada e preco com acrescimo
        const precoComAcrescimo = calcularPrecoComAcrescimo(produtoParaQuantidade.preco_venda)
        const novoItem: ItemPedido = {
          produto_id: produtoParaQuantidade.id,
          codigo: produtoParaQuantidade.codigo,
          descricao: produtoParaQuantidade.descricao,
          quantidade: quantidade,
          preco_unitario: precoComAcrescimo,
          desconto_percentual: 0,
          valor_total: precoComAcrescimo * quantidade,
          imagens: produtoParaQuantidade.imagens,
        }
        setItens([...itens, novoItem])
      }
    }
    
    setDialogQuantidade(false)
    setProdutoParaQuantidade(null)
    setQuantidadeDigitada("")
  }

async function confirmarEnvio() {
  if (!clienteSelecionado || itens.length === 0 || !representanteId) {
    alert("Preencha todos os campos obrigatorios")
    return
  }
  // Abrir dialog de confirmação direto (condição de faturamento fica dentro do dialog)
  setDialogConfirmarEnvio(true)
  }
  
  // Verificar se prazo está fora do limite (para exibição)
  function verificarPrazoForaLimite(): boolean {
    if (prazoPersonalizado) {
      // Prazo personalizado sempre vai para análise se não for à vista
      return prazoPersonalizadoDias > 0
    }
    const condicao = condicoesFaturamento.find(c => c.id === condicaoSelecionada)
    const valorMinimo = condicao?.valor_minimo || 0
    const valorPedido = itens.reduce((sum, item) => sum + item.valor_total, 0)
    return valorMinimo > 0 && valorPedido < valorMinimo
  }
  
  // Obter descrição da condição selecionada
  function getCondicaoDescricao(): string {
    if (prazoPersonalizado && prazoPersonalizadoDias > 0) {
      return `${prazoPersonalizadoDias} dias (personalizado)`
    }
    if (condicaoSelecionada) {
      const condicao = condicoesFaturamento.find(c => String(c.id) === String(condicaoSelecionada))
      if (condicao) {
        return condicao.descricao
      }
    }
    // Tentar buscar pelo prazo se existir
    if (prazo && prazo !== "0") {
      return `${prazo} dias`
    }
    return "Nao selecionada"
  }

  async function enviarPedido() {
    setDialogConfirmarEnvio(false)
    setEnviandoPedido(true)

    try {
      // Validações iniciais
      if (!empresaId) {
        alert("Erro: empresa não identificada. Faça login novamente.")
        setEnviandoPedido(false)
        return
      }
      
      if (!representanteId) {
        alert("Erro: representante não identificado. Faça login novamente.")
        setEnviandoPedido(false)
        return
      }
      
      if (!clienteSelecionado?.id) {
        alert("Erro: cliente não selecionado.")
        setEnviandoPedido(false)
        return
      }
      
      if (itens.length === 0) {
        alert("Erro: adicione pelo menos um item ao pedido.")
        setEnviandoPedido(false)
        return
      }
      
      const supabase = createClient()
      const valorTotal = itens.reduce((sum, item) => sum + item.valor_total, 0)
      const valorDesconto = itens.reduce((sum, item) => {
        const valorSemDesconto = item.quantidade * item.preco_unitario
        return sum + (valorSemDesconto * item.desconto_percentual) / 100
      }, 0)

      const codigo = `PED-${Date.now()}`

      // Verificar se prazo está fora do limite
      const foraLimite = verificarPrazoForaLimite()
      
      // Determinar o prazo de pagamento
      const prazoPagamento = prazoPersonalizado ? prazoPersonalizadoDias : Number.parseInt(prazo)
      
      // Preparar dados do pedido
      const dadosPedido = {
        empresa_id: empresaId,
        codigo,
        representante_id: representanteId,
        cliente_id: clienteSelecionado!.id,
        prazo_pagamento: prazoPagamento || 0,
        valor_total: valorTotal + valorDesconto,
        valor_desconto: valorDesconto,
        valor_liquido: valorTotal,
        status: foraLimite ? "AGUARDANDO_CREDITO" : "AGUARDANDO",
        observacao: `${observacao || ""}\nDias recebimento: ${diasRecebimento || "N/I"}\nHorario: ${horarioRecebimento || "N/I"}\nCondicao: ${getCondicaoDescricao()}`.trim(),
        condicao_faturamento_id: prazoPersonalizado ? null : (condicaoSelecionada ? Number(condicaoSelecionada) : null),
        mensagem_representante: mensagemRepresentante || null,
        prazo_fora_limite: foraLimite || false,
        data_pedido: new Date().toISOString(),
      }
      
      console.log("[v0] Dados para criar pedido:", dadosPedido)
      
      const { data: pedido, error } = await supabase
        .from("pedidos_representantes")
        .insert(dadosPedido)
        .select()
        .single()

      if (error || !pedido) {
        console.error("[v0] Erro ao criar pedido:", error)
        alert(`Erro ao criar pedido: ${error?.message || "Erro desconhecido"}`)
        setEnviandoPedido(false)
        return
      }

      const itensParaInserir = itens.map((item) => ({
        pedido_id: pedido.id,
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        desconto_percentual: item.desconto_percentual || 0,
        desconto_valor: (item.quantidade * item.preco_unitario * (item.desconto_percentual || 0)) / 100,
        valor_total: item.valor_total,
      }))

      const { error: errorItens } = await supabase.from("pedidos_representantes_itens").insert(itensParaInserir)
      
      if (errorItens) {
        console.error("[v0] Erro ao criar itens:", errorItens)
        // Mesmo com erro nos itens, o pedido foi criado, entao continuamos
      }
      
      // Salvar pedido e mostrar dialog de sucesso
      setPedidoEnviado(pedido)
      setEnviandoPedido(false)
      setDialogSucesso(true) // Mostrar dialog perguntando se deseja enviar para cliente
    } catch (err) {
      console.error("Erro ao enviar pedido:", err)
      alert("Erro ao enviar pedido")
      setEnviandoPedido(false)
    }
  }

  async function gerarPDFProfissional(): Promise<Blob> {
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const margin = 15
    let y = margin

    // Funcao auxiliar para adicionar nova pagina se necessario
    const verificarNovaPagina = (alturaConteudo: number) => {
      if (y + alturaConteudo > pageHeight - 20) {
        doc.addPage()
        y = margin
        return true
      }
      return false
    }

    // --- CABECALHO ---
    // Logo e nome da empresa
    doc.setFillColor(34, 139, 34) // Verde
    doc.rect(0, 0, pageWidth, 35, "F")
    
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(18)
    doc.setFont("helvetica", "bold")
    doc.text(empresaData?.nome_fantasia || empresaData?.razao_social || "EMPRESA", margin, 15)
    
    doc.setFontSize(10)
    doc.setFont("helvetica", "normal")
    if (empresaData?.endereco) {
      doc.text(`${empresaData.endereco}, ${empresaData.numero || ""} - ${empresaData.bairro || ""}`, margin, 22)
    }
    if (empresaData?.cidade) {
      doc.text(`${empresaData.cidade}/${empresaData.uf || ""} - CEP: ${empresaData.cep || ""}`, margin, 28)
    }
    if (empresaData?.cnpj) {
      doc.text(`CNPJ: ${empresaData.cnpj}`, pageWidth - margin - 50, 15)
    }
    if (empresaData?.telefone) {
      doc.text(`Tel: ${empresaData.telefone}`, pageWidth - margin - 50, 22)
    }
    
    y = 45

    // --- TITULO DO PEDIDO ---
    doc.setTextColor(0, 0, 0)
    doc.setFillColor(240, 240, 240)
    doc.rect(margin, y, pageWidth - 2 * margin, 12, "F")
    doc.setFontSize(14)
    doc.setFont("helvetica", "bold")
    doc.text("PEDIDO DE VENDA", pageWidth / 2, y + 8, { align: "center" })
    doc.setFontSize(10)
    doc.text(pedidoEnviado?.codigo || "", pageWidth - margin - 5, y + 8, { align: "right" })
    y += 18

    // --- DADOS DO CLIENTE ---
    doc.setDrawColor(200, 200, 200)
    doc.setLineWidth(0.5)
    doc.line(margin, y, pageWidth - margin, y)
    y += 5
    
    doc.setFontSize(11)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(34, 139, 34)
    doc.text("DADOS DO CLIENTE", margin, y)
    y += 6
    
    doc.setTextColor(0, 0, 0)
    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")
    doc.text(clienteSelecionado?.razao_social || "", margin, y)
    y += 5
    doc.setFont("helvetica", "normal")
    doc.text(`Endereco: ${clienteSelecionado?.endereco || ""}, ${clienteSelecionado?.bairro || ""} - ${clienteSelecionado?.cidade || ""}`, margin, y)
    y += 5
    doc.text(`Prazo de Pagamento: ${prazo} dias`, margin, y)
    if (diasRecebimento) {
      doc.text(`Dias Recebimento: ${diasRecebimento}`, pageWidth / 2, y)
    }
    y += 10

    // --- ITENS DO PEDIDO ---
    doc.setDrawColor(200, 200, 200)
    doc.line(margin, y, pageWidth - margin, y)
    y += 5
    
    doc.setFontSize(11)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(34, 139, 34)
    doc.text("ITENS DO PEDIDO", margin, y)
    y += 8

    // Cabecalho da tabela
    doc.setFillColor(34, 139, 34)
    doc.rect(margin, y, pageWidth - 2 * margin, 8, "F")
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(9)
    doc.setFont("helvetica", "bold")
    doc.text("PRODUTO", margin + 35, y + 5.5)
    doc.text("QTD", pageWidth - margin - 60, y + 5.5, { align: "center" })
    doc.text("VALOR UN.", pageWidth - margin - 35, y + 5.5, { align: "center" })
    doc.text("TOTAL", pageWidth - margin - 5, y + 5.5, { align: "right" })
    y += 12

    // Itens
    doc.setTextColor(0, 0, 0)
    for (let i = 0; i < itens.length; i++) {
      const item = itens[i]
      verificarNovaPagina(25)
      
      // Fundo alternado
      if (i % 2 === 0) {
        doc.setFillColor(250, 250, 250)
        doc.rect(margin, y - 3, pageWidth - 2 * margin, 20, "F")
      }

      // Imagem do produto
      const imgUrl = item.imagens?.[0]
      if (imgUrl) {
        try {
          // Carregar imagem como base64
          const response = await fetch(imgUrl)
          const blob = await response.blob()
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader()
            reader.onloadend = () => resolve(reader.result as string)
            reader.readAsDataURL(blob)
          })
          doc.addImage(base64, "JPEG", margin + 2, y - 2, 15, 15)
        } catch {
          // Se falhar, desenhar placeholder
          doc.setFillColor(220, 220, 220)
          doc.rect(margin + 2, y - 2, 15, 15, "F")
        }
      } else {
        doc.setFillColor(220, 220, 220)
        doc.rect(margin + 2, y - 2, 15, 15, "F")
      }

      // Descricao do produto
      doc.setFontSize(9)
      doc.setFont("helvetica", "bold")
      const descricaoQuebrada = doc.splitTextToSize(item.descricao, 70)
      doc.text(descricaoQuebrada, margin + 22, y + 3)
      
      if (item.combo_nome) {
        doc.setFontSize(7)
        doc.setTextColor(128, 0, 128)
        doc.text(`COMBO: ${item.combo_nome}`, margin + 22, y + 10)
        doc.setTextColor(0, 0, 0)
      }

      // Quantidade, valor unitario e total
      doc.setFont("helvetica", "normal")
      doc.setFontSize(9)
      doc.text(`${item.quantidade}`, pageWidth - margin - 60, y + 5, { align: "center" })
      doc.text(`R$ ${item.preco_unitario.toFixed(2)}`, pageWidth - margin - 35, y + 5, { align: "center" })
      doc.setFont("helvetica", "bold")
      doc.text(`R$ ${item.valor_total.toFixed(2)}`, pageWidth - margin - 5, y + 5, { align: "right" })

      y += 20
    }

    // --- TOTAIS ---
    verificarNovaPagina(30)
    y += 5
    doc.setDrawColor(200, 200, 200)
    doc.line(margin, y, pageWidth - margin, y)
    y += 8

    // Box do total
    doc.setFillColor(34, 139, 34)
    doc.rect(pageWidth - margin - 60, y, 60, 15, "F")
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")
    doc.text("TOTAL DO PEDIDO", pageWidth - margin - 55, y + 6)
    doc.setFontSize(14)
    doc.text(`R$ ${valorTotalPedido.toFixed(2)}`, pageWidth - margin - 5, y + 12, { align: "right" })
    
    y += 25

    // --- OBSERVACOES ---
    if (observacao) {
      verificarNovaPagina(20)
      doc.setTextColor(0, 0, 0)
      doc.setFontSize(9)
      doc.setFont("helvetica", "bold")
      doc.text("Observacoes:", margin, y)
      doc.setFont("helvetica", "normal")
      const obsQuebrada = doc.splitTextToSize(observacao, pageWidth - 2 * margin)
      doc.text(obsQuebrada, margin, y + 5)
    }

    // --- RODAPE ---
    const dataHoje = new Date().toLocaleDateString("pt-BR")
    doc.setFontSize(8)
    doc.setTextColor(128, 128, 128)
    doc.text(`Documento gerado em ${dataHoje}`, margin, pageHeight - 10)
    doc.text("Pedido sujeito a confirmacao de estoque", pageWidth - margin, pageHeight - 10, { align: "right" })

    return doc.output("blob")
  }

  async function enviarWhatsAppComPDF() {
    if (!clienteSelecionado || !pedidoEnviado) return
    
    setDialogSucesso(false)
    setGerandoPDF(true)
    
    try {
      // 1. Gerar o PDF
      const pdfBlob = await gerarPDFProfissional()
      const nomeArquivo = `Pedido_${pedidoEnviado.codigo}_${clienteSelecionado.razao_social.replace(/\s+/g, "_")}.pdf`
      
      // 2. Criar arquivo para compartilhamento
      const pdfFile = new File([pdfBlob], nomeArquivo, { type: "application/pdf" })
      
      // 3. Verificar se o navegador suporta Web Share API com arquivos
      const canShare = navigator.canShare && navigator.canShare({ files: [pdfFile] })
      
      if (canShare) {
        // MOBILE: Usar Web Share API para compartilhar PDF diretamente
        try {
          await navigator.share({
            files: [pdfFile],
            title: `Pedido ${pedidoEnviado.codigo}`,
            text: `Pedido de Venda - ${clienteSelecionado.razao_social} - Total: R$ ${valorTotalPedido.toFixed(2)}`
          })
          
          setGerandoPDF(false)
          
          // Resetar para novo pedido apos compartilhar
          setTimeout(() => {
            setPedidoEnviado(null)
            setItens([])
            setClienteSelecionado(null)
            setObservacao("")
            setDiasRecebimento("")
            setHorarioRecebimento("")
            setPrazo("30")
            setEtapa("cliente")
            setBuscaProduto("")
          }, 1000)
          
          return // Sair da funcao - compartilhamento feito
        } catch (shareError) {
          // Se o usuario cancelou o compartilhamento, nao fazer nada
          if ((shareError as Error).name === "AbortError") {
            setGerandoPDF(false)
            return
          }
          // Se deu outro erro, continuar para fallback
          console.log("Web Share falhou, usando fallback")
        }
      }
      
      // FALLBACK (Desktop ou navegadores sem suporte): Baixar PDF e abrir WhatsApp com texto
      const pdfUrl = URL.createObjectURL(pdfBlob)
      const link = document.createElement("a")
      link.href = pdfUrl
      link.download = nomeArquivo
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(pdfUrl)
      
      setGerandoPDF(false)
      
      // Mensagem simples para WhatsApp (sem itens detalhados)
      const dataHoje = new Date().toLocaleDateString("pt-BR")
      let mensagem = `*${empresaData?.nome_fantasia || "EMPRESA"}*\n`
      mensagem += `_Pedido de Venda_\n\n`
      mensagem += `*Pedido:* ${pedidoEnviado.codigo}\n`
      mensagem += `*Data:* ${dataHoje}\n`
      mensagem += `*Cliente:* ${clienteSelecionado.razao_social}\n`
      mensagem += `*Total:* R$ ${valorTotalPedido.toFixed(2)}\n`
      mensagem += `*Prazo:* ${prazo} dias\n\n`
      mensagem += `_O PDF com os detalhes do pedido foi baixado._\n`
      mensagem += `_Por favor, anexe o PDF a esta conversa._`
      
      const telefoneCliente = ((clienteSelecionado as any).telefone || "").replace(/\D/g, "")
      const whatsUrl = telefoneCliente 
        ? `https://wa.me/55${telefoneCliente}?text=${encodeURIComponent(mensagem)}`
        : `whatsapp://send?text=${encodeURIComponent(mensagem)}`
      
      window.location.href = whatsUrl
      
      setTimeout(() => {
        setPedidoEnviado(null)
        setItens([])
        setClienteSelecionado(null)
        setObservacao("")
        setDiasRecebimento("")
        setHorarioRecebimento("")
        setPrazo("30")
        setEtapa("cliente")
        setBuscaProduto("")
      }, 1500)
      
    } catch (err) {
      console.error("Erro ao gerar PDF:", err)
      alert("Erro ao gerar PDF. Tente novamente.")
      setGerandoPDF(false)
    }
  }
  
  function novoPedido() {
    setDialogSucesso(false)
    setPedidoEnviado(null)
    setItens([])
    setClienteSelecionado(null)
    setObservacao("")
    setDiasRecebimento("")
    setHorarioRecebimento("")
    setPrazo("30")
    setEtapa("cliente")
    setBuscaProduto("")
  }
  
  function voltarDashboard() {
    setDialogSucesso(false)
    router.push("/app-vendas/dashboard")
  }

  const valorTotalPedido = itens.reduce((sum, item) => sum + item.valor_total, 0)
  const produtosFiltrados = produtos.filter(produto =>
    produto.descricao.toLowerCase().includes(buscaProduto.toLowerCase()) ||
    produto.codigo.toLowerCase().includes(buscaProduto.toLowerCase())
  )
  const combosFiltrados = combos.filter(combo =>
    combo.nome.toLowerCase().includes(buscaCombo.toLowerCase()) ||
    combo.codigo?.toLowerCase().includes(buscaCombo.toLowerCase())
  )

  return (
    <div className="h-dvh flex flex-col bg-slate-100 dark:bg-gray-900 overflow-hidden">
      {/* Header Fixo */}
      <header className="bg-white dark:bg-gray-800 border-b shadow-sm flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/app-vendas/dashboard">
              <button className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
                <ArrowLeft className="h-5 w-5" />
              </button>
            </Link>
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-bold">Novo Pedido</h1>
              <p className="text-xs text-muted-foreground">
                {etapa === "cliente" && "1. Selecione o cliente"}
                {etapa === "produtos" && "2. Adicione os produtos"}
                {etapa === "resumo" && "3. Confirme o pedido"}
              </p>
            </div>
            {itens.length > 0 && (
              <Badge variant="secondary" className="flex items-center gap-1">
                <ShoppingCart className="h-3 w-3" />
                {itens.length}
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* Conteudo Principal - Tela Fixa */}
      <main className="flex-1 overflow-auto">
        {/* ETAPA 1: Selecionar Cliente */}
        {etapa === "cliente" && (
          <div className="p-4 space-y-4">
            <Card className="p-4">
              <Label className="text-sm font-semibold mb-2 block">Cliente *</Label>
              <Select
                value={clienteSelecionado?.id.toString()}
                onValueChange={(value) => {
                  const cliente = clientes.find((c) => c.id.toString() === value)
                  setClienteSelecionado(cliente || null)
                  // Definir tabela de preco padrao do cliente, se existir
                  if (cliente?.tabela_preco_padrao) {
                    setTabelaSelecionada(cliente.tabela_preco_padrao)
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o cliente" />
                </SelectTrigger>
                <SelectContent>
                  {clientes.map((cliente) => (
                    <SelectItem key={cliente.id} value={cliente.id.toString()}>
                      {cliente.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {clienteSelecionado && (
                <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm">
                  <p className="font-medium">{clienteSelecionado.razao_social}</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    {clienteSelecionado.endereco}, {clienteSelecionado.bairro} - {clienteSelecionado.cidade}
                  </p>
                </div>
              )}
            </Card>

            {/* Seletor de Tabela de Preco Flutuante */}
            {tabelasFlutuantes.length > 0 && (
              <Card className="p-4">
                <Label className="text-sm font-semibold mb-2 block">Tabela de Preco</Label>
                <Select value={tabelaSelecionada} onValueChange={setTabelaSelecionada}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a tabela" />
                  </SelectTrigger>
                  <SelectContent>
                    {tabelasFlutuantes.map((tabela) => (
                      <SelectItem key={tabela.id} value={tabela.letra}>
                        Tabela {tabela.letra} - {tabela.descricao} 
                        {tabela.percentual_acrescimo > 0 && ` (+${tabela.percentual_acrescimo}%)`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {tabelaSelecionada && (
                  <p className="text-xs text-muted-foreground mt-2">
                    {(() => {
                      const tabela = tabelasFlutuantes.find(t => t.letra === tabelaSelecionada)
                      if (tabela?.percentual_acrescimo && tabela.percentual_acrescimo > 0) {
                        return `Os precos serao acrescidos em ${tabela.percentual_acrescimo}%`
                      }
                      return "Precos sem acrescimo"
                    })()}
                  </p>
                )}
              </Card>
            )}

            <Card className="p-4">
              <Label className="text-sm font-semibold mb-2 block">Condicoes de Pagamento</Label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Prazo (dias)</Label>
                  <Input type="number" value={prazo} onChange={(e) => setPrazo(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">Dias Recebimento</Label>
                  <Input value={diasRecebimento} onChange={(e) => setDiasRecebimento(e.target.value)} placeholder="Seg a Sex" />
                </div>
              </div>
              <div className="mt-3">
                <Label className="text-xs">Observacoes</Label>
                <Textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} rows={2} />
              </div>
            </Card>

            <Button 
              className="w-full" 
              size="lg"
              disabled={!clienteSelecionado}
              onClick={() => setEtapa("produtos")}
            >
              Continuar para Produtos
            </Button>
          </div>
        )}

        {/* ETAPA 2: Adicionar Produtos */}
        {etapa === "produtos" && (
          <div className="flex flex-col h-full">
            {/* Tabs Produtos/Combos */}
            <div className="flex border-b bg-white dark:bg-gray-800">
              <button
                className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${!mostrarCombos ? "border-blue-600 text-blue-600" : "border-transparent text-muted-foreground"}`}
                onClick={() => setMostrarCombos(false)}
              >
                <Package className="h-4 w-4 inline mr-1" />
                Produtos
              </button>
              <button
                className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${mostrarCombos ? "border-purple-600 text-purple-600" : "border-transparent text-muted-foreground"}`}
                onClick={() => setMostrarCombos(true)}
              >
                <Gift className="h-4 w-4 inline mr-1" />
                Combos ({combos.length})
              </button>
            </div>

            {/* Campo de Busca */}
            <div className="p-3 bg-white dark:bg-gray-800 border-b">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={mostrarCombos ? "Buscar combo..." : "Buscar produto..."}
                  value={mostrarCombos ? buscaCombo : buscaProduto}
                  onChange={(e) => mostrarCombos ? setBuscaCombo(e.target.value) : setBuscaProduto(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* Lista de Produtos ou Combos */}
            <div className="flex-1 overflow-auto p-3 space-y-2">
              {!mostrarCombos ? (
                // Lista de Produtos
                produtosFiltrados.map((produto) => {
                  const itemNoCarrinho = itens.find(i => i.produto_id === produto.id && !i.combo_id)
                  const qtdNoCarrinho = itemNoCarrinho?.quantidade || 0
                  
                  return (
                    <Card
                      key={produto.id}
                      className={`p-3 ${qtdNoCarrinho > 0 ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        {(produto.imagem_url || (produto.imagens && produto.imagens[0])) ? (
                          <img
                            src={produto.imagem_url || produto.imagens?.[0]}
                            alt={produto.descricao}
                            className="w-12 h-12 object-cover rounded"
                          />
                        ) : (
                          <div className="w-12 h-12 bg-gray-200 rounded flex items-center justify-center flex-shrink-0">
                            <Package className="h-5 w-5 text-gray-400" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{produto.descricao}</p>
                          <p className="text-xs text-muted-foreground">
                            {produto.codigo} | R$ {produto.preco_venda.toFixed(2)}
                          </p>
                        </div>
                        
                        {qtdNoCarrinho > 0 ? (
                          <div className="flex items-center gap-1">
                            <Button size="icon" variant="outline" className="h-8 w-8"
                              onClick={() => {
                                if (qtdNoCarrinho === 1) {
                                  const index = itens.findIndex(i => i.produto_id === produto.id && !i.combo_id)
                                  removerItem(index)
                                } else {
                                  const index = itens.findIndex(i => i.produto_id === produto.id && !i.combo_id)
                                  atualizarItem(index, "quantidade", qtdNoCarrinho - 1)
                                }
                              }}
                            >
                              <Minus className="h-4 w-4" />
                            </Button>
                            {/* Clicar na quantidade abre teclado numerico */}
                            <button 
                              className="w-8 text-center font-bold text-blue-600 hover:bg-blue-100 rounded py-1"
                              onClick={() => abrirTecladoQuantidade(produto)}
                            >
                              {qtdNoCarrinho}
                            </button>
                            <Button size="icon" variant="outline" className="h-8 w-8"
                              onClick={() => abrirTecladoQuantidade(produto)}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <Button size="sm" onClick={() => abrirTecladoQuantidade(produto)}>
                            <Plus className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </Card>
                  )
                })
              ) : (
                // Lista de Combos
                combosFiltrados.map((combo) => (
                  <Card
                    key={combo.id}
                    className="p-3 cursor-pointer hover:border-purple-500 transition-colors"
                    onClick={() => {
                      setComboSelecionado(combo)
                      setDialogCombo(true)
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900 rounded flex items-center justify-center flex-shrink-0">
                        <Gift className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{combo.nome}</p>
                        <p className="text-xs text-muted-foreground">
                          {combo.composicoes_itens?.length || 0} produtos | 
                          <span className="text-green-600 font-medium ml-1">
                            -{combo.desconto_percentual || 0}%
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs line-through text-muted-foreground">
                          R$ {combo.valor_total_original?.toFixed(2)}
                        </p>
                        <p className="font-bold text-purple-600">
                          R$ {combo.valor_final?.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>

            {/* Barra de Acao */}
            <div className="bg-white dark:bg-gray-800 border-t p-3 flex-shrink-0">
              <div className="flex items-center justify-between gap-3">
                <Button variant="outline" onClick={() => setEtapa("cliente")}>
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  Voltar
                </Button>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">{itens.length} itens</p>
                  <p className="font-bold text-lg">R$ {valorTotalPedido.toFixed(2)}</p>
                </div>
                <Button onClick={() => setEtapa("resumo")} disabled={itens.length === 0}>
                  Revisar
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ETAPA 3: Resumo do Pedido */}
        {etapa === "resumo" && (
          <div className="flex flex-col h-full">
            <div className="flex-1 overflow-auto p-4 space-y-3">
              {/* Info do Cliente */}
              <Card className="p-3">
                <p className="text-xs text-muted-foreground">Cliente</p>
                <p className="font-semibold">{clienteSelecionado?.razao_social}</p>
              </Card>

              {/* Itens do Pedido */}
              <div className="space-y-2">
                <p className="text-sm font-semibold">Itens do Pedido</p>
                {itens.map((item, index) => (
                  <Card 
                    key={index} 
                    className={`p-3 ${item.combo_id ? "border-l-4 border-l-purple-500 bg-purple-50 dark:bg-purple-900/20" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex-1 min-w-0">
                        {item.combo_nome && (
                          <Badge variant="secondary" className="mb-1 bg-purple-100 text-purple-700 text-[10px]">
                            <Gift className="h-3 w-3 mr-1" />
                            {item.combo_nome}
                          </Badge>
                        )}
                        <p className="font-medium text-sm truncate">{item.descricao}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.quantidade}x R$ {item.preco_unitario.toFixed(2)}
                          {item.desconto_percentual > 0 && ` (-${item.desconto_percentual}%)`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">R$ {item.valor_total.toFixed(2)}</p>
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => removerItem(index)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>

            {/* Rodape com Total e Enviar */}
            <div className="bg-white dark:bg-gray-800 border-t p-4 flex-shrink-0 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Total do Pedido</span>
                <span className="text-2xl font-bold">R$ {valorTotalPedido.toFixed(2)}</span>
              </div>
              
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setEtapa("produtos")}>
                  <ArrowLeft className="h-4 w-4 mr-1" />
                  Voltar
                </Button>
                <Button 
                  className="flex-1 bg-green-600 hover:bg-green-700" 
                  onClick={confirmarEnvio}
                  disabled={enviandoPedido || gerandoPDF}
                >
                  {enviandoPedido ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                      Enviando...
                    </>
                  ) : gerandoPDF ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                      Gerando PDF...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4 mr-1" />
                      Enviar Pedido
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Rodape Fixo com Navegacao */}
      <footer className="bg-white dark:bg-gray-800 border-t flex-shrink-0">
        <nav className="flex items-center justify-around h-14">
          <Link href="/app-vendas/dashboard" className="flex flex-col items-center gap-0.5 p-2 text-muted-foreground">
            <Home className="h-5 w-5" />
            <span className="text-[10px]">Inicio</span>
          </Link>
          <Link href="/app-vendas/pedidos/novo" className="flex flex-col items-center gap-0.5 p-2 text-blue-600">
            <Plus className="h-5 w-5" />
            <span className="text-[10px] font-medium">Pedido</span>
          </Link>
          <Link href="/app-vendas/produtos" className="flex flex-col items-center gap-0.5 p-2 text-muted-foreground">
            <Package className="h-5 w-5" />
            <span className="text-[10px]">Produtos</span>
          </Link>
          <Link href="/app-vendas/clientes" className="flex flex-col items-center gap-0.5 p-2 text-muted-foreground">
            <Users className="h-5 w-5" />
            <span className="text-[10px]">Clientes</span>
          </Link>
          <Link href="/app-vendas/mensagens" className="flex flex-col items-center gap-0.5 p-2 text-muted-foreground">
            <MessageSquare className="h-5 w-5" />
            <span className="text-[10px]">Mensagens</span>
          </Link>
        </nav>
      </footer>

      {/* Dialog de Sucesso - Envio Realizado */}
      <Dialog open={dialogSucesso} onOpenChange={setDialogSucesso}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-center gap-2 text-green-600">
              <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                <Send className="h-6 w-6 text-green-600" />
              </div>
            </DialogTitle>
          </DialogHeader>
          
          <div className="text-center space-y-4">
            <div>
              <h3 className="text-xl font-bold text-green-600">Envio Realizado com Sucesso!</h3>
              <p className="text-muted-foreground mt-1">Pedido {pedidoEnviado?.codigo} gravado</p>
            </div>
            
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 text-left">
              <p className="text-sm font-medium mb-2">Resumo:</p>
              <div className="space-y-1 text-sm">
                <p><strong>Cliente:</strong> {clienteSelecionado?.razao_social}</p>
                <p><strong>Itens:</strong> {itens.length} produto(s)</p>
                <p><strong>Total:</strong> <span className="text-green-600 font-bold">R$ {valorTotalPedido.toFixed(2)}</span></p>
              </div>
            </div>
            
            <p className="text-sm font-medium">Deseja enviar o pedido para o cliente via WhatsApp?</p>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button 
              className="w-full bg-green-600 hover:bg-green-700 h-12" 
              onClick={enviarWhatsAppComPDF}
              disabled={gerandoPDF}
            >
              {gerandoPDF ? (
                <>
                  <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  Gerando PDF...
                </>
              ) : (
                <>
                  <MessageCircle className="h-5 w-5 mr-2" />
                  Sim, Enviar por WhatsApp
                </>
              )}
            </Button>
            <Button variant="outline" className="w-full" onClick={novoPedido}>
              <Plus className="h-4 w-4 mr-2" />
              Novo Pedido
            </Button>
            <Button variant="outline" className="w-full" onClick={() => router.push("/app-vendas/pedidos")}>
              <FileText className="h-4 w-4 mr-2" />
              Ver Meus Pedidos
            </Button>
            <Button variant="ghost" className="w-full text-muted-foreground" onClick={voltarDashboard}>
              Voltar ao Menu Principal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para Confirmar Envio do Pedido */}
      <Dialog open={dialogConfirmarEnvio} onOpenChange={setDialogConfirmarEnvio}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-green-600" />
              Confirmar Envio do Pedido
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Resumo do Pedido */}
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
              <p className="text-sm font-medium mb-2">Resumo do Pedido:</p>
              <div className="space-y-1 text-sm">
                <p><strong>Cliente:</strong> {clienteSelecionado?.razao_social}</p>
                <p><strong>Itens:</strong> {itens.length} produto(s)</p>
                <p><strong>Total:</strong> <span className="text-green-600 font-bold">R$ {valorTotalPedido.toFixed(2)}</span></p>
              </div>
            </div>
            
            {/* Prazo selecionado (com destaque vermelho se fora do limite) */}
            <div className={`p-4 rounded-lg border-2 ${
              verificarPrazoForaLimite() 
                ? "bg-red-50 border-red-500" 
                : "bg-green-50 border-green-500"
            }`}>
              <p className="text-sm font-medium">Prazo de Pagamento:</p>
              <p className={`text-lg font-bold ${
                verificarPrazoForaLimite() ? "text-red-700" : "text-green-700"
              }`}>
                {getCondicaoDescricao()}
              </p>
              
              {verificarPrazoForaLimite() && (
                <div className="mt-2 p-2 bg-red-100 rounded">
                  <p className="text-xs text-red-700 font-medium">
                    Valor abaixo do minimo para este prazo. Sera enviado para analise do setor de credito.
                  </p>
                </div>
              )}
            </div>
            
            {/* Campo de justificativa se fora do limite */}
            {verificarPrazoForaLimite() && (
              <div className="space-y-2">
                <Label className="text-sm">Justificativa (opcional):</Label>
                <Textarea
                  className="text-sm"
                  placeholder="Informe o motivo para este prazo..."
                  value={mensagemRepresentante}
                  onChange={(e) => setMensagemRepresentante(e.target.value)}
                  rows={2}
                />
              </div>
            )}
            
            <p className="text-xs text-muted-foreground text-center">
              Apos confirmar, voce podera enviar o pedido em PDF pelo WhatsApp.
            </p>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogConfirmarEnvio(false)}>
              Cancelar
            </Button>
            <Button 
              className={verificarPrazoForaLimite() ? "bg-orange-600 hover:bg-orange-700" : "bg-green-600 hover:bg-green-700"}
              onClick={enviarPedido}
              disabled={enviandoPedido}
            >
              {enviandoPedido ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  Enviando...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-1" />
                  {verificarPrazoForaLimite() ? "Enviar p/ Analise" : "Confirmar Envio"}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para Confirmar Combo */}
      <Dialog open={dialogCombo} onOpenChange={setDialogCombo}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-purple-600" />
              Adicionar Combo
            </DialogTitle>
          </DialogHeader>
          
          {comboSelecionado && (
            <div className="space-y-3">
              <p className="font-semibold">{comboSelecionado.nome}</p>
              <p className="text-sm text-muted-foreground">{comboSelecionado.descricao}</p>
              
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <p className="text-xs font-medium mb-2">Produtos inclusos:</p>
                {comboSelecionado.composicoes_itens?.map((item, idx) => (
                  <p key={idx} className="text-sm">
                    {item.quantidade}x {item.produtos.descricao}
                  </p>
                ))}
              </div>

              <div className="flex justify-between items-center pt-2">
                <div>
                  <p className="text-xs line-through text-muted-foreground">
                    R$ {comboSelecionado.valor_total_original?.toFixed(2)}
                  </p>
                  <p className="text-xl font-bold text-purple-600">
                    R$ {comboSelecionado.valor_final?.toFixed(2)}
                  </p>
                </div>
                <Badge className="bg-green-100 text-green-700">
                  -{comboSelecionado.desconto_percentual || 0}%
                </Badge>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDialogCombo(false)}>
              Cancelar
            </Button>
            <Button className="bg-purple-600 hover:bg-purple-700" onClick={() => comboSelecionado && adicionarCombo(comboSelecionado)}>
              <Plus className="h-4 w-4 mr-1" />
              Adicionar ao Pedido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Teclado Numerico para Quantidade */}
      <Dialog open={dialogQuantidade} onOpenChange={setDialogQuantidade}>
        <DialogContent className="w-[280px] max-w-[90vw] p-4 mx-auto rounded-xl [&>button]:hidden">
          <DialogHeader className="pb-2">
            <DialogTitle className="text-center text-sm font-medium">
              Quantidade
            </DialogTitle>
          </DialogHeader>
          
          {produtoParaQuantidade && (
            <div className="space-y-3">
              {/* Info do Produto */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2 text-center">
                <p className="font-medium text-xs line-clamp-2">{produtoParaQuantidade.descricao}</p>
                <p className="text-xs text-muted-foreground">
                  R$ {produtoParaQuantidade.preco_venda.toFixed(2)} un.
                </p>
              </div>

              {/* Display da Quantidade */}
              <div className="bg-gray-100 dark:bg-gray-800 rounded-lg py-3 px-4 text-center">
                <span className={`text-3xl font-bold ${quantidadeDigitada ? "text-blue-600" : "text-gray-400"}`}>
                  {quantidadeDigitada || "Digite a qtd"}
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  Total: R$ {((parseInt(quantidadeDigitada) || 0) * produtoParaQuantidade.preco_venda).toFixed(2)}
                </p>
              </div>

              {/* Teclado Numerico */}
              <div className="grid grid-cols-3 gap-1.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                  <Button
                    key={num}
                    variant="outline"
                    className="h-11 text-lg font-semibold"
                    onClick={() => digitarNumero(num)}
                  >
                    {num}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  className="h-11 text-sm font-medium text-red-500"
                  onClick={limparQuantidade}
                >
                  C
                </Button>
                <Button
                  variant="outline"
                  className="h-11 text-lg font-semibold"
                  onClick={() => digitarNumero("0")}
                >
                  0
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={apagarNumero}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Botao Confirmar */}
              <Button 
                className="w-full h-11 text-base bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                onClick={confirmarQuantidade}
                disabled={!quantidadeDigitada || parseInt(quantidadeDigitada) === 0}
              >
                Confirmar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      </div>
  )
}
