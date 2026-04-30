"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { ArrowLeft, Search, Clock, CheckCircle2, AlertTriangle, DollarSign, Factory, Truck, Filter, RefreshCw } from "lucide-react"

interface EtapaExterna {
  id: string
  ordem_id: string
  ordem_numero: number
  ordem_descricao: string
  etapa_nome: string
  fornecedor_id: number
  fornecedor_nome: string
  custo_mao_obra: number
  status: string
  data_envio: string | null
  data_retorno: string | null
  quantidade_entrada: number
  quantidade_saida: number
}

const formatCurrency = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("pt-BR") : "-"

export default function PrestadoresExternosPage() {
  const router = useRouter()
  const supabase = createClient()
  const [empresaId, setEmpresaId] = useState("")
  const [filialId, setFilialId] = useState("")

  const [loading, setLoading] = useState(false)
  const [etapasExternas, setEtapasExternas] = useState<EtapaExterna[]>([])
  const [etapaSelecionada, setEtapaSelecionada] = useState<EtapaExterna | null>(null)
  const [statusFiltro, setStatusFiltro] = useState("TODAS")
  const [fornecedorFiltro, setFornecedorFiltro] = useState("")
  const [busca, setBusca] = useState("")
  const [fornecedores, setFornecedores] = useState<{id: number, razao_social: string}[]>([])
  const [resumo, setResumo] = useState({ pendentes: 0, emAndamento: 0, concluidas: 0, valorTotal: 0 })

  useEffect(() => {
    const opStr = localStorage.getItem("operador")
    if (opStr) {
      const op = JSON.parse(opStr)
      setEmpresaId(op.empresa_id)
      setFilialId(op.filial_id || "")
    }
  }, [])

  const carregarFornecedores = useCallback(async () => {
    if (!empresaId) return
    const { data } = await supabase
      .from("fornecedores")
      .select("id, razao_social")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("razao_social")
    setFornecedores(data || [])
  }, [empresaId, supabase])

  const carregarEtapasExternas = useCallback(async () => {
    if (!empresaId) return
    setLoading(true)
    try {
      // Buscar etapas que tem fornecedor vinculado (prestador externo)
      const { data: ordensEtapas, error } = await supabase
        .from("ordens_producao_etapas")
        .select(`
          id, ordem_id, etapa_nome, status, inicio, fim,
          fornecedor_id, custo_mao_obra, quantidade_entrada, quantidade_saida,
          data_envio_externo, data_retorno_externo
        `)
        .not("fornecedor_id", "is", null)
        .order("created_at", { ascending: false })
      
      if (error) throw error

      // Buscar dados das ordens
      const ordemIds = [...new Set((ordensEtapas || []).map((e: any) => e.ordem_id))]
      const { data: ordens } = await supabase
        .from("ordens_producao")
        .select("id, numero, descricao, empresa_id")
        .in("id", ordemIds)
      
      // Filtrar por empresa e formatar
      const ordensMap = new Map<string, { id: string; numero: number; descricao: string; empresa_id: string }>(
        (ordens || []).map((o: any) => [o.id, o]),
      )
      const fornecedoresMap = new Map(fornecedores.map(f => [f.id, f.razao_social]))
      
      const etapasFormatadas: EtapaExterna[] = (ordensEtapas || [])
        .filter(e => {
          const ordem = ordensMap.get(e.ordem_id)
          return ordem?.empresa_id === empresaId
        })
        .map(e => {
          const ordem = ordensMap.get(e.ordem_id)
          return {
            id: e.id,
            ordem_id: e.ordem_id,
            ordem_numero: ordem?.numero || 0,
            ordem_descricao: ordem?.descricao || "",
            etapa_nome: e.etapa_nome || "",
            fornecedor_id: e.fornecedor_id,
            fornecedor_nome: fornecedoresMap.get(e.fornecedor_id) || `Fornecedor ${e.fornecedor_id}`,
            custo_mao_obra: e.custo_mao_obra || 0,
            status: e.status || "PENDENTE",
            data_envio: e.data_envio_externo || e.inicio,
            data_retorno: e.data_retorno_externo || e.fim,
            quantidade_entrada: e.quantidade_entrada || 0,
            quantidade_saida: e.quantidade_saida || 0,
          }
        })
      
      setEtapasExternas(etapasFormatadas)
      
      // Calcular resumo
      const pendentes = etapasFormatadas.filter(e => e.status === "PENDENTE").length
      const emAndamento = etapasFormatadas.filter(e => e.status === "EM_ANDAMENTO").length
      const concluidas = etapasFormatadas.filter(e => e.status === "CONCLUIDA").length
      const valorTotal = etapasFormatadas.reduce((acc, e) => acc + (e.custo_mao_obra || 0), 0)
      
      setResumo({ pendentes, emAndamento, concluidas, valorTotal })
    } catch (err: any) {
      toast.error(err.message || "Erro ao carregar etapas")
    } finally {
      setLoading(false)
    }
  }, [empresaId, fornecedores, supabase])

  useEffect(() => {
    carregarFornecedores()
  }, [carregarFornecedores])

  useEffect(() => {
    if (fornecedores.length > 0 || empresaId) {
      carregarEtapasExternas()
    }
  }, [carregarEtapasExternas, fornecedores, empresaId])

  const registrarRecebimento = async () => {
    if (!etapaSelecionada) return
    const qtdRecebida = prompt("Quantidade recebida:", String(etapaSelecionada.quantidade_entrada))
    if (!qtdRecebida) return
    
    try {
      await supabase
        .from("ordens_producao_etapas")
        .update({
          status: "CONCLUIDA",
          fim: new Date().toISOString(),
          data_retorno_externo: new Date().toISOString(),
          quantidade_saida: Number(qtdRecebida),
        })
        .eq("id", etapaSelecionada.id)
      
      toast.success("Recebimento registrado!")
      carregarEtapasExternas()
      setEtapaSelecionada(null)
    } catch (err: any) {
      toast.error(err.message || "Erro ao registrar recebimento")
    }
  }

  const gerarContaPagar = async () => {
    if (!etapaSelecionada || !etapaSelecionada.fornecedor_id || etapaSelecionada.custo_mao_obra <= 0) {
      toast.error("Fornecedor ou custo nao definido")
      return
    }
    
    try {
      const { data: ordem } = await supabase
        .from("ordens_producao")
        .select("filial_id")
        .eq("id", etapaSelecionada.ordem_id)
        .single()
      
      if (!ordem?.filial_id) {
        toast.error("Filial nao encontrada")
        return
      }
      
      const { error } = await supabase.from("contas_pagar").insert({
        filial_id: ordem.filial_id,
        documento: `OP-${etapaSelecionada.ordem_numero} - ${etapaSelecionada.etapa_nome}`,
        fornecedor_id: etapaSelecionada.fornecedor_id,
        fornecedor_nome: etapaSelecionada.fornecedor_nome,
        data_emissao: new Date().toISOString().split("T")[0],
        data_vencimento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        valor_documento: etapaSelecionada.custo_mao_obra,
        situacao: "ABERTO",
        ativo: true,
        observacao: `Servico externo - Ordem #${etapaSelecionada.ordem_numero} - Etapa: ${etapaSelecionada.etapa_nome}`,
      })
      
      if (error) throw error
      
      toast.success(`Conta a pagar gerada: ${formatCurrency(etapaSelecionada.custo_mao_obra)}`)
    } catch (err: any) {
      toast.error(err.message || "Erro ao gerar conta a pagar")
    }
  }

  const etapasFiltradas = etapasExternas.filter(e => {
    if (statusFiltro !== "TODAS" && e.status !== statusFiltro) return false
    if (fornecedorFiltro && e.fornecedor_id !== Number(fornecedorFiltro)) return false
    if (busca) {
      const termo = busca.toLowerCase()
      return (
        e.ordem_descricao.toLowerCase().includes(termo) ||
        e.etapa_nome.toLowerCase().includes(termo) ||
        e.fornecedor_nome.toLowerCase().includes(termo) ||
        String(e.ordem_numero).includes(termo)
      )
    }
    return true
  })

  const statusBadge = (status: string) => {
    switch (status) {
      case "PENDENTE": return <Badge variant="secondary" className="bg-amber-100 text-amber-800">Pendente</Badge>
      case "EM_ANDAMENTO": return <Badge className="bg-blue-600">Em Andamento</Badge>
      case "CONCLUIDA": return <Badge variant="outline" className="bg-green-100 text-green-800">Concluida</Badge>
      default: return <Badge variant="secondary">{status}</Badge>
    }
  }

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <div className="border-b bg-card px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push("/dashboard?returnModule=10&returnSubmenu=3")}>
            <ArrowLeft className="h-4 w-4 mr-1" />
            Voltar
          </Button>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Truck className="h-5 w-5" />
              Prestadores Externos
            </h1>
            <p className="text-xs text-muted-foreground">Gestao de etapas com terceiros</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={carregarEtapasExternas}>
          <RefreshCw className="h-4 w-4 mr-1" />
          Atualizar
        </Button>
      </div>

      {/* Filtros */}
      <Card className="mx-4 mt-3 flex-shrink-0">
        <CardContent className="py-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Filter className="h-4 w-4" />
              Filtros:
            </div>
            <Select value={statusFiltro} onValueChange={setStatusFiltro}>
              <SelectTrigger className="w-40 h-8 text-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Todos Status</SelectItem>
                <SelectItem value="PENDENTE">Pendentes</SelectItem>
                <SelectItem value="EM_ANDAMENTO">Em Andamento</SelectItem>
                <SelectItem value="CONCLUIDA">Concluidas</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={fornecedorFiltro} onValueChange={setFornecedorFiltro}>
              <SelectTrigger className="w-56 h-8 text-sm">
                <SelectValue placeholder="Fornecedor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Todos Fornecedores</SelectItem>
                {fornecedores.map((f) => (
                  <SelectItem key={f.id} value={String(f.id)}>{f.razao_social}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="relative flex-1">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>

            <Button variant="outline" size="sm" onClick={() => { setStatusFiltro("TODAS"); setFornecedorFiltro(""); setBusca("") }}>
              Limpar
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Conteudo Principal */}
      <div className="flex-1 flex gap-3 p-4 min-h-0">
        {/* Lista de Etapas */}
        <Card className="flex-1 flex flex-col min-h-0">
          <CardContent className="p-0 flex-1 flex flex-col min-h-0">
            <div className="overflow-auto flex-1">
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead className="w-20">Ordem</TableHead>
                    <TableHead>Etapa</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead className="text-right w-24">Custo</TableHead>
                    <TableHead className="text-center w-24">Envio</TableHead>
                    <TableHead className="text-center w-24">Retorno</TableHead>
                    <TableHead className="text-center w-28">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">Carregando...</TableCell>
                    </TableRow>
                  ) : etapasFiltradas.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                        Nenhuma etapa externa encontrada
                      </TableCell>
                    </TableRow>
                  ) : (
                    etapasFiltradas.map((etapa) => (
                      <TableRow 
                        key={etapa.id} 
                        className={`cursor-pointer ${etapaSelecionada?.id === etapa.id ? "bg-primary/10" : "hover:bg-muted/50"}`}
                        onClick={() => setEtapaSelecionada(etapa)}
                      >
                        <TableCell className="font-mono font-bold">#{etapa.ordem_numero}</TableCell>
                        <TableCell className="font-medium text-sm">{etapa.etapa_nome}</TableCell>
                        <TableCell className="text-sm">{etapa.fornecedor_nome}</TableCell>
                        <TableCell className="text-right font-mono text-sm">{formatCurrency(etapa.custo_mao_obra)}</TableCell>
                        <TableCell className="text-center text-xs">{formatDate(etapa.data_envio)}</TableCell>
                        <TableCell className="text-center text-xs">{formatDate(etapa.data_retorno)}</TableCell>
                        <TableCell className="text-center">{statusBadge(etapa.status)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Painel Lateral */}
        <div className="w-72 flex flex-col gap-3 flex-shrink-0">
          {/* Cards Resumo */}
          <div className="grid grid-cols-2 gap-2">
            <Card className="p-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-full bg-amber-100">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                </div>
                <div>
                  <p className="text-lg font-bold">{resumo.pendentes}</p>
                  <p className="text-xs text-muted-foreground">Pendentes</p>
                </div>
              </div>
            </Card>
            <Card className="p-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-full bg-blue-100">
                  <Factory className="h-3.5 w-3.5 text-blue-600" />
                </div>
                <div>
                  <p className="text-lg font-bold">{resumo.emAndamento}</p>
                  <p className="text-xs text-muted-foreground">Andamento</p>
                </div>
              </div>
            </Card>
            <Card className="p-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-full bg-green-100">
                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                </div>
                <div>
                  <p className="text-lg font-bold">{resumo.concluidas}</p>
                  <p className="text-xs text-muted-foreground">Concluidas</p>
                </div>
              </div>
            </Card>
            <Card className="p-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-full bg-purple-100">
                  <DollarSign className="h-3.5 w-3.5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-bold">{formatCurrency(resumo.valorTotal)}</p>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Detalhes da Etapa Selecionada */}
          <Card className="flex-1 flex flex-col">
            <CardContent className="p-3 flex-1 flex flex-col">
              <h3 className="font-semibold text-sm mb-2">Detalhes</h3>
              {etapaSelecionada ? (
                <div className="space-y-2 text-sm flex-1">
                  <div>
                    <span className="text-muted-foreground">Ordem:</span>
                    <span className="ml-2 font-mono font-bold">#{etapaSelecionada.ordem_numero}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Descricao:</span>
                    <p className="text-xs mt-0.5">{etapaSelecionada.ordem_descricao || "-"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Etapa:</span>
                    <span className="ml-2">{etapaSelecionada.etapa_nome}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Fornecedor:</span>
                    <p className="text-xs mt-0.5">{etapaSelecionada.fornecedor_nome}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Custo:</span>
                    <span className="ml-2 font-mono">{formatCurrency(etapaSelecionada.custo_mao_obra)}</span>
                  </div>
                  <div className="flex gap-4">
                    <div>
                      <span className="text-muted-foreground">Qtd Enviada:</span>
                      <span className="ml-2">{etapaSelecionada.quantidade_entrada}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Qtd Recebida:</span>
                      <span className="ml-2">{etapaSelecionada.quantidade_saida}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Situacao:</span>
                    <span className="ml-2">{statusBadge(etapaSelecionada.status)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Selecione uma etapa para ver detalhes
                </p>
              )}
              
              {/* Botoes de Acao */}
              <div className="grid grid-cols-2 gap-2 mt-auto pt-3">
                <Button 
                  size="sm" 
                  className="bg-blue-600 hover:bg-blue-700"
                  disabled={!etapaSelecionada || etapaSelecionada.status === "CONCLUIDA"}
                  onClick={registrarRecebimento}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                  Receber
                </Button>
                <Button 
                  size="sm" 
                  variant="outline"
                  disabled={!etapaSelecionada || etapaSelecionada.custo_mao_obra <= 0}
                  onClick={gerarContaPagar}
                >
                  <DollarSign className="h-3.5 w-3.5 mr-1" />
                  Gerar Pagar
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t px-4 py-2 flex items-center justify-between text-sm flex-shrink-0 bg-card">
        <span className="text-muted-foreground">Etapas em tela: {etapasFiltradas.length}</span>
        <span className="text-muted-foreground">
          Total dos servicos: <span className="font-bold text-foreground">{formatCurrency(resumo.valorTotal)}</span>
        </span>
      </div>
    </div>
  )
}
