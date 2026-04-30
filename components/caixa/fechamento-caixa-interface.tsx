"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  Calculator,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  Banknote,
  ArrowLeft,
  ArrowRight,
  Printer,
  Edit,
  Save,
  Wallet,
  Building2,
  Undo2,
  X,
  Eye,
  XCircle,
  RefreshCw,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { SangriaDialog } from "@/components/pdv/sangria-dialog"
import { gerarRelatorioFechamentoCaixa, gerarNomeArquivo } from "@/lib/pdv/geradores-txt"

interface Venda {
  id: string
  numero_cupom: string
  valor_total: number
  data_venda: string
  status?: string
  tem_troca?: boolean
  valor_troca?: number
  vendas_pagamentos: Array<{
    id: string
    valor: number
    troco: number
    forma_pagamento_id: string
    formas_pagamento: {
      id: string
      descricao: string
      tipo: string
    }
  }>
}

// Funcao para mapear tipo da forma de pagamento para categoria
// Considera tanto o tipo quanto a descricao para maior precisao
const mapearTipoParaCategoria = (tipo: string, descricao?: string): string => {
  const tipoUpper = (tipo || "").toUpperCase()
  const descUpper = (descricao || "").toUpperCase()
  
  // IMPORTANTE: Verificar CONVENIO/CREDIARIO/VALE PRIMEIRO antes de DINHEIRO
  // Porque convenio NAO e dinheiro, e um crediario
  if (descUpper.includes("CONVENIO") || descUpper.includes("CONVÊNIO") || 
      descUpper.includes("CREDIARIO") || descUpper.includes("CREDIÁRIO") ||
      descUpper.includes("VALE") || descUpper.includes("CONTRA")) return "CONVENIO"
  
  // Agora verificar os demais tipos
  if (descUpper.includes("DINHEIRO")) return "DINHEIRO"
  if (descUpper.includes("CREDITO") || descUpper.includes("CRÉDITO")) return "CREDITO"
  if (descUpper.includes("DEBITO") || descUpper.includes("DÉBITO")) return "DEBITO"
  if (descUpper.includes("PIX")) return "PIX"
  
  // Fallback para o tipo - CONVENIO primeiro
  if (tipoUpper.includes("CONVENIO") || tipoUpper.includes("CREDIARIO") || 
      tipoUpper.includes("VALE") || tipoUpper.includes("CONTRA")) return "CONVENIO"
  if (tipoUpper.includes("DINHEIRO")) return "DINHEIRO"
  if (tipoUpper === "CARTAO_CREDITO" || tipoUpper.includes("CREDITO")) return "CREDITO"
  if (tipoUpper === "CARTAO_DEBITO" || tipoUpper.includes("DEBITO")) return "DEBITO"
  if (tipoUpper.includes("PIX")) return "PIX"
  
  return "DINHEIRO"
}

interface FormaPagamento {
  id: string
  descricao: string
  tipo: string
  destino_banco_id: string | null
}

interface ResumoRecebimento {
  forma_pagamento_id: string
  descricao: string
  tipo: string
  valor_sistema: number
  valor_informado: number
  diferenca: number
  destino_banco_id: string | null
}

