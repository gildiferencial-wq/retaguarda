"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { ArrowLeft, Plus, Search, Edit2, Trash2, FileText, Package, Layers, GripVertical, X, RefreshCw, CheckCircle } from "lucide-react"
import { BuscaProdutoDialog, type Produto } from "@/components/shared/busca-produto-dialog"

interface FichaTecnica {
  id: string
  produto_id: string
  produto?: { codigo: string; descricao: string }
  nome: string
  codigo?: string
  descricao: string
  rendimento_padrao: number
  unidade_rendimento: string
  tempo_producao_minutos: number
  custo_total_estimado: number
  custo_mao_obra: number
  ativo: boolean
  observacoes?: string
  created_at: string
}

interface Insumo {
  id?: string
  produto_id: string
  produto?: { codigo: string; descricao: string; preco_custo: number; unidade: string }
  quantidade: number
  unidade: string
  custo_unitario: number
  custo_total: number
  observacao: string
  ordem: number
  apontamento_final?: boolean // Se true, quantidade será informada na finalização da ordem
}

interface Etapa {
  id?: string
  etapa_id: string
  etapa?: { nome: string }
  nome?: string
  ordem: number
  tempo_estimado_minutos: number
  tipo_execucao?: string
  fornecedor_id: number | null
  fornecedor?: { razao_social: string }
  custo_mao_obra_interna: number
  custo_servico_externo: number
  percentual_externo: number
  observacao: string
}

interface EtapaCadastro {
  id: string
  nome: string
  descricao: string
  tempo_estimado_minutos: number
  custo_mao_obra: number
}

interface Fornecedor {
  id: number
  razao_social: string
}

