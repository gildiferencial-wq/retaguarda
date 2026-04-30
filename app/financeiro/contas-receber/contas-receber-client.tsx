"use client"

import { useState } from "react"
import Link from "next/link"
import { FileText, Edit, Trash2, DollarSign, FileCheck, Mail, Calendar, Eye, X } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createBrowserClient } from "@/lib/supabase/client"

interface ContaReceber {
  id: number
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
  local_cobranca?: string
  local_cobranca_id?: string
  filial_id?: string
  usuario_alteracao?: string
  data_alteracao?: string
}

interface LocalCobranca {
  id: string
  nome: string
}

interface ContasReceberClientProps {
  contasReceber: ContaReceber[]
  locaisCobranca?: LocalCobranca[]
  empresaId?: string
}

export function ContasReceberClient({ contasReceber: contasIniciais, locaisCobranca = [], empresaId = "" }: ContasReceberClientProps) {
  const supabase = createBrowserClient()
  const [contas, setContas] = useState<ContaReceber[]>(contasIniciais)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [showVerDoctoDialog, setShowVerDoctoDialog] = useState(false)
  
  // Baixa
  const [dialogBaixa, setDialogBaixa] = useState(false)
  const [baixaLocalCobranca, setBaixaLocalCobranca] = useState("")
  const [baixaData, setBaixaData] = useState(new Date().toISOString().split("T")[0])
  const [baixaValor, setBaixaValor] = useState("")
  const [salvandoBaixa, setSalvandoBaixa] = useState(false)
  
  const selectedConta = contas.find(c => c.id === selectedId)
  const totalSelecionado = selectedConta ? Number(selectedConta.valor_documento) : 0

  const handleRowClick = (id: number) => {
    setSelectedId(id === selectedId ? null : id)
  }

  const handleVerDocto = () => {
    if (!selectedConta) {
      alert("Selecione um titulo para visualizar")
      return
    }
    setShowVerDoctoDialog(true)
  }

  const handleAbrirBaixa = () => {
    if (!selectedConta) {
      alert("Selecione um titulo para baixar")
      return
    }
    if (selectedConta.data_baixa) {
      alert("Este titulo ja foi baixado")
      return
    }
    setBaixaValor(selectedConta.valor_documento.toString())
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
    setSalvandoBaixa(true)
    try {
      const valorPago = parseFloat(baixaValor)

      // Atualizar titulo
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
        
        // Buscar saldo por filial se disponivel
        let saldoAnterior = 0
        if (filialIdRec) {
          const { data: sf } = await supabase
            .from("saldos_local_cobranca")
            .select("saldo_atual")
            .eq("local_cobranca_id", baixaLocalCobranca)
            .eq("filial_id", filialIdRec)
            .maybeSingle()
          saldoAnterior = Number(sf?.saldo_atual) || 0
        } else {
          const { data: localData } = await supabase
            .from("locais_cobranca")
            .select("saldo_atual")
            .eq("id", baixaLocalCobranca)
            .single()
          saldoAnterior = Number(localData?.saldo_atual) || 0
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

        // Atualizar saldo por filial
        if (filialIdRec) {
          await supabase
            .from("saldos_local_cobranca")
            .update({ saldo_atual: saldoPosterior })
            .eq("local_cobranca_id", baixaLocalCobranca)
            .eq("filial_id", filialIdRec)
        }
        // Atualizar saldo global (soma de todas as filiais)
        const { data: todosSaldos } = await supabase
          .from("saldos_local_cobranca")
          .select("saldo_atual")
          .eq("local_cobranca_id", baixaLocalCobranca)
        const somaGlobal = (todosSaldos || []).reduce((acc: number, s: any) => acc + (s.saldo_atual || 0), 0)
        await supabase
          .from("locais_cobranca")
          .update({ saldo_atual: somaGlobal })
          .eq("id", baixaLocalCobranca)
      }

      // Atualizar lista local
      setContas(prev => prev.map(c => c.id === selectedId ? {
        ...c,
        valor_baixa: valorPago,
        data_baixa: baixaData,
        situacao: valorPago >= c.valor_documento ? "LIQUIDADO" : "PARCIAL",
      } : c))

      setDialogBaixa(false)
      alert("Baixa realizada com sucesso!")
    } catch (err) {
      alert("Erro ao realizar baixa")
    } finally {
      setSalvandoBaixa(false)
    }
  }

  const getSituacaoBadge = (conta: ContaReceber) => {
    if (conta.data_baixa) {
      return <Badge className="bg-green-100 text-green-800">Liquidado</Badge>
    }
    const hoje = new Date()
    const vencimento = new Date(conta.data_vencimento)
    if (vencimento < hoje) {
      return <Badge className="bg-red-100 text-red-800">Vencido</Badge>
    }
    return <Badge className="bg-yellow-100 text-yellow-800">Em Aberto</Badge>
  }

  return (
    <>
      {/* Grid de Títulos */}
      <div className="rounded-lg border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50">
              <tr>
                <th className="p-3 text-left font-medium">Título</th>
                <th className="p-3 text-left font-medium">No. Bancário</th>
                <th className="p-3 text-left font-medium">Dt Emissão</th>
                <th className="p-3 text-left font-medium">Dt Vencto</th>
                <th className="p-3 text-left font-medium">Dt. Baixa</th>
                <th className="p-3 text-right font-medium">Vlr Documento</th>
                <th className="p-3 text-right font-medium">Rec Parcial</th>
                <th className="p-3 text-right font-medium">Valor Baixa</th>
                <th className="p-3 text-left font-medium">Cliente</th>
              </tr>
            </thead>
            <tbody>
              {contas && contas.length > 0 ? (
                contas.map((conta) => (
                  <tr 
                    key={conta.id} 
                    onClick={() => handleRowClick(conta.id)}
                    className={`border-b cursor-pointer transition-colors ${
                      selectedId === conta.id 
                        ? "bg-blue-100 border-l-4 border-l-blue-600" 
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <td className="p-3 font-medium text-blue-600">{conta.titulo}</td>
                    <td className="p-3">{conta.numero_bancario || "-"}</td>
                    <td className="p-3">{new Date(conta.data_emissao).toLocaleDateString("pt-BR")}</td>
                    <td className="p-3">{new Date(conta.data_vencimento).toLocaleDateString("pt-BR")}</td>
                    <td className="p-3">
                      {conta.data_baixa ? new Date(conta.data_baixa).toLocaleDateString("pt-BR") : "-"}
                    </td>
                    <td className="p-3 text-right">{Number(conta.valor_documento).toFixed(2)}</td>
                    <td className="p-3 text-right text-red-600">{Number(conta.valor_recebido_parcial || 0).toFixed(2)}</td>
                    <td className="p-3 text-right">{Number(conta.valor_baixa || 0).toFixed(2)}</td>
                    <td className="p-3">{conta.cliente_nome}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-muted-foreground">
                    Nenhum título encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rodapé com Total e Botões */}
      <div className="flex items-center justify-between rounded-lg border bg-card p-4 shadow-sm">
        <div className="flex gap-8">
          <div>
            <span className="text-sm text-muted-foreground">Observação: </span>
            <span className="text-sm">{selectedConta?.observacao || "-"}</span>
          </div>
          <div>
            <span className="text-sm text-muted-foreground">Forma Pagto: </span>
            <span className="text-sm">{selectedConta?.forma_pagamento || "-"}</span>
          </div>
          <div>
            <span className="text-sm text-muted-foreground">Alterado por: </span>
            <span className="text-sm">{selectedConta?.usuario_alteracao || "-"}</span>
          </div>
          <div>
            <span className="text-sm text-muted-foreground">Data: </span>
            <span className="text-sm">
              {selectedConta?.data_alteracao 
                ? new Date(selectedConta.data_alteracao).toLocaleDateString("pt-BR") 
                : "-"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-6">
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Total Selecionado</div>
            <div className="text-2xl font-bold text-primary">{totalSelecionado.toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* Botões de Ação */}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/financeiro/contas-receber/novo"
          className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <FileText className="h-4 w-4" />
          Novo
        </Link>
        <button 
          className="inline-flex items-center gap-2 rounded-md bg-yellow-600 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-700 disabled:opacity-50"
          disabled={!selectedId}
        >
          <Edit className="h-4 w-4" />
          Editar
        </button>
        <button 
          className="inline-flex items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          disabled={!selectedId}
        >
          <Trash2 className="h-4 w-4" />
          Excluir
        </button>
        <button 
          onClick={handleAbrirBaixa}
          className="inline-flex items-center gap-2 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          disabled={!selectedId}
        >
          <DollarSign className="h-4 w-4" />
          Baixar
        </button>
        <button 
          onClick={handleVerDocto}
          className="inline-flex items-center gap-2 rounded-md bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
          disabled={!selectedId}
        >
          <Eye className="h-4 w-4" />
          Ver Docto
        </button>
        <button className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50">
          <FileCheck className="h-4 w-4" />
          Gerar Boletos
        </button>
        <button className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50">
          <Mail className="h-4 w-4" />
          Enviar Aviso
        </button>
        <button className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50">
          <Calendar className="h-4 w-4" />
          Baixar Data
        </button>
      </div>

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
            <div className="space-y-6">
              {/* Status */}
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Título: {selectedConta.titulo}</h3>
                {getSituacaoBadge(selectedConta)}
              </div>
              
              {/* Informações Principais */}
              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div>
                        <span className="text-sm text-muted-foreground">Cliente</span>
                        <p className="font-medium">{selectedConta.cliente_nome}</p>
                      </div>
                      <div>
                        <span className="text-sm text-muted-foreground">No. Bancário</span>
                        <p className="font-medium">{selectedConta.numero_bancario || "-"}</p>
                      </div>
                      <div>
                        <span className="text-sm text-muted-foreground">Local Cobrança</span>
                        <p className="font-medium">{selectedConta.local_cobranca || "-"}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div>
                        <span className="text-sm text-muted-foreground">Data Emissão</span>
                        <p className="font-medium">{new Date(selectedConta.data_emissao).toLocaleDateString("pt-BR")}</p>
                      </div>
                      <div>
                        <span className="text-sm text-muted-foreground">Data Vencimento</span>
                        <p className="font-medium">{new Date(selectedConta.data_vencimento).toLocaleDateString("pt-BR")}</p>
                      </div>
                      <div>
                        <span className="text-sm text-muted-foreground">Data Baixa</span>
                        <p className="font-medium">
                          {selectedConta.data_baixa 
                            ? new Date(selectedConta.data_baixa).toLocaleDateString("pt-BR") 
                            : "-"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
              
              {/* Valores */}
              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <span className="text-sm text-muted-foreground">Valor Documento</span>
                      <p className="text-xl font-bold text-blue-600">
                        R$ {Number(selectedConta.valor_documento).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Recebido Parcial</span>
                      <p className="text-xl font-bold text-orange-600">
                        R$ {Number(selectedConta.valor_recebido_parcial || 0).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <span className="text-sm text-muted-foreground">Valor Baixa</span>
                      <p className="text-xl font-bold text-green-600">
                        R$ {Number(selectedConta.valor_baixa || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              {/* Observações */}
              {selectedConta.observacao && (
                <Card>
                  <CardContent className="p-4">
                    <span className="text-sm text-muted-foreground">Observações</span>
                    <p className="mt-1">{selectedConta.observacao}</p>
                  </CardContent>
                </Card>
              )}
              
              {/* Rodapé */}
              <div className="flex justify-between items-center text-sm text-muted-foreground border-t pt-4">
                <span>Forma Pagto: {selectedConta.forma_pagamento || "-"}</span>
                <span>
                  Alterado por: {selectedConta.usuario_alteracao || "-"} 
                  {selectedConta.data_alteracao && ` em ${new Date(selectedConta.data_alteracao).toLocaleDateString("pt-BR")}`}
                </span>
              </div>
              
              <div className="flex justify-end">
                <Button variant="outline" onClick={() => setShowVerDoctoDialog(false)}>
                  <X className="h-4 w-4 mr-2" />
                  Fechar
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog de Baixa */}
      <Dialog open={dialogBaixa} onOpenChange={setDialogBaixa}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Baixa de Titulo a Receber</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Titulo</Label>
              <p className="text-sm font-medium">{selectedConta?.titulo} - {selectedConta?.cliente_nome}</p>
            </div>
            <div>
              <Label>Local de Cobranca (Entrada) *</Label>
              <select
                value={baixaLocalCobranca}
                onChange={(e) => setBaixaLocalCobranca(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Selecione...</option>
                {locaisCobranca.map((l) => (
                  <option key={l.id} value={l.id}>{l.nome}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Data da Baixa *</Label>
                <Input type="date" value={baixaData} onChange={(e) => setBaixaData(e.target.value)} />
              </div>
              <div>
                <Label>Valor Recebido *</Label>
                <Input type="text" inputMode="decimal" value={baixaValor} onChange={(e) => setBaixaValor(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogBaixa(false)}>Cancelar</Button>
            <Button onClick={handleBaixar} disabled={salvandoBaixa}>
              {salvandoBaixa ? "Baixando..." : "Confirmar Baixa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