export function FechamentoCaixaInterface({
  caixa,
  operador,
  movimentoAbertura,
  vendas,
  sangrias,
  formasPagamento,
  tesouraria,
  bancos,
  modoPdv = false,
  voltarUrl = "/dashboard",
}: {
  caixa: any
  operador: any
  movimentoAbertura: any
  vendas: Venda[]
  sangrias: any[]
  formasPagamento: FormaPagamento[]
  tesouraria: any
  bancos: any[]
  modoPdv?: boolean
  voltarUrl?: string
}) {
  useBlockBrowserKeys()
  const router = useRouter()
  const [paginaAtual, setPaginaAtual] = useState(1) // 1 = Resumo, 2 = Correção
  const [observacoes, setObservacoes] = useState("")
  const [loading, setLoading] = useState(false)
  const [showSangriaDialog, setShowSangriaDialog] = useState(false)
  const [showEstornoDialog, setShowEstornoDialog] = useState(false)
  const [sangriaParaEstornar, setSangriaParaEstornar] = useState<any>(null)
  const [motivoEstorno, setMotivoEstorno] = useState("")
  const [valorEstorno, setValorEstorno] = useState("")
  const [sangriasList, setSangriasList] = useState<any[]>(sangrias)
  const [vendasList, setVendasList] = useState<Venda[]>(vendas)
  const [atualizando, setAtualizando] = useState(false)
  const [totalSangriasEstornadas, setTotalSangriasEstornadas] = useState(0)
  const [showCorrecaoDialog, setShowCorrecaoDialog] = useState(false)
  const [vendaSelecionada, setVendaSelecionada] = useState<Venda | null>(null)
  const [novaFormaPagamento, setNovaFormaPagamento] = useState("")
  const [showCuponsDialog, setShowCuponsDialog] = useState(false)
  const [cuponsFormaSelecionada, setCuponsFormaSelecionada] = useState<string>("")
  const [cuponsParaExibir, setCuponsParaExibir] = useState<Venda[]>([])
  const [showProdutosDialog, setShowProdutosDialog] = useState(false)
  const [produtosCupomSelecionado, setProdutosCupomSelecionado] = useState<any[]>([])
  const [cupomSelecionadoNumero, setCupomSelecionadoNumero] = useState<string>("")
  const [loadingProdutos, setLoadingProdutos] = useState(false)
  const [cancelandoCupom, setCancelandoCupom] = useState<string | null>(null)
  
  // Estados para edicao de forma de pagamento individual
  const [showEditarPagamentoDialog, setShowEditarPagamentoDialog] = useState(false)
  const [pagamentoParaEditar, setPagamentoParaEditar] = useState<{
    pagamento_id: string
    venda_id: string
    numero_cupom: string
    valor: number
    forma_atual: string
  } | null>(null)
  const [novaFormaPagamentoId, setNovaFormaPagamentoId] = useState("")
  const [salvandoPagamento, setSalvandoPagamento] = useState(false)
  
  // Estados para reabertura de caixa
  const [showReabrirDialog, setShowReabrirDialog] = useState(false)
  const [supervisorCodigo, setSupervisorCodigo] = useState("")
  const [supervisorSenha, setSupervisorSenha] = useState("")
  const [erroSupervisor, setErroSupervisor] = useState("")
  const [loadingReabrir, setLoadingReabrir] = useState(false)
  
  // Estados para valor na gaveta (próximo operador)
  const [showGavetaDialog, setShowGavetaDialog] = useState(false)
  const [valorGavetaProximo, setValorGavetaProximo] = useState("")
  const [diferencaDetectada, setDiferencaDetectada] = useState(0)
  
  // Verificar se caixa esta fechado
  const caixaFechado = caixa.status === "FECHADO"
  
  // Função para recarregar dados do banco
  const atualizarDados = async () => {
    setAtualizando(true)
    const supabase = createClient()
    
    try {
      // Buscar sangrias atualizadas
      const { data: novasSangrias } = await supabase
        .from("sangrias")
        .select("*")
        .eq("caixa_id", caixa.id)
        .order("data_sangria", { ascending: false })
      
      if (novasSangrias) {
        setSangriasList(novasSangrias)
      }
      
      // Buscar vendas atualizadas - APENAS FINALIZADAS e CANCELADAS (igual busca inicial)
      const { data: novasVendas } = await supabase
        .from("vendas")
        .select(`
          id,
          numero_cupom,
          valor_total,
          data_venda,
          status,
          tem_troca,
          valor_troca,
          vendas_pagamentos (
            id,
            valor,
            troco,
            forma_pagamento_id,
            formas_pagamento:forma_pagamento_id (
              id,
              descricao,
              tipo
            )
          )
        `)
        .eq("caixa_id", caixa.id)
        .in("status", ["FINALIZADO", "C"])
        .order("data_venda", { ascending: false })
      
      if (novasVendas) {
        setVendasList(novasVendas as Venda[])
      }
      
      // Reset total estornado local já que agora vem do banco
      setTotalSangriasEstornadas(0)
      
    } catch (error) {
      console.error("[v0] Erro ao atualizar dados:", error)
    } finally {
      setAtualizando(false)
    }
  }
  
  // Valores informados por forma de pagamento
  const [valoresInformados, setValoresInformados] = useState<Record<string, string>>({})
  
  // Cálculos - filtra vendas canceladas (status "C")
  const vendasAtivas = vendasList.filter(v => v.status !== "C")
  const vendasCanceladas = vendasList.filter(v => v.status === "C")
  const valorAbertura = movimentoAbertura?.valor_inicial || 0
  const totalVendas = vendasAtivas.reduce((sum, v) => sum + Number(v.valor_total), 0)
  const totalVendasCanceladas = vendasCanceladas.reduce((sum, v) => sum + Number(v.valor_total), 0)
  // Total de sangrias ativas (descontando valores estornados)
  const totalSangriasOriginal = sangriasList.reduce((sum, s) => sum + Number(s.valor), 0)
  const totalEstornado = sangriasList.reduce((sum, s) => sum + Number(s.valor_estornado || 0), 0) + totalSangriasEstornadas
  const totalSangrias = totalSangriasOriginal - totalEstornado

  // Agrupar recebimentos por forma de pagamento (apenas vendas ativas)
  const recebimentosPorForma = vendasAtivas.reduce((acc, venda) => {
    venda.vendas_pagamentos?.forEach((pag) => {
      const formaId = pag.forma_pagamento_id
      const descricao = pag.formas_pagamento?.descricao || "Desconhecido"
      const tipo = pag.formas_pagamento?.tipo || "DINHEIRO"
      
      if (!acc[formaId]) {
        acc[formaId] = {
          forma_pagamento_id: formaId,
          descricao: descricao,
          tipo: mapearTipoParaCategoria(tipo, descricao),
          valor_sistema: 0,
          valor_informado: 0,
          diferenca: 0,
          destino_banco_id: null,
        }
      }
      acc[formaId].valor_sistema += Number(pag.valor) - Number(pag.troco || 0)
    })
    return acc
  }, {} as Record<string, ResumoRecebimento>)
  


  // Calcular resumo por tipo de recebimento
  const resumoPorTipo = {
    DINHEIRO: { sistema: 0, informado: 0 },
    DEBITO: { sistema: 0, informado: 0 },
    CREDITO: { sistema: 0, informado: 0 },
    PIX: { sistema: 0, informado: 0 },
    CONVENIO: { sistema: 0, informado: 0 },
  }

  Object.values(recebimentosPorForma).forEach((rec) => {
    const tipo = rec.tipo as keyof typeof resumoPorTipo
    if (resumoPorTipo[tipo]) {
      resumoPorTipo[tipo].sistema += rec.valor_sistema
    }
  })



  // Atualizar valores informados
  useEffect(() => {
    Object.keys(resumoPorTipo).forEach((tipo) => {
      if (!valoresInformados[tipo]) {
        setValoresInformados(prev => ({
          ...prev,
          [tipo]: resumoPorTipo[tipo as keyof typeof resumoPorTipo].sistema.toFixed(2)
        }))
      }
    })
  }, [])

  // Calcular diferenças
  const calcularDiferencas = () => {
    const diferencas: { tipo: string; sistema: number; informado: number; diferenca: number }[] = []
    
    Object.entries(resumoPorTipo).forEach(([tipo, valores]) => {
      const informado = Number(valoresInformados[tipo] || 0)
      const diferenca = informado - valores.sistema
      if (Math.abs(diferenca) > 0.01 || valores.sistema > 0) {
        diferencas.push({
          tipo,
          sistema: valores.sistema,
          informado,
          diferenca,
        })
      }
    })
    
    // Adicionar caixa inicial ao dinheiro
    const dinheiroIndex = diferencas.findIndex(d => d.tipo === "DINHEIRO")
    if (dinheiroIndex >= 0) {
      diferencas[dinheiroIndex].sistema += valorAbertura
      diferencas[dinheiroIndex].diferenca = diferencas[dinheiroIndex].informado - diferencas[dinheiroIndex].sistema + valorAbertura
    }
    
    return diferencas
  }

  const diferencas = calcularDiferencas()
  const temDiferenca = diferencas.some(d => Math.abs(d.diferenca) > 0.01)
  
  // Valor recebido em dinheiro (sem descontar sangrias - sangria ja aparece separada)
  const valorDinheiroRecebido = resumoPorTipo.DINHEIRO.sistema || 0
  // Saldo esperado na gaveta = Dinheiro recebido + Caixa inicial - Sangrias
  const valorDinheiroSistema = valorDinheiroRecebido + valorAbertura - totalSangrias
  const valorDinheiroInformado = Number(valoresInformados.DINHEIRO || 0)

  // Buscar vendas ativas com diferença para correção
  const vendasComFormaPagamento = (tipoRecebimento: string) => {
    return vendasAtivas.filter(venda => 
      venda.vendas_pagamentos?.some(pag => 
        mapearTipoParaCategoria(pag.formas_pagamento?.tipo || "", pag.formas_pagamento?.descricao) === tipoRecebimento
      )
    )
  }

  const handleAlterarFormaPagamento = async () => {
    if (!vendaSelecionada || !novaFormaPagamento) return
    
    setLoading(true)
    const supabase = createClient()
    
    try {
      // Atualizar forma de pagamento da venda
      const pagamento = vendaSelecionada.vendas_pagamentos[0]
      const { error } = await supabase
        .from("vendas_pagamentos")
        .update({ forma_pagamento_id: novaFormaPagamento })
        .eq("id", pagamento.id)
      
      if (error) throw error
      
      alert("Forma de pagamento alterada com sucesso!")
      setShowCorrecaoDialog(false)
      setVendaSelecionada(null)
      setNovaFormaPagamento("")
      router.refresh()
    } catch (err) {
      console.error("Erro ao alterar forma de pagamento:", err)
      alert("Erro ao alterar forma de pagamento")
    } finally {
      setLoading(false)
    }
  }

  // Funcao para editar forma de pagamento individual (de um cupom especifico)
  const handleEditarPagamentoIndividual = async () => {
    if (!pagamentoParaEditar || !novaFormaPagamentoId) {
      alert("Selecione a nova forma de pagamento")
      return
    }
    
    setSalvandoPagamento(true)
    const supabase = createClient()
    
    try {
      const { error } = await supabase
        .from("vendas_pagamentos")
        .update({ forma_pagamento_id: novaFormaPagamentoId })
        .eq("id", pagamentoParaEditar.pagamento_id)
      
      if (error) throw error
      
      // Atualizar lista local
      setVendasList(prev => prev.map(venda => {
        if (venda.id === pagamentoParaEditar.venda_id) {
          return {
            ...venda,
            vendas_pagamentos: venda.vendas_pagamentos.map(pag => {
              if (pag.id === pagamentoParaEditar.pagamento_id) {
                const novaForma = formasPagamento.find(f => f.id === novaFormaPagamentoId)
                return {
                  ...pag,
                  forma_pagamento_id: novaFormaPagamentoId,
                  formas_pagamento: novaForma ? {
                    id: novaForma.id,
                    descricao: novaForma.descricao,
                    tipo: novaForma.tipo
                  } : pag.formas_pagamento
                }
              }
              return pag
            })
          }
        }
        return venda
      }))
      
      // Atualizar lista de cupons exibidos
      setCuponsParaExibir(prev => prev.map(venda => {
        if (venda.id === pagamentoParaEditar.venda_id) {
          return {
            ...venda,
            vendas_pagamentos: venda.vendas_pagamentos.map(pag => {
              if (pag.id === pagamentoParaEditar.pagamento_id) {
                const novaForma = formasPagamento.find(f => f.id === novaFormaPagamentoId)
                return {
                  ...pag,
                  forma_pagamento_id: novaFormaPagamentoId,
                  formas_pagamento: novaForma ? {
                    id: novaForma.id,
                    descricao: novaForma.descricao,
                    tipo: novaForma.tipo
                  } : pag.formas_pagamento
                }
              }
              return pag
            })
          }
        }
        return venda
      }))
      
      alert("Forma de pagamento corrigida com sucesso!")
      setShowEditarPagamentoDialog(false)
      setPagamentoParaEditar(null)
      setNovaFormaPagamentoId("")
      
    } catch (err) {
      console.error("Erro ao corrigir forma de pagamento:", err)
      alert("Erro ao corrigir forma de pagamento")
    } finally {
      setSalvandoPagamento(false)
    }
  }

  // Funcao para estornar sangria
  const handleEstornarSangria = async () => {
    if (!sangriaParaEstornar || !motivoEstorno.trim()) {
      alert("Informe o motivo do estorno")
      return
    }
    
    const valorEstornoNum = parseFloat(valorEstorno.replace(",", ".")) || 0
    if (valorEstornoNum <= 0) {
      alert("Informe um valor valido para o estorno")
      return
    }
    if (valorEstornoNum > Number(sangriaParaEstornar.valor)) {
      alert("O valor do estorno nao pode ser maior que o valor da sangria original")
      return
    }
    
    setLoading(true)
    const supabase = createClient()
    
    try {
      console.log("[v0] Iniciando estorno de sangria:", sangriaParaEstornar.id, "Valor:", valorEstornoNum)
      
      // 1. Marcar sangria como estornada (total ou parcial)
      // Verificar se operador.id e um UUID valido (nao pode ser "consulta" ou outro valor string)
      const operadorId = operador?.id && operador.id !== "consulta" && operador.id.includes("-") ? operador.id : null
      
      const estornoTotal = valorEstornoNum === Number(sangriaParaEstornar.valor)
      const { error: erroSangria } = await supabase
        .from("sangrias")
        .update({
          estornado: estornoTotal,
          data_estorno: new Date().toISOString(),
          estornado_por: operadorId,
          motivo_estorno: motivoEstorno,
          valor_estornado: valorEstornoNum
        })
        .eq("id", sangriaParaEstornar.id)
      
      console.log("[v0] Resultado update sangria:", erroSangria ? erroSangria.message : "OK")
      if (erroSangria) throw erroSangria
      
      // 2. Criar lancamento de estorno na movimentacao de cobranca (contrapartida)
      // Se a sangria foi CREDITO no local, o estorno sera DEBITO (saida)
      
      // Buscar local de cobranca destino das configuracoes do PDV (mesmo fluxo da sangria original)
      const { data: configPdv } = await supabase
        .from("configuracoes_pdv")
        .select("local_cobranca_destino_id")
        .eq("empresa_id", caixa.empresa_id)
        .maybeSingle()
      
      let localCobrancaDestino = configPdv?.local_cobranca_destino_id || caixa.local_cobranca_destino_id

      // Se nao tem config, buscar local TESOURARIA
      if (!localCobrancaDestino) {
        const { data: localTesouraria } = await supabase
          .from("locais_cobranca")
          .select("id")
          .eq("empresa_id", caixa.empresa_id)
          .ilike("nome", "%tesouraria%")
          .limit(1)
          .maybeSingle()
        
        if (localTesouraria) {
          localCobrancaDestino = localTesouraria.id
        }
      }
      
      if (localCobrancaDestino) {
        const tipoEstorno = "DEBITO" // Sangria original foi CREDITO, estorno e DEBITO (saida)
        const filialIdSangria = caixa.filial_id || null
        
        // Buscar saldo atual POR FILIAL (saldos_local_cobranca)
        let saldoAnterior = 0
        if (filialIdSangria) {
          const { data: saldoFilialData } = await supabase
            .from("saldos_local_cobranca")
            .select("saldo_atual")
            .eq("local_cobranca_id", localCobrancaDestino)
            .eq("filial_id", filialIdSangria)
            .maybeSingle()
          saldoAnterior = Number(saldoFilialData?.saldo_atual) || 0
        } else {
          const { data: localData } = await supabase
            .from("locais_cobranca")
            .select("saldo_atual")
            .eq("id", localCobrancaDestino)
            .single()
          saldoAnterior = Number(localData?.saldo_atual) || 0
        }
        
        const saldoPosterior = saldoAnterior - valorEstornoNum
        
        console.log("[v0] Inserindo em movimentos_cobranca - local:", localCobrancaDestino, "empresa:", caixa.empresa_id)
        const { error: erroMov } = await supabase
          .from("movimentos_cobranca")
          .insert({
            empresa_id: caixa.empresa_id,
            local_cobranca_id: localCobrancaDestino,
            filial_id: filialIdSangria,
            data_movimento: new Date().toISOString(),
            tipo: tipoEstorno,
            valor: valorEstornoNum,
            saldo_anterior: saldoAnterior,
            saldo_posterior: saldoPosterior,
            origem: "ESTORNO_SANGRIA",
            documento_id: sangriaParaEstornar.id,
            descricao: `Estorno de sangria - Caixa ${caixa.numero} - ${motivoEstorno}`,
            motivo: motivoEstorno,
            operador_id: operadorId,
            caixa_id: caixa.id
          })
        
        if (erroMov) {
          console.error("[v0] Erro ao gravar estorno em movimentos_cobranca:", erroMov)
          throw erroMov
        }
        console.log("[v0] Movimento de estorno gravado com sucesso")
        
        // Atualizar saldo_atual POR FILIAL
        if (filialIdSangria) {
          await supabase
            .from("saldos_local_cobranca")
            .update({ saldo_atual: saldoPosterior })
            .eq("local_cobranca_id", localCobrancaDestino)
            .eq("filial_id", filialIdSangria)
        }
        
        // Atualizar saldo global (soma de todas as filiais)
        const { data: todosSaldos } = await supabase
          .from("saldos_local_cobranca")
          .select("saldo_atual")
          .eq("local_cobranca_id", localCobrancaDestino)
        const somaGlobal = (todosSaldos || []).reduce((acc: number, s: any) => acc + (Number(s.saldo_atual) || 0), 0)
        await supabase
          .from("locais_cobranca")
          .update({ saldo_atual: somaGlobal })
          .eq("id", localCobrancaDestino)
      }
      
      // 3. Atualizar lista local e totais
      setSangriasList(prev => prev.map(s => 
        s.id === sangriaParaEstornar.id 
          ? { ...s, estornado: estornoTotal, motivo_estorno: motivoEstorno, valor_estornado: valorEstornoNum }
          : s
      ))
      
      // 4. Atualizar total de sangrias estornadas (para recalcular valor em dinheiro/gaveta)
      setTotalSangriasEstornadas(prev => prev + valorEstornoNum)
      
      alert("Sangria estornada com sucesso!")
      setShowEstornoDialog(false)
      setSangriaParaEstornar(null)
      setMotivoEstorno("")
      setValorEstorno("")
      router.refresh()
    } catch (err) {
      console.error("Erro ao estornar sangria:", err)
      alert("Erro ao estornar sangria")
    } finally {
      setLoading(false)
    }
  }

  const handleFecharCaixa = async () => {
    // Se houver saldo em dinheiro na gaveta, perguntar se é para o próximo operador
    if (valorDinheiroSistema > 0.01) {
      setDiferencaDetectada(valorDinheiroSistema)
      setValorGavetaProximo(valorDinheiroSistema.toFixed(2))
      setShowGavetaDialog(true)
      return
    }
    
    // Continuar com o fechamento normal
    await executarFechamento(0)
  }
  
  // Função que executa o fechamento após confirmação do valor na gaveta
  const executarFechamento = async (valorGaveta: number) => {
    const temDiferenca = Object.values(resumoPorTipo).some(r => Math.abs(r.diferenca) > 0.01)
    
    if (temDiferenca) {
      const confirmar = confirm(
        "Existem diferenças nos recebimentos. Deseja continuar com o fechamento?"
      )
      if (!confirmar) return
    }

    setLoading(true)
    const supabase = createClient()

    try {
      // 1. Criar registro de fechamento do caixa
      // Colunas existentes na tabela caixas_fechamentos:
      // caixa_id, operador_id, empresa_id, filial_id, data_fechamento, valor_caixa_inicial, valor_sangrias,
      // valor_dinheiro_sistema, valor_dinheiro_informado, diferenca_dinheiro,
      // valor_debito_sistema, valor_debito_informado, diferenca_debito,
      // valor_credito_sistema, valor_credito_informado, diferenca_credito,
      // valor_pix_sistema, valor_pix_informado, diferenca_pix,
      // valor_convenio_sistema, valor_convenio_informado, diferenca_convenio, status
      
      const dinheiroSistema = resumoPorTipo.DINHEIRO.sistema + valorAbertura - totalSangrias
      const dinheiroInformado = Number(valoresInformados.DINHEIRO || 0)
      const debitoSistema = resumoPorTipo.DEBITO.sistema
      const debitoInformado = Number(valoresInformados.DEBITO || 0)
      const creditoSistema = resumoPorTipo.CREDITO.sistema
      const creditoInformado = Number(valoresInformados.CREDITO || 0)
      const pixSistema = resumoPorTipo.PIX.sistema
      const pixInformado = Number(valoresInformados.PIX || 0)
      const convenioSistema = resumoPorTipo.CONVENIO.sistema
      const convenioInformado = Number(valoresInformados.CONVENIO || 0)
      
      // Verificar se operador.id e um UUID valido (nao pode ser "consulta")
      // Se nao for valido, usa o operador que abriu o caixa como fallback
      const operadorIdFechamento = operador?.id && operador.id !== "consulta" && operador.id.includes("-") 
        ? operador.id 
        : (caixa.operador_id || movimentoAbertura?.operador_id || null)
      
      // Usar empresa_id e filial_id do caixa como fallback se operador nao tiver
      const empresaIdFechamento = operador?.empresa_id || caixa.empresa_id
      const filialIdFechamento = operador?.filial_id || caixa.filial_id || null
      
      const fechamentoData = {
        caixa_id: caixa.id,
        operador_id: operadorIdFechamento,
        empresa_id: empresaIdFechamento,
        filial_id: filialIdFechamento,
        movimento_caixa_id: movimentoAbertura?.id || null,
        data_fechamento: new Date().toISOString(),
        valor_caixa_inicial: valorAbertura,
        valor_sangrias: totalSangrias,
        valor_dinheiro_sistema: dinheiroSistema,
        valor_dinheiro_informado: dinheiroInformado,
        diferenca_dinheiro: dinheiroInformado - dinheiroSistema,
        valor_debito_sistema: debitoSistema,
        valor_debito_informado: debitoInformado,
        diferenca_debito: debitoInformado - debitoSistema,
        valor_credito_sistema: creditoSistema,
        valor_credito_informado: creditoInformado,
        diferenca_credito: creditoInformado - creditoSistema,
        valor_pix_sistema: pixSistema,
        valor_pix_informado: pixInformado,
        diferenca_pix: pixInformado - pixSistema,
        valor_convenio_sistema: convenioSistema,
        valor_convenio_informado: convenioInformado,
        diferenca_convenio: convenioInformado - convenioSistema,
        valor_gaveta_proximo: valorGaveta,
        status: temDiferenca ? "COM_DIFERENCA" : "OK",
      }

      const { data: fechamento, error: erroFechamento } = await supabase
        .from("caixas_fechamentos")
        .insert(fechamentoData)
        .select()
        .single()

      if (erroFechamento) {
        console.error("[v0] Erro ao criar fechamento:", erroFechamento)
        throw erroFechamento
      }

      // 2. Transferir dinheiro para tesouraria
      const valorDinheiroFinal = Number(valoresInformados.DINHEIRO || 0)
      if (valorDinheiroFinal > 0 && tesouraria?.id) {
        // Criar movimento na tesouraria
        const { error: erroTesouraria } = await supabase
          .from("tesouraria_movimentos")
          .insert({
            tesouraria_id: tesouraria.id,
            tipo: "ENTRADA",
            valor: valorDinheiroFinal,
            descricao: `Fechamento Caixa ${caixa.numero} - ${new Date().toLocaleDateString("pt-BR")}`,
            origem: "CAIXA",
            caixa_id: caixa.id,
            operador_id: operadorIdFechamento,
          })

        if (erroTesouraria) console.error("Erro ao transferir para tesouraria:", erroTesouraria)
        
        // Atualizar saldo da tesouraria
        await supabase
          .from("tesouraria")
          .update({ 
            saldo_atual: (tesouraria.saldo_atual || 0) + valorDinheiroFinal 
          })
          .eq("id", tesouraria.id)
      }

      // 3. Transferir cartões para bancos
      const tiposCartao = ["DEBITO", "CREDITO", "PIX"]
      for (const tipo of tiposCartao) {
        const valorTipo = Number(valoresInformados[tipo] || 0)
        if (valorTipo > 0) {
          // Buscar forma de pagamento do tipo para pegar o banco destino
          const formaTipo = formasPagamento.find(f => mapearTipoParaCategoria(f.tipo, f.descricao) === tipo)
          if (formaTipo?.destino_banco_id) {
            // Criar movimento no banco
            await supabase
              .from("bancos_movimentos")
              .insert({
                banco_id: formaTipo.destino_banco_id,
                tipo: "CREDITO",
                valor: valorTipo,
                descricao: `Fechamento Caixa ${caixa.numero} - ${tipo}`,
                origem: "CAIXA",
                caixa_id: caixa.id,
              })
          }
        }
      }

      // 4. Criar movimento de fechamento
      const { error: erroMovimento } = await supabase
        .from("movimentos_caixa")
  .insert({
  caixa_id: caixa.id,
  operador_id: operadorIdFechamento,
  tipo: "FECHAMENTO",
  valor_inicial: valorAbertura,
          valor_vendas: totalVendas,
          valor_sangrias: totalSangrias,
          valor_final_sistema: valorDinheiroSistema,
          valor_final_informado: valorDinheiroInformado,
          valor_diferenca: valorDinheiroInformado - valorDinheiroSistema,
          observacoes,
        })

      if (erroMovimento) throw erroMovimento

      // 5. Fechar caixa
      const { error: erroCaixa } = await supabase
        .from("caixas")
        .update({
          status: "FECHADO",
          operador_atual_id: null,
        })
        .eq("id", caixa.id)

      if (erroCaixa) throw erroCaixa

      // Gerar e imprimir relatório de fechamento TXT
      try {
        const directoryHandleStr = localStorage.getItem("pdv_pasta_cupons_handle")
        if (directoryHandleStr) {
          const directoryHandle = JSON.parse(directoryHandleStr) as FileSystemDirectoryHandle
          
          // Buscar dados da empresa e filial
          const { data: empresaData } = await supabase
            .from("empresas")
            .select("*")
            .eq("id", caixa.empresa_id)
            .single()
          
          let filialData = null
          if (caixa.filial_id) {
            const { data: filial } = await supabase
              .from("filiais")
              .select("*")
              .eq("id", caixa.filial_id)
              .single()
            filialData = filial
          }
          
          // Buscar operador
          const { data: operadorData } = await supabase
            .from("operadores")
            .select("nome, codigo")
            .eq("id", operadorIdFechamento)
            .single()
          
          if (empresaData && operadorData) {
            const conteudoTxt = gerarRelatorioFechamentoCaixa(
              empresaData,
              filialData,
              { nome: operadorData.nome, codigo: operadorData.codigo },
              { numero: caixa.numero, id: caixa.id },
              {
                dataAbertura: caixa.data_abertura,
                dataFechamento: new Date().toISOString(),
                valorAbertura: valorAbertura,
                valorFechamento: valorDinheiroInformado,
                totalVendas: totalVendas,
                totalCancelamentos: totalCanceladas,
                totalSangrias: totalSangrias,
                totalSuprimentos: 0,
                totalDinheiro: totaisPorTipo["DINHEIRO"] || 0,
                totalCartaoCredito: totaisPorTipo["CREDITO"] || 0,
                totalCartaoDebito: totaisPorTipo["DEBITO"] || 0,
                totalPix: totaisPorTipo["PIX"] || 0,
                totalConvenio: totaisPorTipo["CONVENIO"] || 0,
                totalOutros: totaisPorTipo["OUTROS"] || 0,
                qtdVendas: vendas.filter(v => v.status !== "CANCELADA").length,
                qtdCancelamentos: vendas.filter(v => v.status === "CANCELADA").length,
                diferenca: valorDinheiroInformado - valorDinheiroSistema
              }
            )
            
            const nomeArquivo = gerarNomeArquivo("FECHAMENTO", caixa.numero)
            const fileHandle = await directoryHandle.getFileHandle(nomeArquivo, { create: true })
            const writable = await fileHandle.createWritable()
            await writable.write(conteudoTxt)
            await writable.close()
          }
        }
      } catch (errPrint) {
        console.error("[v0] Erro ao imprimir relatório fechamento:", errPrint)
        // Não bloqueia o fluxo se a impressão falhar
      }

      alert("Caixa fechado com sucesso!")
      router.push("/dashboard")
      router.refresh()
    } catch (err) {
      console.error("Erro ao fechar caixa:", err)
      alert("Erro ao fechar caixa: " + (err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const handleImprimir = () => {
    window.print()
  }

  // Funcao para reabrir caixa (requer autorizacao de supervisor)
  const handleReabrirCaixa = async () => {
    if (!supervisorCodigo.trim() || !supervisorSenha.trim()) {
      setErroSupervisor("Informe o codigo e senha do supervisor")
      return
    }
    
    setLoadingReabrir(true)
    setErroSupervisor("")
    const supabase = createClient()
    
    try {
      // Validar supervisor - busca por codigo ou nome (case insensitive)
      const codigoBusca = supervisorCodigo.trim().toLowerCase()
      const { data: supervisores, error: errSup } = await supabase
        .from("operadores")
        .select("id, nome, senha_pdv, nivel_acesso, codigo")
        .eq("empresa_id", caixa.empresa_id)
        .eq("ativo", true)
      
      if (errSup) {
        setErroSupervisor("Erro ao buscar operadores")
        setLoadingReabrir(false)
        return
      }
      
      // Filtrar localmente para evitar problemas com a sintaxe do .or()
      const supervisor = supervisores?.find(op => 
        op.codigo?.toLowerCase() === codigoBusca || 
        op.nome?.toLowerCase().includes(codigoBusca)
      )
      
      if (!supervisor) {
        setErroSupervisor(`Operador "${supervisorCodigo}" nao encontrado`)
        setLoadingReabrir(false)
        return
      }
      
      // Verificar se e supervisor/gerente (usar nivel_acesso)
      const nivel = (supervisor.nivel_acesso || "").toUpperCase()
      if (nivel !== "SUPERVISOR" && nivel !== "GERENTE" && nivel !== "ADMIN" && nivel !== "ADMINISTRADOR") {
        setErroSupervisor("Operador nao tem permissao de supervisor")
        setLoadingReabrir(false)
        return
      }
      
      // Verificar senha (coluna correta: senha_pdv)
      if (supervisor.senha_pdv !== supervisorSenha) {
        setErroSupervisor("Senha do supervisor incorreta")
        setLoadingReabrir(false)
        return
      }
      
      // Reabrir caixa - apenas atualiza status
      const { error: errReabrir } = await supabase
        .from("caixas")
        .update({ status: "ABERTO" })
        .eq("id", caixa.id)
      
      if (errReabrir) {
        console.error("Erro update caixa:", errReabrir)
        setErroSupervisor(`Erro: ${errReabrir.message}`)
        setLoadingReabrir(false)
        return
      }
      
      // Criar movimento de reabertura (opcional, nao falha se der erro)
      await supabase
        .from("movimentos_caixa")
  .insert({
  caixa_id: caixa.id,
  operador_id: operador?.id && operador.id !== "consulta" && operador.id.includes("-") ? operador.id : null,
  tipo: "REABERTURA",
  valor_inicial: 0,
          observacoes: `Reaberto por supervisor: ${supervisor.nome}`
        })
      
      alert("Caixa reaberto com sucesso!")
      setShowReabrirDialog(false)
      setSupervisorCodigo("")
      setSupervisorSenha("")
      router.refresh()
    } catch (err: any) {
      console.error("Erro ao reabrir caixa:", err)
      setErroSupervisor(err?.message || "Erro ao reabrir caixa")
    } finally {
      setLoadingReabrir(false)
    }
  }

  // Funcao para ver cupons por forma de pagamento
  // Retorna os cupons que contém pagamentos desse tipo, com o valor parcial dessa forma
  const handleVerCupons = (tipoRecebimento: string) => {
    // Para cada venda, calcular o valor parcial que foi pago com essa forma
    const cupons = vendas.filter(venda => 
      venda.vendas_pagamentos?.some(pag => 
        mapearTipoParaCategoria(pag.formas_pagamento?.tipo || "", pag.formas_pagamento?.descricao) === tipoRecebimento
      )
    ).map(venda => {
      // Calcular valor parcial desta forma de pagamento
      const valorParcial = venda.vendas_pagamentos
        ?.filter(pag => mapearTipoParaCategoria(pag.formas_pagamento?.tipo || "", pag.formas_pagamento?.descricao) === tipoRecebimento)
        .reduce((sum, pag) => sum + Number(pag.valor || 0), 0) || 0
      
      return {
        ...venda,
        // Adicionar campo com valor parcial desta forma (para exibicao)
        valor_forma_selecionada: valorParcial
      }
    })
    setCuponsFormaSelecionada(getTipoLabel(tipoRecebimento))
    setCuponsParaExibir(cupons)
    setShowCuponsDialog(true)
  }

  // Funcao para cancelar cupom via API (bypassar RLS)
  const handleCancelarCupom = async (venda: Venda) => {
    if (!confirm(`Tem certeza que deseja cancelar o cupom ${venda.numero_cupom || venda.id.substring(0, 8)}?\n\nValor: R$ ${Number(venda.valor_total).toFixed(2).replace(".", ",")}\n\nEsta acao nao pode ser desfeita.`)) {
      return
    }

    setCancelandoCupom(venda.id)

    try {
      const response = await fetch("/api/caixa/cancelar-cupom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendaId: venda.id })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Erro ao cancelar cupom")
      }

      // Atualizar a lista de cupons localmente
      setCuponsParaExibir(prev => 
        prev.map(v => v.id === venda.id ? { ...v, status: "C" } : v)
      )

      alert("Cupom cancelado com sucesso!")
      router.refresh()
    } catch (err: any) {
      console.error("Erro ao cancelar cupom:", err)
      alert(`Erro ao cancelar cupom: ${err.message}`)
    } finally {
      setCancelandoCupom(null)
    }
  }

  // Funcao para ver produtos de um cupom
  const handleVerProdutosCupom = async (venda: Venda) => {
    setLoadingProdutos(true)
    setCupomSelecionadoNumero(venda.numero_cupom || venda.id.substring(0, 8))
    
    const supabase = createClient()
    
    try {
      const { data: itens, error } = await supabase
        .from("vendas_itens")
        .select(`
          id,
          quantidade,
          preco_unitario,
          preco_total,
          desconto,
          produtos (
            id,
            codigo,
            descricao
          )
        `)
        .eq("venda_id", venda.id)
        .order("created_at", { ascending: true })
      
      if (error) throw error
      
      setProdutosCupomSelecionado(itens || [])
      setShowProdutosDialog(true)
    } catch (err) {
      console.error("Erro ao buscar produtos do cupom:", err)
      alert("Erro ao buscar produtos do cupom")
    } finally {
      setLoadingProdutos(false)
    }
  }

  const getTipoLabel = (tipo: string) => {
    const labels: Record<string, string> = {
      DINHEIRO: "Dinheiro",
      DEBITO: "Cartao de Debito",
      CREDITO: "Cartao de Credito",
      PIX: "PIX",
      CONVENIO: "Convenio",
    }
    return labels[tipo] || tipo
  }

  const getTipoIcon = (tipo: string) => {
    switch (tipo) {
      case "DINHEIRO":
        return <Banknote className="h-5 w-5 text-green-600" />
      case "DEBITO":
      case "CREDITO":
        return <CreditCard className="h-5 w-5 text-blue-600" />
      case "PIX":
        return <Wallet className="h-5 w-5 text-purple-600" />
      case "CONVENIO":
        return <DollarSign className="h-5 w-5 text-orange-600" />
      default:
        return <DollarSign className="h-5 w-5" />
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      {/* Header */}
        <header className="border-b bg-white shadow-sm print:hidden">
          <div className="container mx-auto flex items-center justify-between px-6 py-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                Fechamento de Caixa
                {caixaFechado && (
                  <Badge variant="secondary" className="bg-gray-200 text-gray-700">
                    FECHADO
                  </Badge>
                )}
              </h1>
              <p className="text-sm text-gray-600">
                Caixa {caixa.numero} - {caixaFechado ? "Consulta" : operador.nome}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={atualizarDados} disabled={atualizando}>
                <RefreshCw className={`mr-2 h-4 w-4 ${atualizando ? "animate-spin" : ""}`} />
                {atualizando ? "Atualizando..." : "Atualizar"}
              </Button>
              <Button variant="outline" onClick={handleImprimir}>
                <Printer className="mr-2 h-4 w-4" />
                Imprimir
              </Button>
              <Button variant="outline" onClick={() => setShowSangriaDialog(true)} disabled={loading || caixaFechado}>
                <DollarSign className="mr-2 h-4 w-4" />
                Fazer Sangria
              </Button>
              <Button variant="outline" onClick={() => router.push(voltarUrl)} disabled={loading}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
            </div>
        </div>
      </header>

      <main className="container mx-auto p-6">
        {/* Página 1: Resumo dos Recebimentos */}
        {paginaAtual === 1 && (
          <div className="space-y-6">
            {/* Cards de Resumo */}
            <div className="grid gap-4 md:grid-cols-4 print:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Caixa Inicial</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Banknote className="h-5 w-5 text-blue-600" />
                    <span className="text-2xl font-bold">R$ {valorAbertura.toFixed(2).replace(".", ",")}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Total Vendas</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                    <span className="text-2xl font-bold text-green-600">
                      R$ {totalVendas.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">{vendasAtivas.length} cupons{vendasCanceladas.length > 0 ? ` (${vendasCanceladas.length} cancelados)` : ""}</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Total Sangrias</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <TrendingDown className="h-5 w-5 text-red-600" />
                    <span className="text-2xl font-bold text-red-600">
                      R$ {totalSangrias.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">
                    {sangriasList.length} sangria(s)
                    {totalEstornado > 0 && (
                      <span className="text-green-600 ml-1">
                        (- R$ {totalEstornado.toFixed(2)} estornado)
                      </span>
                    )}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Saldo Gaveta</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Calculator className="h-5 w-5 text-purple-600" />
                    <span className="text-2xl font-bold text-purple-600">
                      R$ {valorDinheiroSistema.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">Esperado em dinheiro</p>
                </CardContent>
              </Card>
            </div>

            {/* Tabela de Recebimentos por Tipo */}
            <Card>
              <CardHeader>
                <CardTitle>Conferencia de Recebimentos</CardTitle>
                <CardDescription>
                  Informe os valores recebidos em cada forma de pagamento
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Forma de Pagamento</TableHead>
                      <TableHead className="text-right">Valor Sistema</TableHead>
                      <TableHead className="text-right">Valor Informado</TableHead>
                      <TableHead className="text-right">Diferenca</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead className="text-center print:hidden">Cupons</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {/* Dinheiro - valor recebido (liquido, descontando troco) */}
                    <TableRow>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Banknote className="h-5 w-5 text-green-600" />
                          <div>
                            <span className="font-medium">Dinheiro</span>
                            <p className="text-xs text-gray-500">
                              Recebido em vendas (liquido de troco)
                            </p>
                          </div>
                        </div>
                      </TableCell>
  <TableCell className="text-right font-medium">
  R$ {valorDinheiroRecebido.toFixed(2).replace(".", ",")}
  </TableCell>
  <TableCell className="text-right">
  <Input
  type="number"
  step="0.01"
                          value={valoresInformados.DINHEIRO || ""}
                          onChange={(e) => setValoresInformados(prev => ({ ...prev, DINHEIRO: e.target.value }))}
                          className="w-32 text-right ml-auto"
                          placeholder="0,00"
                        />
                      </TableCell>
                      <TableCell className="text-right">
  {(() => {
  const dif = Number(valoresInformados.DINHEIRO || 0) - valorDinheiroRecebido
  return (
  <span className={dif !== 0 ? (dif > 0 ? "text-green-600" : "text-red-600") : ""}>
  R$ {dif.toFixed(2).replace(".", ",")}
  </span>
  )
  })()}
  </TableCell>
  <TableCell className="text-center">
  {Math.abs(Number(valoresInformados.DINHEIRO || 0) - valorDinheiroRecebido) < 0.01 ? (
                          <Badge className="bg-green-100 text-green-800">OK</Badge>
                        ) : (
                          <Badge variant="destructive">Diferenca</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center print:hidden">
                        <Button variant="ghost" size="sm" onClick={() => handleVerCupons("DINHEIRO")}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>

                    {/* Debito */}
                    <TableRow>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-5 w-5 text-blue-600" />
                          <span className="font-medium">Cartao de Debito</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        R$ {resumoPorTipo.DEBITO.sistema.toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.01"
                          value={valoresInformados.DEBITO || ""}
                          onChange={(e) => setValoresInformados(prev => ({ ...prev, DEBITO: e.target.value }))}
                          className="w-32 text-right ml-auto"
                          placeholder="0,00"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {(() => {
                          const dif = Number(valoresInformados.DEBITO || 0) - resumoPorTipo.DEBITO.sistema
                          return (
                            <span className={dif !== 0 ? (dif > 0 ? "text-green-600" : "text-red-600") : ""}>
                              R$ {dif.toFixed(2).replace(".", ",")}
                            </span>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {Math.abs(Number(valoresInformados.DEBITO || 0) - resumoPorTipo.DEBITO.sistema) < 0.01 ? (
                          <Badge className="bg-green-100 text-green-800">OK</Badge>
                        ) : (
                          <Badge variant="destructive">Diferenca</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center print:hidden">
                        <Button variant="ghost" size="sm" onClick={() => handleVerCupons("DEBITO")}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>

                    {/* Credito */}
                    <TableRow>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <CreditCard className="h-5 w-5 text-purple-600" />
                          <span className="font-medium">Cartao de Credito</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        R$ {resumoPorTipo.CREDITO.sistema.toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.01"
                          value={valoresInformados.CREDITO || ""}
                          onChange={(e) => setValoresInformados(prev => ({ ...prev, CREDITO: e.target.value }))}
                          className="w-32 text-right ml-auto"
                          placeholder="0,00"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {(() => {
                          const dif = Number(valoresInformados.CREDITO || 0) - resumoPorTipo.CREDITO.sistema
                          return (
                            <span className={dif !== 0 ? (dif > 0 ? "text-green-600" : "text-red-600") : ""}>
                              R$ {dif.toFixed(2).replace(".", ",")}
                            </span>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {Math.abs(Number(valoresInformados.CREDITO || 0) - resumoPorTipo.CREDITO.sistema) < 0.01 ? (
                          <Badge className="bg-green-100 text-green-800">OK</Badge>
                        ) : (
                          <Badge variant="destructive">Diferenca</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center print:hidden">
                        <Button variant="ghost" size="sm" onClick={() => handleVerCupons("CREDITO")}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>

                    {/* PIX */}
                    <TableRow>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Wallet className="h-5 w-5 text-teal-600" />
                          <span className="font-medium">PIX</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        R$ {resumoPorTipo.PIX.sistema.toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.01"
                          value={valoresInformados.PIX || ""}
                          onChange={(e) => setValoresInformados(prev => ({ ...prev, PIX: e.target.value }))}
                          className="w-32 text-right ml-auto"
                          placeholder="0,00"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {(() => {
                          const dif = Number(valoresInformados.PIX || 0) - resumoPorTipo.PIX.sistema
                          return (
                            <span className={dif !== 0 ? (dif > 0 ? "text-green-600" : "text-red-600") : ""}>
                              R$ {dif.toFixed(2).replace(".", ",")}
                            </span>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {Math.abs(Number(valoresInformados.PIX || 0) - resumoPorTipo.PIX.sistema) < 0.01 ? (
                          <Badge className="bg-green-100 text-green-800">OK</Badge>
                        ) : (
                          <Badge variant="destructive">Diferenca</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center print:hidden">
                        <Button variant="ghost" size="sm" onClick={() => handleVerCupons("PIX")}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>

{/* Convenio */}
  <TableRow>
  <TableCell>
  <div className="flex items-center gap-2">
  <DollarSign className="h-5 w-5 text-orange-600" />
  <span className="font-medium">Convenio</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        R$ {resumoPorTipo.CONVENIO.sistema.toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          step="0.01"
                          value={valoresInformados.CONVENIO || ""}
                          onChange={(e) => setValoresInformados(prev => ({ ...prev, CONVENIO: e.target.value }))}
                          className="w-32 text-right ml-auto"
                          placeholder="0,00"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {(() => {
                          const dif = Number(valoresInformados.CONVENIO || 0) - resumoPorTipo.CONVENIO.sistema
                          return (
                            <span className={dif !== 0 ? (dif > 0 ? "text-green-600" : "text-red-600") : ""}>
                              R$ {dif.toFixed(2).replace(".", ",")}
                            </span>
                          )
                        })()}
                      </TableCell>
                      <TableCell className="text-center">
                        {Math.abs(Number(valoresInformados.CONVENIO || 0) - resumoPorTipo.CONVENIO.sistema) < 0.01 ? (
                          <Badge className="bg-green-100 text-green-800">OK</Badge>
                        ) : (
                          <Badge variant="destructive">Diferenca</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-center print:hidden">
                        <Button variant="ghost" size="sm" onClick={() => handleVerCupons("CONVENIO")}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>

                {/* Alerta de diferença */}
                {temDiferenca && (
                  <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-yellow-600" />
                        <span className="font-semibold text-yellow-800">
                          Existem diferencas nos recebimentos
                        </span>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm"
                        className="bg-yellow-100 border-yellow-400 text-yellow-800 hover:bg-yellow-200"
                        onClick={() => setPaginaAtual(2)}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        Corrigir Lancamentos
                      </Button>
                    </div>
                    <p className="mt-2 text-sm text-yellow-700">
                      Clique no botao acima para corrigir as formas de pagamento das vendas.
                    </p>
                  </div>
                )}

                {/* Observações */}
                <div className="mt-6 space-y-2">
                  <Label htmlFor="observacoes">Observacoes</Label>
                  <Textarea
                    id="observacoes"
                    rows={3}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Informacoes adicionais sobre o fechamento..."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Resumo de Tickets */}
            <Card className="print:break-before-page">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                  Resumo de Tickets
                </CardTitle>
                <CardDescription>
                  Estatisticas de vendas deste caixa - Chave: {caixa.id.substring(0, 8)}...
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Metricas principais */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="bg-blue-50 p-4 rounded-lg text-center">
                    <p className="text-sm text-blue-600 font-medium">Quantidade de Tickets</p>
                    <p className="text-3xl font-bold text-blue-800">{vendas.length}</p>
                    <p className="text-xs text-blue-500">cupons emitidos</p>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg text-center">
                    <p className="text-sm text-green-600 font-medium">Total de Vendas</p>
                    <p className="text-3xl font-bold text-green-800">
                      R$ {totalVendas.toFixed(2).replace(".", ",")}
                    </p>
                    <p className="text-xs text-green-500">faturamento bruto</p>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg text-center">
                    <p className="text-sm text-purple-600 font-medium">Ticket Medio</p>
                    <p className="text-3xl font-bold text-purple-800">
                      R$ {vendasAtivas.length > 0 ? (totalVendas / vendasAtivas.length).toFixed(2).replace(".", ",") : "0,00"}
                    </p>
                    <p className="text-xs text-purple-500">valor medio por venda</p>
                  </div>
                </div>
                
                {/* Tickets por Forma de Pagamento */}
                <div className="border-t pt-4">
                  <h4 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    Tickets por Forma de Pagamento
                  </h4>
                  {vendas.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50">
                          <TableHead className="font-bold">Forma de Pagamento</TableHead>
                          <TableHead className="font-bold text-center">Qtd Tickets</TableHead>
                          <TableHead className="font-bold text-right">Valor Total</TableHead>
                          <TableHead className="font-bold text-right">% do Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
{Object.entries(
                            vendasAtivas.reduce((acc: Record<string, { qtd: number; valor: number; cupons: Set<string> }>, venda: Venda) => {
                              // Iterar por TODOS os pagamentos da venda, nao apenas o primeiro
                              venda.vendas_pagamentos?.forEach((pag) => {
                                const forma = pag.formas_pagamento?.descricao || "Outros"
                                if (!acc[forma]) acc[forma] = { qtd: 0, valor: 0, cupons: new Set() }
                                // Somar o valor LIQUIDO (valor - troco) para bater com a conferencia
                                // Isso e importante para DINHEIRO onde ha troco
                                acc[forma].valor += Number(pag.valor || 0) - Number(pag.troco || 0)
                                // Contar cupons unicos por forma
                                acc[forma].cupons.add(venda.id)
                              })
                              return acc
                            }, {}) as Record<string, { qtd: number; valor: number; cupons: Set<string> }>
                        ).map(([forma, dados]) => (
                          <TableRow key={forma}>
                            <TableCell className="font-medium">
                              <Badge variant="outline">{forma}</Badge>
                            </TableCell>
                            <TableCell className="text-center font-bold text-blue-700">
                              {dados.cupons?.size || dados.qtd || 0}
                            </TableCell>
                            <TableCell className="text-right font-bold text-green-700">
                              R$ {dados.valor.toFixed(2).replace(".", ",")}
                            </TableCell>
                            <TableCell className="text-right text-gray-600">
                              {totalVendas > 0 ? ((dados.valor / totalVendas) * 100).toFixed(1) : "0"}%
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="text-center py-4 text-gray-500">
                      <p>Nenhum ticket registrado neste caixa</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Lista de Sangrias com opcao de Estorno */}
            {sangriasList.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingDown className="h-5 w-5 text-red-600" />
                    Sangrias Realizadas
                  </CardTitle>
                  <CardDescription>
                    Retiradas de dinheiro do caixa - {sangriasList.length} sangria(s)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Data/Hora</TableHead>
                        <TableHead>Motivo</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="text-center print:hidden">Acao</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sangriasList.map((sangria: any) => (
                        <TableRow key={sangria.id} className={sangria.estornado ? "opacity-50" : ""}>
                          <TableCell>
                            {sangria.data_sangria
                              ? new Date(sangria.data_sangria).toLocaleString("pt-BR", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "-"}
                          </TableCell>
                          <TableCell>
                            {sangria.motivo || "Nao informado"}
                            {sangria.estornado && sangria.motivo_estorno && (
                              <p className="text-xs text-red-500 mt-1">
                                Estorno: {sangria.motivo_estorno}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-bold text-red-600">
                            R$ {Number(sangria.valor).toFixed(2).replace(".", ",")}
                          </TableCell>
                          <TableCell className="text-center">
                            {sangria.estornado ? (
                              <Badge variant="secondary">Estornado</Badge>
                            ) : (
                              <Badge className="bg-green-100 text-green-800">Ativo</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center print:hidden">
                            {!sangria.estornado && !modoPdv && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:text-red-800"
                                onClick={() => {
                                  setSangriaParaEstornar(sangria)
                                  setValorEstorno(Number(sangria.valor).toFixed(2).replace(".", ","))
                                  setShowEstornoDialog(true)
                                }}
                              >
                                <Undo2 className="h-4 w-4 mr-1" />
                                Estornar
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <div className="mt-4 p-3 bg-red-50 rounded-lg flex justify-between items-center">
                    <span className="font-medium text-red-800">Total de Sangrias (descontando estornos):</span>
                    <span className="text-xl font-bold text-red-700">
                      R$ {totalSangrias.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Alerta se houver saldo em dinheiro */}
            {!caixaFechado && valorDinheiroSistema > 0.01 && (
              <Card className="border-orange-300 bg-orange-50">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-6 w-6 text-orange-600" />
                    <div className="flex-1">
                      <p className="font-medium text-orange-800">Atencao: Saldo em dinheiro na gaveta</p>
                      <p className="text-sm text-orange-700">
                        Nao e possivel fechar o caixa com R$ {valorDinheiroSistema.toFixed(2).replace(".", ",")} em dinheiro. 
                        Realize uma sangria para retirar o valor antes de fechar.
                      </p>
                    </div>
                    <Button onClick={() => setShowSangriaDialog(true)} className="bg-orange-600 hover:bg-orange-700">
                      <DollarSign className="h-4 w-4 mr-2" />
                      Fazer Sangria
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Botões de Ação */}
            <div className="flex justify-between print:hidden">
              <Button variant="outline" onClick={() => router.push(voltarUrl)}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
              <div className="flex gap-3">
                {temDiferenca && !caixaFechado && (
                  <Button variant="outline" onClick={() => setPaginaAtual(2)}>
                    Ver Lancamentos
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                )}
                
                {/* Caixa Aberto: Botao Fechar (desabilitado se houver saldo em dinheiro) */}
                {!caixaFechado && (
                  <Button 
                    onClick={handleFecharCaixa} 
                    disabled={loading || valorDinheiroSistema > 0.01} 
                    size="lg"
                    title={valorDinheiroSistema > 0.01 ? "Realize uma sangria antes de fechar" : ""}
                  >
                    {loading ? "Fechando..." : "Fechar Caixa"}
                    <CheckCircle2 className="ml-2 h-4 w-4" />
                  </Button>
                )}
                
                {/* Caixa Fechado: Botao Reabrir */}
                {caixaFechado && (
                  <Button 
                    onClick={() => setShowReabrirDialog(true)} 
                    size="lg"
                    variant="outline"
                    className="border-blue-500 text-blue-600 hover:bg-blue-50"
                  >
                    <Undo2 className="mr-2 h-4 w-4" />
                    Reabrir Caixa
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Página 2: Correção de Lançamentos */}
        {paginaAtual === 2 && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Correcao de Lancamentos</CardTitle>
                    <CardDescription>
                      Selecione uma venda para alterar a forma de pagamento
                    </CardDescription>
                  </div>
                  <Button variant="outline" onClick={() => setPaginaAtual(1)}>
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Voltar ao Resumo
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {/* Filtro por tipo de recebimento com diferença */}
                {diferencas.filter(d => Math.abs(d.diferenca) > 0.01).map((dif) => (
                  <div key={dif.tipo} className="mb-6">
                    <div className="flex items-center justify-between mb-4 p-3 bg-gray-100 rounded-lg">
                      <div className="flex items-center gap-2">
                        {getTipoIcon(dif.tipo)}
                        <span className="font-semibold">{getTipoLabel(dif.tipo)}</span>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">
                          Sistema: R$ {dif.sistema.toFixed(2)} | Informado: R$ {dif.informado.toFixed(2)}
                        </p>
                        <p className={`font-bold ${dif.diferenca > 0 ? "text-green-600" : "text-red-600"}`}>
                          Diferenca: R$ {dif.diferenca.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Cupom</TableHead>
                          <TableHead>Data/Hora</TableHead>
                          <TableHead className="text-right">Valor</TableHead>
                          <TableHead>Forma Atual</TableHead>
                          <TableHead className="text-center">Acao</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {vendasComFormaPagamento(dif.tipo).map((venda) => {
                          // Calcular valor apenas da forma de pagamento específica (dif.tipo)
                          const valorFormaEspecifica = venda.vendas_pagamentos?.reduce((sum, pag) => {
                            const tipoPag = mapearTipoParaCategoria(pag.formas_pagamento?.tipo || "", pag.formas_pagamento?.descricao)
                            if (tipoPag === dif.tipo) {
                              return sum + (Number(pag.valor) - Number(pag.troco || 0))
                            }
                            return sum
                          }, 0) || 0
                          
                          return (
                          <TableRow key={venda.id}>
                            <TableCell className="font-mono">{venda.numero_cupom}</TableCell>
                            <TableCell>
                              {new Date(venda.data_venda).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              R$ {Number(valorFormaEspecifica).toFixed(2).replace(".", ",")}
                            </TableCell>
                            <TableCell>
                              {/* Mostrar TODAS as formas de pagamento com seus valores parciais */}
                              {venda.vendas_pagamentos?.length > 1 ? (
                                <div className="space-y-1">
                                  {venda.vendas_pagamentos.map((pag, idx) => (
                                    <div key={idx} className="text-xs">
                                      <span className="font-medium">{pag.formas_pagamento?.descricao}</span>
                                      <span className="text-gray-500 ml-1">
                                        (R$ {Number(pag.valor).toFixed(2).replace(".", ",")})
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                venda.vendas_pagamentos?.[0]?.formas_pagamento?.descricao || "-"
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setVendaSelecionada(venda)
                                  setShowCorrecaoDialog(true)
                                }}
                              >
                                <Edit className="h-4 w-4 mr-1" />
                                Alterar
                              </Button>
                            </TableCell>
                          </TableRow>
                        )})}
                      </TableBody>
                    </Table>
                  </div>
                ))}

                {diferencas.filter(d => Math.abs(d.diferenca) > 0.01).length === 0 && (
                  <div className="text-center py-8 text-gray-500">
                    <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-500" />
                    <p>Todos os recebimentos estao corretos!</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      {/* Dialog de Correção de Forma de Pagamento */}
      <Dialog open={showCorrecaoDialog} onOpenChange={setShowCorrecaoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Alterar Forma de Pagamento</DialogTitle>
          </DialogHeader>
          {vendaSelecionada && (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">Cupom</p>
                <p className="font-mono font-bold">{vendaSelecionada.numero_cupom}</p>
                <p className="text-sm text-gray-600 mt-2">Valor</p>
                <p className="text-xl font-bold">
                  R$ {Number(vendaSelecionada.valor_total).toFixed(2).replace(".", ",")}
                </p>
                <p className="text-sm text-gray-600 mt-2">Forma Atual</p>
                <p className="font-medium">
                  {vendaSelecionada.vendas_pagamentos[0]?.formas_pagamento?.descricao || "-"}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Nova Forma de Pagamento</Label>
                <Select value={novaFormaPagamento} onValueChange={setNovaFormaPagamento}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a forma de pagamento" />
                  </SelectTrigger>
                  <SelectContent>
                    {formasPagamento.map((forma) => (
                      <SelectItem key={forma.id} value={forma.id}>
                        {forma.descricao}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCorrecaoDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAlterarFormaPagamento} disabled={loading || !novaFormaPagamento}>
              <Save className="mr-2 h-4 w-4" />
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Sangria - usa o mesmo componente do F10 que lanca movimento na tesouraria */}
      <SangriaDialog
        open={showSangriaDialog}
        onClose={() => setShowSangriaDialog(false)}
        caixa={caixa}
        operador={operador}
        onSuccess={() => {
          setShowSangriaDialog(false)
          atualizarDados()
        }}
      />

      {/* Dialog de Valor na Gaveta para Proximo Operador */}
      <Dialog open={showGavetaDialog} onOpenChange={setShowGavetaDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-amber-600" />
              Valor na Gaveta
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <p className="text-sm text-amber-800">
                Foi detectado um saldo de <strong>R$ {diferencaDetectada.toFixed(2).replace(".", ",")}</strong> em dinheiro na gaveta.
              </p>
              <p className="text-sm text-amber-700 mt-2">
                Este valor sera deixado na gaveta para o proximo operador?
              </p>
            </div>
            
            <div>
              <Label htmlFor="valor-gaveta">Valor a deixar na gaveta</Label>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-lg font-medium text-slate-600">R$</span>
                <Input
                  id="valor-gaveta"
                  type="number"
                  step="0.01"
                  min="0"
                  value={valorGavetaProximo}
                  onChange={(e) => setValorGavetaProximo(e.target.value)}
                  className="text-lg font-medium"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Se o valor for diferente, ajuste acima. Se nao for deixar nada, informe 0.
              </p>
            </div>
          </div>
          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowGavetaDialog(false)
                setShowSangriaDialog(true)
              }}
            >
              Fazer Sangria
            </Button>
            <Button
              onClick={async () => {
                const valorGaveta = Number(valorGavetaProximo) || 0
                setShowGavetaDialog(false)
                await executarFechamento(valorGaveta)
              }}
              className="bg-green-600 hover:bg-green-700"
            >
              Confirmar e Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Reabertura de Caixa - Requer Supervisor */}
      <Dialog open={showReabrirDialog} onOpenChange={(open) => {
        setShowReabrirDialog(open)
        if (!open) {
          setSupervisorCodigo("")
          setSupervisorSenha("")
          setErroSupervisor("")
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Undo2 className="h-5 w-5 text-blue-600" />
              Reabrir Caixa
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-600">
              A reabertura do caixa requer autorizacao de um supervisor.
            </p>
            
            <div className="space-y-3">
              <div>
                <Label htmlFor="supervisor-codigo">Codigo do Supervisor</Label>
                <Input
                  id="supervisor-codigo"
                  value={supervisorCodigo}
                  onChange={(e) => setSupervisorCodigo(e.target.value)}
                  placeholder="Nome ou codigo"
                  disabled={loadingReabrir}
                />
              </div>
              
              <div>
                <Label htmlFor="supervisor-senha">Senha do Supervisor</Label>
                <Input
                  id="supervisor-senha"
                  type="password"
                  value={supervisorSenha}
                  onChange={(e) => setSupervisorSenha(e.target.value)}
                  placeholder="******"
                  disabled={loadingReabrir}
                />
              </div>
            </div>
            
            {erroSupervisor && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-600" />
                <div>
                  <p className="font-medium text-red-700">Autorizacao negada</p>
                  <p className="text-sm text-red-600">{erroSupervisor}</p>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReabrirDialog(false)} disabled={loadingReabrir}>
              Cancelar
            </Button>
            <Button onClick={handleReabrirCaixa} disabled={loadingReabrir}>
              {loadingReabrir ? "Validando..." : "Reabrir Caixa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Ver Cupons por Forma de Pagamento */}
      <Dialog open={showCuponsDialog} onOpenChange={setShowCuponsDialog}>
        <DialogContent className="max-w-4xl w-[95vw] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-blue-600" />
              Cupons - {cuponsFormaSelecionada}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-blue-50 rounded-lg flex justify-between items-center">
              <span className="text-blue-700 font-medium">Total de cupons: {cuponsParaExibir.length}</span>
              <span className="text-blue-800 font-bold">
                {/* Mostrar soma dos valores PARCIAIS desta forma de pagamento, nao o total dos cupons */}
                R$ {cuponsParaExibir.reduce((sum, v: any) => sum + Number(v.valor_forma_selecionada || v.valor_total), 0).toFixed(2).replace(".", ",")}
              </span>
            </div>
            
            {cuponsParaExibir.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="font-bold">Cupom</TableHead>
                    <TableHead className="font-bold">Data/Hora</TableHead>
                    <TableHead className="font-bold text-right">Valor Total</TableHead>
                    <TableHead className="font-bold text-right">Valor Forma</TableHead>
                    <TableHead className="font-bold">Pagamento</TableHead>
                    <TableHead className="font-bold text-center">Status</TableHead>
                    <TableHead className="font-bold text-center">Acoes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cuponsParaExibir.map((venda) => (
                    <TableRow key={venda.id}>
                      <TableCell className="font-mono font-medium">
                        {venda.numero_cupom || venda.id.substring(0, 8)}
                      </TableCell>
                      <TableCell className="text-sm text-gray-600">
                        {venda.data_venda 
                          ? new Date(venda.data_venda).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit"
                            })
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right text-gray-600">
                        R$ {Number(venda.valor_total).toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="text-right font-bold text-green-700">
                        {/* Valor parcial desta forma de pagamento */}
                        R$ {Number((venda as any).valor_forma_selecionada || venda.valor_total).toFixed(2).replace(".", ",")}
                        {(venda as any).valor_forma_selecionada && (venda as any).valor_forma_selecionada !== venda.valor_total && (
                          <span className="text-xs text-blue-600 ml-1">(P)</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {/* Mostrar todas as formas se houver mais de uma - com botao de editar */}
                        {venda.vendas_pagamentos?.length > 1 ? (
                          <div className="space-y-1">
                            {venda.vendas_pagamentos.map((pag, idx) => (
                              <div key={idx} className="text-xs flex items-center gap-1">
                                <span>{pag.formas_pagamento?.descricao}</span>
                                <span className="text-gray-400">
                                  (R$ {Number(pag.valor).toFixed(2).replace(".", ",")})
                                </span>
                                {venda.status !== "C" && (
                                  <button
                                    onClick={() => {
                                      setPagamentoParaEditar({
                                        pagamento_id: pag.id,
                                        venda_id: venda.id,
                                        numero_cupom: venda.numero_cupom || venda.id.substring(0, 8),
                                        valor: Number(pag.valor),
                                        forma_atual: pag.formas_pagamento?.descricao || ""
                                      })
                                      setNovaFormaPagamentoId(pag.forma_pagamento_id)
                                      setShowEditarPagamentoDialog(true)
                                    }}
                                    className="text-blue-600 hover:text-blue-800 p-0.5 rounded hover:bg-blue-100"
                                    title="Corrigir forma de pagamento"
                                  >
                                    <Edit className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <span>{venda.vendas_pagamentos?.[0]?.formas_pagamento?.descricao || "-"}</span>
                            {venda.status !== "C" && venda.vendas_pagamentos?.[0] && (
                              <button
                                onClick={() => {
                                  const pag = venda.vendas_pagamentos[0]
                                  setPagamentoParaEditar({
                                    pagamento_id: pag.id,
                                    venda_id: venda.id,
                                    numero_cupom: venda.numero_cupom || venda.id.substring(0, 8),
                                    valor: Number(pag.valor),
                                    forma_atual: pag.formas_pagamento?.descricao || ""
                                  })
                                  setNovaFormaPagamentoId(pag.forma_pagamento_id)
                                  setShowEditarPagamentoDialog(true)
                                }}
                                className="text-blue-600 hover:text-blue-800 p-0.5 rounded hover:bg-blue-100"
                                title="Corrigir forma de pagamento"
                              >
                                <Edit className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {venda.status === "C" ? (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                            C - Cancelado
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                            E - Emitido
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleVerProdutosCupom(venda)}
                            disabled={loadingProdutos}
                            title="Ver produtos do cupom"
                          >
                            <Eye className="h-4 w-4 text-blue-600" />
                          </Button>
                          {venda.status !== "C" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCancelarCupom(venda)}
                              disabled={cancelandoCupom === venda.id}
                              title="Cancelar cupom"
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="text-center py-8 text-gray-500">
                Nenhum cupom encontrado para esta forma de pagamento
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCuponsDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Editar Forma de Pagamento Individual */}
      <Dialog open={showEditarPagamentoDialog} onOpenChange={setShowEditarPagamentoDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-blue-600" />
              Corrigir Forma de Pagamento
            </DialogTitle>
          </DialogHeader>
          {pagamentoParaEditar && (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Cupom:</span>
                  <span className="font-mono font-bold">{pagamentoParaEditar.numero_cupom}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Valor:</span>
                  <span className="font-bold text-green-700">
                    R$ {pagamentoParaEditar.valor.toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Forma atual:</span>
                  <span className="font-medium text-red-600">{pagamentoParaEditar.forma_atual}</span>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="nova-forma" className="font-medium">
                  Nova Forma de Pagamento
                </Label>
                <Select 
                  value={novaFormaPagamentoId} 
                  onValueChange={setNovaFormaPagamentoId}
                >
                  <SelectTrigger id="nova-forma">
                    <SelectValue placeholder="Selecione a forma correta" />
                  </SelectTrigger>
                  <SelectContent>
                    {formasPagamento.map((forma) => (
                      <SelectItem key={forma.id} value={forma.id}>
                        {forma.descricao}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowEditarPagamentoDialog(false)
                setPagamentoParaEditar(null)
                setNovaFormaPagamentoId("")
              }}
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleEditarPagamentoIndividual}
              disabled={salvandoPagamento || !novaFormaPagamentoId}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {salvandoPagamento ? "Salvando..." : "Confirmar Correção"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Produtos do Cupom */}
      <Dialog open={showProdutosDialog} onOpenChange={setShowProdutosDialog}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-green-600" />
              Produtos do Cupom {cupomSelecionadoNumero}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {produtosCupomSelecionado.length > 0 ? (
              <>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="font-bold">Descricao</TableHead>
                      <TableHead className="font-bold text-center">Qtde</TableHead>
                      <TableHead className="font-bold text-right">V. Unit.</TableHead>
                      <TableHead className="font-bold text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {produtosCupomSelecionado.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="max-w-[250px]">
                          {item.produtos?.descricao || "Produto"}
                        </TableCell>
                        <TableCell className="text-center font-medium">
                          {Number(item.quantidade).toFixed(2).replace(".", ",")}
                        </TableCell>
                        <TableCell className="text-right">
                          R$ {Number(item.preco_unitario).toFixed(2).replace(".", ",")}
                        </TableCell>
                        <TableCell className="text-right font-bold text-green-700">
                          R$ {Number(item.preco_total).toFixed(2).replace(".", ",")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="p-3 bg-green-50 rounded-lg flex justify-between items-center">
                  <span className="text-green-700 font-medium">
                    Total de itens: {produtosCupomSelecionado.length}
                  </span>
                  <span className="text-green-800 font-bold text-lg">
                    Total: R$ {produtosCupomSelecionado
                      .reduce((sum, item) => sum + Number(item.preco_total), 0)
                      .toFixed(2)
                      .replace(".", ",")}
                  </span>
                </div>
              </>
            ) : (
              <div className="text-center py-8 text-gray-500">
                Nenhum produto encontrado para este cupom
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowProdutosDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Estorno de Sangria */}
      <Dialog open={showEstornoDialog} onOpenChange={setShowEstornoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Undo2 className="h-5 w-5" />
              Estornar Sangria
            </DialogTitle>
          </DialogHeader>
          {sangriaParaEstornar && (
            <div className="space-y-4">
              <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-gray-600">Data da Sangria</p>
                    <p className="font-medium">
                      {sangriaParaEstornar.data_sangria
                        ? new Date(sangriaParaEstornar.data_sangria).toLocaleString("pt-BR")
                        : "-"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-gray-600">Valor</p>
                    <p className="text-2xl font-bold text-red-600">
                      R$ {Number(sangriaParaEstornar.valor).toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                </div>
                {sangriaParaEstornar.motivo && (
                  <div className="mt-3 pt-3 border-t border-red-200">
                    <p className="text-sm text-gray-600">Motivo Original</p>
                    <p className="font-medium">{sangriaParaEstornar.motivo}</p>
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="valor_estorno" className="text-sm font-medium">
                  Valor do Estorno (R$) *
                </Label>
                <Input
                  id="valor_estorno"
                  type="text"
                  value={valorEstorno}
                  onChange={(e) => setValorEstorno(e.target.value)}
                  placeholder="0,00"
                  autoFocus
                />
                <p className="text-xs text-gray-500">
                  Valor maximo: R$ {Number(sangriaParaEstornar.valor).toFixed(2).replace(".", ",")}
                </p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="motivo_estorno" className="text-sm font-medium">
                  Motivo do Estorno *
                </Label>
                <Input
                  id="motivo_estorno"
                  value={motivoEstorno}
                  onChange={(e) => setMotivoEstorno(e.target.value)}
                  placeholder="Informe o motivo do estorno..."
                />
                <p className="text-xs text-gray-500">
                  O estorno sera registrado como contrapartida na movimentacao de cobranca
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowEstornoDialog(false)
                setSangriaParaEstornar(null)
                setMotivoEstorno("")
                setValorEstorno("")
              }}
            >
              <X className="mr-2 h-4 w-4" />
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleEstornarSangria} 
              disabled={loading || !motivoEstorno.trim() || !valorEstorno}
            >
              <Undo2 className="mr-2 h-4 w-4" />
              {loading ? "Estornando..." : "Confirmar Estorno"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
