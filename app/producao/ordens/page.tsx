"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Plus, Factory, Play, Square, CheckCircle2, ArrowLeft, Trash2, Package, Clock, FileText, Search, ArrowUp, ArrowDown, X, QrCode, ExternalLink, Truck, Edit, AlertTriangle } from "lucide-react"
import QRCode from "react-qr-code"
import Link from "next/link"
import { BuscaProdutoDialog } from "@/components/estoque/busca-produto-dialog"

const formatCurrency = (v: number) =>
  v?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"

interface Etapa { 
  id: string
  nome: string
  ordem: number
  tempo_estimado_minutos: number | null 
  gerar_romaneio?: boolean
  custo_mao_obra?: number
}

interface OrdemEtapa {
  id: string
  etapa_id: string
  etapa_nome: string
  ordem_etapa: number
  tempo_real_minutos: number | null
  status: string
  inicio: string | null
  fim: string | null
}

interface Insumo {
  id?: string
  produto_id: string
  produto_codigo: string
  produto_descricao: string
  quantidade: number
  unidade?: string
  custo_unitario: number
  custo_total: number
}

interface ProdutoAcabado {
  id?: string
  produto_id: string
  produto_codigo: string
  produto_descricao: string
  quantidade: number
  custo_unitario_calculado: number
}

interface Ordem {
  id: string
  numero: number
  sufixo?: string
  descricao: string
  produto_codigo?: string
  produto_descricao?: string
  produto_id?: string
  ordem_mae_id?: string | null
  status: string
  quantidade_solicitada: number
  quantidade_produzida: number
  custo_total: number
  custo_insumos: number
  custo_mao_obra: number
  custo_unitario: number
  observacao: string
  ficha_tecnica_id?: string
  created_at: string
  data_inicio?: string
  data_fim?: string
  ordens_producao_etapas?: OrdemEtapa[]
  ordens_producao_insumos?: Insumo[]
  ordens_producao_produtos?: ProdutoAcabado[]
}

interface FichaTecnica {
  id: string
  nome: string
  produto_id: string
  rendimento_quantidade: number
  rendimento_unidade: string
}

