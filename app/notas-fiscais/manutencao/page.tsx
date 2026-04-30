"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import {
  Search,
  RefreshCw,
  ArrowLeft,
  XCircle,
  Send,
  Printer,
  Mail,
  Copy,
  Ban,
  FileCheck,
  CheckCircle,
  FileText,
  FilePlus,
  Edit3,
  FileWarning,
  Receipt,
  Eye,
  FileOutput,
  LogOut,
  Loader2,
  Download,
  AlertTriangle,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import Link from "next/link"
import { useRouter } from "next/navigation"

interface NotaFiscal {
  id: number
  numero_nota: number | null
  serie: string | null
  data_emissao: string | null
  valor_total: number | null
  status: string | null
  chave_acesso: string | null
  protocolo_autorizacao: string | null
  cliente_id: number | null
  pedido_id: number | null
  clientes?: { nome_razao_social: string; cpf_cnpj: string; ie_rg: string } | null
  pedidos?: { numero_pedido: number } | null
}

interface NotaFiscalItem {
  id: string
  codigo_produto: string
  descricao: string
  quantidade: number
  unidade: string
  valor_unitario: number
  valor_total: number
  aliquota_icms: number
  valor_icms: number
  aliquota_ipi: number
  valor_ipi: number
  ncm: string
  cfop: string
  cst: string
}

