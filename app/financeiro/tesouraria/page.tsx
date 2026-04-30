"use client"

import React from "react"
import { Printer } from "lucide-react" // Declare the Printer variable

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { getEmpresaId } from "@/lib/get-empresa-id"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { getDataBrasil } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Plus, ArrowUpCircle, ArrowDownCircle, Wallet, TrendingUp, TrendingDown, FileText, RefreshCw, Lock, UnlockKeyhole, Loader2, Pencil } from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import MovimentosAgrupados from "@/components/MovimentosAgrupados" // Import the MovimentosAgrupados component

interface Movimento {
  id: string
  tipo: string
  categoria: string
  valor: number
  origem: string
  destino: string
  descricao: string
  observacao: string
  documento: string
  data_movimento: string
  hora_movimento: string
  conferido: boolean
}

interface Fechamento {
  id: string
  data_fechamento: string
  saldo_inicial: number
  total_entradas: number
  total_saidas: number
  saldo_final: number
  status: string
}

interface LocalCobranca {
  id: string
  nome: string
  codigo: string
  saldo_inicial: number
  saldo_atual: number
  data_saldo_inicial: string | null
  filial_id?: string
  compartilhado?: boolean
  ativo?: boolean
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

export default function TesourariaPage() {
  useBlockBrowserKeys()
  const [movimentos, setMovimentos] = useState<Movimento[]>([])
  const [fechamentoHoje, setFechamentoHoje] = useState<Fechamento | null>(null)
  const [fechamentoAnterior, setFechamentoAnterior] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [dataFiltro, setDataFiltro] = useState(format(new Date(), "yyyy-MM-dd"))
  const [modalAberto, setModalAberto] = useState(false)
  const [modalFechamento, setModalFechamento] = useState(false)
  const [tipoMovimento, setTipoMovimento] = useState<"entrada" | "saida">("entrada")
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [locaisCobranca, setLocaisCobranca] = useState<LocalCobranca[]>([])
  const [locaisCobrancaFiltrados, setLocaisCobrancaFiltrados] = useState<LocalCobranca[]>([])
  const [localSelecionado, setLocalSelecionado] = useState<string>("")
  const [localCobrancaId, setLocalCobrancaId] = useState<string | null>(null)
  const [saldoFilial, setSaldoFilial] = useState<{ saldo_inicial: number; saldo_atual: number; data_saldo_inicial: string | null } | null>(null)
  
  const [novoMovimento, setNovoMovimento] = useState({
    categoria: "",
    valor: "",
    origem: "",
    destino: "",
    descricao: "",
    observacao: "",
    documento: ""
  })

  const [valorConferido, setValorConferido] = useState("")
  const [observacoesFechamento, setObservacoesFechamento] = useState("")
  const [isAdmin, setIsAdmin] = useState(false)
  const [reabrindoCaixa, setReabrindoCaixa] = useState(false)
  
  // Estado para editar local de cobranca de um movimento
  const [modalEditarLocal, setModalEditarLocal] = useState(false)
  const [movimentoEditando, setMovimentoEditando] = useState<any>(null)
  const [novoLocalCobranca, setNovoLocalCobranca] = useState("")
  const [salvandoEdicao, setSalvandoEdicao] = useState(false)
  
  // Estado para transferencia de numerarios entre filiais
  const [modalTransferencia, setModalTransferencia] = useState(false)
  const [tipoDestinoTransferencia, setTipoDestinoTransferencia] = useState<"filial" | "local">("filial")
  const [transferencia, setTransferencia] = useState({
    filialDestino: "",
    localDestinoId: "",
    valor: "",
    observacao: ""
  })
  const [salvandoTransferencia, setSalvandoTransferencia] = useState(false)

  // Filtrar locais de cobrança quando filial muda
  // Locais compartilhados aparecem para TODAS as filiais
  useEffect(() => {
    const filtrados = locaisCobranca.filter((l: any) => {
      // Filtrar inativos (se o campo ativo existir e for false)
      if (l.ativo === false) return false
      // Se nao tem filial selecionada ou e "todas", mostra todos
      if (!filialSelecionada || filialSelecionada === "todas") return true
      // Se compartilhado = true ou null/undefined, mostra para todas as filiais
      if (l.compartilhado === true || l.compartilhado === null || l.compartilhado === undefined) return true
      // Se filial_id é null, considera compartilhado (legado)
      if (!l.filial_id) return true
      // Se nao e compartilhado, so mostra se a filial do local e a selecionada
      if (l.filial_id === filialSelecionada) return true
      return false
    })
    setLocaisCobrancaFiltrados(filtrados)
    // Se o local selecionado não está disponível, selecionar o primeiro
    if (localSelecionado && !filtrados.find(l => l.id === localSelecionado)) {
      setLocalSelecionado(filtrados[0]?.id || "")
    } else if (!localSelecionado && filtrados.length > 0) {
      setLocalSelecionado(filtrados[0]?.id || "")
    }
  }, [filialSelecionada, locaisCobranca, localSelecionado])

  useEffect(() => {
    carregarDados()
  }, [dataFiltro, localSelecionado, filialSelecionada])

  const carregarDados = async () => {
    setLoading(true)
    const supabase = createBrowserClient()
    
    // Buscar empresa usando função centralizada
    const { empresaId: empId, userId, error: empresaError } = await getEmpresaId()
    
    if (empresaError || !empId) {
      console.error("Erro ao buscar empresa:", empresaError)
      setLoading(false)
      return
    }
    
    setEmpresaId(empId)
    
    // Verificar nivel de acesso do operador
    if (userId) {
      const { data: operador } = await supabase
        .from("operadores")
        .select("nivel_acesso")
        .eq("id", userId)
        .maybeSingle()
      
      if (operador && (operador.nivel_acesso === "GERENTE" || operador.nivel_acesso === "ADMINISTRADOR")) {
        setIsAdmin(true)
      }
    }
    
    // Buscar filiais da empresa
    const { data: filiaisData } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empId)
      .eq("ativa", true)
      .order("codigo")
    
    setFiliais(filiaisData || [])
    
    // Se nenhuma filial selecionada, selecionar a primeira
    if (!filialSelecionada && filiaisData && filiaisData.length > 0) {
      setFilialSelecionada(filiaisData[0].id)
    }
    
    // Buscar TODOS os locais de cobranca da empresa
    const { data: locais, error: locaisError } = await supabase
      .from("locais_cobranca")
      .select("id, nome, codigo, saldo_inicial, saldo_atual, data_saldo_inicial, filial_id, compartilhado, ativo")
      .eq("empresa_id", empId)
      .eq("ativo", true)
      .order("codigo")
    
    if (locaisError) {
      console.error("Erro ao buscar locais:", locaisError.message)
    }
    setLocaisCobranca(locais || [])
    
    // Buscar movimentos do dia (da nova tabela movimentos_cobranca se tiver local selecionado)
    if (localSelecionado) {
      let queryMovimentos = supabase
        .from("movimentos_cobranca")
        .select("*, filiais(nome)")
        .eq("empresa_id", empId)
        .eq("local_cobranca_id", localSelecionado)
        .gte("data_movimento", `${dataFiltro}T00:00:00`)
        .lte("data_movimento", `${dataFiltro}T23:59:59`)
      
      // IMPORTANTE: Filtrar por filial se selecionada (locais compartilhados tem saldos por filial)
      if (filialSelecionada && filialSelecionada !== "todas") {
        queryMovimentos = queryMovimentos.eq("filial_id", filialSelecionada)
      }
      
      const { data: movs } = await queryMovimentos.order("data_movimento", { ascending: false })
      
      // Mapear para o formato esperado
      const movimentosMapeados = (movs || []).map((m: any) => ({
        id: m.id,
        tipo: m.tipo === "CREDITO" ? "entrada" : "saida",
        categoria: m.origem || "manual",
        valor: m.valor,
        origem: m.filiais?.nome || "",
        destino: "",
        descricao: m.descricao || "",
        observacao: m.motivo || "",
        documento: m.documento_id || "",
        data_movimento: m.data_movimento?.split("T")[0],
        hora_movimento: m.data_movimento ? format(new Date(m.data_movimento), "HH:mm:ss", { locale: ptBR }) : "",
        conferido: false,
        local_cobranca_id: m.local_cobranca_id
      }))
      
      setMovimentos(movimentosMapeados)
    } else {
      // Fallback para tabela antiga
      const { data: movs } = await supabase
        .from("tesouraria_movimentos")
        .select("*")
        .eq("empresa_id", empId)
        .eq("data_movimento", dataFiltro)
        .order("hora_movimento", { ascending: false })
      
      setMovimentos(movs || [])
    }
    
    // Buscar saldo da filial para o local selecionado (tabela saldos_local_cobranca)
    if (localSelecionado && filialSelecionada && filialSelecionada !== "todas") {
      const { data: saldoData } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_inicial, saldo_atual, data_saldo_inicial")
        .eq("local_cobranca_id", localSelecionado)
        .eq("filial_id", filialSelecionada)
        .maybeSingle()
      
      setSaldoFilial(saldoData || null)
    } else {
      setSaldoFilial(null)
    }
    
    // Buscar fechamento do dia filtrando por filial e local
    let queryFech = supabase
      .from("tesouraria_fechamentos")
      .select("*")
      .eq("empresa_id", empId)
      .eq("data_fechamento", dataFiltro)
    
    if (localSelecionado) {
      queryFech = queryFech.eq("local_cobranca_id", localSelecionado)
    }
    if (filialSelecionada && filialSelecionada !== "todas") {
      queryFech = queryFech.eq("filial_id", filialSelecionada)
    }
    
    const { data: fech } = await queryFech.maybeSingle()
    setFechamentoHoje(fech)
    
    // Buscar fechamento mais recente ANTES da data atual (para saldo inicial)
    let queryFechAnt = supabase
      .from("tesouraria_fechamentos")
      .select("*")
      .eq("empresa_id", empId)
      .lt("data_fechamento", dataFiltro)
      .eq("status", "fechado")
      .order("data_fechamento", { ascending: false })
      .limit(1)
    
    if (localSelecionado) {
      queryFechAnt = queryFechAnt.eq("local_cobranca_id", localSelecionado)
    }
    if (filialSelecionada && filialSelecionada !== "todas") {
      queryFechAnt = queryFechAnt.eq("filial_id", filialSelecionada)
    }
    
    const { data: fechAnt } = await queryFechAnt.maybeSingle()
    setFechamentoAnterior(fechAnt)

    setLoading(false)
  }

