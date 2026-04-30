"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { DollarSign, ArrowLeft, FileText, Eye, X } from "lucide-react"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import Link from "next/link"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface ContaReceber {
  id: number
  empresa_id?: string
  titulo: string
  numero_bancario?: string
  data_emissao: string
  data_vencimento: string
  data_baixa?: string
  valor_documento: number
  valor_recebido_parcial: number
  valor_baixa: number
  cliente_nome: string
  cliente_id?: number
  situacao?: string
  observacao?: string
  forma_pagamento?: string
  forma_pagamento_id?: string
  local_cobranca?: string
  local_cobranca_id?: string
  filial_id?: string
  filial_codigo?: string
  filial_nome?: string
  usuario_alteracao?: string
  data_alteracao?: string
}

function getVencimentoColor(dataVencimento: string): string {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const vencimento = new Date(dataVencimento)
  vencimento.setHours(0, 0, 0, 0)
  if (vencimento < hoje) return "text-red-600"
  if (vencimento.getTime() === hoje.getTime()) return "text-green-600"
  return ""
}

export default function ContasReceberPage() {
  useBlockBrowserKeys()
  const supabase = createBrowserClient()
  const searchParams = useSearchParams()
  
  const [contas, setContas] = useState<ContaReceber[]>([])
  const [filiais, setFiliais] = useState<any[]>([])
  const [clientes, setClientes] = useState<any[]>([])
  const [locaisCobranca, setLocaisCobranca] = useState<any[]>([])
  const [formasPagamento, setFormasPagamento] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [showArquivados, setShowArquivados] = useState(false)

  // Filtros
  const [filtroFilial, setFiltroFilial] = useState("todas")
  const [filtroSituacao, setFiltroSituacao] = useState("ABERTO")
  const [filtroOrdem, setFiltroOrdem] = useState("vencimento")
  const [filtroCliente, setFiltroCliente] = useState("")
  const [filtroLocalizar, setFiltroLocalizar] = useState("")
  const [filtroVencDe, setFiltroVencDe] = useState("")
  const [filtroVencAte, setFiltroVencAte] = useState("")

  // Dialogo Baixa
  const [dialogBaixa, setDialogBaixa] = useState(false)
  const [baixaLocalCobranca, setBaixaLocalCobranca] = useState("")
  const [baixaData, setBaixaData] = useState(new Date().toISOString().split("T")[0])
  const [baixaValor, setBaixaValor] = useState("")
  const [salvandoBaixa, setSalvandoBaixa] = useState(false)

  // Ver Docto
  const [showVerDoctoDialog, setShowVerDoctoDialog] = useState(false)
  
  // Pagamento Parcial
  const [dialogParcial, setDialogParcial] = useState(false)
  const [parcialValor, setParcialValor] = useState("")
  const [parcialDataVenc, setParcialDataVenc] = useState("")

  // Estorno
  const [dialogEstorno, setDialogEstorno] = useState(false)
  const [estornoOpcao, setEstornoOpcao] = useState<"reabrir" | "alterarData">("reabrir")
  const [estornoNovaData, setEstornoNovaData] = useState("")
  
  // Copiar
  const [dialogCopiar, setDialogCopiar] = useState(false)
  const [copiarValor, setCopiarValor] = useState("")
  const [copiarVencimento, setCopiarVencimento] = useState("")

  const selectedConta = contas.find(c => c.id === selectedId)

  useEffect(() => {
    carregarDadosIniciais()
  }, [])

  const carregarDadosIniciais = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    let empId = null
    const { data: usuario } = await supabase.from("usuarios").select("empresa_id").eq("id", user.id).single()
    if (usuario?.empresa_id) {
      empId = usuario.empresa_id
    } else {
      const { data: operador } = await supabase.from("operadores").select("empresa_id").eq("id", user.id).single()
      empId = operador?.empresa_id
    }
    setEmpresaId(empId)

    // Carregar filiais, clientes, locais, formas em paralelo
    const [filiaisRes, clientesRes, locaisRes, formasRes] = await Promise.all([
      supabase.from("filiais").select("id, nome, codigo").eq("empresa_id", empId).order("codigo"),
      supabase.from("clientes").select("id, nome_razao_social").eq("empresa_id", empId).order("nome_razao_social").limit(200),
      supabase.from("locais_cobranca").select("id, nome").eq("ativo", true).eq("empresa_id", empId).order("nome"),
      supabase.from("formas_pagamento").select("id, descricao").eq("ativo", true).eq("empresa_id", empId).order("descricao"),
    ])

    setFiliais(filiaisRes.data || [])
    setClientes(clientesRes.data || [])
    setLocaisCobranca(locaisRes.data || [])
    setFormasPagamento(formasRes.data || [])

    await carregarContas(empId)
  }

  const carregarContas = async (empId?: string | null) => {
    setLoading(true)
    const emp = empId || empresaId
    if (!emp) return

    let query = supabase
      .from("contas_receber")
      .select("*, filiais(nome, codigo)")
      .eq("empresa_id", emp)

    if (filtroFilial !== "todas") query = query.eq("filial_id", filtroFilial)
    if (filtroSituacao === "ABERTO") query = query.is("data_baixa", null)
    else if (filtroSituacao === "LIQUIDADO") query = query.not("data_baixa", "is", null)
    if (filtroCliente) query = query.eq("cliente_id", filtroCliente)
    if (filtroVencDe) query = query.gte("data_vencimento", filtroVencDe)
    if (filtroVencAte) query = query.lte("data_vencimento", filtroVencAte)

    if (filtroOrdem === "vencimento") query = query.order("data_vencimento", { ascending: true })
    else if (filtroOrdem === "cliente") query = query.order("cliente_nome", { ascending: true })
    else if (filtroOrdem === "documento") query = query.order("titulo", { ascending: true })

    const { data } = await query.limit(500)

    let resultado = (data || []).map((c: any) => ({
      ...c,
      filial_codigo: c.filiais?.codigo,
      filial_nome: c.filiais?.nome,
    }))

    if (filtroLocalizar) {
      const busca = filtroLocalizar.toLowerCase()
      resultado = resultado.filter((c: any) =>
        (c.titulo || "").toLowerCase().includes(busca) ||
        (c.cliente_nome || "").toLowerCase().includes(busca) ||
        (c.numero_bancario || "").toLowerCase().includes(busca)
      )
    }

    setContas(resultado)
    setLoading(false)
  }

  const handleFiltrar = () => {
    setSelectedId(null)
    carregarContas()
  }

  const total = contas.reduce((sum, c) => sum + Number(c.valor_documento || 0), 0)

  const handleAbrirBaixa = () => {
    if (!selectedId) { alert("Selecione um titulo para baixar"); return }
    if (selectedConta?.data_baixa) { alert("Este titulo ja foi baixado"); return }
    setBaixaValor(selectedConta?.valor_documento.toString() || "")
    setBaixaData(new Date().toISOString().split("T")[0])
    setBaixaLocalCobranca("")
    setDialogBaixa(true)
  }

  const handleBaixar = async () => {
    if (salvandoBaixa) return
    if (!selectedId || !baixaLocalCobranca || !baixaData || !baixaValor) {
      alert("Preencha todos os campos")
      return
    }
    
    // Verificar se o caixa/tesouraria esta fechado para esta data E filial
    // O fechamento e por filial + local_cobranca + data
    let queryFechamento = supabase
      .from("tesouraria_fechamentos")
      .select("id, status")
      .eq("local_cobranca_id", baixaLocalCobranca)
      .eq("data_fechamento", baixaData)
      .eq("status", "fechado")
    
    // Se a conta tem filial, verificar fechamento da filial especifica
    if (selectedConta?.filial_id) {
      queryFechamento = queryFechamento.eq("filial_id", selectedConta.filial_id)
    }
    
    const { data: fechamento } = await queryFechamento.maybeSingle()
    
    if (fechamento) {
      alert("Nao e possivel realizar a baixa nesta data. O movimento do Local de Cobranca ja foi fechado para " + new Date(baixaData + "T12:00:00").toLocaleDateString("pt-BR") + ". Selecione outra data ou solicite a reabertura ao administrador.")
      return
    }
    
    setSalvandoBaixa(true)
    try {
      const valorPago = parseFloat(baixaValor.replace(",", "."))
      await supabase
        .from("contas_receber")
        .update({
          valor_baixa: valorPago,
          data_baixa: baixaData,
          situacao: valorPago >= (selectedConta?.valor_documento || 0) ? "LIQUIDADO" : "PARCIAL",
          local_cobranca_id: baixaLocalCobranca,
        })
        .eq("id", selectedId)

      // Registrar ENTRADA no local de cobranca (CREDITO)
      if (baixaLocalCobranca && empresaId) {
        const filialIdRec = selectedConta?.filial_id || null
        let saldoAnterior = 0
        if (filialIdRec) {
          const { data: sf } = await supabase.from("saldos_local_cobranca").select("saldo_atual").eq("local_cobranca_id", baixaLocalCobranca).eq("filial_id", filialIdRec).maybeSingle()
          saldoAnterior = Number(sf?.saldo_atual) || 0
        } else {
          const { data: ld } = await supabase.from("locais_cobranca").select("saldo_atual").eq("id", baixaLocalCobranca).single()
          saldoAnterior = Number(ld?.saldo_atual) || 0
        }
        const saldoPosterior = saldoAnterior + valorPago

        await supabase.from("movimentos_cobranca").insert({
          empresa_id: empresaId,
          local_cobranca_id: baixaLocalCobranca,
          filial_id: filialIdRec,
          tipo: "CREDITO",
          valor: valorPago,
          saldo_anterior: saldoAnterior,
          saldo_posterior: saldoPosterior,
          data_movimento: `${baixaData}T12:00:00`,
          descricao: `Recebimento titulo ${selectedConta?.titulo} - ${selectedConta?.cliente_nome || ""} (CR#${selectedId})`,
          origem: "CONTAS_RECEBER",
          documento_id: null,
          operador_id: null,
        })

        if (filialIdRec) {
          await supabase.from("saldos_local_cobranca").update({ saldo_atual: saldoPosterior }).eq("local_cobranca_id", baixaLocalCobranca).eq("filial_id", filialIdRec)
        }
        const { data: ts } = await supabase.from("saldos_local_cobranca").select("saldo_atual").eq("local_cobranca_id", baixaLocalCobranca)
        const sg = (ts || []).reduce((a: number, s: any) => a + (s.saldo_atual || 0), 0)
        await supabase.from("locais_cobranca").update({ saldo_atual: sg }).eq("id", baixaLocalCobranca)
      }

      setDialogBaixa(false)
      alert("Baixa realizada com sucesso!")
      carregarContas()
    } catch (err) {
      alert("Erro ao realizar baixa")
    } finally {
      setSalvandoBaixa(false)
    }
  }

  const handleExcluir = async () => {
    if (!selectedId) { alert("Selecione um titulo para excluir"); return }
    if (!confirm("Deseja realmente excluir este titulo?")) return
    await supabase.from("contas_receber").delete().eq("id", selectedId)
    setSelectedId(null)
    carregarContas()
  }

  // Estornar titulo - reabrir ou alterar data de pagamento
  const handleEstorno = async () => {
    if (!selectedId) {
      alert("Selecione um titulo para estornar")
      return
    }
    
    const conta = contas.find(c => c.id === selectedId)
    if (!conta) return
    
    if (!conta.data_baixa) {
      alert("Este titulo ainda nao foi baixado, nao ha necessidade de estorno")
      return
    }
    
    if (estornoOpcao === "reabrir") {
      // Reabrir o titulo - limpar baixa
      const { error } = await supabase
        .from("contas_receber")
        .update({
          valor_baixa: 0,
          data_baixa: null,
          situacao: "ABERTO",
        })
        .eq("id", selectedId)
      
      if (error) {
        alert("Erro ao estornar: " + error.message)
        return
      }
      
      alert("Titulo reaberto com sucesso!")
    } else {
      // Alterar data de baixa
      if (!estornoNovaData) {
        alert("Informe a nova data de baixa")
        return
      }
      
      const { error } = await supabase
        .from("contas_receber")
        .update({
          data_baixa: estornoNovaData,
        })
        .eq("id", selectedId)
      
      if (error) {
        alert("Erro ao alterar data: " + error.message)
        return
      }
      
      alert("Data de baixa alterada com sucesso!")
    }
    
    setDialogEstorno(false)
    carregarContas()
  }

  // Copiar titulo
  const handleCopiar = async () => {
    if (!selectedId) {
      alert("Selecione um titulo para copiar")
      return
    }
    
    const conta = contas.find(c => c.id === selectedId)
    if (!conta) return
    
    if (!copiarValor || !copiarVencimento) {
      alert("Preencha o valor e a data de vencimento")
      return
    }
    
    const valorNum = parseFloat(copiarValor.replace(",", "."))
    if (isNaN(valorNum) || valorNum <= 0) {
      alert("Informe um valor valido")
      return
    }
    
    try {
      const { error } = await supabase
        .from("contas_receber")
        .insert({
          empresa_id: empresaId,
          filial_id: conta.filial_id,
          titulo: conta.titulo + " (COPIA)",
          numero_bancario: conta.numero_bancario,
          cliente_id: conta.cliente_id,
          cliente_nome: conta.cliente_nome,
          data_emissao: new Date().toISOString().split("T")[0],
          data_vencimento: copiarVencimento,
          valor_documento: valorNum,
          valor_baixa: 0,
          valor_recebido_parcial: 0,
          situacao: "ABERTO",
          local_cobranca_id: conta.local_cobranca_id || null,
        })
      
      if (error) {
        alert("Erro ao copiar titulo: " + error.message)
        return
      }
      
      alert("Titulo copiado com sucesso!")
      setDialogCopiar(false)
      setCopiarValor("")
      setCopiarVencimento("")
      carregarContas()
    } catch (err) {
      alert("Erro ao copiar titulo")
    }
  }

  return (
    <div className="fixed inset-0 flex flex-col bg-background">
      {/* Cabecalho compacto */}
      <header className="flex-shrink-0 px-4 py-2 bg-background border-b">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard?module=8&level=submenus" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </Link>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-600" />
              Contas a Receber
            </h1>
          </div>
        </div>
      </header>

      {/* Area principal */}
      <div className="flex-1 flex flex-col mx-3 my-2 rounded-lg border bg-card overflow-hidden min-h-0">
        {/* Filtros compactos em 2 linhas */}
        <div className="flex-shrink-0 px-3 py-2 border-b bg-muted/50">
          <div className="flex flex-col gap-2 text-xs">
            {/* Linha 1 */}
            <div className="grid grid-cols-5 gap-2">
              <div>
                <label className="font-medium mb-0.5 block">Filial</label>
                <select value={filtroFilial} onChange={(e) => setFiltroFilial(e.target.value)} className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs">
                  <option value="todas">Todas</option>
                  {filiais.map((f: any) => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Situacao</label>
                <select value={filtroSituacao} onChange={(e) => setFiltroSituacao(e.target.value)} className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs">
                  <option value="ABERTO">Titulos em Aberto</option>
                  <option value="LIQUIDADO">Titulos Liquidados</option>
                  <option value="TODOS">Todos</option>
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Ordem</label>
                <select value={filtroOrdem} onChange={(e) => setFiltroOrdem(e.target.value)} className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs">
                  <option value="vencimento">Vencimento</option>
                  <option value="documento">Documento</option>
                  <option value="cliente">Cliente</option>
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Cliente</label>
                <select value={filtroCliente} onChange={(e) => setFiltroCliente(e.target.value)} className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs">
                  <option value="">Todos</option>
                  {clientes.map((c: any) => (
                    <option key={c.id} value={c.id}>{c.nome_razao_social}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Localizar</label>
                <input type="text" value={filtroLocalizar} onChange={(e) => setFiltroLocalizar(e.target.value)} placeholder="Buscar..." className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs" />
              </div>
            </div>
            {/* Linha 2 */}
            <div className="flex items-end gap-2">
              <div>
                <label className="font-medium mb-0.5 block">Local Pagamento</label>
                <select className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs">
                  <option value="">Todos</option>
                  {locaisCobranca.map((l: any) => (
                    <option key={l.id} value={l.id}>{l.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Forma Pagamento</label>
                <select className="w-full rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs">
                  <option value="">Todas</option>
                  {formasPagamento.map((f: any) => (
                    <option key={f.id} value={f.id}>{f.descricao}</option>
                  ))}
                </select>
              </div>
              <div className="ml-auto" />
              <div>
                <label className="font-medium mb-0.5 block">Vencimento De</label>
                <input type="date" value={filtroVencDe} onChange={(e) => setFiltroVencDe(e.target.value)} className="rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs" />
              </div>
              <div>
                <label className="font-medium mb-0.5 block">Ate</label>
                <input type="date" value={filtroVencAte} onChange={(e) => setFiltroVencAte(e.target.value)} className="rounded border-2 border-gray-400 bg-background px-2 py-1 text-xs" />
              </div>
              <div className="flex items-center gap-1">
                <input type="checkbox" checked={showArquivados} onChange={(e) => setShowArquivados(e.target.checked)} id="showInativos" className="h-3 w-3" />
                <label htmlFor="showInativos" className="text-xs">Mostrar Inativos</label>
              </div>
              <button onClick={handleFiltrar} className="rounded bg-blue-600 px-4 py-1 text-xs font-medium text-white hover:bg-blue-700">
                Filtrar
              </button>
            </div>
          </div>
        </div>

        {/* Cabecalho da tabela */}
        <div className="flex-shrink-0 bg-blue-900 text-white">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="px-2 py-1.5 text-left w-[120px]">Filial</th>
                <th className="px-2 py-1.5 text-left w-[80px]">Titulo</th>
                <th className="px-2 py-1.5 text-left w-[80px]">No. Bancario</th>
                <th className="px-2 py-1.5 text-left w-[80px]">Emissao</th>
                <th className="px-2 py-1.5 text-left w-[80px]">Vencimento</th>
                <th className="px-2 py-1.5 text-left w-[80px]">Pagamento</th>
                <th className="px-2 py-1.5 text-right w-[85px]">Vlr Docto</th>
                <th className="px-2 py-1.5 text-right w-[60px]">Descontos</th>
                <th className="px-2 py-1.5 text-right w-[60px]">Juros</th>
                <th className="px-2 py-1.5 text-right w-[85px]">Vlr Pago</th>
                <th className="px-2 py-1.5 text-left">Cliente</th>
              </tr>
            </thead>
          </table>
        </div>

        {/* Corpo da tabela com scroll */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <table className="w-full text-xs">
            <tbody>
              {loading ? (
                <tr><td colSpan={11} className="text-center py-8 text-muted-foreground">Carregando...</td></tr>
              ) : contas.length === 0 ? (
                <tr><td colSpan={11} className="text-center py-8 text-muted-foreground">Nenhum titulo encontrado</td></tr>
              ) : (
                contas.map((conta) => {
                  const filialLabel = conta.filial_codigo ? `${conta.filial_codigo} - ${(conta.filial_nome || "").substring(0, 10)}...` : "-"
                  return (
                    <tr
                      key={conta.id}
                      onClick={() => setSelectedId(conta.id === selectedId ? null : conta.id)}
                      className={`border-b cursor-pointer transition-colors ${selectedId === conta.id ? "bg-blue-100 border-l-4 border-l-blue-600" : "hover:bg-muted/50"}`}
                    >
                      <td className="px-2 py-1 text-xs text-blue-600 w-[120px] truncate">{filialLabel}</td>
                      <td className="px-2 py-1 text-xs w-[80px]">{conta.titulo}</td>
                      <td className="px-2 py-1 text-xs w-[80px]">{conta.numero_bancario || "-"}</td>
                      <td className="px-2 py-1 text-xs w-[80px]">{conta.data_emissao ? new Date(conta.data_emissao + "T12:00:00").toLocaleDateString("pt-BR") : ""}</td>
                      <td className={`px-2 py-1 text-xs w-[80px] ${getVencimentoColor(conta.data_vencimento)}`}>
                        {conta.data_vencimento ? new Date(conta.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR") : ""}
                      </td>
                      <td className="px-2 py-1 text-xs w-[80px]">{conta.data_baixa ? new Date(conta.data_baixa + "T12:00:00").toLocaleDateString("pt-BR") : "-"}</td>
                      <td className="px-2 py-1 text-xs text-right w-[85px]">
                        {Number(conta.valor_documento).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-2 py-1 text-xs text-right text-blue-600 w-[60px]">0,00</td>
                      <td className="px-2 py-1 text-xs text-right text-orange-600 w-[60px]">0,00</td>
                      <td className="px-2 py-1 text-xs text-right font-medium w-[85px]">
                        {conta.valor_baixa && conta.valor_baixa > 0
                          ? Number(conta.valor_baixa).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                          : "-"}
                      </td>
                      <td className="px-2 py-1 text-xs truncate">{conta.cliente_nome}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodape fixo */}
        <div className="flex-shrink-0 px-3 py-2 border-t bg-muted/30 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{contas.length} titulo(s)</span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Total:</span>
            <span className="text-sm font-bold">{total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
          </div>
        </div>

        {/* Botoes de acao */}
        <div className="flex-shrink-0 px-3 py-2 border-t bg-background flex gap-1.5">
          <Link href="/financeiro/contas-receber/novo" className="rounded bg-green-600 px-3 py-1 text-xs font-medium text-white hover:bg-green-700">
            Incluir
          </Link>
          <Link 
            href={selectedId ? `/financeiro/contas-receber/${selectedId}/editar?returnUrl=/financeiro/contas-receber` : "#"} 
            className={`rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 ${!selectedId ? 'opacity-50 pointer-events-none' : ''}`}
            onClick={(e) => { if (!selectedId) { e.preventDefault(); alert("Selecione um titulo para editar"); } }}
          >
            Editar
          </Link>
          <button onClick={handleExcluir} className="rounded bg-red-600 px-3 py-1 text-xs font-medium text-white hover:bg-red-700">
            Excluir
          </button>
          <button onClick={handleAbrirBaixa} className="rounded bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-700">
            Baixar
          </button>
  <button onClick={() => { if (selectedId) setShowVerDoctoDialog(true); else alert("Selecione um titulo") }} className="rounded bg-purple-600 px-3 py-1 text-xs font-medium text-white hover:bg-purple-700">
  Ver Docto
  </button>
  <button 
    onClick={() => {
      if (!selectedId) { alert("Selecione um titulo para dividir"); return }
      const conta = contas.find(c => c.id === selectedId)
      if (conta?.data_baixa) { alert("Nao e possivel dividir titulo ja baixado"); return }
      setParcialValor("")
      setParcialDataVenc(conta?.data_vencimento?.split("T")[0] || new Date().toISOString().split("T")[0])
      setDialogParcial(true)
    }} 
    className="rounded bg-amber-600 px-3 py-1 text-xs font-medium text-white hover:bg-amber-700"
  >
    Parcial
  </button>
  <button className="rounded bg-orange-600 px-3 py-1 text-xs font-medium text-white hover:bg-orange-700">
  <FileText className="h-3 w-3 inline mr-1" />
  Relatorio
  </button>
  <button 
    onClick={() => {
      if (!selectedId) { alert("Selecione um titulo para estornar"); return }
      const conta = contas.find(c => c.id === selectedId)
      if (!conta?.data_baixa) { alert("Este titulo ainda nao foi baixado"); return }
      setEstornoOpcao("reabrir")
      setEstornoNovaData(conta?.data_baixa || "")
      setDialogEstorno(true)
    }}
          className="rounded bg-rose-600 px-3 py-1 text-xs font-medium text-white hover:bg-rose-700"
          >
            Estorno
          </button>
          <button 
            onClick={() => {
              if (!selectedId) { alert("Selecione um titulo para copiar"); return }
              const conta = contas.find(c => c.id === selectedId)
              setCopiarValor(conta?.valor_documento?.toString() || "")
              setCopiarVencimento("")
              setDialogCopiar(true)
            }}
            className="rounded bg-violet-600 px-3 py-1 text-xs font-medium text-white hover:bg-violet-700"
          >
            Copiar
          </button>
          </div>
      </div>

      {/* Dialog de Baixa */}
      <Dialog open={dialogBaixa} onOpenChange={setDialogBaixa}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Baixar Titulo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Titulo Selecionado</Label>
              <p className="text-sm text-muted-foreground">{selectedConta?.titulo} - {selectedConta?.cliente_nome}</p>
              <p className="text-sm font-medium">Valor: {selectedConta?.valor_documento.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            </div>
            <div>
              <Label>Local de Cobranca</Label>
              <select value={baixaLocalCobranca} onChange={(e) => setBaixaLocalCobranca(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                <option value="">Selecione...</option>
                {locaisCobranca.map((l: any) => (
                  <option key={l.id} value={l.id}>{l.nome}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Data do Pagamento</Label>
              <Input type="date" value={baixaData} onChange={(e) => setBaixaData(e.target.value)} />
            </div>
            <div>
              <Label>Valor Pago</Label>
              <Input type="text" inputMode="decimal" value={baixaValor} onChange={(e) => setBaixaValor(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogBaixa(false)}>Cancelar</Button>
            <Button onClick={handleBaixar} disabled={salvandoBaixa}>{salvandoBaixa ? "Baixando..." : "Confirmar Baixa"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ver Docto */}
      <Dialog open={showVerDoctoDialog} onOpenChange={setShowVerDoctoDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Detalhes do Documento
            </DialogTitle>
          </DialogHeader>
          {selectedConta && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Titulo: {selectedConta.titulo}</h3>
                {selectedConta.data_baixa
                  ? <Badge className="bg-green-100 text-green-800">Liquidado</Badge>
                  : new Date(selectedConta.data_vencimento) < new Date()
                    ? <Badge className="bg-red-100 text-red-800">Vencido</Badge>
                    : <Badge className="bg-yellow-100 text-yellow-800">Em Aberto</Badge>
                }
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Card><CardContent className="p-4 space-y-2">
                  <div><span className="text-sm text-muted-foreground">Cliente</span><p className="font-medium">{selectedConta.cliente_nome}</p></div>
                  <div><span className="text-sm text-muted-foreground">No. Bancario</span><p className="font-medium">{selectedConta.numero_bancario || "-"}</p></div>
                </CardContent></Card>
                <Card><CardContent className="p-4 space-y-2">
                  <div><span className="text-sm text-muted-foreground">Emissao</span><p className="font-medium">{selectedConta.data_emissao ? new Date(selectedConta.data_emissao + "T12:00:00").toLocaleDateString("pt-BR") : ""}</p></div>
                  <div><span className="text-sm text-muted-foreground">Vencimento</span><p className="font-medium">{selectedConta.data_vencimento ? new Date(selectedConta.data_vencimento + "T12:00:00").toLocaleDateString("pt-BR") : ""}</p></div>
                  <div><span className="text-sm text-muted-foreground">Baixa</span><p className="font-medium">{selectedConta.data_baixa ? new Date(selectedConta.data_baixa + "T12:00:00").toLocaleDateString("pt-BR") : "-"}</p></div>
                </CardContent></Card>
              </div>
              <Card className="bg-muted/50"><CardContent className="p-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div><span className="text-sm text-muted-foreground">Valor Documento</span><p className="text-xl font-bold text-blue-600">R$ {Number(selectedConta.valor_documento).toFixed(2)}</p></div>
                  <div><span className="text-sm text-muted-foreground">Recebido Parcial</span><p className="text-xl font-bold text-orange-600">R$ {Number(selectedConta.valor_recebido_parcial || 0).toFixed(2)}</p></div>
                  <div><span className="text-sm text-muted-foreground">Valor Baixa</span><p className="text-xl font-bold text-green-600">R$ {Number(selectedConta.valor_baixa || 0).toFixed(2)}</p></div>
                </div>
              </CardContent></Card>
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setShowVerDoctoDialog(false)}><X className="h-4 w-4 mr-2" />Fechar</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialogo de Pagamento Parcial */}
      <Dialog open={dialogParcial} onOpenChange={setDialogParcial}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-amber-600">Dividir Titulo - Recebimento Parcial</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Titulo:</strong> {selectedConta?.titulo}</p>
              <p><strong>Cliente:</strong> {selectedConta?.cliente_nome}</p>
              <p><strong>Valor Total:</strong> {(selectedConta?.valor_documento || 0).toLocaleString("pt-BR", {style: "currency", currency: "BRL"})}</p>
            </div>
            
            <div>
              <Label>Valor que sera recebido agora</Label>
              <Input 
                type="number" 
                step="0.01" 
                placeholder="0,00"
                value={parcialValor} 
                onChange={(e) => setParcialValor(e.target.value)} 
              />
              {parcialValor && parseFloat(parcialValor) > 0 && parseFloat(parcialValor) < (selectedConta?.valor_documento || 0) && (
                <p className="text-xs text-muted-foreground mt-1">
                  Valor restante: {((selectedConta?.valor_documento || 0) - parseFloat(parcialValor)).toLocaleString("pt-BR", {style: "currency", currency: "BRL"})}
                </p>
              )}
            </div>
            
            <div>
              <Label>Data de vencimento do restante</Label>
              <Input 
                type="date" 
                value={parcialDataVenc} 
                onChange={(e) => setParcialDataVenc(e.target.value)} 
              />
            </div>
            
            <div className="p-3 bg-amber-50 rounded-lg text-sm text-amber-800">
              <strong>O que acontecera:</strong>
              <ul className="list-disc list-inside mt-1 space-y-1">
                <li>O titulo atual tera seu valor alterado para o valor a receber</li>
                <li>Sera criado um novo titulo com o valor restante</li>
                <li>O novo titulo tera o documento com sufixo "p01"</li>
                <li>Voce podera emitir boleto para o novo titulo normalmente</li>
              </ul>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogParcial(false)}>Cancelar</Button>
            <Button 
              className="bg-amber-600 hover:bg-amber-700"
              onClick={async () => {
                const valorReceber = parseFloat(parcialValor) || 0
                const valorTotal = selectedConta?.valor_documento || 0
                const valorRestante = valorTotal - valorReceber
                
                if (valorReceber <= 0) {
                  alert("Informe o valor a ser recebido")
                  return
                }
                if (valorReceber >= valorTotal) {
                  alert("O valor a receber deve ser menor que o valor total do titulo")
                  return
                }
                if (!parcialDataVenc) {
                  alert("Informe a data de vencimento do restante")
                  return
                }
                
                try {
                  // 1. Atualizar o titulo original com o valor a receber
                  await supabase
                    .from("contas_receber")
                    .update({ 
                      valor_documento: valorReceber,
                      valor_complemento: valorRestante 
                    })
                    .eq("id", selectedId)
                  
                  // 2. Criar novo titulo com o restante
                  const docOriginal = selectedConta?.titulo || selectedConta?.numero_bancario || "DOC"
                  const novoDoc = `${docOriginal}p01`
                  
                  await supabase
                    .from("contas_receber")
                    .insert({
                      empresa_id: selectedConta?.empresa_id,
                      filial_id: selectedConta?.filial_id,
                      cliente_id: selectedConta?.cliente_id,
                      cliente_nome: selectedConta?.cliente_nome,
                      titulo: novoDoc,
                      numero_bancario: selectedConta?.numero_bancario,
                      data_emissao: selectedConta?.data_emissao,
                      data_vencimento: parcialDataVenc,
                      valor_documento: valorRestante,
                      local_cobranca_id: selectedConta?.local_cobranca_id,
                      forma_pagamento_id: selectedConta?.forma_pagamento_id,
                      observacao: `Recebimento parcial do titulo ${docOriginal}. Valor original: R$ ${valorTotal.toFixed(2)}. Recebido: R$ ${valorReceber.toFixed(2)}`,
                      situacao: "ABERTO",
                      titulo_origem_id: selectedConta?.id,
                    })
                  
                  alert(`Titulo dividido com sucesso!\n\nTitulo original: R$ ${valorReceber.toFixed(2)}\nNovo titulo (${novoDoc}): R$ ${valorRestante.toFixed(2)}\n\nVoce pode emitir boleto para o novo titulo normalmente.`)
                  setDialogParcial(false)
                  carregarContas(empresaId)
                } catch (err) {
                  console.error("Erro ao dividir titulo:", err)
                  alert("Erro ao dividir titulo")
                }
              }}
            >
              Confirmar Divisao
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Estorno */}
      <Dialog open={dialogEstorno} onOpenChange={setDialogEstorno}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-rose-600">Estorno de Titulo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Titulo:</strong> {selectedConta?.titulo}</p>
              <p><strong>Cliente:</strong> {selectedConta?.cliente_nome}</p>
              <p><strong>Valor:</strong> {selectedConta?.valor_documento.toLocaleString("pt-BR", {style: "currency", currency: "BRL"})}</p>
              <p><strong>Data Baixa:</strong> {selectedConta?.data_baixa ? new Date(selectedConta.data_baixa + "T12:00:00").toLocaleDateString("pt-BR") : "-"}</p>
            </div>
            
            <div>
              <Label className="text-sm font-medium">O que deseja fazer?</Label>
              <div className="space-y-2 mt-2">
                <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted">
                  <input 
                    type="radio" 
                    name="estornoOpcao" 
                    checked={estornoOpcao === "reabrir"} 
                    onChange={() => setEstornoOpcao("reabrir")}
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="font-medium">Reabrir Titulo</p>
                    <p className="text-xs text-muted-foreground">Limpa a baixa e volta o titulo para ABERTO</p>
                  </div>
                </label>
                <label className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-muted">
                  <input 
                    type="radio" 
                    name="estornoOpcao" 
                    checked={estornoOpcao === "alterarData"} 
                    onChange={() => setEstornoOpcao("alterarData")}
                    className="h-4 w-4"
                  />
                  <div>
                    <p className="font-medium">Alterar Data de Baixa</p>
                    <p className="text-xs text-muted-foreground">Mantem como liquidado mas altera a data</p>
                  </div>
                </label>
              </div>
            </div>
            
            {estornoOpcao === "alterarData" && (
              <div>
                <Label>Nova Data de Baixa</Label>
                <Input 
                  type="date" 
                  value={estornoNovaData} 
                  onChange={(e) => setEstornoNovaData(e.target.value)} 
                />
              </div>
            )}
            
            <div className="p-3 bg-rose-50 rounded-lg text-sm text-rose-800">
              <strong>Atencao:</strong> Esta operacao {estornoOpcao === "reabrir" ? "vai reabrir o titulo para recebimento" : "vai alterar a data de baixa registrada"}.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogEstorno(false)}>Cancelar</Button>
            <Button onClick={handleEstorno} className="bg-rose-600 hover:bg-rose-700">
              Confirmar Estorno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Copiar */}
      <Dialog open={dialogCopiar} onOpenChange={setDialogCopiar}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-violet-600">Copiar Titulo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p><strong>Titulo Original:</strong> {selectedConta?.titulo}</p>
              <p><strong>Cliente:</strong> {selectedConta?.cliente_nome}</p>
              <p><strong>Valor Original:</strong> {selectedConta?.valor_documento?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</p>
            </div>
            
            <div>
              <Label>Valor do Novo Titulo</Label>
              <Input 
                type="text"
                value={copiarValor} 
                onChange={(e) => setCopiarValor(e.target.value)} 
                placeholder="0,00"
              />
            </div>
            
            <div>
              <Label>Data de Vencimento</Label>
              <Input 
                type="date" 
                value={copiarVencimento} 
                onChange={(e) => setCopiarVencimento(e.target.value)} 
              />
            </div>
            
            <div className="p-3 bg-violet-50 rounded-lg text-sm text-violet-800">
              <strong>Informacao:</strong> Sera criada uma copia do titulo com os demais dados mantidos (cliente, local de cobranca, etc).
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogCopiar(false)}>Cancelar</Button>
            <Button onClick={handleCopiar} className="bg-violet-600 hover:bg-violet-700">
              Confirmar Copia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