export default function ManutencaoNotasFiscaisPage() {
  const router = useRouter()
  const [notas, setNotas] = useState<NotaFiscal[]>([])
  const [notaSelecionada, setNotaSelecionada] = useState<NotaFiscal | null>(null)
  const [itensNota, setItensNota] = useState<NotaFiscalItem[]>([])
  const [loading, setLoading] = useState(false)
  const [empresaId, setEmpresaId] = useState("")
  const [filialId, setFilialId] = useState("")
  
  const [filtros, setFiltros] = useState({
    numeroNota: "",
    dataInicio: new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split("T")[0],
    dataFim: new Date().toISOString().split("T")[0],
    cliente: "",
    situacao: "todas",
    numeroRomaneio: "",
  })
  
  const [romaneioSeparado, setRomaneioSeparado] = useState<{id: number; numero_romaneio: number; pedidos: number[]} | null>(null)
  const [gerandoNFRomaneio, setGerandoNFRomaneio] = useState(false)
  
  // Estados para dialogs e acoes
  const [processando, setProcessando] = useState(false)
  const [showNovaNotaDialog, setShowNovaNotaDialog] = useState(false)
  const [showValidarDialog, setShowValidarDialog] = useState(false)
  const [showTransmitirDialog, setShowTransmitirDialog] = useState(false)
  const [showCancelarDialog, setShowCancelarDialog] = useState(false)
  const [showCartaCorrecaoDialog, setShowCartaCorrecaoDialog] = useState(false)
  const [showInutilizarDialog, setShowInutilizarDialog] = useState(false)
  const [showResultadoDialog, setShowResultadoDialog] = useState(false)
  const [resultadoAcao, setResultadoAcao] = useState<{sucesso: boolean; mensagem: string; detalhes?: string}>({ sucesso: false, mensagem: "" })
  
  // Campos para cancelamento e inutilizacao
  const [motivoCancelamento, setMotivoCancelamento] = useState("")
  const [textoCartaCorrecao, setTextoCartaCorrecao] = useState("")
  const [faixaInutilizar, setFaixaInutilizar] = useState({ inicio: 0, fim: 0, justificativa: "" })
  
  // Filiais para selecao
  const [filiais, setFiliais] = useState<any[]>([])
  const [filialSelecionadaNova, setFilialSelecionadaNova] = useState("")
  
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
  const { toast } = useToast()

  useEffect(() => {
    const opStr = localStorage.getItem("operador")
    if (opStr) {
      const op = JSON.parse(opStr)
      setEmpresaId(op.empresa_id)
      setFilialId(op.filial_id || "")
    }
  }, [])

  useEffect(() => {
    if (empresaId) carregarNotas()
  }, [empresaId])

  async function carregarNotas() {
    setLoading(true)
    
    let query = supabase
      .from("notas_fiscais")
      .select(`*, clientes(nome_razao_social, cpf_cnpj, ie_rg), pedidos(numero_pedido)`)
      .eq("empresa_id", empresaId)
      .order("data_emissao", { ascending: false })
      .limit(100)
    
    if (filtros.situacao !== "todas") {
      const statusMap: Record<string, string> = {
        nova: "DIGITACAO",
        cancelada: "CANCELADA",
        transmitida: "AUTORIZADA",
      }
      if (statusMap[filtros.situacao]) {
        query = query.eq("status", statusMap[filtros.situacao])
      }
    }
    
    if (filtros.numeroNota) {
      query = query.eq("numero_nota", parseInt(filtros.numeroNota))
    }
    
    const { data, error } = await query
    
    if (error) {
      toast({ title: "Erro", description: "Erro ao carregar notas fiscais", variant: "destructive" })
    } else {
      setNotas(data || [])
    }
    
    setLoading(false)
  }

  async function carregarItensNota(notaId: number) {
    const { data } = await supabase
      .from("notas_fiscais_itens")
      .select("*")
      .eq("nota_fiscal_id", notaId)
      .order("id")
    
    setItensNota(data || [])
  }

  function selecionarNota(nota: NotaFiscal) {
    setNotaSelecionada(nota)
    carregarItensNota(nota.id)
  }

  function getStatusBadge(status: string | null) {
    const variants: Record<string, { label: string; cor: string }> = {
      DIGITACAO: { label: "Digitacao", cor: "bg-gray-500" },
      AUTORIZADA: { label: "Autorizada", cor: "bg-green-600" },
      CANCELADA: { label: "Cancelada", cor: "bg-red-500" },
      DENEGADA: { label: "Denegada", cor: "bg-orange-500" },
      REJEITADA: { label: "Rejeitada", cor: "bg-red-600" },
    }
    const config = variants[status || "DIGITACAO"] || variants.DIGITACAO
    return <Badge className={`${config.cor} text-white text-[10px] px-1.5 py-0`}>{config.label}</Badge>
  }

  const formatCurrency = (v: number | null) => {
    if (v == null) return "R$ 0,00"
    return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  const formatDate = (d: string | null) => {
    if (!d) return "-"
    return new Date(d).toLocaleDateString("pt-BR")
  }

  async function buscarRomaneioSeparado() {
    if (!filtros.numeroRomaneio) {
      toast({ title: "Atenção", description: "Informe o número do romaneio", variant: "destructive" })
      return
    }
    
    // Buscar romaneio pelo número
    const { data: romaneio, error } = await supabase
      .from("romaneios")
      .select("id, numero_romaneio, status")
      .eq("numero_romaneio", parseInt(filtros.numeroRomaneio))
      .single()
    
    if (error || !romaneio) {
      toast({ title: "Erro", description: "Romaneio não encontrado", variant: "destructive" })
      return
    }
    
    if (romaneio.status !== "SEPARADO") {
      toast({ title: "Atenção", description: "O romaneio precisa estar com status SEPARADO para gerar NF", variant: "destructive" })
      return
    }
    
    // Buscar pedidos do romaneio
    const { data: pedidosRomaneio } = await supabase
      .from("romaneios_pedidos")
      .select("pedido_id")
      .eq("romaneio_id", romaneio.id)
    
    if (!pedidosRomaneio || pedidosRomaneio.length === 0) {
      toast({ title: "Atenção", description: "Nenhum pedido encontrado no romaneio", variant: "destructive" })
      return
    }
    
    setRomaneioSeparado({
      id: romaneio.id,
      numero_romaneio: romaneio.numero_romaneio,
      pedidos: pedidosRomaneio.map(p => p.pedido_id)
    })
    
    toast({ 
      title: "Romaneio encontrado", 
      description: `${pedidosRomaneio.length} pedido(s) prontos para faturamento` 
    })
  }

  async function gerarNFsDoRomaneio() {
    if (!romaneioSeparado) return
    
    setGerandoNFRomaneio(true)
    let sucesso = 0
    let erros = 0
    
    for (const pedidoId of romaneioSeparado.pedidos) {
      try {
        // Buscar dados do pedido
        const { data: pedido } = await supabase
          .from("pedidos")
          .select(`
            *,
            clientes (*)
          `)
          .eq("id", pedidoId)
          .single()
        
        if (!pedido) continue
        
        // Verificar se já existe NF para este pedido
        const { data: nfExistente } = await supabase
          .from("notas_fiscais")
          .select("id")
          .eq("pedido_id", pedidoId)
          .single()
        
        if (nfExistente) {
          console.log(`NF já existe para pedido ${pedidoId}`)
          continue
        }
        
        // Criar nota fiscal
        const { data: novaNF, error: errorNF } = await supabase
          .from("notas_fiscais")
          .insert({
            empresa_id: empresaId,
            cliente_id: pedido.cliente_id,
            pedido_id: pedidoId,
            romaneio_id: romaneioSeparado.id,
            status: "DIGITACAO",
            valor_total: pedido.valor_total,
            data_emissao: new Date().toISOString().split("T")[0],
            serie: "1"
          })
          .select()
          .single()
        
        if (errorNF) {
          erros++
          continue
        }
        
        // Buscar itens do pedido
        const { data: itensPedido } = await supabase
          .from("pedido_itens")
          .select(`
            *,
            produtos (codigo, descricao, ncm)
          `)
          .eq("pedido_id", pedidoId)
        
        // Inserir itens na nota fiscal
        if (itensPedido && novaNF) {
          const itensNF = itensPedido.map(item => ({
            nota_fiscal_id: novaNF.id,
            codigo_produto: item.produtos?.codigo || "",
            descricao: item.produtos?.descricao || "",
            quantidade: item.quantidade,
            unidade: "UN",
            valor_unitario: item.valor_unitario,
            valor_total: item.valor_total,
            ncm: item.produtos?.ncm || "",
            cfop: "5102",
            cst: "000"
          }))
          
          await supabase.from("notas_fiscais_itens").insert(itensNF)
        }
        
        // Atualizar situação do pedido
        await supabase
          .from("pedidos")
          .update({ situacao: "FATURADO" })
          .eq("id", pedidoId)
        
        sucesso++
      } catch (error) {
        console.error(`Erro ao gerar NF para pedido ${pedidoId}:`, error)
        erros++
      }
    }
    
    // Atualizar status do romaneio
    await supabase
      .from("romaneios")
      .update({ 
        status: "FATURADO",
        data_faturamento: new Date().toISOString()
      })
      .eq("id", romaneioSeparado.id)
    
    setGerandoNFRomaneio(false)
    setRomaneioSeparado(null)
    setFiltros({ ...filtros, numeroRomaneio: "" })
    
    toast({ 
      title: "NFs Geradas", 
      description: `${sucesso} NF(s) gerada(s) com sucesso. ${erros > 0 ? `${erros} erro(s).` : ""}` 
    })
    
    carregarNotas()
  }
  
  // Carregar filiais
  async function carregarFiliais() {
    const { data } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("codigo")
    setFiliais(data || [])
  }
  
  // Validar nota fiscal
  async function validarNota() {
    if (!notaSelecionada) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          nota_id: notaSelecionada.id,
          acao: "validar"
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setResultadoAcao({ sucesso: true, mensagem: "Nota validada com sucesso!", detalhes: result.mensagem })
        await carregarNotas()
      } else {
        setResultadoAcao({ sucesso: false, mensagem: "Erro na validacao", detalhes: result.error || result.rejeicao })
      }
    } catch (error: any) {
      setResultadoAcao({ sucesso: false, mensagem: "Erro ao validar", detalhes: error.message })
    }
    
    setProcessando(false)
    setShowValidarDialog(false)
    setShowResultadoDialog(true)
  }
  
  // Transmitir nota fiscal
  async function transmitirNota() {
    if (!notaSelecionada) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          nota_id: notaSelecionada.id,
          acao: "transmitir"
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setResultadoAcao({ 
          sucesso: true, 
          mensagem: "Nota transmitida com sucesso!", 
          detalhes: `Protocolo: ${result.protocolo}\nChave: ${result.chave_acesso}` 
        })
        await carregarNotas()
      } else {
        setResultadoAcao({ sucesso: false, mensagem: "Erro na transmissao", detalhes: result.error || result.rejeicao })
      }
    } catch (error: any) {
      setResultadoAcao({ sucesso: false, mensagem: "Erro ao transmitir", detalhes: error.message })
    }
    
    setProcessando(false)
    setShowTransmitirDialog(false)
    setShowResultadoDialog(true)
  }
  
  // Cancelar nota fiscal
  async function cancelarNota() {
    if (!notaSelecionada || !motivoCancelamento) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/cancelar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          nota_id: notaSelecionada.id,
          justificativa: motivoCancelamento
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setResultadoAcao({ sucesso: true, mensagem: "Nota cancelada com sucesso!", detalhes: `Protocolo: ${result.protocolo}` })
        await carregarNotas()
      } else {
        setResultadoAcao({ sucesso: false, mensagem: "Erro no cancelamento", detalhes: result.error })
      }
    } catch (error: any) {
      setResultadoAcao({ sucesso: false, mensagem: "Erro ao cancelar", detalhes: error.message })
    }
    
    setProcessando(false)
    setShowCancelarDialog(false)
    setMotivoCancelamento("")
    setShowResultadoDialog(true)
  }
  
  // Enviar carta de correcao
  async function enviarCartaCorrecao() {
    if (!notaSelecionada || !textoCartaCorrecao) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/carta-correcao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          nota_id: notaSelecionada.id,
          correcao: textoCartaCorrecao
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setResultadoAcao({ sucesso: true, mensagem: "Carta de correcao enviada!", detalhes: `Protocolo: ${result.protocolo}` })
      } else {
        setResultadoAcao({ sucesso: false, mensagem: "Erro na carta de correcao", detalhes: result.error })
      }
    } catch (error: any) {
      setResultadoAcao({ sucesso: false, mensagem: "Erro ao enviar", detalhes: error.message })
    }
    
    setProcessando(false)
    setShowCartaCorrecaoDialog(false)
    setTextoCartaCorrecao("")
    setShowResultadoDialog(true)
  }
  
  // Gerar DANFE PDF
  async function gerarDanfePDF() {
    if (!notaSelecionada) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/danfe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nota_id: notaSelecionada.id })
      })
      
      const result = await response.json()
      
      if (result.success && result.pdf) {
        // Converter base64 para blob e fazer download
        const byteCharacters = atob(result.pdf)
        const byteNumbers = new Array(byteCharacters.length)
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i)
        }
        const byteArray = new Uint8Array(byteNumbers)
        const blob = new Blob([byteArray], { type: "application/pdf" })
        
        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `DANFE_${notaSelecionada.numero_nota || "NF"}.pdf`
        a.click()
        URL.revokeObjectURL(url)
        
        toast({ title: "Sucesso", description: "DANFE gerado com sucesso!" })
      } else {
        toast({ title: "Erro", description: result.error || "Erro ao gerar DANFE", variant: "destructive" })
      }
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }
    
    setProcessando(false)
  }
  
  // Consultar nota no SEFAZ
  async function consultarNota() {
    if (!notaSelecionada) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          nota_id: notaSelecionada.id,
          acao: "consultar"
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setResultadoAcao({ 
          sucesso: true, 
          mensagem: "Consulta realizada!", 
          detalhes: `Status: ${result.status}\n${result.motivo || ""}` 
        })
        await carregarNotas()
      } else {
        setResultadoAcao({ sucesso: false, mensagem: "Erro na consulta", detalhes: result.error })
      }
    } catch (error: any) {
      setResultadoAcao({ sucesso: false, mensagem: "Erro ao consultar", detalhes: error.message })
    }
    
    setProcessando(false)
    setShowResultadoDialog(true)
  }
  
  // Duplicar nota fiscal
  async function duplicarNota() {
    if (!notaSelecionada) return
    setProcessando(true)
    
    try {
      // Buscar dados completos da nota
      const { data: notaOriginal } = await supabase
        .from("notas_fiscais")
        .select("*")
        .eq("id", notaSelecionada.id)
        .single()
      
      if (!notaOriginal) throw new Error("Nota nao encontrada")
      
      // Criar nova nota sem campos especificos
      const { id, numero_nota, chave_acesso, protocolo_autorizacao, xml_autorizado, ...dadosNota } = notaOriginal
      
      const { data: novaNota, error } = await supabase
        .from("notas_fiscais")
        .insert({
          ...dadosNota,
          status: "DIGITACAO",
          data_emissao: new Date().toISOString().split("T")[0],
        })
        .select()
        .single()
      
      if (error) throw error
      
      // Copiar itens
      const { data: itensOriginal } = await supabase
        .from("notas_fiscais_itens")
        .select("*")
        .eq("nota_fiscal_id", notaSelecionada.id)
      
      if (itensOriginal && novaNota) {
        const novosItens = itensOriginal.map(item => {
          const { id, nota_fiscal_id, ...dados } = item
          return { ...dados, nota_fiscal_id: novaNota.id }
        })
        await supabase.from("notas_fiscais_itens").insert(novosItens)
      }
      
      toast({ title: "Sucesso", description: "Nota duplicada com sucesso!" })
      await carregarNotas()
      
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }
    
    setProcessando(false)
  }
  
  // Inutilizar numeracao
  async function inutilizarNumeracao() {
    if (!faixaInutilizar.inicio || !faixaInutilizar.fim || !faixaInutilizar.justificativa) return
    setProcessando(true)
    
    try {
      const response = await fetch("/api/nfe/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          acao: "inutilizar",
          empresa_id: empresaId,
          filial_id: filialId,
          numero_inicio: faixaInutilizar.inicio,
          numero_fim: faixaInutilizar.fim,
          justificativa: faixaInutilizar.justificativa
        })
      })
      
      const result = await response.json()
      
      if (result.success) {
        setResultadoAcao({ sucesso: true, mensagem: "Numeracao inutilizada!", detalhes: `Protocolo: ${result.protocolo}` })
      } else {
        setResultadoAcao({ sucesso: false, mensagem: "Erro na inutilizacao", detalhes: result.error })
      }
    } catch (error: any) {
      setResultadoAcao({ sucesso: false, mensagem: "Erro ao inutilizar", detalhes: error.message })
    }
    
    setProcessando(false)
    setShowInutilizarDialog(false)
    setFaixaInutilizar({ inicio: 0, fim: 0, justificativa: "" })
    setShowResultadoDialog(true)
  }

  const totalNotas = notas.reduce((acc, n) => acc + (n.valor_total || 0), 0)

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header fixo */}
      <div className="flex items-center justify-between px-4 py-2 border-b bg-card shrink-0">
        <div className="flex items-center gap-3">
          <Link href="/dashboard?returnModule=6&returnSubmenu=0">
            <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar
            </Button>
          </Link>
          <div>
            <h1 className="text-lg font-semibold">Manutencao de Notas Fiscais</h1>
            <p className="text-xs text-muted-foreground">Gerencie notas fiscais eletronicas</p>
          </div>
        </div>
        <Button onClick={carregarNotas} variant="outline" size="sm" className="h-8 text-xs" disabled={loading}>
          <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      {/* Filtros - linha única */}
      <div className="flex items-end gap-3 px-4 py-2 border-b bg-card shrink-0 flex-wrap">
        <div className="flex flex-col gap-0.5">
          <Label className="text-[10px] text-muted-foreground">Status</Label>
          <Select value={filtros.situacao} onValueChange={(v) => setFiltros({ ...filtros, situacao: v })}>
            <SelectTrigger className="h-8 w-28 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              <SelectItem value="nova">Nova</SelectItem>
              <SelectItem value="transmitida">Autorizada</SelectItem>
              <SelectItem value="cancelada">Cancelada</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-0.5">
          <Label className="text-[10px] text-muted-foreground">Data Inicio</Label>
          <Input 
            type="date" 
            className="h-8 w-32 text-xs"
            value={filtros.dataInicio}
            onChange={(e) => setFiltros({ ...filtros, dataInicio: e.target.value })}
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <Label className="text-[10px] text-muted-foreground">Data Fim</Label>
          <Input 
            type="date" 
            className="h-8 w-32 text-xs"
            value={filtros.dataFim}
            onChange={(e) => setFiltros({ ...filtros, dataFim: e.target.value })}
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <Label className="text-[10px] text-muted-foreground">Cliente</Label>
          <Input 
            className="h-8 w-48 text-xs"
            placeholder="Nome ou CNPJ"
            value={filtros.cliente}
            onChange={(e) => setFiltros({ ...filtros, cliente: e.target.value })}
          />
        </div>

        <div className="flex flex-col gap-0.5">
          <Label className="text-[10px] text-muted-foreground">No. Nota</Label>
          <Input 
            className="h-8 w-24 text-xs"
            placeholder="0"
            value={filtros.numeroNota}
            onChange={(e) => setFiltros({ ...filtros, numeroNota: e.target.value })}
          />
        </div>

        <Button size="sm" className="h-8 text-xs bg-blue-600 hover:bg-blue-700" onClick={carregarNotas}>
          <Search className="mr-1.5 h-3.5 w-3.5" />
          Filtrar
        </Button>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => {
          setFiltros({
            numeroNota: "",
            dataInicio: new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split("T")[0],
            dataFim: new Date().toISOString().split("T")[0],
            cliente: "",
            situacao: "todas",
            numeroRomaneio: "",
          })
          setRomaneioSeparado(null)
        }}>
          <XCircle className="mr-1.5 h-3.5 w-3.5" />
          Limpar
        </Button>

        <div className="h-6 w-px bg-border mx-2" />

        <div className="flex flex-col gap-0.5">
          <Label className="text-[10px] text-muted-foreground">No. Romaneio</Label>
          <div className="flex gap-1">
            <Input 
              className="h-8 w-24 text-xs"
              placeholder="0"
              value={filtros.numeroRomaneio}
              onChange={(e) => setFiltros({ ...filtros, numeroRomaneio: e.target.value })}
            />
            <Button size="sm" variant="outline" className="h-8 text-xs" onClick={buscarRomaneioSeparado}>
              <Search className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {romaneioSeparado && (
          <Button 
            size="sm" 
            className="h-8 text-xs bg-green-600 hover:bg-green-700" 
            onClick={gerarNFsDoRomaneio}
            disabled={gerandoNFRomaneio}
          >
            <FilePlus className="mr-1.5 h-3.5 w-3.5" />
            {gerandoNFRomaneio ? "Gerando..." : `Gerar NFs (${romaneioSeparado.pedidos.length} pedidos)`}
          </Button>
        )}
      </div>

      {/* Conteúdo principal - grid fixo */}
      <div className="flex-1 grid grid-cols-[1fr_280px] gap-3 p-3 min-h-0">
        {/* Coluna esquerda - tabelas */}
        <div className="flex flex-col gap-3 min-h-0">
          {/* Tabela de Notas */}
          <div className="border rounded-lg bg-card flex flex-col h-[45%]">
            <div className="px-3 py-1.5 border-b bg-muted/30 shrink-0">
              <span className="text-xs font-medium">Notas Fiscais ({notas.length})</span>
            </div>
            <div className="overflow-auto flex-1">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-2 font-medium">No.Nota</th>
                    <th className="text-left p-2 font-medium">Destinatario</th>
                    <th className="text-left p-2 font-medium">CNPJ/CPF</th>
                    <th className="text-left p-2 font-medium">Dt.Emissao</th>
                    <th className="text-left p-2 font-medium">Pedido</th>
                    <th className="text-right p-2 font-medium">Vlr.Nota</th>
                    <th className="text-left p-2 font-medium">Serie</th>
                    <th className="text-left p-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {notas.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-8 text-muted-foreground">
                        Nenhuma nota fiscal encontrada
                      </td>
                    </tr>
                  ) : (
                    notas.map((nota) => (
                      <tr 
                        key={nota.id} 
                        className={`cursor-pointer hover:bg-muted/50 border-b ${notaSelecionada?.id === nota.id ? "bg-blue-50" : ""}`}
                        onClick={() => selecionarNota(nota)}
                      >
                        <td className="p-2 font-mono">{nota.numero_nota || "-"}</td>
                        <td className="p-2 truncate max-w-[180px]">{nota.clientes?.nome_razao_social || "-"}</td>
                        <td className="p-2 font-mono text-[10px]">{nota.clientes?.cpf_cnpj || "-"}</td>
                        <td className="p-2">{formatDate(nota.data_emissao)}</td>
                        <td className="p-2">{nota.pedidos?.numero_pedido || "-"}</td>
                        <td className="p-2 text-right font-mono">{formatCurrency(nota.valor_total)}</td>
                        <td className="p-2">{nota.serie || "1"}</td>
                        <td className="p-2">{getStatusBadge(nota.status)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabela de Itens */}
          <div className="border rounded-lg bg-card flex flex-col h-[55%]">
            <div className="px-3 py-1.5 border-b bg-muted/30 shrink-0">
              <span className="text-xs font-medium">Itens da Nota Fiscal ({itensNota.length})</span>
            </div>
            <div className="overflow-auto flex-1">
              <table className="w-full text-xs">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left p-2 font-medium">Cod.Produto</th>
                    <th className="text-left p-2 font-medium">Produto</th>
                    <th className="text-right p-2 font-medium">Qtde</th>
                    <th className="text-left p-2 font-medium">Unid</th>
                    <th className="text-right p-2 font-medium">Vlr.Unit</th>
                    <th className="text-right p-2 font-medium">Total</th>
                    <th className="text-right p-2 font-medium">Icms</th>
                    <th className="text-right p-2 font-medium">Vlt.Icms</th>
                    <th className="text-right p-2 font-medium">Ipi</th>
                    <th className="text-right p-2 font-medium">Vlt.IPI</th>
                    <th className="text-left p-2 font-medium">NCM</th>
                    <th className="text-left p-2 font-medium">CFOP</th>
                    <th className="text-left p-2 font-medium">CST</th>
                  </tr>
                </thead>
                <tbody>
                  {notaSelecionada ? (
                    itensNota.length === 0 ? (
                      <tr>
                        <td colSpan={13} className="text-center py-6 text-muted-foreground">
                          Nenhum item encontrado
                        </td>
                      </tr>
                    ) : (
                      itensNota.map((item) => (
                        <tr key={item.id} className="border-b hover:bg-muted/30">
                          <td className="p-2 font-mono">{item.codigo_produto}</td>
                          <td className="p-2 truncate max-w-[150px]">{item.descricao}</td>
                          <td className="p-2 text-right">{item.quantidade}</td>
                          <td className="p-2">{item.unidade}</td>
                          <td className="p-2 text-right font-mono">{formatCurrency(item.valor_unitario)}</td>
                          <td className="p-2 text-right font-mono">{formatCurrency(item.valor_total)}</td>
                          <td className="p-2 text-right">{item.aliquota_icms}%</td>
                          <td className="p-2 text-right font-mono">{formatCurrency(item.valor_icms)}</td>
                          <td className="p-2 text-right">{item.aliquota_ipi}%</td>
                          <td className="p-2 text-right font-mono">{formatCurrency(item.valor_ipi)}</td>
                          <td className="p-2 font-mono text-[10px]">{item.ncm}</td>
                          <td className="p-2">{item.cfop}</td>
                          <td className="p-2">{item.cst}</td>
                        </tr>
                      ))
                    )
                  ) : (
                    <tr>
                      <td colSpan={13} className="text-center py-6 text-muted-foreground">
                        Selecione uma nota fiscal para visualizar os itens
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Coluna direita - Informações e Ações */}
        <div className="flex flex-col gap-3 min-h-0">
          {/* Informações */}
          <div className="border rounded-lg bg-card p-3 shrink-0">
            <h3 className="text-xs font-semibold mb-2 flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              Informacoes
            </h3>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Situacao:</span>
                <span>{notaSelecionada?.status || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Nota:</span>
                <span className="font-mono">{notaSelecionada?.numero_nota || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Serie:</span>
                <span>{notaSelecionada?.serie || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Emissao:</span>
                <span>{notaSelecionada ? formatDate(notaSelecionada.data_emissao) : "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Valor:</span>
                <span className="font-mono font-semibold">{notaSelecionada ? formatCurrency(notaSelecionada.valor_total) : "-"}</span>
              </div>
              {notaSelecionada?.chave_acesso && (
                <div className="pt-1 border-t">
                  <span className="text-muted-foreground text-[10px] block mb-0.5">Chave de Acesso:</span>
                  <span className="font-mono text-[9px] break-all">{notaSelecionada.chave_acesso}</span>
                </div>
              )}
            </div>
          </div>

          {/* Botões de Ação - Status NFe */}
          <div className="border rounded-lg bg-card p-2 flex-1 flex flex-col overflow-auto">
            <h3 className="text-xs font-semibold mb-1.5">Status NFe</h3>
            <div className="grid grid-cols-2 gap-1 content-start">
              {/* Linha 1 */}
              <Button 
                size="sm" 
                className="h-7 text-[9px] bg-blue-600 hover:bg-blue-700 justify-start gap-1"
                onClick={() => router.push("/notas-fiscais/emissao")}
              >
                <FilePlus className="h-3 w-3" />
                Gerar Nova NF
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "DIGITACAO"}
                onClick={() => notaSelecionada && router.push(`/notas-fiscais/emissao?id=${notaSelecionada.id}`)}
              >
                <Edit3 className="h-3 w-3" />
                Editar/Alterar
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || processando}
                onClick={duplicarNota}
              >
                {processando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Copy className="h-3 w-3" />}
                Duplicar NF
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "DIGITACAO" || processando}
                onClick={() => setShowValidarDialog(true)}
              >
                <FileCheck className="h-3 w-3" />
                Validar
              </Button>
              <Button 
                size="sm" 
                className="h-7 text-[9px] bg-blue-600 hover:bg-blue-700 justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status === "AUTORIZADA" || processando}
                onClick={() => setShowTransmitirDialog(true)}
              >
                <Send className="h-3 w-3" />
                Transmitir
              </Button>
              <Button 
                size="sm" 
                variant="destructive"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA" || processando}
                onClick={() => setShowCancelarDialog(true)}
              >
                <Ban className="h-3 w-3" />
                Cancelar
              </Button>
              
              {/* Linha 2 */}
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA" || processando}
                onClick={consultarNota}
              >
                {processando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Search className="h-3 w-3" />}
                Consultar
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA" || processando}
                onClick={gerarDanfePDF}
              >
                {processando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Printer className="h-3 w-3" />}
                Imprimir Danfe
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA" || processando}
                onClick={gerarDanfePDF}
              >
                {processando ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileText className="h-3 w-3" />}
                Gerar PDF
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA" || processando}
                onClick={() => {
                  // Abrir email com anexos
                  const email = notaSelecionada?.clientes?.cpf_cnpj || ""
                  toast({ title: "Funcao em desenvolvimento", description: "O envio por email sera implementado em breve" })
                }}
              >
                <Mail className="h-3 w-3" />
                Enviar E-mail
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA" || processando}
                onClick={() => setShowCartaCorrecaoDialog(true)}
              >
                <FileWarning className="h-3 w-3" />
                Carta Correcao
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA"}
                onClick={() => router.push(`/financeiro/boletos?nota_id=${notaSelecionada?.id}`)}
              >
                <Receipt className="h-3 w-3" />
                Boletos
              </Button>
              
              {/* Linha 3 */}
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || processando}
                onClick={gerarDanfePDF}
              >
                {processando ? <Loader2 className="h-3 w-3 animate-spin" /> : <Eye className="h-3 w-3" />}
                Pre-Visualizar
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                disabled={!notaSelecionada || notaSelecionada.status !== "AUTORIZADA"}
                onClick={() => toast({ title: "Funcao em desenvolvimento", description: "GNRE sera implementado em breve" })}
              >
                <FileOutput className="h-3 w-3" />
                Gerar GNRE
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                onClick={() => setShowInutilizarDialog(true)}
              >
                <XCircle className="h-3 w-3" />
                Inutilizar
              </Button>
              <Button 
                size="sm" 
                variant="outline"
                className="h-7 text-[9px] justify-start gap-1"
                onClick={() => router.back()}
              >
                <LogOut className="h-3 w-3" />
                Sair
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer fixo */}
      <div className="flex items-center justify-between px-4 py-2 border-t bg-card shrink-0">
        <span className="text-xs text-muted-foreground">
          Notas em tela: <span className="font-semibold text-foreground">{notas.length}</span>
        </span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Total das Notas</span>
          <span className="text-sm font-bold text-green-600">{formatCurrency(totalNotas)}</span>
        </div>
      </div>
      
      {/* Dialog Validar */}
      <Dialog open={showValidarDialog} onOpenChange={setShowValidarDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Validar Nota Fiscal</DialogTitle>
            <DialogDescription>
              A validacao ira verificar a consistencia dos dados da NF-e junto ao SEFAZ.
              Nota: {notaSelecionada?.numero_nota || "Nova"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowValidarDialog(false)}>Cancelar</Button>
            <Button onClick={validarNota} disabled={processando}>
              {processando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Validar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Transmitir */}
      <Dialog open={showTransmitirDialog} onOpenChange={setShowTransmitirDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transmitir Nota Fiscal</DialogTitle>
            <DialogDescription>
              A transmissao ira enviar a NF-e para o SEFAZ para autorizacao.
              Nota: {notaSelecionada?.numero_nota || "Nova"} - Valor: {formatCurrency(notaSelecionada?.valor_total)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTransmitirDialog(false)}>Cancelar</Button>
            <Button onClick={transmitirNota} disabled={processando} className="bg-blue-600 hover:bg-blue-700">
              {processando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Transmitir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Cancelar */}
      <Dialog open={showCancelarDialog} onOpenChange={setShowCancelarDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-red-600">Cancelar Nota Fiscal</DialogTitle>
            <DialogDescription>
              O cancelamento sera enviado ao SEFAZ. Esta acao nao pode ser desfeita.
              Nota: {notaSelecionada?.numero_nota}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Motivo do Cancelamento (min. 15 caracteres)</Label>
            <Textarea
              value={motivoCancelamento}
              onChange={(e) => setMotivoCancelamento(e.target.value)}
              placeholder="Informe o motivo do cancelamento..."
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelarDialog(false)}>Voltar</Button>
            <Button 
              variant="destructive" 
              onClick={cancelarNota} 
              disabled={processando || motivoCancelamento.length < 15}
            >
              {processando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Confirmar Cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Carta de Correcao */}
      <Dialog open={showCartaCorrecaoDialog} onOpenChange={setShowCartaCorrecaoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Carta de Correcao</DialogTitle>
            <DialogDescription>
              Informe o texto da correcao. Limite de 1000 caracteres.
              Nota: {notaSelecionada?.numero_nota}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Texto da Correcao</Label>
            <Textarea
              value={textoCartaCorrecao}
              onChange={(e) => setTextoCartaCorrecao(e.target.value.slice(0, 1000))}
              placeholder="Descreva a correcao necessaria..."
              rows={4}
            />
            <p className="text-xs text-muted-foreground">{textoCartaCorrecao.length}/1000 caracteres</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCartaCorrecaoDialog(false)}>Cancelar</Button>
            <Button 
              onClick={enviarCartaCorrecao} 
              disabled={processando || textoCartaCorrecao.length < 15}
            >
              {processando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Enviar Carta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Inutilizar */}
      <Dialog open={showInutilizarDialog} onOpenChange={setShowInutilizarDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Inutilizar Numeracao</DialogTitle>
            <DialogDescription>
              Informe a faixa de numeracao a ser inutilizada.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Numero Inicial</Label>
                <Input
                  type="number"
                  value={faixaInutilizar.inicio || ""}
                  onChange={(e) => setFaixaInutilizar(prev => ({ ...prev, inicio: parseInt(e.target.value) || 0 }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Numero Final</Label>
                <Input
                  type="number"
                  value={faixaInutilizar.fim || ""}
                  onChange={(e) => setFaixaInutilizar(prev => ({ ...prev, fim: parseInt(e.target.value) || 0 }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Justificativa (min. 15 caracteres)</Label>
              <Textarea
                value={faixaInutilizar.justificativa}
                onChange={(e) => setFaixaInutilizar(prev => ({ ...prev, justificativa: e.target.value }))}
                placeholder="Motivo da inutilizacao..."
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowInutilizarDialog(false)}>Cancelar</Button>
            <Button 
              onClick={inutilizarNumeracao} 
              disabled={processando || !faixaInutilizar.inicio || !faixaInutilizar.fim || faixaInutilizar.justificativa.length < 15}
            >
              {processando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Inutilizar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Resultado */}
      <Dialog open={showResultadoDialog} onOpenChange={setShowResultadoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className={resultadoAcao.sucesso ? "text-green-600" : "text-red-600"}>
              {resultadoAcao.sucesso ? (
                <span className="flex items-center gap-2"><CheckCircle className="h-5 w-5" /> Sucesso</span>
              ) : (
                <span className="flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Erro</span>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <p className="font-medium">{resultadoAcao.mensagem}</p>
            {resultadoAcao.detalhes && (
              <pre className="text-xs bg-muted p-2 rounded whitespace-pre-wrap">{resultadoAcao.detalhes}</pre>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setShowResultadoDialog(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
