"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { 
  ArrowLeft, FileText, Plus, Search, RefreshCw, Package, User, 
  Truck, CheckCircle2, Clock, DollarSign, Calendar, Filter
} from "lucide-react"
import Link from "next/link"

const formatCurrency = (v: number) =>
  v?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"

const formatDate = (d: string) => {
  if (!d) return "-"
  return new Date(d).toLocaleDateString("pt-BR")
}

interface Fornecedor {
  id: number
  nome_fantasia: string
  razao_social: string
}

interface Ordem {
  id: string
  numero: number
  descricao: string
  quantidade_solicitada: number
  sufixo?: string
}

interface RomaneioProducao {
  id: string
  ordem_id: string
  ordem_numero?: number
  ordem_sufixo?: string
  ordem_descricao?: string
  etapa_nome: string
  fornecedor_id: number
  fornecedor_nome?: string
  quantidade: number
  quantidade_recebida?: number
  valor_unitario: number
  valor_total: number
  status: string
  data_envio?: string
  data_previsao_retorno?: string
  data_recebimento?: string
  created_at: string
}

export default function RomaneiosProducaoPage() {
  const supabase = createClient()
  const [empresaId, setEmpresaId] = useState("")
  const [filialId, setFilialId] = useState("")
  const [romaneios, setRomaneios] = useState<RomaneioProducao[]>([])
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [ordensDisponiveis, setOrdensDisponiveis] = useState<Ordem[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [filtroStatus, setFiltroStatus] = useState("todos")
  
  // Dialog novo romaneio
  const [dialogNovo, setDialogNovo] = useState(false)
  const [ordemSelecionada, setOrdemSelecionada] = useState("")
  const [fornecedorSelecionado, setFornecedorSelecionado] = useState("")
  const [nomeEtapa, setNomeEtapa] = useState("")
  const [quantidade, setQuantidade] = useState("")
  const [valorUnitario, setValorUnitario] = useState("")
  
  // Dialog recebimento
  const [dialogRecebimento, setDialogRecebimento] = useState(false)
  const [romaneioRecebimento, setRomaneioRecebimento] = useState<RomaneioProducao | null>(null)
  const [quantidadeRecebida, setQuantidadeRecebida] = useState("")

  useEffect(() => {
    const opStr = localStorage.getItem("operador")
    if (opStr) {
      try {
        const op = JSON.parse(opStr)
        setEmpresaId(op.empresa_id || "")
        setFilialId(op.filial_id || "")
        if (op.empresa_id) {
          carregarDados(op.empresa_id, op.filial_id)
        }
      } catch (e) {
        console.error("Erro ao parsear operador:", e)
      }
    }
  }, [])

  const carregarDados = async (empId: string, filId?: string) => {
    setLoading(true)
    
    // Carregar fornecedores
    const { data: fornData, error: fornErr } = await supabase
      .from("fornecedores")
      .select("id, nome_fantasia, razao_social")
      .eq("empresa_id", empId)
      .eq("ativo", true)
      .order("razao_social")
    
    setFornecedores(fornData || [])
    
    // Carregar ordens em andamento
    const { data: ordensData } = await supabase
      .from("ordens_producao")
      .select("id, numero, descricao, quantidade_solicitada, sufixo")
      .eq("empresa_id", empId)
      .in("status", ["PENDENTE", "EM_ANDAMENTO"])
      .order("numero", { ascending: false })
    
    setOrdensDisponiveis(ordensData || [])
    
    // Carregar romaneios da tabela romaneios_producao
    let query = supabase
      .from("romaneios_producao")
      .select(`
        *,
        ordens_producao (numero, descricao, sufixo),
        fornecedores (id, razao_social, nome_fantasia)
      `)
      .eq("empresa_id", empId)
      .order("created_at", { ascending: false })
    
    const { data: romData, error } = await query
    
    if (error) {
      console.error("Erro ao carregar romaneios:", error)
    }
    
    // Transformar dados
    const romaneiosData: RomaneioProducao[] = (romData || []).map((r: any) => ({
      id: r.id,
      ordem_id: r.ordem_id,
      ordem_numero: r.ordens_producao?.numero,
      ordem_sufixo: r.ordens_producao?.sufixo,
      ordem_descricao: r.ordens_producao?.descricao,
      etapa_nome: r.etapa_nome || "Servico Externo",
      fornecedor_id: r.fornecedor_id,
      fornecedor_nome: r.fornecedores?.nome_fantasia || r.fornecedores?.razao_social,
      quantidade: r.quantidade || 0,
      quantidade_recebida: r.quantidade_recebida,
      valor_unitario: r.valor_unitario || 0,
      valor_total: r.valor_total || 0,
      status: r.status,
      data_envio: r.data_envio,
      data_previsao_retorno: r.data_previsao_retorno,
      data_recebimento: r.data_recebimento,
      created_at: r.created_at,
    }))
    
    setRomaneios(romaneiosData)
    setLoading(false)
  }

  const criarRomaneio = async () => {
    if (!ordemSelecionada || !fornecedorSelecionado || !quantidade) {
      toast.error("Preencha os campos obrigatorios")
      return
    }
    
    const fornecedor = fornecedores.find(f => f.id.toString() === fornecedorSelecionado)
    const qtd = parseInt(quantidade)
    const valorUnit = parseFloat(valorUnitario) || 0
    
    const { error } = await supabase
      .from("romaneios_producao")
      .insert({
        empresa_id: empresaId,
        filial_id: filialId || null,
        ordem_id: ordemSelecionada,
        fornecedor_id: parseInt(fornecedorSelecionado),
        etapa_nome: nomeEtapa || `Servico Externo - ${fornecedor?.nome_fantasia || fornecedor?.razao_social}`,
        quantidade: qtd,
        valor_unitario: valorUnit,
        valor_total: qtd * valorUnit,
        status: "ENVIADO",
        data_envio: new Date().toISOString(),
      })
    
    if (error) {
      toast.error("Erro ao criar romaneio: " + error.message)
      return
    }
    
    toast.success("Romaneio criado com sucesso!")
    setDialogNovo(false)
    limparFormulario()
    carregarDados(empresaId, filialId)
  }

  const limparFormulario = () => {
    setOrdemSelecionada("")
    setFornecedorSelecionado("")
    setNomeEtapa("")
    setQuantidade("")
    setValorUnitario("")
  }

  const abrirRecebimento = (romaneio: RomaneioProducao) => {
    setRomaneioRecebimento(romaneio)
    setQuantidadeRecebida(String(romaneio.quantidade))
    setDialogRecebimento(true)
  }

  const confirmarRecebimento = async () => {
    if (!romaneioRecebimento) return
    
    const qtdRecebida = parseInt(quantidadeRecebida) || 0
    if (qtdRecebida <= 0) {
      toast.error("Informe uma quantidade valida")
      return
    }
    
    // Determinar status baseado na quantidade recebida
    let novoStatus = "RECEBIDO"
    if (qtdRecebida < romaneioRecebimento.quantidade) {
      novoStatus = "RECEBIDO_PARCIAL"
    }
    
    // Atualizar romaneio
    const { error: errRomaneio } = await supabase
      .from("romaneios_producao")
      .update({
        status: novoStatus,
        data_recebimento: new Date().toISOString(),
        quantidade_recebida: qtdRecebida,
      })
      .eq("id", romaneioRecebimento.id)
    
    if (errRomaneio) {
      toast.error("Erro ao registrar recebimento")
      return
    }
    
    // Gerar conta a pagar
    const valorTotal = qtdRecebida * romaneioRecebimento.valor_unitario
    if (valorTotal > 0) {
      const dataVencimento = new Date()
      dataVencimento.setDate(dataVencimento.getDate() + 30)
      
      const { data: contaPagar, error: errConta } = await supabase
        .from("contas_pagar")
        .insert({
          fornecedor_id: romaneioRecebimento.fornecedor_id,
          fornecedor_nome: romaneioRecebimento.fornecedor_nome,
          data_emissao: new Date().toISOString().split("T")[0],
          data_vencimento: dataVencimento.toISOString().split("T")[0],
          valor_documento: valorTotal,
          situacao: "ABERTO",
          documento: `ROM-${romaneioRecebimento.ordem_numero}${romaneioRecebimento.ordem_sufixo || ""}`,
          observacao: `Romaneio de producao - Ordem #${romaneioRecebimento.ordem_numero}${romaneioRecebimento.ordem_sufixo || ""} - ${romaneioRecebimento.etapa_nome} - ${qtdRecebida} unidades`,
          filial_id: filialId || null,
          ativo: true,
        })
        .select()
        .single()
      
      if (errConta) {
        console.error("Erro ao gerar conta a pagar:", errConta)
        toast.error("Recebimento registrado, mas erro ao gerar conta a pagar")
      } else if (contaPagar) {
        // Vincular conta ao romaneio
        await supabase
          .from("romaneios_producao")
          .update({ conta_pagar_id: contaPagar.id })
          .eq("id", romaneioRecebimento.id)
      }
    }
    
    toast.success("Recebimento registrado com sucesso! Conta a pagar gerada.")
    setDialogRecebimento(false)
    carregarDados(empresaId, filialId)
  }

  const romaneiosFiltrados = romaneios.filter(r => {
    const matchBusca = busca === "" ||
      r.ordem_numero?.toString().includes(busca) ||
      r.fornecedor_nome?.toLowerCase().includes(busca.toLowerCase()) ||
      r.ordem_descricao?.toLowerCase().includes(busca.toLowerCase())
    
    const matchStatus = filtroStatus === "todos" ||
      (filtroStatus === "enviados" && r.status === "ENVIADO") ||
      (filtroStatus === "recebidos" && (r.status === "RECEBIDO" || r.status === "RECEBIDO_PARCIAL")) ||
      (filtroStatus === "parcial" && r.status === "RECEBIDO_PARCIAL")
    
    return matchBusca && matchStatus
  })

  const totais = {
    enviados: romaneios.filter(r => r.status === "ENVIADO" || r.status === "PENDENTE").length,
    recebidos: romaneios.filter(r => r.status === "RECEBIDO" || r.status === "RECEBIDO_PARCIAL").length,
    valorTotal: romaneios.reduce((acc, r) => acc + (r.valor_total || 0), 0),
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "PENDENTE": return { label: "Pendente", variant: "secondary" as const }
      case "ENVIADO": return { label: "Enviado", variant: "default" as const }
      case "RECEBIDO_PARCIAL": return { label: "Parcial", variant: "outline" as const }
      case "RECEBIDO": return { label: "Recebido", variant: "default" as const }
      case "CANCELADO": return { label: "Cancelado", variant: "destructive" as const }
      default: return { label: status, variant: "secondary" as const }
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="p-6 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link href="/dashboard?returnModule=10&returnSubmenu=3" className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Manutencao de Romaneios</h1>
              <p className="text-sm text-muted-foreground">Acompanhamento de servicos externos e romaneios de producao</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => carregarDados(empresaId, filialId)}>
              <RefreshCw className="h-4 w-4 mr-2" /> Atualizar
            </Button>
            <Button onClick={() => setDialogNovo(true)}>
              <Plus className="h-4 w-4 mr-2" /> Novo Romaneio
            </Button>
          </div>
        </div>

        {/* Cards de Resumo */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                  <Truck className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totais.enviados}</p>
                  <p className="text-xs text-muted-foreground">Enviados</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totais.recebidos}</p>
                  <p className="text-xs text-muted-foreground">Recebidos</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <Package className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{romaneios.length}</p>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{formatCurrency(totais.valorTotal)}</p>
                  <p className="text-xs text-muted-foreground">Valor Total</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por ordem, fornecedor ou descricao..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                <SelectTrigger className="w-[180px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="enviados">Enviados</SelectItem>
                  <SelectItem value="recebidos">Recebidos</SelectItem>
                  <SelectItem value="parcial">Parcial</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Tabela */}
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-8 text-center text-muted-foreground">Carregando...</div>
            ) : romaneiosFiltrados.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">
                <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                <p>Nenhum romaneio encontrado</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ordem</TableHead>
                    <TableHead>Etapa/Servico</TableHead>
                    <TableHead>Fornecedor</TableHead>
                    <TableHead className="text-center">Qtd Env.</TableHead>
                    <TableHead className="text-center">Qtd Rec.</TableHead>
                    <TableHead className="text-right">Valor Unit.</TableHead>
                    <TableHead className="text-right">Valor Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Envio</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {romaneiosFiltrados.map((romaneio) => {
                    const statusInfo = getStatusLabel(romaneio.status)
                    return (
                      <TableRow key={romaneio.id}>
                        <TableCell className="font-mono font-medium">
                          #{romaneio.ordem_numero}{romaneio.ordem_sufixo ? `-${romaneio.ordem_sufixo}` : ""}
                        </TableCell>
                        <TableCell className="max-w-[150px] truncate">{romaneio.etapa_nome}</TableCell>
                        <TableCell>{romaneio.fornecedor_nome || "-"}</TableCell>
                        <TableCell className="text-center">{romaneio.quantidade}</TableCell>
                        <TableCell className="text-center">
                          {romaneio.quantidade_recebida || "-"}
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(romaneio.valor_unitario)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(romaneio.valor_total)}</TableCell>
                        <TableCell>
                          <Badge variant={statusInfo.variant}>
                            {statusInfo.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">{formatDate(romaneio.data_envio || "")}</TableCell>
                        <TableCell>
                          {(romaneio.status === "ENVIADO" || romaneio.status === "PENDENTE") && (
                            <Button size="sm" variant="outline" onClick={() => abrirRecebimento(romaneio)}>
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Receber
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Dialog Novo Romaneio */}
      <Dialog open={dialogNovo} onOpenChange={setDialogNovo}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" /> Novo Romaneio de Producao
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <Label>Ordem de Producao *</Label>
              <Select value={ordemSelecionada} onValueChange={setOrdemSelecionada}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Selecione a ordem..." />
                </SelectTrigger>
                <SelectContent>
                  {ordensDisponiveis.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      #{o.numero}{o.sufixo ? `-${o.sufixo}` : ""} - {o.descricao}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Fornecedor/Prestador * ({fornecedores.length} disponíveis)</Label>
              <Select value={fornecedorSelecionado} onValueChange={setFornecedorSelecionado}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Selecione o fornecedor..." />
                </SelectTrigger>
                <SelectContent>
                  {fornecedores.map((f) => (
                    <SelectItem key={f.id} value={f.id.toString()}>
                      {f.nome_fantasia || f.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Nome da Etapa/Servico</Label>
              <Input
                value={nomeEtapa}
                onChange={(e) => setNomeEtapa(e.target.value)}
                placeholder="Ex: Costura Externa, Bordado, etc."
                className="mt-1"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Quantidade *</Label>
                <Input
                  type="number"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  placeholder="0"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Valor Unitario</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={valorUnitario}
                  onChange={(e) => setValorUnitario(e.target.value)}
                  placeholder="0,00"
                  className="mt-1"
                />
              </div>
            </div>
            
            {quantidade && valorUnitario && (
              <div className="p-4 bg-muted rounded-lg text-center">
                <p className="text-sm text-muted-foreground">Valor Total Estimado</p>
                <p className="text-2xl font-bold text-primary">
                  {formatCurrency(parseInt(quantidade) * parseFloat(valorUnitario))}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setDialogNovo(false); limparFormulario() }}>
              Cancelar
            </Button>
            <Button onClick={criarRomaneio}>Criar Romaneio</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Recebimento */}
      <Dialog open={dialogRecebimento} onOpenChange={setDialogRecebimento}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar Recebimento</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="p-4 bg-muted rounded-lg space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Ordem:</span>
                <span className="font-medium">#{romaneioRecebimento?.ordem_numero}{romaneioRecebimento?.ordem_sufixo ? `-${romaneioRecebimento.ordem_sufixo}` : ""}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Fornecedor:</span>
                <span className="font-medium">{romaneioRecebimento?.fornecedor_nome}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Quantidade Enviada:</span>
                <span className="font-medium">{romaneioRecebimento?.quantidade}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Valor Unitario:</span>
                <span className="font-medium">{formatCurrency(romaneioRecebimento?.valor_unitario || 0)}</span>
              </div>
            </div>
            
            <div>
              <Label>Quantidade Recebida</Label>
              <Input
                type="number"
                value={quantidadeRecebida}
                onChange={(e) => setQuantidadeRecebida(e.target.value)}
                className="mt-1 text-xl font-bold text-center h-14"
                autoFocus
              />
            </div>
            
            {romaneioRecebimento && parseInt(quantidadeRecebida) > 0 && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-sm text-green-800 font-medium">Conta a Pagar sera gerada</p>
                <p className="text-xs text-green-700 mt-1">
                  Valor: {formatCurrency(parseInt(quantidadeRecebida) * romaneioRecebimento.valor_unitario)}
                </p>
                <p className="text-xs text-green-700">
                  Favorecido: {romaneioRecebimento.fornecedor_nome}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogRecebimento(false)}>
              Cancelar
            </Button>
            <Button onClick={confirmarRecebimento}>
              <CheckCircle2 className="h-4 w-4 mr-2" /> Confirmar Recebimento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