  const calcularTotais = () => {
    // Usar saldo da filial (tabela saldos_local_cobranca) se disponivel
    // Senao, usar saldo global do local de cobranca
    const localAtual = locaisCobranca.find(l => l.id === localSelecionado)
    
    const dataSaldoInicial = saldoFilial?.data_saldo_inicial || localAtual?.data_saldo_inicial || null
    
    // Se a data do filtro e anterior a data de inicio de saldo, nao ha controle
    if (dataSaldoInicial && dataFiltro < dataSaldoInicial) {
      return {
        entradas: 0,
        saidas: 0,
        saldoInicial: 0,
        saldoFinal: 0,
        semControle: true
      }
    }
    
    const entradas = movimentos.filter(m => m.tipo === "entrada").reduce((acc, m) => acc + Number(m.valor), 0)
    const saidas = movimentos.filter(m => m.tipo === "saida").reduce((acc, m) => acc + Number(m.valor), 0)
    
    // Saldo: priorizar saldoFilial (por filial) sobre saldo global
    const saldoInicialCadastrado = saldoFilial?.saldo_inicial ?? localAtual?.saldo_inicial ?? 0
    
    // Saldo inicial do dia:
    // 1. Se o dia atual tem fechamento, usa o saldo_inicial do fechamento
    // 2. Se existe fechamento de dia anterior, usa o saldo_final desse fechamento
    // 3. Senao, usa o saldo_inicial cadastrado
    let saldoInicial: number
    if (fechamentoHoje?.saldo_inicial !== undefined && fechamentoHoje?.saldo_inicial !== null) {
      saldoInicial = fechamentoHoje.saldo_inicial
    } else if (fechamentoAnterior?.saldo_final !== undefined && fechamentoAnterior?.saldo_final !== null) {
      saldoInicial = fechamentoAnterior.saldo_final
    } else {
      saldoInicial = saldoInicialCadastrado
    }
    
    return {
      entradas,
      saidas,
      saldoInicial,
      saldoFinal: saldoInicial + entradas - saidas,
      semControle: false
    }
  }

