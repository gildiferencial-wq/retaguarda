"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { createBrowserClient } from "@/lib/supabase/client"
import { Search, User, Receipt, CreditCard, Banknote, Landmark, X, Check, AlertCircle } from "lucide-react"

interface Cliente {
  id: string
  codigo: number
  nome_razao_social: string
  cpf_cnpj?: string
}

interface ParcelaConvenio {
  id: string
  titulo: string
  valor_documento: number
  data_vencimento: string
  data_emissao: string
  observacao?: string
  forma_pagamento?: string
  selecionada?: boolean
}

interface FormaPagamento {
  id: string
  codigo: string
  descricao: string
  tipo: string
  permite_troco: boolean
}

interface RecebimentoConvenioDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  empresaId: string
  filialId: string
  caixaId: string
  operadorId: string
  formasPagamento: FormaPagamento[]
  onRecebimentoConfirmado: (dados: { 
    clienteId: string
    clienteNome: string
    valorRecebido: number
    formaPagamentoId: string
    parcelasRecebidas: string[]
  }) => void
}

export function RecebimentoConvenioDialog({
  open,
  onOpenChange,
  empresaId,
  filialId,
  caixaId,
  operadorId,
  formasPagamento,
  onRecebimentoConfirmado
}: RecebimentoConvenioDialogProps) {
  const [step, setStep] = useState<"cliente" | "parcelas" | "pagamento">("cliente")
  const [buscaCliente, setBuscaCliente] = useState("")
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null)
  const [parcelas, setParcelas] = useState<ParcelaConvenio[]>([])
  const [valorReceber, setValorReceber] = useState("")
  const [formaPagamentoId, setFormaPagamentoId] = useState("")
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState("")

  const supabase = createBrowserClient()

  // Reset ao abrir
  useEffect(() => {
    if (open) {
      setStep("cliente")
      setBuscaCliente("")
      setClientes([])
      setClienteSelecionado(null)
      setParcelas([])
      setValorReceber("")
      setFormaPagamentoId("")
      setErro("")
    }
  }, [open])

  // Buscar clientes com usuario_convenio = true
  const buscarClientes = async () => {
    if (!buscaCliente.trim()) return
    setLoading(true)
    setErro("")

    try {
      const { data, error } = await supabase
        .from("clientes")
        .select("id, codigo, nome_razao_social, cpf_cnpj")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .eq("usuario_convenio", true)
        .or(`nome_razao_social.ilike.%${buscaCliente}%,cpf_cnpj.ilike.%${buscaCliente}%,codigo.eq.${parseInt(buscaCliente) || 0}`)
        .order("nome_razao_social")
        .limit(20)

      if (error) throw error
      setClientes(data || [])
      
      if (!data || data.length === 0) {
        setErro("Nenhum cliente de convenio encontrado")
      }
    } catch (err: any) {
      setErro(err.message || "Erro ao buscar clientes")
    } finally {
      setLoading(false)
    }
  }

  // Buscar parcelas em aberto do cliente na tabela contas_receber
  const buscarParcelas = async (clienteId: string) => {
    setLoading(true)
    setErro("")

    try {
      // Buscar no contas_receber parcelas em aberto do tipo CONVENIO/CREDIARIO
      const { data, error } = await supabase
        .from("contas_receber")
        .select("id, titulo, valor_documento, data_vencimento, data_emissao, observacao, forma_pagamento")
        .eq("empresa_id", empresaId)
        .eq("cliente_id", clienteId)
        .in("situacao", ["PENDENTE", "ABERTO", "EM_ABERTO"])
        .or("forma_pagamento.ilike.%CONVENIO%,forma_pagamento.ilike.%CREDIARIO%")
        .order("data_vencimento")

      if (error) throw error

      const parcelasComSelecao = (data || []).map(p => ({
        ...p,
        selecionada: false
      }))
      
      setParcelas(parcelasComSelecao)
      
      if (!data || data.length === 0) {
        setErro("Este cliente nao possui parcelas de convenio em aberto")
      } else {
        setStep("parcelas")
      }
    } catch (err: any) {
      setErro(err.message || "Erro ao buscar parcelas")
    } finally {
      setLoading(false)
    }
  }

  // Selecionar cliente
  const selecionarCliente = (cliente: Cliente) => {
    setClienteSelecionado(cliente)
    buscarParcelas(cliente.id)
  }

  // Toggle selecao de parcela
  const toggleParcela = (parcelaId: string) => {
    setParcelas(prev => prev.map(p => 
      p.id === parcelaId ? { ...p, selecionada: !p.selecionada } : p
    ))
  }

  // Calcular total selecionado
  const totalSelecionado = parcelas
    .filter(p => p.selecionada)
    .reduce((sum, p) => sum + (p.valor_documento || 0), 0)

  // Ir para pagamento
  const irParaPagamento = () => {
    if (totalSelecionado === 0) {
      setErro("Selecione pelo menos uma parcela")
      return
    }
    setValorReceber(totalSelecionado.toFixed(2))
    setStep("pagamento")
  }

  // Confirmar recebimento
  const confirmarRecebimento = async () => {
    const valor = parseFloat(valorReceber.replace(",", ".")) || 0
    
    if (valor <= 0) {
      setErro("Informe um valor valido")
      return
    }
    
    if (!formaPagamentoId) {
      setErro("Selecione a forma de pagamento")
      return
    }

    setLoading(true)
    setErro("")

    try {
      const parcelasSelecionadas = parcelas.filter(p => p.selecionada)
      let valorRestante = valor
      
      for (const parcela of parcelasSelecionadas) {
        if (valorRestante <= 0) break
        
        const valorParcela = parcela.valor_documento || 0
        
        if (valorRestante >= valorParcela) {
          // Pagamento total da parcela
          await supabase
            .from("contas_receber")
            .update({
              situacao: "PAGO",
              data_baixa: new Date().toISOString().split("T")[0],
              valor_baixa: valorParcela,
              updated_at: new Date().toISOString()
            })
            .eq("id", parcela.id)
          
          valorRestante -= valorParcela
        } else {
          // Pagamento parcial - atualizar parcela original e criar nova
          const valorPago = valorRestante
          const valorRestanteParcela = valorParcela - valorPago
          
          // Buscar proximo sufixo PC
          const docOriginal = parcela.titulo || ""
          const { data: existentes } = await supabase
            .from("contas_receber")
            .select("titulo")
            .ilike("titulo", `${docOriginal}-PC%`)
            .order("titulo", { ascending: false })
            .limit(1)
          
          let proximoNumero = 1
          if (existentes && existentes.length > 0) {
            const match = existentes[0].titulo?.match(/-PC(\d+)$/)
            if (match) {
              proximoNumero = parseInt(match[1]) + 1
            }
          }
          
          const novoNumeroDoc = `${docOriginal}-PC${String(proximoNumero).padStart(2, "0")}`
          
          // Atualizar parcela original como paga parcialmente
          await supabase
            .from("contas_receber")
            .update({
              situacao: "PAGO",
              data_baixa: new Date().toISOString().split("T")[0],
              valor_baixa: valorPago,
              observacao: `${parcela.observacao || ""} | Pagamento parcial - Restante em ${novoNumeroDoc}`.trim(),
              updated_at: new Date().toISOString()
            })
            .eq("id", parcela.id)
          
          // Buscar dados completos da parcela original para criar a nova
          const { data: parcelaOriginal } = await supabase
            .from("contas_receber")
            .select("*")
            .eq("id", parcela.id)
            .single()
          
          if (parcelaOriginal) {
            // Criar nova parcela com o restante
            await supabase
              .from("contas_receber")
              .insert({
                empresa_id: parcelaOriginal.empresa_id,
                filial_id: parcelaOriginal.filial_id,
                cliente_id: parcelaOriginal.cliente_id,
                titulo: novoNumeroDoc,
                valor_documento: valorRestanteParcela,
                data_emissao: new Date().toISOString().split("T")[0],
                data_vencimento: parcela.data_vencimento,
                situacao: "PENDENTE",
                forma_pagamento: parcelaOriginal.forma_pagamento,
                observacao: `Restante do documento ${docOriginal}`,
              })
          }
          
          valorRestante = 0
        }
      }

      // Registrar movimento no caixa como "Recebimento de Convenio"
      const movimentoCaixaId = localStorage.getItem("pdv_movimento_caixa_id")
      
      // Registrar na tesouraria como recebimento
      await supabase
        .from("tesouraria_movimentos")
        .insert({
          empresa_id: empresaId,
          filial_id: filialId,
          caixa_id: caixaId,
          usuario_id: operadorId,
          tipo: "ENTRADA",
          categoria: "RECEBIMENTO_CONVENIO",
          origem: "CAIXA",
          descricao: `Recebimento convenio - ${clienteSelecionado?.nome_razao_social} - Parcelas: ${parcelasSelecionadas.map(p => p.titulo).join(", ")}`,
          valor: valor,
          data_movimento: new Date().toISOString().split("T")[0],
          hora_movimento: new Date().toLocaleTimeString("pt-BR", { hour12: false }),
        })

      // Callback de sucesso
      onRecebimentoConfirmado({
        clienteId: clienteSelecionado!.id,
        clienteNome: clienteSelecionado!.nome_razao_social,
        valorRecebido: valor,
        formaPagamentoId,
        parcelasRecebidas: parcelasSelecionadas.map(p => p.id)
      })

      onOpenChange(false)
    } catch (err: any) {
      setErro(err.message || "Erro ao processar recebimento")
    } finally {
      setLoading(false)
    }
  }

  // Formas de pagamento disponiveis (excluir convenio/crediario)
  const formasDisponiveis = formasPagamento.filter(f => 
    !f.tipo?.toLowerCase().includes("convenio") && 
    !f.tipo?.toLowerCase().includes("crediario")
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-blue-600" />
            Recebimento de Convenios
          </DialogTitle>
        </DialogHeader>

        {erro && (
          <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg">
            <AlertCircle className="h-4 w-4" />
            <span className="text-sm">{erro}</span>
          </div>
        )}

        {/* Step 1: Selecionar Cliente */}
        {step === "cliente" && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="flex-1">
                <Label>Buscar Cliente</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    placeholder="Nome, CPF/CNPJ ou codigo..."
                    value={buscaCliente}
                    onChange={e => setBuscaCliente(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && buscarClientes()}
                    autoFocus
                  />
                  <Button onClick={buscarClientes} disabled={loading}>
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            <div className="max-h-[300px] overflow-y-auto space-y-2">
              {clientes.map(cliente => (
                <Card
                  key={cliente.id}
                  className="p-3 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => selecionarCliente(cliente)}
                >
                  <div className="flex items-center gap-3">
                    <User className="h-8 w-8 text-slate-400" />
                    <div>
                      <p className="font-medium">{cliente.nome_razao_social}</p>
                      <p className="text-sm text-muted-foreground">
                        Codigo: {cliente.codigo} {cliente.cpf_cnpj && `| ${cliente.cpf_cnpj}`}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Selecionar Parcelas */}
        {step === "parcelas" && clienteSelecionado && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{clienteSelecionado.nome_razao_social}</p>
                <p className="text-sm text-muted-foreground">Codigo: {clienteSelecionado.codigo}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep("cliente")}>
                <X className="h-4 w-4 mr-1" /> Trocar Cliente
              </Button>
            </div>

            <div className="max-h-[250px] overflow-y-auto space-y-2">
              {parcelas.map(parcela => (
                <Card
                  key={parcela.id}
                  className={`p-3 cursor-pointer transition-colors ${parcela.selecionada ? "bg-blue-50 border-blue-300" : "hover:bg-slate-50"}`}
                  onClick={() => toggleParcela(parcela.id)}
                >
                  <div className="flex items-center gap-3">
                    <Checkbox checked={parcela.selecionada} />
                    <div className="flex-1">
                      <p className="font-medium">{parcela.titulo || "Sem titulo"}</p>
                      <p className="text-sm text-muted-foreground">
                        Vencimento: {parcela.data_vencimento ? new Date(parcela.data_vencimento).toLocaleDateString("pt-BR") : "-"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-green-600">
                        R$ {(parcela.valor_documento || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <div className="flex items-center justify-between pt-4 border-t">
              <div>
                <p className="text-sm text-muted-foreground">Total Selecionado</p>
                <p className="text-xl font-bold text-green-600">
                  R$ {totalSelecionado.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
              </div>
              <Button onClick={irParaPagamento} disabled={totalSelecionado === 0}>
                Continuar <Check className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3: Forma de Pagamento */}
        {step === "pagamento" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{clienteSelecionado?.nome_razao_social}</p>
                <p className="text-sm text-muted-foreground">
                  {parcelas.filter(p => p.selecionada).length} parcela(s) selecionada(s)
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep("parcelas")}>
                <X className="h-4 w-4 mr-1" /> Voltar
              </Button>
            </div>

            <div>
              <Label>Valor a Receber</Label>
              <Input
                type="number"
                step="0.01"
                value={valorReceber}
                onChange={e => setValorReceber(e.target.value)}
                className="text-2xl h-14 font-bold text-center"
                autoFocus
              />
              <p className="text-sm text-muted-foreground mt-1">
                Total das parcelas: R$ {totalSelecionado.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                {parseFloat(valorReceber.replace(",", ".")) < totalSelecionado && (
                  <span className="text-orange-600 ml-2">
                    (Pagamento parcial - sera gerada nova parcela com o restante)
                  </span>
                )}
              </p>
            </div>

            <div>
              <Label>Forma de Pagamento</Label>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {formasDisponiveis.map(forma => (
                  <Button
                    key={forma.id}
                    variant={formaPagamentoId === forma.id ? "default" : "outline"}
                    className="h-14 justify-start gap-3"
                    onClick={() => setFormaPagamentoId(forma.id)}
                  >
                    {forma.tipo === "DINHEIRO" && <Banknote className="h-5 w-5" />}
                    {forma.tipo === "CARTAO_CREDITO" && <CreditCard className="h-5 w-5" />}
                    {forma.tipo === "CARTAO_DEBITO" && <CreditCard className="h-5 w-5" />}
                    {forma.tipo === "PIX" && <Landmark className="h-5 w-5" />}
                    {!["DINHEIRO", "CARTAO_CREDITO", "CARTAO_DEBITO", "PIX"].includes(forma.tipo) && <Receipt className="h-5 w-5" />}
                    <span>{forma.descricao}</span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button 
                onClick={confirmarRecebimento} 
                disabled={loading || !formaPagamentoId || !valorReceber}
                className="bg-green-600 hover:bg-green-700"
              >
                {loading ? "Processando..." : "Confirmar Recebimento"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