export default function FichasTecnicasPage() {
  const router = useRouter()
  const supabase = createClient()
  const [empresaId, setEmpresaId] = useState("")
  const [filialId, setFilialId] = useState("")

  const [fichas, setFichas] = useState<FichaTecnica[]>([])
  const [loading, setLoading] = useState(false)
  const [busca, setBusca] = useState("")
  
  // Modal
  const [showModal, setShowModal] = useState(false)
  const [fichaSelecionada, setFichaSelecionada] = useState<FichaTecnica | null>(null)
  
  // Dados do formulário
  const [produtoId, setProdutoId] = useState("")
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(null)
  const [nome, setNome] = useState("")
  const [descricao, setDescricao] = useState("")
  const [rendimentoQtd, setRendimentoQtd] = useState(1)
  const [rendimentoUnidade, setRendimentoUnidade] = useState("UN")
  const [tempoProducao, setTempoProducao] = useState(0)
  const [ativo, setAtivo] = useState(true)
  const [usarQuantidadeInicial, setUsarQuantidadeInicial] = useState(true)
  
  // Insumos e Etapas
  const [insumos, setInsumos] = useState<Insumo[]>([])
  const [etapas, setEtapas] = useState<Etapa[]>([])
  const [abaAtiva, setAbaAtiva] = useState<"insumos" | "etapas">("insumos")
  
  // Listas para selects
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [etapasCadastro, setEtapasCadastro] = useState<EtapaCadastro[]>([])
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  
  // Dialog de busca
  const [dialogBuscaProduto, setDialogBuscaProduto] = useState(false)
  const [dialogBuscaInsumo, setDialogBuscaInsumo] = useState(false)
  const [dialogCustoAtualizado, setDialogCustoAtualizado] = useState(false)

  useEffect(() => {
    const init = async () => {
      const opStr = localStorage.getItem("operador")
      if (opStr) {
        const op = JSON.parse(opStr)
        setEmpresaId(op.empresa_id)
        setFilialId(op.filial_id || "")
      }
    }
    init()
  }, [])

  const carregarFichas = useCallback(async () => {
    if (!empresaId) return
    setLoading(true)
    try {
      let query = supabase
        .from("fichas_tecnicas")
        .select(`
          *,
          produto:produtos!fichas_tecnicas_produto_id_fkey(codigo, descricao)
        `)
        .eq("empresa_id", empresaId)
        .order("nome")

      if (busca) {
        query = query.or(`nome.ilike.%${busca}%`)
      }

      const { data, error } = await query
      if (error) throw error
      setFichas(data || [])
    } catch (err: any) {
      toast.error(err.message || "Erro ao carregar fichas")
    } finally {
      setLoading(false)
    }
  }, [empresaId, busca, supabase])

  const carregarDadosAuxiliares = useCallback(async () => {
    if (!empresaId) return
    try {
      // Carregar produtos
      const { data: produtosData } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_custo, unidade")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("codigo")
        .limit(500)
      setProdutos(produtosData || [])
      
      // Carregar etapas de produção
      const { data: etapasData } = await supabase
        .from("producao_etapas")
        .select("id, nome, descricao, tempo_estimado_minutos, custo_mao_obra")
        .eq("empresa_id", empresaId)
        .eq("ativa", true)
        .order("ordem")
      setEtapasCadastro(etapasData || [])
      
      // Carregar fornecedores (prestadores de serviço)
      const { data: fornecedoresData } = await supabase
        .from("fornecedores")
        .select("id, razao_social")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("razao_social")
      setFornecedores(fornecedoresData || [])
    } catch (err) {
      console.error("Erro ao carregar dados auxiliares:", err)
    }
  }, [empresaId, supabase])

  useEffect(() => {
    if (empresaId) {
      carregarFichas()
      carregarDadosAuxiliares()
    }
  }, [empresaId, carregarFichas, carregarDadosAuxiliares])

  const abrirModal = async (ficha?: FichaTecnica) => {
    await carregarDadosAuxiliares()
    
    if (ficha) {
      setFichaSelecionada(ficha)
      setProdutoId(ficha.produto_id)
      setProdutoSelecionado(ficha.produto ? { id: ficha.produto_id, codigo: ficha.produto.codigo, descricao: ficha.produto.descricao, preco_venda: 0 } : null)
      setNome(ficha.nome)
      setDescricao(ficha.descricao || "")
      setRendimentoQtd(ficha.rendimento_padrao || 1)
      setRendimentoUnidade(ficha.unidade_rendimento || "UN")
      setTempoProducao(ficha.tempo_producao_minutos || 0)
      setAtivo(ficha.ativo)
      setUsarQuantidadeInicial(ficha.observacoes?.includes("quantidade inicial") || true)
      
      // Carregar insumos
      const { data: insumosData } = await supabase
        .from("fichas_tecnicas_insumos")
        .select(`
          *,
          produto:produtos!fichas_tecnicas_insumos_produto_id_fkey(codigo, descricao, preco_custo, unidade)
        `)
        .eq("ficha_tecnica_id", ficha.id)
        .order("ordem")
      setInsumos(insumosData || [])
      
      // Carregar etapas
      const { data: etapasData } = await supabase
        .from("fichas_tecnicas_etapas")
        .select(`
          *,
          etapa:producao_etapas!fichas_tecnicas_etapas_etapa_id_fkey(nome),
          fornecedor:fornecedores!fichas_tecnicas_etapas_fornecedor_id_fkey(razao_social)
        `)
        .eq("ficha_tecnica_id", ficha.id)
        .order("ordem")
      
      // Mapear dados das etapas
      const etapasMapeadas = (etapasData || []).map(e => ({
        ...e,
        custo_mao_obra_interna: e.custo_mao_obra_interna || 0,
        custo_servico_externo: e.custo_servico_externo || 0,
        percentual_externo: e.percentual_externo || 0,
        tipo_execucao: e.tipo_execucao || "interno",
      }))
      setEtapas(etapasMapeadas)
    } else {
      setFichaSelecionada(null)
      setProdutoId("")
      setProdutoSelecionado(null)
      setNome("")
      setDescricao("")
      setRendimentoQtd(1)
      setRendimentoUnidade("UN")
      setTempoProducao(0)
      setAtivo(true)
      setUsarQuantidadeInicial(true)
      setInsumos([])
      setEtapas([])
    }
    setAbaAtiva("insumos")
    setShowModal(true)
  }

  // Selecionar produto final
  const selecionarProdutoFinal = (produto: Produto) => {
    setProdutoId(produto.id)
    setProdutoSelecionado(produto)
    if (!nome) {
      setNome(produto.descricao)
    }
    setDialogBuscaProduto(false)
  }

  // Adicionar insumo via dialog
  const adicionarInsumoViaDialog = (produto: Produto, quantidade: number) => {
    // Verificar se já existe
    if (insumos.find(i => i.produto_id === produto.id)) {
      toast.error("Insumo já adicionado")
      return
    }
    
    const novoInsumo: Insumo = {
      produto_id: produto.id,
      produto: {
        codigo: produto.codigo,
        descricao: produto.descricao,
        preco_custo: produto.preco_custo || 0,
        unidade: produto.unidade || "UN"
      },
      quantidade: quantidade,
      unidade: produto.unidade || "UN",
      custo_unitario: produto.preco_custo || 0,
      custo_total: quantidade * (produto.preco_custo || 0),
      observacao: "",
      ordem: insumos.length + 1,
    }
    
    setInsumos([...insumos, novoInsumo])
    toast.success(`Insumo "${produto.descricao}" adicionado`)
  }

  const removerInsumo = (index: number) => {
    setInsumos(insumos.filter((_, i) => i !== index))
  }

  // Função para atualizar custos dos insumos buscando preços atualizados do cadastro
  const atualizarCustosInsumos = async () => {
    if (insumos.length === 0) return
    
    // Buscar os IDs dos produtos dos insumos
    const produtoIds = insumos.map(i => i.produto_id).filter(Boolean)
    
    if (produtoIds.length === 0) return
    
    // Buscar preços atualizados dos produtos
    const { data: produtosAtualizados, error } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_custo, unidade")
      .in("id", produtoIds)
    
    if (error || !produtosAtualizados) {
      toast.error("Não foi possível buscar os preços atualizados")
      return
    }
    
    // Criar mapa de preços por produto_id
    const precosMap = new Map<string, { id: string; codigo: string; descricao: string; preco_custo: number | null; unidade: string | null }>(
      produtosAtualizados.map((p: any) => [p.id, p]),
    )
    
    // Atualizar insumos com novos preços mantendo quantidades
    const insumosAtualizados = insumos.map(insumo => {
      const produtoAtualizado = precosMap.get(insumo.produto_id)
      if (produtoAtualizado) {
        const novoCusto = produtoAtualizado.preco_custo || 0
        return {
          ...insumo,
          custo_unitario: novoCusto,
          custo_total: insumo.quantidade * novoCusto,
          produto: {
            codigo: produtoAtualizado.codigo,
            descricao: produtoAtualizado.descricao,
            preco_custo: novoCusto,
            unidade: produtoAtualizado.unidade || insumo.unidade
          }
        }
      }
      return insumo
    })
    
    setInsumos(insumosAtualizados)
    
    // Abrir dialog de confirmação
    setDialogCustoAtualizado(true)
  }

  const atualizarInsumo = (index: number, campo: keyof Insumo, valor: any) => {
    const novosInsumos = [...insumos]
    novosInsumos[index] = { ...novosInsumos[index], [campo]: valor }
    
    // Recalcular custo total
    if (campo === "quantidade" || campo === "custo_unitario") {
      novosInsumos[index].custo_total = novosInsumos[index].quantidade * novosInsumos[index].custo_unitario
    }
    
    setInsumos(novosInsumos)
  }

  // Adicionar etapa via botão
  const adicionarEtapa = (etapaCad: EtapaCadastro) => {
    // Verificar se já existe
    if (etapas.find(e => e.etapa_id === etapaCad.id)) {
      toast.error("Etapa já adicionada")
      return
    }
    
    const novaEtapa: Etapa = {
      etapa_id: etapaCad.id,
      etapa: { nome: etapaCad.nome },
      nome: etapaCad.nome,
      ordem: etapas.length + 1,
      tempo_estimado_minutos: etapaCad.tempo_estimado_minutos || 0,
      tipo_execucao: "interno",
      fornecedor_id: null,
      custo_mao_obra_interna: etapaCad.custo_mao_obra || 0,
      custo_servico_externo: 0,
      percentual_externo: 0,
      observacao: "",
    }
    
    setEtapas([...etapas, novaEtapa])
    toast.success(`Etapa "${etapaCad.nome}" adicionada`)
  }

  const removerEtapa = (index: number) => {
    setEtapas(etapas.filter((_, i) => i !== index))
  }

  const atualizarEtapa = (index: number, campo: keyof Etapa, valor: any) => {
    const novasEtapas = [...etapas]
    novasEtapas[index] = { ...novasEtapas[index], [campo]: valor }
    setEtapas(novasEtapas)
  }

  const calcularCustos = () => {
    // Ignorar insumos com apontamento_final pois o custo será calculado na ordem de produção
    const custoInsumos = insumos.reduce((acc, i) => {
      if (i.apontamento_final) return acc
      return acc + (i.quantidade * i.custo_unitario)
    }, 0)
    const custoMaoObra = etapas.reduce((acc, e) => {
      const custoInterno = e.custo_mao_obra_interna || 0
      const custoExterno = e.custo_servico_externo || 0
      return acc + custoInterno + custoExterno
    }, 0)
    const custoTotal = custoInsumos + custoMaoObra
    const custoUnitario = rendimentoQtd > 0 ? custoTotal / rendimentoQtd : 0
    return { custoInsumos, custoMaoObra, custoTotal, custoUnitario }
  }

  const salvarFicha = async () => {
    console.log("[v0] salvarFicha - empresaId:", empresaId, "produtoId:", produtoId, "nome:", nome)
    if (!empresaId || !produtoId || !nome) {
      toast.error("Preencha os campos obrigatórios")
      return
    }

    setLoading(true)
    try {
      const { custoInsumos, custoMaoObra, custoTotal } = calcularCustos()
      
      // Dados alinhados com o schema real do banco
      const fichaData = {
        empresa_id: empresaId,
        produto_id: produtoId,
        nome,
        descricao,
        rendimento_padrao: rendimentoQtd,
        unidade_rendimento: rendimentoUnidade,
        tempo_producao_minutos: tempoProducao,
        custo_mao_obra: custoMaoObra,
        custo_total_estimado: custoTotal,
        ativo,
        observacoes: usarQuantidadeInicial ? "Usa quantidade inicial" : "Perguntar quantidade ao finalizar",
      }
      console.log("[v0] fichaData:", fichaData)

      let fichaId = fichaSelecionada?.id

      if (fichaSelecionada) {
        console.log("[v0] Atualizando ficha:", fichaSelecionada.id)
        const { error } = await supabase
          .from("fichas_tecnicas")
          .update(fichaData)
          .eq("id", fichaSelecionada.id)
        if (error) {
          console.log("[v0] Erro ao atualizar ficha:", error)
          throw error
        }
      } else {
        console.log("[v0] Inserindo nova ficha")
        const { data, error } = await supabase
          .from("fichas_tecnicas")
          .insert(fichaData)
          .select("id")
          .single()
        if (error) {
          console.log("[v0] Erro ao inserir ficha:", error)
          throw error
        }
        fichaId = data.id
        console.log("[v0] Ficha criada com ID:", fichaId)
      }

      // Salvar insumos
      if (fichaId) {
        console.log("[v0] Salvando insumos para fichaId:", fichaId, "total:", insumos.length)
        await supabase.from("fichas_tecnicas_insumos").delete().eq("ficha_tecnica_id", fichaId)
        
        if (insumos.length > 0) {
          const insumosData = insumos.filter(i => i.produto_id).map((i, idx) => ({
            ficha_tecnica_id: fichaId,
            produto_id: i.produto_id,
            quantidade: i.apontamento_final ? 0 : i.quantidade,
            unidade: i.unidade,
            custo_unitario: i.custo_unitario,
            custo_total: i.apontamento_final ? 0 : (i.quantidade * i.custo_unitario),
            observacao: i.observacao || null,
            ordem: idx + 1,
            apontamento_final: i.apontamento_final || false,
          }))
          console.log("[v0] insumosData:", insumosData)
          
          const { error: errInsumos } = await supabase.from("fichas_tecnicas_insumos").insert(insumosData)
          if (errInsumos) {
            console.log("[v0] Erro ao salvar insumos:", errInsumos)
            throw errInsumos
          }
        }

        // Salvar etapas
        console.log("[v0] Salvando etapas para fichaId:", fichaId, "total:", etapas.length)
        await supabase.from("fichas_tecnicas_etapas").delete().eq("ficha_tecnica_id", fichaId)
        
        if (etapas.length > 0) {
          const etapasData = etapas.filter(e => e.etapa_id).map((e, idx) => ({
            ficha_tecnica_id: fichaId,
            etapa_id: e.etapa_id,
            nome: e.etapa?.nome || e.nome || "",
            ordem: idx + 1,
            tempo_estimado_minutos: e.tempo_estimado_minutos,
            tipo_execucao: e.tipo_execucao || "interno",
            fornecedor_id: e.fornecedor_id,
            custo_mao_obra_interna: e.custo_mao_obra_interna || 0,
            custo_servico_externo: e.custo_servico_externo || 0,
            percentual_externo: e.percentual_externo || 0,
            observacao: e.observacao || null,
          }))
          console.log("[v0] etapasData:", etapasData)
          
          const { error: errEtapas } = await supabase.from("fichas_tecnicas_etapas").insert(etapasData)
          if (errEtapas) {
            console.log("[v0] Erro ao salvar etapas:", errEtapas)
            throw errEtapas
          }
        }
      }

      toast.success("Ficha técnica salva com sucesso!")
      setShowModal(false)
      carregarFichas()
    } catch (err: any) {
      console.error("Erro ao salvar ficha:", err)
      toast.error(err.message || "Erro ao salvar ficha técnica")
    } finally {
      setLoading(false)
    }
  }

  const excluirFicha = async (ficha: FichaTecnica) => {
    if (!confirm(`Deseja excluir a ficha "${ficha.nome}"?`)) return
    
    try {
      const { error } = await supabase.from("fichas_tecnicas").delete().eq("id", ficha.id)
      if (error) throw error
      toast.success("Ficha técnica excluída!")
      carregarFichas()
    } catch (err: any) {
      toast.error(err.message || "Erro ao excluir ficha")
    }
  }

  const { custoInsumos, custoMaoObra, custoTotal, custoUnitario } = calcularCustos()

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-card px-6 py-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard?returnModule=10&returnSubmenu=1")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <FileText className="h-6 w-6" />
              Fichas Técnicas / Receitas
            </h1>
            <p className="text-sm text-muted-foreground">
              Cadastro de receitas e processos de produção
            </p>
          </div>
        </div>
      </div>

      <div className="p-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Fichas Técnicas</CardTitle>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <Button onClick={() => abrirModal()}>
                <Plus className="h-4 w-4 mr-2" />
                Nova Ficha Técnica
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-right">Rendimento</TableHead>
                  <TableHead className="text-right">Custo Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fichas.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      Nenhuma ficha técnica cadastrada
                    </TableCell>
                  </TableRow>
                ) : (
                  fichas.map((ficha) => (
                    <TableRow key={ficha.id}>
                      <TableCell className="font-mono">{ficha.produto?.codigo || "-"}</TableCell>
                      <TableCell className="font-medium">{ficha.nome}</TableCell>
                      <TableCell>{ficha.produto?.descricao || "-"}</TableCell>
                      <TableCell className="text-right">
                        {ficha.rendimento_padrao} {ficha.unidade_rendimento}
                      </TableCell>
                      <TableCell className="text-right">
                        R$ {ficha.custo_total_estimado?.toFixed(2) || "0,00"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={ficha.ativo ? "default" : "secondary"}>
                          {ficha.ativo ? "Ativa" : "Inativa"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => abrirModal(ficha)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => excluirFicha(ficha)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Modal de Cadastro/Edição */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="!max-w-[95vw] !w-[95vw] h-[90vh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-8 py-4 border-b flex-shrink-0">
            <DialogTitle className="text-xl">
              {fichaSelecionada ? "Editar Ficha Técnica" : "Nova Ficha Técnica"}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto overflow-x-hidden px-8 py-4 space-y-6">
            {/* Dados Principais */}
            <Card>
              <CardContent className="pt-4 space-y-4">
                {/* Linha 1: Produto e Nome */}
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Produto Final *</Label>
                    <div className="flex gap-2">
                      <Input
                        value={produtoSelecionado ? `${produtoSelecionado.codigo} - ${produtoSelecionado.descricao}` : ""}
                        placeholder="Clique para selecionar o produto..."
                        readOnly
                        onClick={() => setDialogBuscaProduto(true)}
                        className="cursor-pointer flex-1"
                      />
                      <Button variant="outline" onClick={() => setDialogBuscaProduto(true)}>
                        <Search className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Nome da Receita *</Label>
                    <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Bolo de Chocolate" />
                  </div>
                </div>

                {/* Linha 2: Descrição */}
                <div className="space-y-2">
                  <Label>Descrição / Modo de Preparo</Label>
                  <Textarea
                    value={descricao}
                    onChange={(e) => setDescricao(e.target.value)}
                    placeholder="Descreva o processo de produção..."
                    rows={2}
                  />
                </div>

                {/* Linha 3: Rendimento, Unidade, Tempo, Ativa e Usar Quantidade Inicial */}
                <div className="grid grid-cols-6 gap-6">
                  <div className="space-y-2">
                    <Label>Rendimento (Qtd)</Label>
                    <Input
                      type="number"
                      value={rendimentoQtd}
                      onChange={(e) => setRendimentoQtd(Number(e.target.value))}
                      min={0.01}
                      step={0.01}
                      className="w-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Unidade</Label>
                    <Select value={rendimentoUnidade} onValueChange={setRendimentoUnidade}>
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="UN">UN - Unidade</SelectItem>
                        <SelectItem value="KG">KG - Quilograma</SelectItem>
                        <SelectItem value="L">L - Litro</SelectItem>
                        <SelectItem value="M">M - Metro</SelectItem>
                        <SelectItem value="CX">CX - Caixa</SelectItem>
                        <SelectItem value="PC">PC - Peça</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Tempo Produção (min)</Label>
                    <Input
                      type="number"
                      value={tempoProducao}
                      onChange={(e) => setTempoProducao(Number(e.target.value))}
                      min={0}
                      className="w-full"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-6">
                    <Checkbox checked={ativo} onCheckedChange={(c) => setAtivo(!!c)} id="ativo" />
                    <Label htmlFor="ativo" className="text-base">Ficha Ativa</Label>
                  </div>

                  <div className="col-span-2 flex items-center gap-3 pt-6">
                    <Checkbox 
                      checked={usarQuantidadeInicial} 
                      onCheckedChange={(c) => setUsarQuantidadeInicial(!!c)} 
                      id="usar_qtd_inicial" 
                    />
                    <div>
                      <Label htmlFor="usar_qtd_inicial" className="text-base cursor-pointer">Usar quantidade inicial</Label>
                      <p className="text-xs text-muted-foreground">Se desmarcado, perguntará a quantidade ao finalizar a produção</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Abas: Insumos / Etapas */}
            <div className="border-b flex gap-4">
              <button
                className={`pb-2 px-4 font-medium ${abaAtiva === "insumos" ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}
                onClick={() => setAbaAtiva("insumos")}
              >
                <Package className="h-4 w-4 inline mr-2" />
                Insumos ({insumos.length})
              </button>
              <button
                className={`pb-2 px-4 font-medium ${abaAtiva === "etapas" ? "border-b-2 border-primary text-primary" : "text-muted-foreground"}`}
                onClick={() => setAbaAtiva("etapas")}
              >
                <Layers className="h-4 w-4 inline mr-2" />
                Etapas ({etapas.length})
              </button>
            </div>

            {/* Insumos */}
            {abaAtiva === "insumos" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-medium">Insumos / Matéria-Prima</h3>
                  <div className="flex gap-2">
                    {insumos.length > 0 && (
                      <Button variant="outline" size="sm" onClick={atualizarCustosInsumos}>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Atualizar Custos
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={() => setDialogBuscaInsumo(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Adicionar Insumo
                    </Button>
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">#</TableHead>
                      <TableHead>Produto (Insumo)</TableHead>
                      <TableHead className="w-24">Qtd</TableHead>
                      <TableHead className="w-20">Un</TableHead>
                      <TableHead className="w-28">Custo Unit.</TableHead>
                      <TableHead className="w-28">Total</TableHead>
                      <TableHead className="w-16 text-center" title="Apontamento no final da produção">Final</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {insumos.length === 0 ? (
                      <TableRow>
<TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                          Nenhum insumo adicionado. Clique em &quot;Adicionar Insumo&quot; para buscar produtos.
                        </TableCell>
                      </TableRow>
                    ) : (
                      insumos.map((insumo, idx) => (
                        <TableRow key={idx}>
                          <TableCell>
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                          </TableCell>
                          <TableCell className="font-medium">
                            {insumo.produto?.codigo} - {insumo.produto?.descricao}
                          </TableCell>
                          <TableCell>
                            {insumo.apontamento_final ? (
                              <Input
                                value=""
                                placeholder="Informar na OP"
                                disabled
                                className="bg-gray-100 text-center text-xs"
                              />
                            ) : (
                              <Input
                                type="number"
                                value={insumo.quantidade}
                                onChange={(e) => atualizarInsumo(idx, "quantidade", Number(e.target.value))}
                                min={0.001}
                                step={0.001}
                              />
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              value={insumo.unidade}
                              onChange={(e) => atualizarInsumo(idx, "unidade", e.target.value)}
                              className="w-16"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={insumo.custo_unitario}
                              onChange={(e) => atualizarInsumo(idx, "custo_unitario", Number(e.target.value))}
                              min={0}
                              step={0.01}
                            />
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {insumo.apontamento_final 
                              ? <span className="text-muted-foreground">-</span>
                              : `R$ ${(insumo.quantidade * insumo.custo_unitario).toFixed(2)}`
                            }
                          </TableCell>
                          <TableCell className="text-center">
                            <Checkbox
                              checked={insumo.apontamento_final || false}
                              onCheckedChange={(checked) => {
                                atualizarInsumo(idx, "apontamento_final", !!checked)
                                // Se marcar como final, limpa a quantidade
                                if (checked) {
                                  atualizarInsumo(idx, "quantidade", 0)
                                }
                              }}
                              title="Informar quantidade na finalização da ordem de produção"
                            />
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => removerInsumo(idx)}>
                              <X className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Etapas */}
            {abaAtiva === "etapas" && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-medium">Etapas de Produção</h3>
                </div>

                {/* Botões de Etapas Disponíveis */}
                <div className="flex flex-wrap gap-2 p-4 bg-slate-50 rounded-lg">
                  <span className="text-sm text-muted-foreground mr-2 self-center">Adicionar etapa:</span>
                  {etapasCadastro.length === 0 ? (
                    <span className="text-sm text-muted-foreground">Nenhuma etapa cadastrada. Cadastre etapas em Produção &gt; Etapas.</span>
                  ) : (
                    etapasCadastro.map((etapa) => (
                      <Button
                        key={etapa.id}
                        variant="outline"
                        size="sm"
                        onClick={() => adicionarEtapa(etapa)}
                        disabled={etapas.some(e => e.etapa_id === etapa.id)}
                      >
                        <Plus className="h-3 w-3 mr-1" /> {etapa.nome}
                      </Button>
                    ))
                  )}
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">#</TableHead>
                      <TableHead>Etapa</TableHead>
                      <TableHead className="w-20">Tempo</TableHead>
                      <TableHead className="w-24">Externo?</TableHead>
                      <TableHead>Prestador</TableHead>
                      <TableHead className="w-20">% Ext.</TableHead>
                      <TableHead className="w-28">Custo M.O.</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {etapas.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                          Nenhuma etapa adicionada. Clique nos botões acima para adicionar etapas.
                        </TableCell>
                      </TableRow>
                    ) : (
                      etapas.map((etapa, idx) => (
                        <TableRow key={idx}>
                          <TableCell>
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                          </TableCell>
                          <TableCell className="font-medium">
                            {etapa.etapa?.nome || etapa.nome}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={etapa.tempo_estimado_minutos}
                              onChange={(e) => atualizarEtapa(idx, "tempo_estimado_minutos", Number(e.target.value))}
                              min={0}
                              placeholder="min"
                            />
                          </TableCell>
                          <TableCell>
                            <Checkbox
                              checked={etapa.tipo_execucao === "externo"}
                              onCheckedChange={(c) => atualizarEtapa(idx, "tipo_execucao", c ? "externo" : "interno")}
                            />
                          </TableCell>
                          <TableCell>
                            <Select
                              value={etapa.fornecedor_id?.toString() || ""}
                              onValueChange={(v) => atualizarEtapa(idx, "fornecedor_id", v ? Number(v) : null)}
                              disabled={etapa.tipo_execucao !== "externo"}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Selecione..." />
                              </SelectTrigger>
                              <SelectContent>
                                {fornecedores.map((f) => (
                                  <SelectItem key={f.id} value={f.id.toString()}>
                                    {f.razao_social}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={etapa.percentual_externo}
                              onChange={(e) => atualizarEtapa(idx, "percentual_externo", Number(e.target.value))}
                              min={0}
                              max={100}
                              disabled={etapa.tipo_execucao !== "externo"}
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              value={etapa.tipo_execucao === "externo" ? etapa.custo_servico_externo : etapa.custo_mao_obra_interna}
                              onChange={(e) => {
                                const campo = etapa.tipo_execucao === "externo" ? "custo_servico_externo" : "custo_mao_obra_interna"
                                atualizarEtapa(idx, campo, Number(e.target.value))
                              }}
                              min={0}
                              step={0.01}
                            />
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => removerEtapa(idx)}>
                              <X className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* Resumo de Custos - Fixo na parte inferior */}
            <Card className="bg-blue-50 border-blue-200 mt-auto">
              <CardContent className="py-6">
                <div className="flex items-center justify-between gap-8">
                  <div className="flex-1 text-center">
                    <p className="text-sm text-muted-foreground uppercase tracking-wide mb-1">Custo Insumos</p>
                    <p className="text-2xl font-bold">R$ {custoInsumos.toFixed(2)}</p>
                  </div>
                  <div className="flex-1 text-center">
                    <p className="text-sm text-muted-foreground uppercase tracking-wide mb-1">Custo Mão de Obra</p>
                    <p className="text-2xl font-bold">R$ {custoMaoObra.toFixed(2)}</p>
                  </div>
                  <div className="flex-1 text-center">
                    <p className="text-sm text-muted-foreground uppercase tracking-wide mb-1">Custo Total</p>
                    <p className="text-2xl font-bold">R$ {custoTotal.toFixed(2)}</p>
                  </div>
                  <div className="flex-1 text-center border-l border-blue-200 pl-8">
                    <p className="text-sm text-muted-foreground uppercase tracking-wide mb-1">Rendimento</p>
                    <p className="text-2xl font-bold">{rendimentoQtd} {rendimentoUnidade}</p>
                  </div>
                  <div className="flex-1 bg-blue-100 rounded-lg py-4 px-6 text-center">
                    <p className="text-sm text-blue-700 uppercase tracking-wide font-semibold mb-1">Custo Unitário</p>
                    <p className="text-3xl font-bold text-blue-700">R$ {custoUnitario.toFixed(2)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <DialogFooter className="px-6 py-4 border-t flex-shrink-0 bg-muted/30">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancelar
            </Button>
            <Button onClick={salvarFicha} disabled={loading}>
              {loading ? "Salvando..." : "Salvar Ficha Técnica"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Busca Produto Final */}
      <BuscaProdutoDialog
        open={dialogBuscaProduto}
        onClose={() => setDialogBuscaProduto(false)}
        empresaId={empresaId}
        onSelectProduto={selecionarProdutoFinal}
        mostrarQuantidade={false}
        titulo="Selecionar Produto Final"
        usarPrecoCusto={true}
      />

{/* Dialog Busca Insumo */}
  <BuscaProdutoDialog
  open={dialogBuscaInsumo}
  onClose={() => setDialogBuscaInsumo(false)}
  empresaId={empresaId}
  onSelectProduto={adicionarInsumoViaDialog}
  mostrarQuantidade={true}
  titulo="Adicionar Insumo"
  usarPrecoCusto={true}
  manterAbertoAposSelecao={true}
  />

  {/* Dialog Custo Atualizado com Sucesso */}
  <Dialog open={dialogCustoAtualizado} onOpenChange={setDialogCustoAtualizado}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-green-600">
          <CheckCircle className="h-6 w-6" />
          Sucesso
        </DialogTitle>
      </DialogHeader>
      <div className="flex flex-col items-center justify-center py-6">
        <CheckCircle className="h-16 w-16 text-green-500 mb-4" />
        <p className="text-lg font-medium text-center">Custo Atualizado com sucesso!!!</p>
        <p className="text-sm text-muted-foreground mt-2">Todos os insumos foram atualizados com os preços do cadastro.</p>
      </div>
      <DialogFooter>
        <Button onClick={() => setDialogCustoAtualizado(false)} className="w-full">
          OK
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  </div>
  )
}