  const salvarMovimento = async () => {
    if (!empresaId || !novoMovimento.valor || !novoMovimento.categoria || !localSelecionado) return
    
    const supabase = createBrowserClient()
    // Tratar virgula como separador decimal
    const valor = parseFloat(novoMovimento.valor.replace(",", "."))
    const tipoMov = tipoMovimento === "entrada" ? "CREDITO" : "DEBITO"
    
    // Buscar saldo atual por filial (saldos_local_cobranca) ou global (locais_cobranca)
    let saldoAnterior = 0
    const filialId = filialSelecionada && filialSelecionada !== "todas" ? filialSelecionada : null
    
    if (filialId) {
      const { data: saldoData } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_atual")
        .eq("local_cobranca_id", localSelecionado)
        .eq("filial_id", filialId)
        .maybeSingle()
      saldoAnterior = saldoData?.saldo_atual || 0
    } else {
      const { data: localData } = await supabase
        .from("locais_cobranca")
        .select("saldo_atual")
        .eq("id", localSelecionado)
        .maybeSingle()
      saldoAnterior = localData?.saldo_atual || 0
    }
    
    const saldoPosterior = tipoMov === "CREDITO" ? saldoAnterior + valor : saldoAnterior - valor
    
    const { error } = await supabase
      .from("movimentos_cobranca")
      .insert({
        empresa_id: empresaId,
        local_cobranca_id: localSelecionado,
        filial_id: filialSelecionada && filialSelecionada !== "todas" ? filialSelecionada : null,
        tipo: tipoMov,
        valor: valor,
        saldo_anterior: saldoAnterior,
        saldo_posterior: saldoPosterior,
        data_movimento: `${dataFiltro}T12:00:00`,
        descricao: `${novoMovimento.descricao || novoMovimento.categoria}${novoMovimento.documento ? ` - Doc: ${novoMovimento.documento}` : ""}`,
        origem: novoMovimento.categoria.toUpperCase(),
        documento_id: null,
        operador_id: null,
      })
    
    if (!error) {
      // Atualizar saldo_atual por filial ou global
      if (filialId) {
        await supabase
          .from("saldos_local_cobranca")
          .update({ saldo_atual: saldoPosterior })
          .eq("local_cobranca_id", localSelecionado)
          .eq("filial_id", filialId)
      }
      // Sempre atualizar o saldo global tambem (soma de todas as filiais)
      const { data: todosSaldos } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_atual")
        .eq("local_cobranca_id", localSelecionado)
      const somaGlobal = (todosSaldos || []).reduce((acc, s) => acc + (s.saldo_atual || 0), 0)
      await supabase
        .from("locais_cobranca")
        .update({ saldo_atual: somaGlobal })
        .eq("id", localSelecionado)
      
      setModalAberto(false)
      setNovoMovimento({ categoria: "", valor: "", origem: "", destino: "", descricao: "", observacao: "", documento: "" })
      carregarDados()
    }
  }

