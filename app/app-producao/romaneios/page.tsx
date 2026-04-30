"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { 
  ArrowLeft, FileText, Plus, Search, RefreshCw, Package,
  User, Clock, CheckCircle2, AlertCircle, Truck
} from "lucide-react"
import Link from "next/link"

interface Fornecedor {
  id: number
  nome_fantasia: string
  razao_social: string
}

interface RomaneioProducao {
  id: string
  numero: number
  ordem_id: string
  fornecedor_id: number
  fornecedor_nome: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  status: string
  data_envio: string
  data_retorno?: string
  created_at: string
  ordens_producao?: {
    numero: number
    descricao: string
  }
}

export default function RomaneiosProducaoPage() {
  const router = useRouter()
  const supabase = createClient()
  const [operador, setOperador] = useState<any>(null)
  const [romaneios, setRomaneios] = useState<RomaneioProducao[]>([])
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  
  // Dialog novo romaneio
  const [dialogNovo, setDialogNovo] = useState(false)
  const [ordemRomaneio, setOrdemRomaneio] = useState("")
  const [fornecedorSelecionado, setFornecedorSelecionado] = useState("")
  const [quantidadeRomaneio, setQuantidadeRomaneio] = useState("")
  const [valorUnitario, setValorUnitario] = useState("")
  
  // Dialog recebimento
  const [dialogRecebimento, setDialogRecebimento] = useState(false)
  const [romaneioRecebimento, setRomaneioRecebimento] = useState<RomaneioProducao | null>(null)
  const [quantidadeRecebida, setQuantidadeRecebida] = useState("")

  useEffect(() => {
    const opStr = localStorage.getItem("operador_producao")
    if (!opStr) {
      router.push("/app-producao/login")
      return
    }
    const op = JSON.parse(opStr)
    setOperador(op)
    carregarDados(op.empresa_id)
  }, [router])

  const carregarDados = async (empresaId: string) => {
    setLoading(true)
    
    // Carregar fornecedores (prestadores de servico)
    const { data: fornData } = await supabase
      .from("fornecedores")
      .select("id, nome_fantasia, razao_social")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("nome_fantasia")
    
    setFornecedores(fornData || [])
    
    // Carregar romaneios de producao (das etapas com gerar_romaneio)
    // Por enquanto vamos criar uma tabela virtual baseada nas etapas
    const { data: etapasExternas } = await supabase
      .from("ordens_producao_etapas")
      .select(`
        *,
        ordens_producao (numero, descricao, empresa_id),
        fornecedores (id, nome_fantasia)
      `)
      .eq("tipo_execucao", "EXTERNO")
      .not("fornecedor_id", "is", null)
      .order("created_at", { ascending: false })
    
    // Transformar etapas em romaneios
    const romaneiosData: RomaneioProducao[] = (etapasExternas || [])
      .filter((e: any) => e.ordens_producao?.empresa_id === empresaId)
      .map((etapa: any) => ({
        id: etapa.id,
        numero: etapa.ordens_producao?.numero || 0,
        ordem_id: etapa.ordem_id,
        fornecedor_id: etapa.fornecedor_id,
        fornecedor_nome: etapa.fornecedores?.nome_fantasia || "N/A",
        quantidade: etapa.quantidade_entrada || 0,
        valor_unitario: etapa.custo_servico_externo || 0,
        valor_total: (etapa.quantidade_entrada || 0) * (etapa.custo_servico_externo || 0),
        status: etapa.status,
        data_envio: etapa.data_envio_externo,
        data_retorno: etapa.data_retorno_externo,
        created_at: etapa.created_at,
        ordens_producao: etapa.ordens_producao
      }))
    
    setRomaneios(romaneiosData)
    setLoading(false)
  }

  const criarRomaneio = async () => {
    if (!fornecedorSelecionado || !quantidadeRomaneio || !ordemRomaneio) {
      toast.error("Preencha todos os campos")
      return
    }
    
    // Buscar ordem
    const { data: ordem } = await supabase
      .from("ordens_producao")
      .select("*")
      .eq("numero", parseInt(ordemRomaneio))
      .eq("empresa_id", operador?.empresa_id)
      .single()
    
    if (!ordem) {
      toast.error("Ordem nao encontrada")
      return
    }
    
    // Buscar fornecedor
    const fornecedor = fornecedores.find(f => f.id.toString() === fornecedorSelecionado)
    
    // Criar etapa externa
    const { error } = await supabase
      .from("ordens_producao_etapas")
      .insert({
        ordem_id: ordem.id,
        etapa_nome: `Servico Externo - ${fornecedor?.nome_fantasia}`,
        tipo_execucao: "EXTERNO",
        fornecedor_id: parseInt(fornecedorSelecionado),
        quantidade_entrada: parseInt(quantidadeRomaneio),
        custo_servico_externo: parseFloat(valorUnitario) || 0,
        status: "EM_ANDAMENTO",
        data_envio_externo: new Date().toISOString(),
      })
    
    if (error) {
      toast.error("Erro ao criar romaneio")
      return
    }
    
    toast.success("Romaneio criado com sucesso!")
    setDialogNovo(false)
    setOrdemRomaneio("")
    setFornecedorSelecionado("")
    setQuantidadeRomaneio("")
    setValorUnitario("")
    if (operador) carregarDados(operador.empresa_id)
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
    
    // Atualizar etapa
    const { error } = await supabase
      .from("ordens_producao_etapas")
      .update({
        status: "CONCLUIDA",
        data_retorno_externo: new Date().toISOString(),
        quantidade_saida: qtdRecebida,
      })
      .eq("id", romaneioRecebimento.id)
    
    if (error) {
      toast.error("Erro ao registrar recebimento")
      return
    }
    
    // Gerar conta a pagar
    const valorTotal = qtdRecebida * romaneioRecebimento.valor_unitario
    await supabase
      .from("contas_pagar")
      .insert({
        fornecedor_id: romaneioRecebimento.fornecedor_id,
        fornecedor_nome: romaneioRecebimento.fornecedor_nome,
        data_emissao: new Date().toISOString().split("T")[0],
        data_vencimento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        valor_documento: valorTotal,
        situacao: "ABERTO",
        documento: `ROM-${romaneioRecebimento.numero}`,
        observacao: `Romaneio producao - Ordem #${romaneioRecebimento.numero}`,
      })
    
    toast.success("Recebimento registrado e conta a pagar gerada!")
    setDialogRecebimento(false)
    if (operador) carregarDados(operador.empresa_id)
  }

  const romaneiosFiltrados = romaneios.filter(r =>
    busca === "" ||
    r.numero.toString().includes(busca) ||
    r.fornecedor_nome.toLowerCase().includes(busca.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/app-producao" className="text-slate-400 hover:text-white">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-white font-semibold">Romaneios</h1>
              <p className="text-slate-400 text-xs">Servicos Externos</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-slate-400 hover:text-white hover:bg-slate-700"
              onClick={() => operador && carregarDados(operador.empresa_id)}
            >
              <RefreshCw className="w-5 h-5" />
            </Button>
            <Button 
              size="sm"
              className="bg-blue-600 hover:bg-blue-700"
              onClick={() => setDialogNovo(true)}
            >
              <Plus className="w-4 h-4 mr-1" /> Novo
            </Button>
          </div>
        </div>

        <div className="mt-3 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <Input
            placeholder="Buscar romaneio..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9 bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
          />
        </div>
      </header>

      {/* Lista */}
      <div className="p-4 space-y-3">
        {loading ? (
          <div className="text-center text-slate-400 py-8">Carregando...</div>
        ) : romaneiosFiltrados.length === 0 ? (
          <div className="text-center text-slate-400 py-8">
            <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Nenhum romaneio encontrado</p>
          </div>
        ) : (
          romaneiosFiltrados.map((romaneio) => (
            <Card 
              key={romaneio.id}
              className="bg-slate-800 border-slate-700"
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-white font-mono font-bold">
                        OP #{romaneio.numero}
                      </span>
                      <Badge className={`text-xs ${
                        romaneio.status === "CONCLUIDA" 
                          ? "bg-green-600" 
                          : "bg-amber-500"
                      }`}>
                        {romaneio.status === "CONCLUIDA" ? "Recebido" : "Enviado"}
                      </Badge>
                    </div>
                    <p className="text-slate-300 text-sm">{romaneio.ordens_producao?.descricao}</p>
                    <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {romaneio.fornecedor_nome}
                      </span>
                      <span className="flex items-center gap-1">
                        <Package className="w-3 h-3" />
                        {romaneio.quantidade} un
                      </span>
                      {romaneio.valor_total > 0 && (
                        <span className="text-green-400">
                          R$ {romaneio.valor_total.toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {romaneio.status !== "CONCLUIDA" && (
                    <Button 
                      size="sm" 
                      variant="secondary"
                      onClick={() => abrirRecebimento(romaneio)}
                    >
                      <Truck className="w-4 h-4 mr-1" /> Receber
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Dialog Novo Romaneio */}
      <Dialog open={dialogNovo} onOpenChange={setDialogNovo}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Novo Romaneio</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <Label className="text-slate-300">Numero da Ordem</Label>
              <Input
                type="number"
                value={ordemRomaneio}
                onChange={(e) => setOrdemRomaneio(e.target.value)}
                placeholder="Ex: 123"
                className="mt-1 bg-slate-700 border-slate-600 text-white"
              />
            </div>
            
            <div>
              <Label className="text-slate-300">Fornecedor/Prestador</Label>
              <Select value={fornecedorSelecionado} onValueChange={setFornecedorSelecionado}>
                <SelectTrigger className="mt-1 bg-slate-700 border-slate-600 text-white">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600">
                  {fornecedores.map((f) => (
                    <SelectItem key={f.id} value={f.id.toString()} className="text-white">
                      {f.nome_fantasia || f.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-300">Quantidade</Label>
                <Input
                  type="number"
                  value={quantidadeRomaneio}
                  onChange={(e) => setQuantidadeRomaneio(e.target.value)}
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <Label className="text-slate-300">Valor Unitario</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={valorUnitario}
                  onChange={(e) => setValorUnitario(e.target.value)}
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
            </div>
            
            {quantidadeRomaneio && valorUnitario && (
              <div className="p-3 bg-slate-700 rounded-lg text-center">
                <p className="text-xs text-slate-400">Valor Total</p>
                <p className="text-xl font-bold text-green-400">
                  R$ {(parseInt(quantidadeRomaneio) * parseFloat(valorUnitario)).toFixed(2)}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" className="border-slate-600 text-slate-300" onClick={() => setDialogNovo(false)}>
              Cancelar
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={criarRomaneio}>
              Criar Romaneio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Recebimento */}
      <Dialog open={dialogRecebimento} onOpenChange={setDialogRecebimento}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Receber Romaneio</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="p-3 bg-slate-700 rounded-lg">
              <p className="text-sm text-slate-300">Fornecedor: <span className="text-white font-medium">{romaneioRecebimento?.fornecedor_nome}</span></p>
              <p className="text-sm text-slate-300">Quantidade enviada: <span className="text-white font-medium">{romaneioRecebimento?.quantidade}</span></p>
            </div>
            
            <div>
              <Label className="text-slate-300">Quantidade Recebida</Label>
              <Input
                type="number"
                value={quantidadeRecebida}
                onChange={(e) => setQuantidadeRecebida(e.target.value)}
                className="mt-1 text-xl font-bold text-center h-14 bg-slate-700 border-slate-600 text-white"
                autoFocus
              />
            </div>
            
            {romaneioRecebimento && parseInt(quantidadeRecebida) > 0 && (
              <div className="p-3 bg-green-900/30 border border-green-700 rounded-lg">
                <p className="text-sm text-green-300 font-medium">Conta a Pagar</p>
                <p className="text-xs text-green-400 mt-1">
                  Sera gerada uma conta de R$ {(parseInt(quantidadeRecebida) * romaneioRecebimento.valor_unitario).toFixed(2)} 
                  para {romaneioRecebimento.fornecedor_nome}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" className="border-slate-600 text-slate-300" onClick={() => setDialogRecebimento(false)}>
              Cancelar
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={confirmarRecebimento}>
              Confirmar Recebimento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