export default function OrdensProducaoPage() {
  const supabase = createClient()
  const [ordens, setOrdens] = useState<Ordem[]>([])
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState("")
  const [empresaSlug, setEmpresaSlug] = useState("")
  const [filialId, setFilialId] = useState("")
  const [filiaisDisponiveis, setFiliaisDisponiveis] = useState<{id: string, nome: string, codigo: string}[]>([])
  const [etapasDisponiveis, setEtapasDisponiveis] = useState<Etapa[]>([])
  const [fichasTecnicas, setFichasTecnicas] = useState<FichaTecnica[]>([])
  
  // Dialog nova ordem
  const [dialogNova, setDialogNova] = useState(false)
  const [dialogBuscaProduto, setDialogBuscaProduto] = useState(false)
  
  // Produto selecionado (produto acabado)
  const [produtoSelecionado, setProdutoSelecionado] = useState<any>(null)
  
  // Checkboxes de configuracao
  const [usarQuantidadeInicial, setUsarQuantidadeInicial] = useState(true)
  const [usarFichaTecnica, setUsarFichaTecnica] = useState(false)
  const [gerarNumeroLote, setGerarNumeroLote] = useState(false)
  const [quantidadeProducao, setQuantidadeProducao] = useState("1")
  
  // Dialog editar/excluir ordem
  const [dialogEditarOrdem, setDialogEditarOrdem] = useState(false)
  const [ordemEditando, setOrdemEditando] = useState<any>(null)
  const [editQuantidade, setEditQuantidade] = useState("")
  const [editObservacao, setEditObservacao] = useState("")
  const [editInsumos, setEditInsumos] = useState<any[]>([])
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  const [dialogConfirmarExclusao, setDialogConfirmarExclusao] = useState(false)
  const [ordemExcluindo, setOrdemExcluindo] = useState<Ordem | null>(null)
  
  // Etapas da ordem (ordem especifica)
  const [etapasOrdem, setEtapasOrdem] = useState<{etapa_id?: string, nome: string, ordem: number}[]>([])
  
  // Insumos
  const [dialogBuscaInsumo, setDialogBuscaInsumo] = useState(false)
  const [insumos, setInsumos] = useState<Insumo[]>([])
  
  // Dialog detalhes
  const [dialogDetalhes, setDialogDetalhes] = useState(false)
  const [ordemSelecionada, setOrdemSelecionada] = useState<Ordem | null>(null)
  
  // Dialog finalizar producao (quando nao usa quantidade inicial)
  const [dialogFinalizarProducao, setDialogFinalizarProducao] = useState(false)
  const [dialogFinalizarProducaoComFilial, setDialogFinalizarProducaoComFilial] = useState(false)
  const [filialDestino, setFilialDestino] = useState("")
  const [dialogFinalizarEtapa, setDialogFinalizarEtapa] = useState(false)
  const [etapaFinalizando, setEtapaFinalizando] = useState<OrdemEtapa | null>(null)
  const [quantidadeEtapa, setQuantidadeEtapa] = useState("")
  const [dialogRelatorio, setDialogRelatorio] = useState(false)
  const [filtroRelatorio, setFiltroRelatorio] = useState({ dataInicio: "", dataFim: "", ordemId: "" })
  const [quantidadeProduzida, setQuantidadeProduzida] = useState("")
  const [dialogQrCode, setDialogQrCode] = useState(false)
  const [dialogRomaneio, setDialogRomaneio] = useState(false)
  const [fornecedorRomaneio, setFornecedorRomaneio] = useState("")
  const [fornecedores, setFornecedores] = useState<{id: number, razao_social: string}[]>([])
  const [valorOperacaoRomaneio, setValorOperacaoRomaneio] = useState("")

  // Atalho F2
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2" && dialogNova) {
        e.preventDefault()
        setDialogBuscaProduto(true)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [dialogNova])

  useEffect(() => {
    const opStr = localStorage.getItem("operador")
    if (opStr) {
      try {
        const op = JSON.parse(opStr)
        const empId = op.empresa_id || ""
        setEmpresaId(empId)
        
        // Buscar slug da empresa para o QR Code do app móvel
        if (empId) {
          supabase.from("empresas").select("slug, slug_online").eq("id", empId).single()
            .then(({ data }) => {
              if (data) setEmpresaSlug(data.slug || data.slug_online || "")
            })
        }
        
        // Se operador tem filial, usar. Senão, buscar primeira filial da empresa
        if (op.filial_id) {
          setFilialId(op.filial_id)
        } else if (empId) {
          // Buscar primeira filial ativa da empresa (coluna é "ativa" não "ativo")
          supabase.from("filiais").select("id").eq("empresa_id", empId).eq("ativa", true).limit(1).maybeSingle()
            .then(({ data }) => {
              if (data) setFilialId(data.id)
            })
        }
      } catch (e) {
        console.error("Erro ao parsear operador:", e)
      }
    }
  }, [])

  useEffect(() => {
    if (empresaId) {
      carregarOrdens()
      carregarEtapas()
      carregarFichasTecnicas()
      carregarFornecedores()
      carregarFiliais()
    }
  }, [empresaId])
  
  const carregarFiliais = async () => {
    const { data } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("codigo")
    setFiliaisDisponiveis(data || [])
  }

  // Carregar dados da ficha tecnica quando selecionada
  useEffect(() => {
    if (usarFichaTecnica && produtoSelecionado) {
      carregarDadosFichaTecnica(produtoSelecionado.id)
    }
  }, [usarFichaTecnica, produtoSelecionado])

  const carregarFichasTecnicas = async () => {
    const { data } = await supabase
      .from("fichas_tecnicas")
      .select("id, nome, produto_id, rendimento_quantidade, rendimento_unidade")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("nome")
    setFichasTecnicas(data || [])
  }

  const carregarEtapas = async () => {
    const { data } = await supabase
      .from("producao_etapas")
      .select("id, nome, ordem, tempo_estimado_minutos, gerar_romaneio, custo_mao_obra")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("ordem")
    setEtapasDisponiveis(data || [])
  }
  
  const carregarFornecedores = async () => {
    const { data } = await supabase
      .from("fornecedores")
      .select("id, razao_social")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("razao_social")
    setFornecedores(data || [])
  }

  const carregarOrdens = async () => {
    setLoading(true)
    const { data } = await supabase
      .from("ordens_producao")
      .select(`
        *,
        ordens_producao_etapas(*),
        ordens_producao_insumos(*),
        ordens_producao_produtos(*)
      `)
      .eq("empresa_id", empresaId)
      .order("created_at", { ascending: false })
      .limit(50)
    setOrdens(data || [])
    setLoading(false)
  }

  const carregarDadosFichaTecnica = async (produtoId: string) => {
    // Buscar ficha tecnica do produto
    const { data: ficha } = await supabase
      .from("fichas_tecnicas")
      .select("id")
      .eq("empresa_id", empresaId)
      .eq("produto_id", produtoId)
      .eq("ativo", true)
      .maybeSingle()
    
    if (!ficha) {
      toast.info("Produto nao possui ficha tecnica cadastrada")
      return
    }
    
    // Buscar etapas da ficha
    const { data: etapasFicha } = await supabase
      .from("fichas_tecnicas_etapas")
      .select("etapa_id, ordem, producao_etapas(nome)")
      .eq("ficha_tecnica_id", ficha.id)
      .order("ordem")
    
    if (etapasFicha && etapasFicha.length > 0) {
      setEtapasOrdem(etapasFicha.map((e: any) => ({
        etapa_id: e.etapa_id,
        nome: e.producao_etapas?.nome || "",
        ordem: e.ordem
      })))
    }
    
    // Buscar insumos da ficha
    const { data: insumosFicha } = await supabase
      .from("fichas_tecnicas_insumos")
      .select("produto_id, quantidade, unidade, produtos(codigo, descricao, preco_custo)")
      .eq("ficha_tecnica_id", ficha.id)
      .order("ordem")
    
    if (insumosFicha && insumosFicha.length > 0) {
      const qtdProd = Number(quantidadeProducao) || 1
      setInsumos(insumosFicha.map((i: any) => ({
        produto_id: i.produto_id,
        produto_codigo: i.produtos?.codigo || "",
        produto_descricao: i.produtos?.descricao || "",
        quantidade: i.quantidade * qtdProd,
        unidade: i.unidade,
        custo_unitario: i.produtos?.preco_custo || 0,
        custo_total: (i.quantidade * qtdProd) * (i.produtos?.preco_custo || 0)
      })))
    }
  }

  const selecionarProduto = (produto: any) => {
    setProdutoSelecionado(produto)
    setDialogBuscaProduto(false)
    
    // Se usar ficha tecnica, carregar dados
    if (usarFichaTecnica) {
      carregarDadosFichaTecnica(produto.id)
    }
  }

  const adicionarEtapa = (etapa: Etapa) => {
    if (etapasOrdem.find(e => e.etapa_id === etapa.id)) {
      toast.error("Etapa ja adicionada")
      return
    }
    const novaOrdem = etapasOrdem.length + 1
    setEtapasOrdem([...etapasOrdem, { etapa_id: etapa.id, nome: etapa.nome, ordem: novaOrdem }])
  }

  const removerEtapa = (index: number) => {
    const novas = etapasOrdem.filter((_, i) => i !== index)
    // Reordenar
    setEtapasOrdem(novas.map((e, i) => ({ ...e, ordem: i + 1 })))
  }

  const moverEtapa = (index: number, direcao: "up" | "down") => {
    if (direcao === "up" && index === 0) return
    if (direcao === "down" && index === etapasOrdem.length - 1) return
    
    const novas = [...etapasOrdem]
    const targetIndex = direcao === "up" ? index - 1 : index + 1
    ;[novas[index], novas[targetIndex]] = [novas[targetIndex], novas[index]]
    
    // Reordenar
    setEtapasOrdem(novas.map((e, i) => ({ ...e, ordem: i + 1 })))
  }

  const adicionarInsumo = (produto: any, quantidade?: number) => {
    if (insumos.find((i) => i.produto_id === produto.id)) {
      toast.error("Produto ja adicionado")
      return
    }
    const qtd = quantidade || 1
    setInsumos([
      ...insumos,
      {
        produto_id: produto.id,
        produto_codigo: produto.codigo,
        produto_descricao: produto.descricao,
        quantidade: qtd,
        unidade: produto.unidade_medida || "UN",
        custo_unitario: produto.preco_custo || 0,
        custo_total: qtd * (produto.preco_custo || 0),
      },
    ])
  }

  const atualizarQuantidadeInsumo = (index: number, quantidade: number) => {
    const novos = [...insumos]
    novos[index].quantidade = quantidade
    novos[index].custo_total = quantidade * novos[index].custo_unitario
    setInsumos(novos)
  }

  const removerInsumo = (index: number) => {
    setInsumos(insumos.filter((_, i) => i !== index))
  }

  const criarOrdem = async () => {
    if (!produtoSelecionado) {
      toast.error("Selecione o produto acabado")
      return
    }
    
    if (!empresaId) {
      toast.error("Empresa não identificada. Recarregue a página.")
      return
    }
    
    if (!filialId) {
      toast.error("Filial não identificada. Selecione uma filial.")
      return
    }
    
    try {
      
      // Buscar proximo numero
      const { data: ultimaOrdem } = await supabase
        .from("ordens_producao")
        .select("numero")
        .eq("empresa_id", empresaId)
        .order("numero", { ascending: false })
        .limit(1)
        .maybeSingle()
      
      const proximoNumero = (ultimaOrdem?.numero || 0) + 1
      const custoInsumos = insumos.reduce((sum, i) => sum + i.custo_total, 0)
      const qtdProd = Number(quantidadeProducao) || 1
      
      // Criar ordem usando apenas colunas que existem na tabela
      const ordemData: Record<string, unknown> = {
        empresa_id: empresaId,
        filial_id: filialId,
        numero: proximoNumero,
        descricao: produtoSelecionado.descricao,
        status: "PENDENTE",
        quantidade_solicitada: qtdProd,
        custo_insumos: custoInsumos,
        custo_total: custoInsumos,
        observacao: usarQuantidadeInicial ? "Usa quantidade inicial" : "Perguntar quantidade ao finalizar",
        gerar_numero_lote: gerarNumeroLote,
      }
      
      const { data: novaOrdem, error: errOrdem } = await supabase
        .from("ordens_producao")
        .insert(ordemData)
        .select()
        .single()
      
      if (errOrdem) throw new Error(errOrdem.message || "Erro ao criar ordem de produção")
      
      // Inserir etapas - etapa_id é opcional (pode ser processo de máquina sem etapa cadastrada)
      if (etapasOrdem.length > 0) {
        const etapasParaInserir = etapasOrdem.map((e) => {
          const etapaData: Record<string, unknown> = {
            ordem_id: novaOrdem.id,
            etapa_nome: e.nome,
            ordem_etapa: e.ordem, // IMPORTANTE: Incluir a ordem da etapa!
            status: "PENDENTE",
          }
          // Só incluir etapa_id se existir (pode ser processo avulso)
          if (e.etapa_id) {
            etapaData.etapa_id = e.etapa_id
          }
          return etapaData
        })
        const { error: errEtapas } = await supabase.from("ordens_producao_etapas").insert(etapasParaInserir)
        if (errEtapas) throw errEtapas
      }
      
      // Inserir insumos (opcional - processos de máquina podem não ter insumos)
      if (insumos.length > 0) {
        const insumosParaInserir = insumos.map((i) => ({
          ordem_id: novaOrdem.id,
          produto_id: i.produto_id,
          quantidade: i.quantidade,
          custo_unitario: i.custo_unitario,
          custo_total: i.custo_total,
        }))
        await supabase.from("ordens_producao_insumos").insert(insumosParaInserir)
      }
      
      // Inserir produto acabado
      const custoUnitario = qtdProd > 0 ? custoInsumos / qtdProd : 0
      const { error: errProduto } = await supabase.from("ordens_producao_produtos").insert({
        ordem_id: novaOrdem.id,
        produto_id: produtoSelecionado.id,
        quantidade_produzida: qtdProd,
        custo_unitario_calculado: custoUnitario,
      })
      if (errProduto) throw errProduto
      
      toast.success(`Ordem #${proximoNumero} criada com sucesso!`)
      setDialogNova(false)
      limparFormulario()
      carregarOrdens()
    } catch (err: any) {
      toast.error(err.message || "Erro ao criar ordem")
    }
  }

  const limparFormulario = () => {
    setProdutoSelecionado(null)
    setUsarQuantidadeInicial(true)
    setUsarFichaTecnica(false)
    setGerarNumeroLote(false)
    setQuantidadeProducao("1")
    setEtapasOrdem([])
    setInsumos([])
  }

  const abrirDetalhes = (ordem: Ordem) => {
    setOrdemSelecionada(ordem)
    setDialogDetalhes(true)
  }

  const iniciarEtapa = async (etapa: OrdemEtapa) => {
    // VERIFICAR: Garantir que não haja outra etapa em andamento
    const etapasEmAndamento = ordemSelecionada?.ordens_producao_etapas?.filter(
      e => e.status === "EM_ANDAMENTO" && e.id !== etapa.id
    )
    if (etapasEmAndamento && etapasEmAndamento.length > 0) {
      toast.error(`Finalize a etapa "${etapasEmAndamento[0].etapa_nome}" antes de iniciar outra.`)
      return
    }
    
    // VERIFICAR: A etapa deve ser a próxima na sequência
    const etapasOrdenadas = [...(ordemSelecionada?.ordens_producao_etapas || [])].sort(
      (a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0)
    )
    const indexEtapa = etapasOrdenadas.findIndex(e => e.id === etapa.id)
    const etapasAnteriores = etapasOrdenadas.slice(0, indexEtapa)
    const etapaNaoConcluida = etapasAnteriores.find(e => e.status !== "CONCLUIDA")
    if (etapaNaoConcluida) {
      toast.error(`Conclua a etapa "${etapaNaoConcluida.etapa_nome}" primeiro.`)
      return
    }
    
    const agora = new Date().toISOString()
    
    // Atualizar APENAS esta etapa específica
    const { error: errEtapa } = await supabase
      .from("ordens_producao_etapas")
      .update({ status: "EM_ANDAMENTO", inicio: agora })
      .eq("id", etapa.id)
    
    if (errEtapa) {
      toast.error("Erro ao iniciar etapa: " + errEtapa.message)
      return
    }
    
    // Atualizar ordem para EM_ANDAMENTO se ainda estiver PENDENTE
    if (ordemSelecionada?.status === "PENDENTE") {
      await supabase
        .from("ordens_producao")
        .update({ status: "EM_ANDAMENTO", data_inicio: agora })
        .eq("id", ordemSelecionada.id)
    }
    
    toast.success(`Etapa "${etapa.etapa_nome}" iniciada!`)
    carregarOrdens()
    recarregarOrdemSelecionada()
  }

  const finalizarEtapa = async (etapa: OrdemEtapa) => {
    // Verificar se usa quantidade inicial (pede quantidade em cada etapa) ou não (pede só no final)
    const usaQtdInicial = ordemSelecionada?.observacao?.includes("Usa quantidade inicial")
    
    // Verificar se é a última etapa
    const etapasRestantes = ordemSelecionada?.ordens_producao_etapas?.filter(
      e => e.id !== etapa.id && e.status !== "CONCLUIDA"
    )
    const isUltimaEtapa = !etapasRestantes || etapasRestantes.length === 0
    
    if (usaQtdInicial) {
      // Se usa quantidade inicial, pede quantidade em cada etapa
      setEtapaFinalizando(etapa)
      setQuantidadeEtapa(String(ordemSelecionada?.quantidade_solicitada || 1))
      setDialogFinalizarEtapa(true)
    } else if (isUltimaEtapa) {
      // Se NÃO usa quantidade inicial e é última etapa, pede rendimento e filial
      setEtapaFinalizando(etapa)
      setQuantidadeEtapa(String(ordemSelecionada?.quantidade_solicitada || 1))
      setDialogFinalizarProducaoComFilial(true)
    } else {
      // Se NÃO usa quantidade inicial e NÃO é última etapa, finaliza direto sem perguntar
      await finalizarEtapaDireto(etapa)
    }
  }
  
  // Finalizar etapa sem perguntar quantidade (para quando não usa quantidade inicial)
  const finalizarEtapaDireto = async (etapa: OrdemEtapa) => {
    const fim = new Date()
    const inicio = etapa.inicio ? new Date(etapa.inicio) : fim
    const tempoReal = Math.round((fim.getTime() - inicio.getTime()) / 60000)
    
    await supabase
      .from("ordens_producao_etapas")
      .update({ 
        status: "CONCLUIDA", 
        fim: fim.toISOString(), 
        tempo_real_minutos: tempoReal
      })
      .eq("id", etapa.id)
    
    toast.success(`Etapa "${etapa.etapa_nome}" finalizada!`)
    carregarOrdens()
    recarregarOrdemSelecionada()
  }
  
  const confirmarFinalizacaoEtapa = async () => {
    if (!etapaFinalizando || !ordemSelecionada) return
    
    const qtdProduzida = parseInt(quantidadeEtapa) || 0
    const qtdSolicitada = ordemSelecionada.quantidade_solicitada || 0
    
    if (qtdProduzida <= 0) {
      toast.error("Informe uma quantidade válida")
      return
    }
    
    const fim = new Date()
    const inicio = etapaFinalizando.inicio ? new Date(etapaFinalizando.inicio) : fim
    const tempoReal = Math.round((fim.getTime() - inicio.getTime()) / 60000)
    
    // Finalizar a etapa atual
    await supabase
      .from("ordens_producao_etapas")
      .update({ 
        status: "CONCLUIDA", 
        fim: fim.toISOString(), 
        tempo_real_minutos: tempoReal,
        quantidade_saida: qtdProduzida 
      })
      .eq("id", etapaFinalizando.id)
    
    // Se quantidade produzida for menor, dividir a ordem
    if (qtdProduzida < qtdSolicitada) {
      await dividirOrdem(ordemSelecionada, qtdProduzida, qtdSolicitada - qtdProduzida, etapaFinalizando)
    }
    
    // Verificar se todas as etapas foram concluidas
    const etapasRestantes = ordemSelecionada?.ordens_producao_etapas?.filter(
      e => e.id !== etapaFinalizando.id && e.status !== "CONCLUIDA"
    )
    
    if (!etapasRestantes || etapasRestantes.length === 0) {
      // Todas etapas concluidas - verificar se precisa perguntar quantidade final
      const usaQtdInicial = ordemSelecionada?.observacao?.includes("Usa quantidade inicial")
      
      if (!usaQtdInicial) {
        setQuantidadeProduzida(String(qtdProduzida))
        setDialogFinalizarProducao(true)
      } else {
        await finalizarOrdemComEstoque(qtdProduzida)
      }
    }
    
    setDialogFinalizarEtapa(false)
    setEtapaFinalizando(null)
    toast.success(`Etapa "${etapaFinalizando.etapa_nome}" finalizada com ${qtdProduzida} unidades!`)
    carregarOrdens()
    recarregarOrdemSelecionada()
  }
  
  // Função para dividir ordem quando quantidade produzida é menor
  const dividirOrdem = async (ordem: Ordem, qtdProduzida: number, qtdRestante: number, etapaAtual: OrdemEtapa) => {
    // Gerar sufixo para a nova ordem (ex: -A, -B, -C...)
    const sufixoAtual = ordem.sufixo || ""
    const proximoSufixo = sufixoAtual ? String.fromCharCode(sufixoAtual.charCodeAt(sufixoAtual.length - 1) + 1) : "A"
    const novoSufixo = sufixoAtual ? sufixoAtual.slice(0, -1) + proximoSufixo : `-${proximoSufixo}`
    
    // LÓGICA CORRIGIDA:
    // - Ordem ANTIGA: fica com o RESTANTE, continua na MESMA etapa aguardando finalização
    // - Ordem NOVA: é criada com a quantidade PRODUZIDA, etapa atual já CONCLUÍDA, pronta para próxima etapa
    
    // Criar nova ordem com a quantidade PRODUZIDA (segue para próxima etapa)
    const { data: novaOrdem, error: errOrdem } = await supabase
      .from("ordens_producao")
      .insert({
        empresa_id: empresaId,
        filial_id: filialId,
        numero: ordem.numero,
        sufixo: novoSufixo,
        descricao: ordem.descricao,
        status: "EM_ANDAMENTO",
        quantidade_solicitada: qtdProduzida,
        quantidade_produzida: 0,
        custo_total: 0,
        custo_insumos: 0,
        custo_mao_obra: 0,
        ordem_mae_id: ordem.id,
        observacao: `Divisão da ordem #${ordem.numero}${sufixoAtual} - ${qtdProduzida} unidades produzidas`,
      })
      .select()
      .single()
    
    if (errOrdem || !novaOrdem) {
      console.error("Erro ao criar ordem dividida:", errOrdem)
      return
    }
    
    // Copiar TODAS as etapas para a nova ordem
    // Etapas anteriores e atual ficam CONCLUÍDAS, próximas ficam PENDENTES
    const etapasOrdenadas = [...(ordem.ordens_producao_etapas || [])].sort((a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0))
    const ordemEtapaAtual = etapaAtual.ordem_etapa || 0
    
    for (const etapa of etapasOrdenadas) {
      const ordemEtapa = etapa.ordem_etapa || 0
      const isAnteriorOuAtual = ordemEtapa <= ordemEtapaAtual
      
      await supabase.from("ordens_producao_etapas").insert({
        ordem_id: novaOrdem.id,
        etapa_id: etapa.etapa_id,
        etapa_nome: etapa.etapa_nome,
        ordem_etapa: etapa.ordem_etapa,
        status: isAnteriorOuAtual ? "CONCLUIDA" : "PENDENTE",
        quantidade_saida: isAnteriorOuAtual ? qtdProduzida : null,
        fim: isAnteriorOuAtual ? new Date().toISOString() : null,
      })
    }
    
    // Atualizar ordem ANTIGA com o RESTANTE (continua na mesma etapa)
    await supabase
      .from("ordens_producao")
      .update({ 
        quantidade_solicitada: qtdRestante,
        sufixo: sufixoAtual || "-O" // O = Original
      })
      .eq("id", ordem.id)
    
    toast.info(`Ordem dividida: #${ordem.numero}${novoSufixo} criada com ${qtdProduzida} unidades (segue para próxima etapa). Restante de ${qtdRestante} unidades continua na ordem original.`)
  }
  
  // Função para criar romaneio (serviço externo)
  const criarRomaneio = async () => {
    if (!ordemSelecionada || !fornecedorRomaneio) {
      toast.error("Selecione o fornecedor para o romaneio")
      return
    }
    
    const valorOp = parseFloat(valorOperacaoRomaneio) || 0
    
    // Buscar etapa em andamento
    const etapaEmAndamento = ordemSelecionada.ordens_producao_etapas?.find(e => e.status === "EM_ANDAMENTO")
    
    // Criar o romaneio
    const { data: romaneio, error } = await supabase
      .from("romaneios_producao")
      .insert({
        empresa_id: empresaId,
        filial_id: filialId,
        ordem_id: ordemSelecionada.id,
        fornecedor_id: parseInt(fornecedorRomaneio),
        etapa_id: etapaEmAndamento?.etapa_id,
        etapa_nome: etapaEmAndamento?.etapa_nome,
        quantidade: ordemSelecionada.quantidade_solicitada,
        valor_unitario: valorOp,
        valor_total: valorOp * (ordemSelecionada.quantidade_solicitada || 0),
        status: "PENDENTE",
        data_envio: new Date().toISOString(),
      })
      .select()
      .single()
    
    if (error) {
      toast.error("Erro ao criar romaneio: " + error.message)
      return
    }
    
    // Atualizar status da ordem
    await supabase
      .from("ordens_producao")
      .update({ status: "ROMANEIO", romaneio_id: romaneio.id })
      .eq("id", ordemSelecionada.id)
    
    setDialogRomaneio(false)
    setFornecedorRomaneio("")
    setValorOperacaoRomaneio("")
    toast.success("Romaneio criado com sucesso!")
    carregarOrdens()
    recarregarOrdemSelecionada()
  }

  const finalizarOrdemComEstoque = async (quantidadeFinal: number, filialDestinoId?: string) => {
    if (!ordemSelecionada) return
    
    // Usar filial de destino especificada ou a filial atual
    const filialEntrada = filialDestinoId || filialId
    
    const custoTotal = ordemSelecionada.custo_total || 0
    const custoUnitario = quantidadeFinal > 0 ? custoTotal / quantidadeFinal : 0
    
    // Atualizar ordem com colunas corretas da tabela
    await supabase
      .from("ordens_producao")
      .update({ 
        status: "CONCLUIDA", 
        data_fim: new Date().toISOString(),
        quantidade_produzida: quantidadeFinal,
        custo_unitario: custoUnitario
      })
      .eq("id", ordemSelecionada.id)
    
    // Finalizar a etapa se houver uma sendo finalizada
    if (etapaFinalizando) {
      const fim = new Date()
      const inicio = etapaFinalizando.inicio ? new Date(etapaFinalizando.inicio) : fim
      const tempoReal = Math.round((fim.getTime() - inicio.getTime()) / 60000)
      
      await supabase
        .from("ordens_producao_etapas")
        .update({ 
          status: "CONCLUIDA", 
          fim: fim.toISOString(), 
          tempo_real_minutos: tempoReal,
          quantidade_saida: quantidadeFinal 
        })
        .eq("id", etapaFinalizando.id)
    }
    
    // Atualizar produto acabado na ordem
    await supabase
      .from("ordens_producao_produtos")
      .update({
        quantidade_produzida: quantidadeFinal,
        custo_unitario_calculado: custoUnitario
      })
      .eq("ordem_id", ordemSelecionada.id)
    
    // BAIXAR ESTOQUE DOS INSUMOS (saída)
    const { data: insumosOrdem } = await supabase
      .from("ordens_producao_insumos")
      .select("produto_id, quantidade")
      .eq("ordem_id", ordemSelecionada.id)
    
    if (insumosOrdem && insumosOrdem.length > 0) {
      for (const insumo of insumosOrdem) {
        // Buscar estoque atual do insumo na filial
        const { data: estoqueInsumo } = await supabase
          .from("estoque_filiais")
          .select("quantidade")
          .eq("produto_id", insumo.produto_id)
          .eq("filial_id", filialEntrada)
          .maybeSingle()
        
        const qtdAtual = estoqueInsumo?.quantidade || 0
        const novaQtd = Math.max(0, qtdAtual - insumo.quantidade) // Não permitir negativo
        
        // Atualizar estoque
        if (estoqueInsumo) {
          await supabase
            .from("estoque_filiais")
            .update({ quantidade: novaQtd })
            .eq("produto_id", insumo.produto_id)
            .eq("filial_id", filialEntrada)
        }
        
        // Registrar histórico de saída
        await supabase
          .from("estoque_historico")
          .insert({
            empresa_id: empresaId,
            filial_id: filialEntrada,
            produto_id: insumo.produto_id,
            tipo: "SAIDA",
            quantidade: insumo.quantidade,
            saldo_anterior: qtdAtual,
            saldo_posterior: novaQtd,
            origem: "PRODUCAO",
            origem_id: ordemSelecionada.id,
            origem_id_texto: String(ordemSelecionada.id),
            observacao: `Consumo Insumo - OP #${ordemSelecionada.numero}`
          })
      }
    }
    
    // Buscar produto acabado da ordem
    const { data: produtoAcabado } = await supabase
      .from("ordens_producao_produtos")
      .select("produto_id")
      .eq("ordem_id", ordemSelecionada.id)
      .maybeSingle()
    
    // Dar entrada no estoque do produto acabado NA FILIAL SELECIONADA
    if (produtoAcabado?.produto_id) {
      // Atualizar estoque do produto na filial de destino
      const { data: estoqueAtual } = await supabase
        .from("estoque_filiais")
        .select("quantidade")
        .eq("produto_id", produtoAcabado.produto_id)
        .eq("filial_id", filialEntrada)
        .maybeSingle()
      
      if (estoqueAtual) {
        await supabase
          .from("estoque_filiais")
          .update({ quantidade: (estoqueAtual.quantidade || 0) + quantidadeFinal })
          .eq("produto_id", produtoAcabado.produto_id)
          .eq("filial_id", filialEntrada)
      } else {
        await supabase
          .from("estoque_filiais")
          .insert({
            empresa_id: empresaId,
            filial_id: filialEntrada,
            produto_id: produtoAcabado.produto_id,
            quantidade: quantidadeFinal,
            custo_medio: custoUnitario
          })
      }
      
      // Registrar historico de estoque
      await supabase
        .from("estoque_historico")
        .insert({
          empresa_id: empresaId,
          filial_id: filialEntrada,
          produto_id: produtoAcabado.produto_id,
          tipo: "ENTRADA",
          quantidade: quantidadeFinal,
          saldo_anterior: estoqueAtual?.quantidade || 0,
          saldo_posterior: (estoqueAtual?.quantidade || 0) + quantidadeFinal,
          origem: "PRODUCAO",
          origem_id: ordemSelecionada.id,
          origem_id_texto: String(ordemSelecionada.id),
          observacao: `Producao Ordem #${ordemSelecionada.numero}`
        })
      
      // Atualizar custo do produto
      await supabase
        .from("produtos")
        .update({ preco_custo: custoUnitario })
        .eq("id", produtoAcabado.produto_id)
    }
    
    toast.success("Ordem finalizada e estoque atualizado!")
    setDialogFinalizarProducao(false)
    setDialogFinalizarProducaoComFilial(false)
    setDialogDetalhes(false)
    setEtapaFinalizando(null)
    setFilialDestino("")
    carregarOrdens()
  }
  
  // Confirmar finalização com filial selecionada
  const confirmarFinalizacaoComFilial = async () => {
    const qtd = Number(quantidadeEtapa)
    if (!qtd || qtd <= 0) {
      toast.error("Informe a quantidade (rendimento)")
      return
    }
    if (!filialDestino) {
      toast.error("Selecione a filial de destino")
      return
    }
    await finalizarOrdemComEstoque(qtd, filialDestino)
  }

  const confirmarFinalizacao = async () => {
    const qtd = Number(quantidadeProduzida)
    if (!qtd || qtd <= 0) {
      toast.error("Informe a quantidade produzida")
      return
    }
    await finalizarOrdemComEstoque(qtd)
  }

  const recarregarOrdemSelecionada = async () => {
    if (ordemSelecionada) {
      const { data } = await supabase
        .from("ordens_producao")
        .select("*, ordens_producao_etapas(*), ordens_producao_insumos(*), ordens_producao_produtos(*)")
        .eq("id", ordemSelecionada.id)
        .single()
      setOrdemSelecionada(data)
    }
  }

  const iniciarOrdem = async (ordem: Ordem) => {
    // Abre o diálogo de detalhes/apontamentos
    setOrdemSelecionada(ordem)
    setDialogDetalhes(true)
    
    // Se não tiver etapas, inicia a ordem diretamente
    if (!ordem.ordens_producao_etapas || ordem.ordens_producao_etapas.length === 0) {
      await supabase
        .from("ordens_producao")
        .update({ status: "EM_ANDAMENTO", data_inicio: new Date().toISOString() })
        .eq("id", ordem.id)
      toast.success("Ordem iniciada!")
      carregarOrdens()
    }
  }

  const abrirEditarOrdem = async (ordem: Ordem) => {
    console.log("[v0] abrirEditarOrdem chamada para ordem:", ordem.id)
    // Carregar dados completos da ordem para edição
    const { data, error } = await supabase
      .from("ordens_producao")
      .select("*, ordens_producao_etapas(*), ordens_producao_insumos(*, produtos(codigo, descricao, unidade)), ordens_producao_produtos(*)")
      .eq("id", ordem.id)
      .single()
    
    console.log("[v0] Dados carregados:", data, "Erro:", error)
    
    if (data) {
      setOrdemEditando(data)
      setEditQuantidade(String(data.quantidade_solicitada || 1))
      setEditObservacao(data.observacao || "")
      setEditInsumos(data.ordens_producao_insumos || [])
      setDialogEditarOrdem(true)
      console.log("[v0] Dialog editar deve abrir agora")
    } else {
      toast.error("Erro ao carregar ordem para edição")
    }
  }

  const salvarEdicaoOrdem = async () => {
    if (!ordemEditando) return
    setSalvandoEdicao(true)

    try {
      // Atualizar ordem principal
      const { error: ordemError } = await supabase
        .from("ordens_producao")
        .update({
          quantidade_solicitada: Number(editQuantidade) || 1,
          observacao: editObservacao,
        })
        .eq("id", ordemEditando.id)

      if (ordemError) throw ordemError

      // Atualizar insumos
      for (const insumo of editInsumos) {
        await supabase
          .from("ordens_producao_insumos")
          .update({
            quantidade: insumo.quantidade,
          })
          .eq("id", insumo.id)
      }

      toast.success("Ordem atualizada com sucesso!")
      setDialogEditarOrdem(false)
      setOrdemEditando(null)
      carregarOrdens()
    } catch (error: any) {
      toast.error("Erro ao salvar: " + error.message)
    } finally {
      setSalvandoEdicao(false)
    }
  }

  const excluirOrdem = async () => {
    if (!ordemExcluindo) return
    
    // Excluir etapas, insumos e produtos da ordem
    await supabase.from("ordens_producao_etapas").delete().eq("ordem_id", ordemExcluindo.id)
    await supabase.from("ordens_producao_insumos").delete().eq("ordem_id", ordemExcluindo.id)
    await supabase.from("ordens_producao_produtos").delete().eq("ordem_id", ordemExcluindo.id)
    
    // Excluir a ordem
    const { error } = await supabase.from("ordens_producao").delete().eq("id", ordemExcluindo.id)
    
    if (error) {
      toast.error("Erro ao excluir ordem: " + error.message)
    } else {
      toast.success("Ordem excluida com sucesso!")
      carregarOrdens()
    }
    
    setDialogConfirmarExclusao(false)
    setOrdemExcluindo(null)
  }

  const statusColor = (status: string) => {
    switch (status) {
      case "PENDENTE": return "bg-yellow-100 text-yellow-800"
      case "EM_ANDAMENTO": return "bg-blue-100 text-blue-800"
      case "CONCLUIDA": return "bg-green-100 text-green-800"
      case "CANCELADA": return "bg-red-100 text-red-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const etapaStatusColor = (status: string) => {
    switch (status) {
      case "PENDENTE": return "text-yellow-600"
      case "EM_ANDAMENTO": return "text-blue-600"
      case "CONCLUIDA": return "text-green-600"
      default: return "text-gray-600"
    }
  }

  const custoTotalInsumos = insumos.reduce((sum, i) => sum + i.custo_total, 0)

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard?returnModule=10&returnSubmenu=0">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
          </Link>
          <div className="flex items-center gap-2">
            <Factory className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Ordens de Producao</h1>
              <p className="text-sm text-muted-foreground">Gerencie processos produtivos</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setDialogQrCode(true)}>
            <QrCode className="h-4 w-4 mr-2" /> App Movel
          </Button>
          <Link href="/producao/romaneios">
            <Button variant="outline">
              <Truck className="h-4 w-4 mr-2" /> Romaneios
            </Button>
          </Link>
          <Link href="/producao/relatorios">
            <Button variant="outline">
              <FileText className="h-4 w-4 mr-2" /> Relatorio
            </Button>
          </Link>
          <Button onClick={() => setDialogNova(true)}>
            <Plus className="h-4 w-4 mr-2" /> Nova Ordem
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-muted-foreground">Carregando...</div>
          ) : ordens.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Nenhuma ordem de producao encontrada</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Numero</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="w-24 text-center">Qtd</TableHead>
                  <TableHead className="w-32">Status</TableHead>
                  <TableHead className="w-32 text-right">Custo</TableHead>
                  <TableHead className="w-32">Data</TableHead>
                  <TableHead className="w-24">Acoes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ordens.map((ordem) => (
                  <TableRow key={ordem.id} className="cursor-pointer hover:bg-muted/50" onClick={() => abrirDetalhes(ordem)}>
                    <TableCell className="font-mono font-bold">#{ordem.numero}{ordem.sufixo || ""}</TableCell>
                    <TableCell>
                      <div>
                        <span className="font-medium">{ordem.produto_descricao || ordem.descricao}</span>
                        {ordem.produto_codigo && (
                          <span className="text-xs text-muted-foreground ml-2">({ordem.produto_codigo})</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">{ordem.quantidade_solicitada || "-"}</TableCell>
                    <TableCell>
                      <Badge className={statusColor(ordem.status)}>{ordem.status}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{formatCurrency(ordem.custo_total || 0)}</TableCell>
                    <TableCell>
                      {new Date(ordem.created_at).toLocaleDateString("pt-BR")}
                      {ordem.data_fim && (
                        <span className="block text-xs text-muted-foreground">
                          Concl: {new Date(ordem.data_fim).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {ordem.status === "PENDENTE" && (
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); iniciarOrdem(ordem) }} title="Iniciar">
                            <Play className="h-3 w-3" />
                          </Button>
                        )}
                        {(ordem.status === "PENDENTE" || ordem.status === "EM_ANDAMENTO") && (
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); abrirEditarOrdem(ordem) }} title="Alterar">
                            <Edit className="h-3 w-3" />
                          </Button>
                        )}
                        {(ordem.status === "PENDENTE" || ordem.status === "EM_ANDAMENTO") && (
                          <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700" onClick={(e) => { e.stopPropagation(); setOrdemExcluindo(ordem); setDialogConfirmarExclusao(true) }} title="Excluir">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog Nova Ordem */}
      <Dialog open={dialogNova} onOpenChange={(open) => { if (!open) limparFormulario(); setDialogNova(open) }}>
        <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[90vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Factory className="h-5 w-5" /> Nova Ordem de Producao
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Produto Acabado (primeiro campo) */}
            <div className="space-y-2">
              <Label className="text-base font-semibold">Produto Acabado *</Label>
              <div className="flex gap-2">
                <div className="flex-1 p-3 border rounded-lg bg-muted/30">
                  {produtoSelecionado ? (
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{produtoSelecionado.descricao}</p>
                        <p className="text-sm text-muted-foreground">
                          Codigo: {produtoSelecionado.codigo} | Custo: {formatCurrency(produtoSelecionado.preco_custo || 0)}
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => setProdutoSelecionado(null)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">Nenhum produto selecionado</p>
                  )}
                </div>
                <Button onClick={() => setDialogBuscaProduto(true)} className="bg-blue-600 hover:bg-blue-700">
                  <Search className="h-4 w-4 mr-2" /> F2 - Consultar
                </Button>
              </div>
            </div>

            {/* Checkboxes de configuracao */}
            <div className="grid grid-cols-2 gap-4 p-4 border rounded-lg bg-slate-50">
              <div className="flex items-center space-x-3">
                <Checkbox 
                  id="usar_qtd_inicial" 
                  checked={usarQuantidadeInicial} 
                  onCheckedChange={(checked) => setUsarQuantidadeInicial(checked as boolean)}
                />
                <div>
                  <Label htmlFor="usar_qtd_inicial" className="cursor-pointer font-medium">Usar Quantidade Inicial</Label>
                  <p className="text-xs text-muted-foreground">Se desmarcado, perguntara a quantidade ao finalizar</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <Checkbox 
                  id="usar_ficha_tecnica" 
                  checked={usarFichaTecnica} 
                  onCheckedChange={(checked) => setUsarFichaTecnica(checked as boolean)}
                />
                <div>
                  <Label htmlFor="usar_ficha_tecnica" className="cursor-pointer font-medium">Usar Ficha Tecnica</Label>
                  <p className="text-xs text-muted-foreground">Carrega etapas e insumos automaticamente</p>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <Checkbox 
                  id="gerar_numero_lote" 
                  checked={gerarNumeroLote} 
                  onCheckedChange={(checked) => setGerarNumeroLote(checked as boolean)}
                />
                <div>
                  <Label htmlFor="gerar_numero_lote" className="cursor-pointer font-medium">Gerar Numero de Lote</Label>
                  <p className="text-xs text-muted-foreground">Grava numero de lote na entrada do produto</p>
                </div>
              </div>
            </div>

            {/* Quantidade de producao (se usar quantidade inicial) */}
            {usarQuantidadeInicial && (
              <div className="w-48">
                <Label>Quantidade a Produzir</Label>
                <Input 
                  type="number"
                  value={quantidadeProducao}
                  onChange={(e) => setQuantidadeProducao(e.target.value)}
                  min={1}
                  className="text-lg font-bold"
                />
              </div>
            )}

            {/* Etapas do Processo */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Etapas do Processo</Label>
              </div>
              
              {/* Selecionar etapas disponiveis */}
              <div className="flex flex-wrap gap-2 p-3 border rounded-lg bg-muted/20">
                <span className="text-sm text-muted-foreground mr-2">Adicionar:</span>
                {etapasDisponiveis.map(etapa => (
                  <Button
                    key={etapa.id}
                    variant="outline"
                    size="sm"
                    onClick={() => adicionarEtapa(etapa)}
                    disabled={etapasOrdem.some(e => e.etapa_id === etapa.id)}
                  >
                    <Plus className="h-3 w-3 mr-1" /> {etapa.nome}
                  </Button>
                ))}
              </div>
              
              {/* Lista de etapas ordenadas */}
              {etapasOrdem.length > 0 ? (
                <div className="space-y-2">
                  {etapasOrdem.map((etapa, index) => (
                    <div key={etapa.etapa_id} className="flex items-center gap-2 p-2 border rounded-lg bg-white">
                      <span className="w-8 h-8 flex items-center justify-center bg-blue-100 text-blue-700 rounded-full font-bold text-sm">
                        {etapa.ordem}
                      </span>
                      <span className="flex-1 font-medium">{etapa.nome}</span>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => moverEtapa(index, "up")} disabled={index === 0}>
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => moverEtapa(index, "down")} disabled={index === etapasOrdem.length - 1}>
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => removerEtapa(index)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhuma etapa adicionada</p>
              )}
            </div>

            {/* Insumos */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Insumos (Materia Prima)</Label>
                <Button variant="outline" size="sm" onClick={() => setDialogBuscaInsumo(true)}>
                  <Plus className="h-4 w-4 mr-1" /> Adicionar Insumo
                </Button>
              </div>
              
              {insumos.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Codigo</TableHead>
                      <TableHead>Descricao</TableHead>
                      <TableHead className="w-24 text-center">Qtd</TableHead>
                      <TableHead className="w-20 text-center">Un</TableHead>
                      <TableHead className="w-28 text-right">Custo Unit.</TableHead>
                      <TableHead className="w-28 text-right">Total</TableHead>
                      <TableHead className="w-16"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {insumos.map((insumo, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-mono">{insumo.produto_codigo}</TableCell>
                        <TableCell>{insumo.produto_descricao}</TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={insumo.quantidade}
                            onChange={(e) => atualizarQuantidadeInsumo(index, Number(e.target.value))}
                            className="w-20 text-center h-8"
                            min={0.001}
                            step={0.001}
                          />
                        </TableCell>
                        <TableCell className="text-center">{insumo.unidade || "UN"}</TableCell>
                        <TableCell className="text-right">{formatCurrency(insumo.custo_unitario)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(insumo.custo_total)}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" onClick={() => removerInsumo(index)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhum insumo adicionado</p>
              )}
            </div>

            {/* Resumo de custos */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="py-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Custo Total dos Insumos:</span>
                  <span className="text-2xl font-bold text-blue-700">{formatCurrency(custoTotalInsumos)}</span>
                </div>
                {usarQuantidadeInicial && Number(quantidadeProducao) > 0 && (
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-blue-200">
                    <span className="text-sm">Custo Unitario Estimado:</span>
                    <span className="font-medium">{formatCurrency(custoTotalInsumos / Number(quantidadeProducao))}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <DialogFooter className="mt-6">
            <Button variant="outline" onClick={() => { limparFormulario(); setDialogNova(false) }}>Cancelar</Button>
            <Button onClick={criarOrdem} disabled={!produtoSelecionado}>Criar Ordem</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Detalhes da Ordem */}
      <Dialog open={dialogDetalhes} onOpenChange={setDialogDetalhes}>
        <DialogContent className="!max-w-[90vw] !w-[90vw] max-h-[90vh] overflow-y-auto overflow-x-hidden">
          {ordemSelecionada && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between">
                  <span>Ordem #{ordemSelecionada.numero}{ordemSelecionada.sufixo || ""}</span>
                  <div className="flex items-center gap-2">
                    {ordemSelecionada.ordem_mae_id && (
                      <Badge variant="outline" className="text-xs">Dividida</Badge>
                    )}
                    <Badge className={statusColor(ordemSelecionada.status)}>{ordemSelecionada.status}</Badge>
                  </div>
                </DialogTitle>
              </DialogHeader>
              
              <div className="space-y-6">
                {/* Acoes rapidas */}
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" onClick={() => setDialogRomaneio(true)}>
                    <Truck className="h-4 w-4 mr-1" /> Gerar Romaneio
                  </Button>
                </div>
                
                {/* Info do Produto */}
                <Card>
                  <CardContent className="py-4">
                    <div className="flex items-center gap-4">
                      <Package className="h-10 w-10 text-blue-600" />
                      <div className="flex-1">
                        <p className="font-bold text-lg">{ordemSelecionada.produto_descricao || ordemSelecionada.descricao}</p>
                        <p className="text-sm text-muted-foreground">
                          Quantidade solicitada: {ordemSelecionada.quantidade_solicitada || "-"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Custo Total</p>
                        <p className="text-xl font-bold">{formatCurrency(ordemSelecionada.custo_total || 0)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Etapas */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Clock className="h-4 w-4" /> Etapas do Processo
                  </h3>
                  {ordemSelecionada.ordens_producao_etapas && ordemSelecionada.ordens_producao_etapas.length > 0 ? (
                    <div className="space-y-2">
                      {[...ordemSelecionada.ordens_producao_etapas]
                        .sort((a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0))
                        .map((etapa, idx) => (
                        <div key={etapa.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 flex items-center justify-center bg-slate-100 rounded-full font-bold">
                              {etapa.ordem_etapa || idx + 1}
                            </span>
                            <div>
                              <p className="font-medium">{etapa.etapa_nome}</p>
                              <p className={`text-xs ${etapaStatusColor(etapa.status)}`}>{etapa.status}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {etapa.tempo_real_minutos && (
                              <span className="text-xs text-muted-foreground">{etapa.tempo_real_minutos} min</span>
                            )}
                            {etapa.status === "PENDENTE" && (
                              <Button size="sm" variant="outline" onClick={() => iniciarEtapa(etapa)}>
                                <Play className="h-3 w-3 mr-1" /> Iniciar
                              </Button>
                            )}
                            {etapa.status === "EM_ANDAMENTO" && (
                              <Button size="sm" onClick={() => finalizarEtapa(etapa)}>
                                <Square className="h-3 w-3 mr-1" /> Finalizar
                              </Button>
                            )}
                            {etapa.status === "CONCLUIDA" && (
                              <CheckCircle2 className="h-5 w-5 text-green-600" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhuma etapa cadastrada</p>
                  )}
                </div>

                {/* Insumos */}
                <div>
                  <h3 className="font-semibold mb-3 flex items-center gap-2">
                    <Package className="h-4 w-4" /> Insumos Utilizados
                  </h3>
                  {ordemSelecionada.ordens_producao_insumos && ordemSelecionada.ordens_producao_insumos.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Produto</TableHead>
                          <TableHead className="text-center">Qtd</TableHead>
                          <TableHead className="text-right">Custo Unit.</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ordemSelecionada.ordens_producao_insumos.map((insumo: any) => (
                          <TableRow key={insumo.id}>
                            <TableCell>{insumo.produto_descricao}</TableCell>
                            <TableCell className="text-center">{insumo.quantidade}</TableCell>
                            <TableCell className="text-right">{formatCurrency(insumo.custo_unitario)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(insumo.custo_total)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <p className="text-sm text-muted-foreground">Nenhum insumo registrado</p>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Finalizar Etapa (perguntar quantidade produzida) */}
      <Dialog open={dialogFinalizarEtapa} onOpenChange={setDialogFinalizarEtapa}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Finalizar Etapa: {etapaFinalizando?.etapa_nome}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Informe a quantidade produzida nesta etapa. Se for menor que a quantidade solicitada, 
              o sistema criará uma nova ordem com o restante.
            </p>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="flex justify-between text-sm">
                <span>Quantidade solicitada:</span>
                <span className="font-bold">{ordemSelecionada?.quantidade_solicitada || 0}</span>
              </div>
            </div>
            <div>
              <Label>Quantidade Produzida nesta Etapa</Label>
              <Input
                type="number"
                value={quantidadeEtapa}
                onChange={(e) => setQuantidadeEtapa(e.target.value)}
                className="text-2xl font-bold text-center h-14 mt-2"
                autoFocus
                min={1}
                max={ordemSelecionada?.quantidade_solicitada || 9999}
              />
            </div>
            {Number(quantidadeEtapa) < (ordemSelecionada?.quantidade_solicitada || 0) && Number(quantidadeEtapa) > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <p className="text-sm text-amber-800 font-medium">Divisao de Ordem</p>
                <p className="text-xs text-amber-700 mt-1">
                  Uma nova ordem sera criada com {(ordemSelecionada?.quantidade_solicitada || 0) - Number(quantidadeEtapa)} unidades restantes
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogFinalizarEtapa(false)}>Cancelar</Button>
            <Button onClick={confirmarFinalizacaoEtapa}>Finalizar Etapa</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Finalizar Producao (perguntar quantidade) */}
      <Dialog open={dialogFinalizarProducao} onOpenChange={setDialogFinalizarProducao}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Finalizar Producao</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Todas as etapas foram concluidas. Informe a quantidade produzida para finalizar a ordem e atualizar o estoque.
            </p>
            <div>
              <Label>Quantidade Produzida</Label>
              <Input
                type="number"
                value={quantidadeProduzida}
                onChange={(e) => setQuantidadeProduzida(e.target.value)}
                className="text-2xl font-bold text-center h-14 mt-2"
                autoFocus
                min={0.001}
                step={0.001}
              />
            </div>
            {ordemSelecionada && Number(quantidadeProduzida) > 0 && (
              <div className="p-3 bg-blue-50 rounded-lg">
                <p className="text-sm">Custo unitario calculado:</p>
                <p className="text-xl font-bold text-blue-700">
                  {formatCurrency((ordemSelecionada.custo_total || 0) / Number(quantidadeProduzida))}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogFinalizarProducao(false)}>Cancelar</Button>
            <Button onClick={confirmarFinalizacao}>Finalizar e Atualizar Estoque</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Finalizar Produção com Filial (última etapa quando NÃO usa quantidade inicial) */}
      <Dialog open={dialogFinalizarProducaoComFilial} onOpenChange={setDialogFinalizarProducaoComFilial}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Finalizar Producao - Rendimento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Esta é a última etapa. Informe o rendimento (quantidade produzida) e selecione a filial de destino para dar entrada no estoque.
            </p>
            
            <div>
              <Label>Rendimento (Quantidade Produzida)</Label>
              <Input
                type="number"
                value={quantidadeEtapa}
                onChange={(e) => setQuantidadeEtapa(e.target.value)}
                className="text-2xl font-bold text-center h-14 mt-2"
                autoFocus
                min={0.001}
                step={0.001}
              />
            </div>
            
            <div>
              <Label>Filial de Destino *</Label>
              <Select value={filialDestino} onValueChange={setFilialDestino}>
                <SelectTrigger className="mt-2">
                  <SelectValue placeholder="Selecione a filial..." />
                </SelectTrigger>
                <SelectContent>
                  {filiaisDisponiveis.map((filial) => (
                    <SelectItem key={filial.id} value={filial.id}>
                      {filial.codigo} - {filial.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {ordemSelecionada && Number(quantidadeEtapa) > 0 && (
              <div className="p-3 bg-blue-50 rounded-lg">
                <p className="text-sm">Custo unitario calculado:</p>
                <p className="text-xl font-bold text-blue-700">
                  {formatCurrency((ordemSelecionada.custo_total || 0) / Number(quantidadeEtapa))}
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogFinalizarProducaoComFilial(false); setEtapaFinalizando(null) }}>
              Cancelar
            </Button>
            <Button onClick={confirmarFinalizacaoComFilial}>
              Finalizar e Dar Entrada no Estoque
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Busca Produto */}
      <BuscaProdutoDialog
        open={dialogBuscaProduto}
        onClose={() => setDialogBuscaProduto(false)}
        empresaId={empresaId}
        onSelectProduto={selecionarProduto}
        mostrarQuantidade={false}
      />

      {/* Dialog Busca Insumo */}
      <BuscaProdutoDialog
        open={dialogBuscaInsumo}
        onClose={() => setDialogBuscaInsumo(false)}
        empresaId={empresaId}
        onSelectProduto={adicionarInsumo}
        mostrarQuantidade={true}
        manterAbertoAposSelecao={true}
      />

      {/* Dialog QR Code App Movel */}
      <Dialog open={dialogQrCode} onOpenChange={setDialogQrCode}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" /> Aplicativo Movel de Producao
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="bg-white p-4 rounded-lg border">
              <QRCode 
                value={typeof window !== "undefined" ? `${window.location.origin}/app-producao${empresaSlug ? `/${empresaSlug}/login` : ""}` : "/app-producao"}
                size={200}
              />
            </div>
            <p className="text-sm text-muted-foreground text-center">
              Escaneie o QR Code acima para acessar o aplicativo de producao no seu dispositivo movel
            </p>
            <div className="flex items-center gap-2 text-sm">
              <ExternalLink className="h-4 w-4" />
              <a 
                href={empresaSlug ? `/app-producao/${empresaSlug}/login` : "/app-producao"} 
                target="_blank" 
                className="text-blue-600 hover:underline"
              >
                {typeof window !== "undefined" ? `${window.location.origin}/app-producao${empresaSlug ? `/${empresaSlug}/login` : ""}` : "/app-producao"}
              </a>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogQrCode(false)}>Fechar</Button>
            <Button onClick={() => window.open(empresaSlug ? `/app-producao/${empresaSlug}/login` : "/app-producao", "_blank")}>
              <ExternalLink className="h-4 w-4 mr-2" /> Abrir App
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Gerar Romaneio */}
      <Dialog open={dialogRomaneio} onOpenChange={setDialogRomaneio}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5" /> Gerar Romaneio
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {ordemSelecionada && (
              <div className="p-3 bg-slate-50 rounded-lg">
                <p className="font-medium">Ordem #{ordemSelecionada.numero}{ordemSelecionada.sufixo || ""}</p>
                <p className="text-sm text-muted-foreground">{ordemSelecionada.descricao}</p>
                <p className="text-sm">Quantidade: {ordemSelecionada.quantidade_solicitada}</p>
              </div>
            )}
            <div>
              <Label>Fornecedor / Prestador de Servico *</Label>
              <select
                className="w-full mt-1 border rounded-md px-3 py-2"
                value={fornecedorRomaneio}
                onChange={(e) => setFornecedorRomaneio(e.target.value)}
              >
                <option value="">Selecione o fornecedor...</option>
                {fornecedores.map((f) => (
                  <option key={f.id} value={String(f.id)}>{f.razao_social}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Valor da Operacao (por unidade)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="0,00"
                value={valorOperacaoRomaneio}
                onChange={(e) => setValorOperacaoRomaneio(e.target.value)}
              />
              {valorOperacaoRomaneio && ordemSelecionada && (
                <p className="text-sm text-muted-foreground mt-1">
                  Total: {formatCurrency(parseFloat(valorOperacaoRomaneio) * (ordemSelecionada.quantidade_solicitada || 0))}
                </p>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Ao criar o romaneio, a ordem sera enviada para servico externo. Quando o fornecedor devolver, 
              baixe o romaneio para gerar automaticamente um contas a pagar.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogRomaneio(false)}>Cancelar</Button>
            <Button onClick={criarRomaneio} disabled={!fornecedorRomaneio}>
              <Truck className="h-4 w-4 mr-2" /> Criar Romaneio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Relatorio de Producao */}
      <Dialog open={dialogRelatorio} onOpenChange={setDialogRelatorio}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" /> Relatorio de Producao
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Data Inicio</Label>
                <Input
                  type="date"
                  value={filtroRelatorio.dataInicio}
                  onChange={(e) => setFiltroRelatorio({ ...filtroRelatorio, dataInicio: e.target.value })}
                />
              </div>
              <div>
                <Label>Data Fim</Label>
                <Input
                  type="date"
                  value={filtroRelatorio.dataFim}
                  onChange={(e) => setFiltroRelatorio({ ...filtroRelatorio, dataFim: e.target.value })}
                />
              </div>
              <div>
                <Label>Ordem (opcional)</Label>
                <Input
                  type="text"
                  placeholder="Numero da ordem"
                  value={filtroRelatorio.ordemId}
                  onChange={(e) => setFiltroRelatorio({ ...filtroRelatorio, ordemId: e.target.value })}
                />
              </div>
            </div>
            
            {/* Resumo do periodo */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Resumo do Periodo</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-4 gap-4 text-center">
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-2xl font-bold text-blue-600">{ordens.filter(o => o.status === "CONCLUIDA").length}</p>
                    <p className="text-xs text-muted-foreground">Concluidas</p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-2xl font-bold text-amber-600">{ordens.filter(o => o.status === "EM_ANDAMENTO").length}</p>
                    <p className="text-xs text-muted-foreground">Em Andamento</p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-2xl font-bold text-slate-600">{ordens.filter(o => o.status === "PENDENTE").length}</p>
                    <p className="text-xs text-muted-foreground">Pendentes</p>
                  </div>
                  <div className="p-2 bg-slate-50 rounded">
                    <p className="text-2xl font-bold text-green-600">{formatCurrency(ordens.reduce((acc, o) => acc + (o.custo_total || 0), 0))}</p>
                    <p className="text-xs text-muted-foreground">Custo Total</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Lista de ordens */}
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Ordem</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead className="text-center">Qtd</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Custo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ordens.slice(0, 20).map((ordem) => (
                    <TableRow key={ordem.id}>
                      <TableCell className="font-mono">#{ordem.numero}{ordem.sufixo || ""}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{ordem.descricao}</TableCell>
                      <TableCell className="text-center">{ordem.quantidade_produzida || 0}/{ordem.quantidade_solicitada}</TableCell>
                      <TableCell>
                        <Badge variant={ordem.status === "CONCLUIDA" ? "default" : ordem.status === "EM_ANDAMENTO" ? "secondary" : "outline"}>
                          {ordem.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(ordem.custo_total || 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogRelatorio(false)}>Fechar</Button>
            <Button onClick={() => window.print()}>
              <FileText className="h-4 w-4 mr-2" /> Imprimir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Editar Ordem */}
      <Dialog open={dialogEditarOrdem} onOpenChange={setDialogEditarOrdem}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" /> Editar Ordem #{ordemEditando?.numero}
            </DialogTitle>
          </DialogHeader>
          
          {ordemEditando && (
            <div className="space-y-4">
              {/* Informações do Produto */}
              <div className="p-3 bg-muted rounded-lg">
                <p className="font-bold">{ordemEditando.descricao}</p>
                <p className="text-sm text-muted-foreground">Status: {ordemEditando.status}</p>
              </div>

              {/* Quantidade */}
              <div className="space-y-2">
                <Label>Quantidade a Produzir</Label>
                <Input
                  type="number"
                  min="1"
                  value={editQuantidade}
                  onChange={(e) => setEditQuantidade(e.target.value)}
                  disabled={ordemEditando.status === "CONCLUIDA"}
                />
              </div>

              {/* Observação */}
              <div className="space-y-2">
                <Label>Observacao</Label>
                <Input
                  value={editObservacao}
                  onChange={(e) => setEditObservacao(e.target.value)}
                  placeholder="Observacoes da ordem..."
                />
              </div>

              {/* Insumos */}
              {editInsumos.length > 0 && (
                <div className="space-y-2">
                  <Label>Insumos (Materia Prima)</Label>
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Codigo</TableHead>
                          <TableHead>Produto</TableHead>
                          <TableHead>Unidade</TableHead>
                          <TableHead className="w-32">Quantidade</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {editInsumos.map((insumo, idx) => (
                          <TableRow key={insumo.id}>
                            <TableCell className="font-mono">{insumo.produtos?.codigo || insumo.produto_id}</TableCell>
                            <TableCell>{insumo.produtos?.descricao || insumo.descricao}</TableCell>
                            <TableCell>{insumo.produtos?.unidade || "UN"}</TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                step="0.001"
                                min="0"
                                value={insumo.quantidade}
                                onChange={(e) => {
                                  const novaQtd = Number(e.target.value)
                                  setEditInsumos(prev => prev.map((ins, i) => 
                                    i === idx ? { ...ins, quantidade: novaQtd } : ins
                                  ))
                                }}
                                disabled={ordemEditando.status === "CONCLUIDA"}
                                className="w-24"
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogEditarOrdem(false); setOrdemEditando(null) }}>
              Cancelar
            </Button>
            <Button onClick={salvarEdicaoOrdem} disabled={salvandoEdicao || ordemEditando?.status === "CONCLUIDA"}>
              {salvandoEdicao ? "Salvando..." : "Salvar Alteracoes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Confirmar Exclusao */}
      <Dialog open={dialogConfirmarExclusao} onOpenChange={setDialogConfirmarExclusao}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" /> Confirmar Exclusao
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {ordemExcluindo && (
              <div className="space-y-2">
                <p>Deseja realmente excluir a ordem de producao?</p>
                <div className="p-3 bg-red-50 rounded-lg border border-red-200">
                  <p className="font-bold">Ordem #{ordemExcluindo.numero}</p>
                  <p className="text-sm text-muted-foreground">{ordemExcluindo.descricao || ordemExcluindo.produto_descricao}</p>
                </div>
                <p className="text-sm text-red-600">Esta acao nao pode ser desfeita. Todos os dados da ordem serao removidos.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogConfirmarExclusao(false); setOrdemExcluindo(null) }}>Cancelar</Button>
            <Button variant="destructive" onClick={excluirOrdem}>
              <Trash2 className="h-4 w-4 mr-2" /> Excluir Ordem
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