  const fecharDia = async () => {
    if (!empresaId || !localSelecionado) return
    
    const supabase = createBrowserClient()
    const totais = calcularTotais()
    const valorConf = parseFloat(valorConferido) || 0
    const filialId = filialSelecionada && filialSelecionada !== "todas" ? filialSelecionada : null
    
    const fechamento = {
      empresa_id: empresaId,
      filial_id: filialId,
      local_cobranca_id: localSelecionado,
      data_fechamento: dataFiltro,
      saldo_inicial: totais.saldoInicial,
      total_entradas: totais.entradas,
      total_saidas: totais.saidas,
      saldo_final: totais.saldoFinal,
      valor_conferido: valorConf,
      diferenca: valorConf - totais.saldoFinal,
      observacoes: observacoesFechamento,
      status: "fechado",
      fechado_em: getDataBrasil()
    }
    
    if (fechamentoHoje) {
      await supabase
        .from("tesouraria_fechamentos")
        .update(fechamento)
        .eq("id", fechamentoHoje.id)
    } else {
      await supabase
        .from("tesouraria_fechamentos")
        .insert(fechamento)
    }
    
    setModalFechamento(false)
    carregarDados()
  }

  // Funcao para reabrir o caixa (apenas admin)
  const reabrirCaixa = async () => {
    if (!isAdmin || !fechamentoHoje) {
      alert("Acesso negado! Apenas administradores podem reabrir o caixa.")
      return
    }
    
    if (!confirm("Tem certeza que deseja reabrir este caixa? Esta acao permite novas movimentacoes.")) {
      return
    }
    
    setReabrindoCaixa(true)
    const supabase = createBrowserClient()
    
    const { error } = await supabase
      .from("tesouraria_fechamentos")
      .update({ status: "aberto" })
      .eq("id", fechamentoHoje.id)
    
    setReabrindoCaixa(false)
    
    if (error) {
      alert("Erro ao reabrir caixa: " + error.message)
    } else {
      alert("Caixa reaberto com sucesso!")
      carregarDados()
    }
  }

  // Funcao para abrir modal de edicao de local de cobranca (apenas admin)
  const abrirEditarLocal = (movimento: any) => {
    if (!isAdmin) {
      alert("Acesso negado! Apenas administradores podem alterar o local de cobranca.")
      return
    }
    setMovimentoEditando(movimento)
    setNovoLocalCobranca(movimento.local_cobranca_id || localSelecionado)
    setModalEditarLocal(true)
  }

  // Funcao para alterar local de cobranca de um movimento
  const alterarLocalCobranca = async () => {
    if (!movimentoEditando || !novoLocalCobranca) {
      alert("Selecione o novo local de cobranca")
      return
    }
    
    if (novoLocalCobranca === movimentoEditando.local_cobranca_id) {
      alert("O local de cobranca selecionado e o mesmo do movimento atual")
      return
    }
    
    if (!confirm("Tem certeza que deseja transferir este movimento para outro local de cobranca?")) {
      return
    }
    
    setSalvandoEdicao(true)
    const supabase = createBrowserClient()
    
    // Atualizar na tabela movimentos_cobranca (que tem local_cobranca_id)
    const { error } = await supabase
      .from("movimentos_cobranca")
      .update({ local_cobranca_id: novoLocalCobranca })
      .eq("id", movimentoEditando.id)
    
    setSalvandoEdicao(false)
    
    if (error) {
      alert("Erro ao alterar local de cobranca: " + error.message)
    } else {
      alert("Local de cobranca alterado com sucesso!")
      setModalEditarLocal(false)
      setMovimentoEditando(null)
      carregarDados()
    }
  }

  // Funcao para realizar transferencia de numerarios entre filiais ou locais
  const salvarTransferencia = async () => {
    const destinoValido = tipoDestinoTransferencia === "filial" 
      ? transferencia.filialDestino 
      : transferencia.localDestinoId
    
    if (!empresaId || !transferencia.valor || !destinoValido || !localSelecionado) {
      alert("Preencha todos os campos obrigatorios")
      return
    }
    
    if (tipoDestinoTransferencia === "filial" && transferencia.filialDestino === filialSelecionada) {
      alert("A filial de destino deve ser diferente da filial de origem")
      return
    }
    
    if (tipoDestinoTransferencia === "local" && transferencia.localDestinoId === localSelecionado) {
      alert("O local de destino deve ser diferente do local de origem")
      return
    }
    
    setSalvandoTransferencia(true)
    const supabase = createBrowserClient()
    const valor = parseFloat(transferencia.valor.replace(",", "."))
    const filialOrigem = filialSelecionada
    const filialOrigemNome = filiais.find(f => f.id === filialOrigem)?.nome || ""
    const observacao = transferencia.observacao || ""
    
    // Definir destino baseado no tipo selecionado
    let filialDestino: string
    let localDestino: string
    let descricaoBase: string
    
    if (tipoDestinoTransferencia === "filial") {
      filialDestino = transferencia.filialDestino
      localDestino = localSelecionado // Mesmo local, filial diferente
      const filialDestinoNome = filiais.find(f => f.id === filialDestino)?.nome || ""
      descricaoBase = `Transferencia de Numerarios - ${filialOrigemNome} para ${filialDestinoNome}`
    } else {
      filialDestino = filialOrigem // Mesma filial, local diferente
      localDestino = transferencia.localDestinoId
      const localDestinoNome = locaisCobranca.find(l => l.id === localDestino)?.nome || ""
      const localOrigemNome = locaisCobranca.find(l => l.id === localSelecionado)?.nome || ""
      descricaoBase = `Transferencia entre Locais - ${localOrigemNome} para ${localDestinoNome}`
    }
    
    try {
      // 1. Buscar saldo atual da filial de ORIGEM
      const { data: saldoOrigem } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_atual")
        .eq("local_cobranca_id", localSelecionado)
        .eq("filial_id", filialOrigem)
        .maybeSingle()
      const saldoAnteriorOrigem = saldoOrigem?.saldo_atual || 0
      const saldoPosteriorOrigem = saldoAnteriorOrigem - valor
      
      // 2. Registrar SAIDA na filial de origem
      const { error: errOrigem } = await supabase
        .from("movimentos_cobranca")
        .insert({
          empresa_id: empresaId,
          local_cobranca_id: localSelecionado,
          filial_id: filialOrigem,
          tipo: "DEBITO",
          valor: valor,
          saldo_anterior: saldoAnteriorOrigem,
          saldo_posterior: saldoPosteriorOrigem,
          data_movimento: `${dataFiltro}T12:00:00`,
          descricao: `${descricaoBase}${observacao ? ` - ${observacao}` : ""}`,
          origem: "TRANSFERENCIA_SAIDA",
          documento_id: null,
          operador_id: null,
        })
      
      if (errOrigem) throw errOrigem
      
      // 3. Atualizar saldo da filial de origem
      await supabase
        .from("saldos_local_cobranca")
        .update({ saldo_atual: saldoPosteriorOrigem })
        .eq("local_cobranca_id", localSelecionado)
        .eq("filial_id", filialOrigem)
      
      // 4. Buscar saldo atual da filial de DESTINO
      const { data: saldoDestino } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_atual")
        .eq("local_cobranca_id", localDestino)
        .eq("filial_id", filialDestino)
        .maybeSingle()
      const saldoAnteriorDestino = saldoDestino?.saldo_atual || 0
      const saldoPosteriorDestino = saldoAnteriorDestino + valor
      
      // 5. Registrar ENTRADA na filial de destino
      const { error: errDestino } = await supabase
        .from("movimentos_cobranca")
        .insert({
          empresa_id: empresaId,
          local_cobranca_id: localDestino,
          filial_id: filialDestino,
          tipo: "CREDITO",
          valor: valor,
          saldo_anterior: saldoAnteriorDestino,
          saldo_posterior: saldoPosteriorDestino,
          data_movimento: `${dataFiltro}T12:00:00`,
          descricao: `${descricaoBase}${observacao ? ` - ${observacao}` : ""}`,
          origem: "TRANSFERENCIA_ENTRADA",
          documento_id: null,
          operador_id: null,
        })
      
      if (errDestino) throw errDestino
      
      // 6. Atualizar saldo da filial de destino
      await supabase
        .from("saldos_local_cobranca")
        .upsert({
          local_cobranca_id: localDestino,
          filial_id: filialDestino,
          saldo_atual: saldoPosteriorDestino,
          saldo_inicial: saldoAnteriorDestino
        }, { onConflict: "local_cobranca_id,filial_id" })
      
      alert("Transferencia realizada com sucesso!")
      setModalTransferencia(false)
      setTransferencia({ filialDestino: "", localDestinoId: "", valor: "", observacao: "" })
      setTipoDestinoTransferencia("filial")
      carregarDados()
    } catch (error: any) {
      alert("Erro ao realizar transferencia: " + error.message)
    }
    
    setSalvandoTransferencia(false)
  }

  const totais = calcularTotais()
  const diaFechado = fechamentoHoje?.status === "fechado"

  const categoriasEntrada = [
    { value: "sangria_caixa", label: "Sangria de Caixa" },
    { value: "recebimento", label: "Recebimento" },
    { value: "deposito", label: "Depósito" },
    { value: "transferencia_entrada", label: "Transferência Recebida" },
    { value: "outros_entrada", label: "Outros" }
  ]

  const categoriasSaida = [
    { value: "pagamento", label: "Pagamento" },
    { value: "saque", label: "Saque" },
    { value: "transferencia_saida", label: "Transferência Enviada" },
    { value: "deposito_banco", label: "Depósito em Banco" },
    { value: "outros_saida", label: "Outros" }
  ]

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/dashboard?module=8&level=submenus">
                <Button variant="ghost" size="icon">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="bg-emerald-500 p-2 rounded-lg">
                  <Wallet className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Movto das Contas</h1>
                  <p className="text-sm text-muted-foreground">Movimento por Local de Cobranca</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {filiais.length > 0 && (
                <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                  <SelectTrigger className="w-44">
                    <SelectValue placeholder="Todas Filiais" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas Filiais</SelectItem>
                    {filiais.map((filial) => (
                      <SelectItem key={filial.id} value={filial.id}>
                        {filial.codigo} - {filial.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Select value={localSelecionado} onValueChange={setLocalSelecionado}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Selecione a conta" />
                </SelectTrigger>
                <SelectContent>
                  {locaisCobrancaFiltrados.map((local) => (
                    <SelectItem key={local.id} value={local.id}>
                      {local.codigo} - {local.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="date"
                value={dataFiltro}
                onChange={(e) => setDataFiltro(e.target.value)}
                className="w-40"
              />
              <Button variant="outline" onClick={carregarDados}>
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4 mr-2" />
                Imprimir
              </Button>
              <Link href={`/financeiro/tesouraria/extrato?local=${localSelecionado}&data=${dataFiltro}`}>
                <Button variant="outline">
                  <FileText className="h-4 w-4 mr-2" />
                  Extrato
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* Aviso se data anterior ao inicio do controle de saldo */}
        {totais.semControle && (
          <div className="mb-6 p-4 border border-amber-300 bg-amber-50 rounded-lg">
            <p className="text-amber-800 font-medium">
              O controle de saldo deste local de cobranca so existe a partir da data de inicio de saldo configurada no cadastro.
            </p>
            <p className="text-amber-700 text-sm mt-1">
              A data selecionada e anterior ao inicio do controle. Selecione uma data igual ou posterior para visualizar os movimentos.
            </p>
          </div>
        )}
        
        {/* Cards de Resumo */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Saldo Inicial</p>
                  <p className="text-2xl font-bold">R$ {totais.saldoInicial.toFixed(2)}</p>
                </div>
                <Wallet className="h-8 w-8 text-gray-400" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-green-200 bg-green-50/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-600">Total Entradas</p>
                  <p className="text-2xl font-bold text-green-600">R$ {totais.entradas.toFixed(2)}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-red-200 bg-red-50/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-red-600">Total Saídas</p>
                  <p className="text-2xl font-bold text-red-600">R$ {totais.saidas.toFixed(2)}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-blue-200 bg-blue-50/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-600">Saldo Final</p>
                  <p className="text-2xl font-bold text-blue-600">R$ {totais.saldoFinal.toFixed(2)}</p>
                </div>
                <Wallet className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Status do Dia */}
        {diaFechado && (
          <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Lock className="h-5 w-5 text-amber-600" />
              <span className="text-amber-800 font-medium">Este dia já foi fechado. Não é possível adicionar novos movimentos.</span>
            </div>
            {isAdmin && (
              <Button
                onClick={reabrirCaixa}
                disabled={reabrindoCaixa}
                variant="outline"
                size="sm"
                className="border-amber-500 text-amber-700 hover:bg-amber-100"
              >
                {reabrindoCaixa ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <UnlockKeyhole className="h-4 w-4 mr-2" />
                )}
                Reabrir Caixa
              </Button>
            )}
          </div>
        )}

        {/* Botões de Ação */}
        {!diaFechado && (
          <div className="flex gap-2 mb-6">
            <Button 
              onClick={() => { setTipoMovimento("entrada"); setModalAberto(true) }}
              className="bg-green-600 hover:bg-green-700"
            >
              <ArrowUpCircle className="h-4 w-4 mr-2" />
              Nova Entrada
            </Button>
            <Button 
              onClick={() => { setTipoMovimento("saida"); setModalAberto(true) }}
              variant="destructive"
            >
              <ArrowDownCircle className="h-4 w-4 mr-2" />
              Nova Saída
            </Button>
            <Button 
              onClick={() => setModalTransferencia(true)}
              className="bg-purple-600 hover:bg-purple-700"
              disabled={filiais.length < 2}
              title={filiais.length < 2 ? "Necessário ter mais de uma filial" : ""}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Transferência de Numerários
            </Button>
            <div className="flex-1" />
            <Button onClick={() => setModalFechamento(true)} variant="outline">
              <Lock className="h-4 w-4 mr-2" />
              Fechar Dia
            </Button>
          </div>
        )}

        {/* Tabela de Movimentos */}
        <Card>
          <CardHeader>
            <CardTitle>
              Movimentos do Dia - {format(new Date(dataFiltro + "T12:00:00"), "dd/MM/yyyy", { locale: ptBR })}
              {localSelecionado && locaisCobranca.find(l => l.id === localSelecionado) && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({locaisCobranca.find(l => l.id === localSelecionado)?.nome})
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Hora</TableHead>
                  <TableHead className="w-24">Tipo</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Origem/Destino</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  {isAdmin && <TableHead className="w-16 text-center">Ações</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">Carregando...</TableCell>
                  </TableRow>
                ) : movimentos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      Nenhum movimento registrado neste dia
                    </TableCell>
                  </TableRow>
                ) : (
                  <MovimentosAgrupados movimentos={movimentos} isAdmin={isAdmin} onEditarLocal={abrirEditarLocal} />
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Modal Novo Movimento */}
      <Dialog open={modalAberto} onOpenChange={setModalAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className={tipoMovimento === "entrada" ? "text-green-600" : "text-red-600"}>
              {tipoMovimento === "entrada" ? "Nova Entrada" : "Nova Saída"}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Informacao da Filial e Local */}
            <div className="grid grid-cols-2 gap-4 p-3 bg-muted/50 rounded-lg">
              <div>
                <Label className="text-xs text-muted-foreground">Filial</Label>
                <p className="text-sm font-medium">
                  {filiais.find(f => f.id === filialSelecionada)
                    ? `${filiais.find(f => f.id === filialSelecionada)?.codigo} - ${filiais.find(f => f.id === filialSelecionada)?.nome}`
                    : "Todas"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Local de Cobranca</Label>
                <p className="text-sm font-medium">
                  {locaisCobrancaFiltrados.find(l => l.id === localSelecionado)
                    ? `${locaisCobrancaFiltrados.find(l => l.id === localSelecionado)?.codigo} - ${locaisCobrancaFiltrados.find(l => l.id === localSelecionado)?.nome}`
                    : "-"}
                </p>
              </div>
            </div>
            
            <div>
              <Label>Categoria *</Label>
              <Select value={novoMovimento.categoria} onValueChange={(v) => setNovoMovimento(prev => ({ ...prev, categoria: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a categoria" />
                </SelectTrigger>
                <SelectContent>
                  {(tipoMovimento === "entrada" ? categoriasEntrada : categoriasSaida).map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label>Valor *</Label>
              <Input
                type="number"
                step="0.01"
                value={novoMovimento.valor}
                onChange={(e) => setNovoMovimento(prev => ({ ...prev, valor: e.target.value }))}
                placeholder="0,00"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Origem</Label>
                <Input
                  value={novoMovimento.origem}
                  onChange={(e) => setNovoMovimento(prev => ({ ...prev, origem: e.target.value }))}
                  placeholder="Ex: Caixa 01"
                />
              </div>
              <div>
                <Label>Destino</Label>
                <Input
                  value={novoMovimento.destino}
                  onChange={(e) => setNovoMovimento(prev => ({ ...prev, destino: e.target.value }))}
                  placeholder="Ex: Tesouraria"
                />
              </div>
            </div>
            
            <div>
              <Label>Descrição</Label>
              <Input
                value={novoMovimento.descricao}
                onChange={(e) => setNovoMovimento(prev => ({ ...prev, descricao: e.target.value }))}
                placeholder="Descrição do movimento"
              />
            </div>
            
            <div>
              <Label>Documento/Comprovante</Label>
              <Input
                value={novoMovimento.documento}
                onChange={(e) => setNovoMovimento(prev => ({ ...prev, documento: e.target.value }))}
                placeholder="Número do documento"
              />
            </div>
            
            <div>
              <Label>Observação</Label>
              <Textarea
                value={novoMovimento.observacao}
                onChange={(e) => setNovoMovimento(prev => ({ ...prev, observacao: e.target.value }))}
                placeholder="Observações adicionais"
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalAberto(false)}>Cancelar</Button>
            <Button 
              onClick={salvarMovimento}
              className={tipoMovimento === "entrada" ? "bg-green-600 hover:bg-green-700" : ""}
              variant={tipoMovimento === "saida" ? "destructive" : "default"}
            >
              Salvar {tipoMovimento === "entrada" ? "Entrada" : "Saída"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Fechamento */}
      <Dialog open={modalFechamento} onOpenChange={setModalFechamento}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fechamento do Dia</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span>Saldo Inicial:</span>
                <span className="font-medium">R$ {totais.saldoInicial.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-green-600">
                <span>Total Entradas:</span>
                <span className="font-medium">+ R$ {totais.entradas.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Total Saídas:</span>
                <span className="font-medium">- R$ {totais.saidas.toFixed(2)}</span>
              </div>
              <hr />
              <div className="flex justify-between text-lg font-bold">
                <span>Saldo Final (Sistema):</span>
                <span className="text-blue-600">R$ {totais.saldoFinal.toFixed(2)}</span>
              </div>
            </div>
            
            <div>
              <Label>Valor Conferido (contado fisicamente)</Label>
              <Input
                type="number"
                step="0.01"
                value={valorConferido}
                onChange={(e) => setValorConferido(e.target.value)}
                placeholder="0,00"
              />
              {valorConferido && (
                <p className={`text-sm mt-1 ${parseFloat(valorConferido) === totais.saldoFinal ? "text-green-600" : "text-red-600"}`}>
                  Diferença: R$ {(parseFloat(valorConferido) - totais.saldoFinal).toFixed(2)}
                </p>
              )}
            </div>
            
            <div>
              <Label>Observações</Label>
              <Textarea
                value={observacoesFechamento}
                onChange={(e) => setObservacoesFechamento(e.target.value)}
                placeholder="Observações sobre o fechamento"
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalFechamento(false)}>Cancelar</Button>
            <Button onClick={fecharDia}>
              <Lock className="h-4 w-4 mr-2" />
              Confirmar Fechamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Alterar Local de Cobranca (Admin) */}
      <Dialog open={modalEditarLocal} onOpenChange={setModalEditarLocal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-blue-600">Alterar Local de Cobrança</DialogTitle>
            <DialogDescription>
              Transferir este movimento para outro local de cobrança. Esta ação requer permissão de administrador.
            </DialogDescription>
          </DialogHeader>
          
          {movimentoEditando && (
            <div className="space-y-4">
              {/* Informações do movimento */}
              <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Tipo:</span>
                  <Badge variant={movimentoEditando.tipo === "entrada" ? "default" : "destructive"} className={movimentoEditando.tipo === "entrada" ? "bg-green-500" : ""}>
                    {movimentoEditando.tipo === "entrada" ? "Entrada" : "Saída"}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Categoria:</span>
                  <span className="font-medium capitalize">{movimentoEditando.categoria?.replace(/_/g, " ")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Descrição:</span>
                  <span className="font-medium">{movimentoEditando.descricao || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Valor:</span>
                  <span className={`font-bold ${movimentoEditando.tipo === "entrada" ? "text-green-600" : "text-red-600"}`}>
                    R$ {Number(movimentoEditando.valor).toFixed(2)}
                  </span>
                </div>
              </div>
              
              {/* Novo Local de Cobrança */}
              <div>
                <Label className="font-semibold">Novo Local de Cobrança *</Label>
                <Select value={novoLocalCobranca} onValueChange={setNovoLocalCobranca}>
                  <SelectTrigger className="mt-2">
                    <SelectValue placeholder="Selecione o novo local" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.map((local: any) => (
                      <SelectItem key={local.id} value={local.id}>
                        {local.codigo} - {local.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  Selecione o local correto para onde este movimento deve ser transferido.
                </p>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalEditarLocal(false)}>Cancelar</Button>
            <Button onClick={alterarLocalCobranca} disabled={salvandoEdicao} className="bg-blue-600 hover:bg-blue-700">
              {salvandoEdicao ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Pencil className="h-4 w-4 mr-2" />
                  Confirmar Alteração
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Transferência de Numerários */}
      <Dialog open={modalTransferencia} onOpenChange={setModalTransferencia}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-purple-600 flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              Transferência de Numerários
            </DialogTitle>
            <DialogDescription>
              Transferir valores entre filiais ou locais de cobrança. Será registrada uma saída na origem e uma entrada no destino.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Filial de Origem */}
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <Label className="text-red-700 font-semibold text-sm">Filial de Origem (Saída)</Label>
              <p className="text-red-800 font-medium mt-1">
                {filiais.find(f => f.id === filialSelecionada)?.codigo} - {filiais.find(f => f.id === filialSelecionada)?.nome || "Selecione uma filial"}
              </p>
              <p className="text-xs text-red-600 mt-1">Local: {locaisCobrancaFiltrados.find(l => l.id === localSelecionado)?.nome}</p>
            </div>
            
            {/* Seletor de Tipo de Destino */}
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg space-y-3">
              <Label className="text-green-700 font-semibold text-sm">Destino da Transferência (Entrada) *</Label>
              
              {/* Opcoes de destino */}
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipoDestino"
                    checked={tipoDestinoTransferencia === "filial"}
                    onChange={() => {
                      setTipoDestinoTransferencia("filial")
                      setTransferencia(prev => ({ ...prev, localDestinoId: "" }))
                    }}
                    className="w-4 h-4 text-green-600"
                  />
                  <span className="text-sm font-medium text-green-800">Filial</span>
                </label>
                
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="tipoDestino"
                    checked={tipoDestinoTransferencia === "local"}
                    onChange={() => {
                      setTipoDestinoTransferencia("local")
                      setTransferencia(prev => ({ ...prev, filialDestino: "" }))
                    }}
                    className="w-4 h-4 text-green-600"
                  />
                  <span className="text-sm font-medium text-green-800">Local de Cobrança (Local de Pagamento)</span>
                </label>
              </div>
              
              {/* Select de Filial */}
              {tipoDestinoTransferencia === "filial" && (
                <Select 
                  value={transferencia.filialDestino} 
                  onValueChange={(v) => setTransferencia(prev => ({ ...prev, filialDestino: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a filial de destino" />
                  </SelectTrigger>
                  <SelectContent>
                    {filiais.filter(f => f.id !== filialSelecionada).map((filial) => (
                      <SelectItem key={filial.id} value={filial.id}>
                        {filial.codigo} - {filial.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              
              {/* Select de Local de Cobrança */}
              {tipoDestinoTransferencia === "local" && (
                <Select 
                  value={transferencia.localDestinoId} 
                  onValueChange={(v) => setTransferencia(prev => ({ ...prev, localDestinoId: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o local de destino" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.filter(l => l.id !== localSelecionado && l.ativo !== false).map((local) => (
                      <SelectItem key={local.id} value={local.id}>
                        {local.codigo} - {local.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            
            {/* Valor */}
            <div>
              <Label className="font-semibold">Valor da Transferência *</Label>
              <Input
                type="text"
                placeholder="0,00"
                value={transferencia.valor}
                onChange={(e) => setTransferencia(prev => ({ ...prev, valor: e.target.value }))}
                className="mt-2 text-lg font-bold"
              />
            </div>
            
            {/* Observação */}
            <div>
              <Label className="font-semibold">Observação</Label>
              <Textarea
                placeholder="Motivo ou detalhes da transferência..."
                value={transferencia.observacao}
                onChange={(e) => setTransferencia(prev => ({ ...prev, observacao: e.target.value }))}
                className="mt-2"
                rows={3}
              />
            </div>
          </div>
          
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setModalTransferencia(false)}>Cancelar</Button>
            <Button 
              onClick={salvarTransferencia} 
              disabled={salvandoTransferencia || !transferencia.valor || (tipoDestinoTransferencia === "filial" ? !transferencia.filialDestino : !transferencia.localDestinoId)}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {salvandoTransferencia ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processando...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Confirmar Transferência
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
