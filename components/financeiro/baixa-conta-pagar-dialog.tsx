"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DollarSign, CreditCard, Loader2 } from "lucide-react"

interface BaixaContaPagarDialogProps {
  open: boolean
  onClose: () => void
  conta: any
  empresaId: string
  operadorId: string
  onSuccess: () => void
}

export function BaixaContaPagarDialog({
  open,
  onClose,
  conta,
  empresaId,
  operadorId,
  onSuccess,
}: BaixaContaPagarDialogProps) {
  const [loading, setLoading] = useState(false)
  const [locaisCobranca, setLocaisCobranca] = useState<{ id: string; descricao: string }[]>([])
  const [localCobrancaId, setLocalCobrancaId] = useState("")
  const [valorPago, setValorPago] = useState("")
  const [descontos, setDescontos] = useState("0")
  const [juros, setJuros] = useState("0")
  const [acrescimos, setAcrescimos] = useState("0")
  const [dataPagamento, setDataPagamento] = useState(new Date().toISOString().split("T")[0])
  const [pagamentoParcial, setPagamentoParcial] = useState(false)

  useEffect(() => {
    const carregarLocais = async () => {
      const supabase = createClient()
      const { data } = await supabase
        .from("locais_cobranca")
        .select("id, descricao")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("descricao")
      setLocaisCobranca(data || [])
    }
    
    if (open && empresaId) {
      carregarLocais()
      if (conta) {
        setValorPago(String(conta.valor_documento || 0))
      }
    }
  }, [open, empresaId, conta])

  const handleBaixar = async () => {
    if (!localCobrancaId) {
      alert("Selecione o local de cobranca (conta) para a baixa")
      return
    }
    
    const valorNum = parseFloat(valorPago) || 0
    const descontosNum = parseFloat(descontos) || 0
    const jurosNum = parseFloat(juros) || 0
    const acrescimosNum = parseFloat(acrescimos) || 0
    const valorDocOriginal = Number(conta.valor_documento) || 0
    const valorComplemento = Number(conta.valor_complemento) || 0
    const valorABaixar = valorDocOriginal - valorComplemento // Valor efetivo a ser pago
    const valorLiquido = valorNum - descontosNum + jurosNum + acrescimosNum
    
    if (valorLiquido <= 0) {
      alert("O valor da baixa deve ser maior que zero")
      return
    }
    
    // Verificar se e pagamento parcial
    const isParcial = pagamentoParcial && valorNum < valorABaixar
    const valorRestante = valorABaixar - valorNum
    
    setLoading(true)
    const supabase = createClient()
    
    try {
      // Se for pagamento parcial, criar titulo complementar
      if (isParcial && valorRestante > 0) {
        // Gerar numero do documento complementar
        const docOriginal = conta.documento || conta.numero_nf || "DOC"
        const novoDoc = `${docOriginal}p01`
        
        // Criar titulo complementar
        const { error: erroComplemento } = await supabase
          .from("contas_pagar")
          .insert({
            empresa_id: conta.empresa_id,
            filial_id: conta.filial_id,
            documento: novoDoc,
            numero_nf: conta.numero_nf,
            fornecedor_id: conta.fornecedor_id,
            fornecedor_nome: conta.fornecedor_nome,
            data_emissao: conta.data_emissao,
            data_vencimento: conta.data_vencimento, // Mesmo vencimento
            valor_documento: valorRestante,
            local_cobranca_id: conta.local_cobranca_id,
            forma_pagamento_id: conta.forma_pagamento_id,
            tipo_despesa_id: conta.tipo_despesa_id,
            observacao: `Pagamento parcial da NF ${conta.numero_nf || conta.documento || "-"}. Valor original: R$ ${valorDocOriginal.toFixed(2)}. Pago: R$ ${valorNum.toFixed(2)}`,
            status: "PENDENTE",
            titulo_origem_id: conta.id,
          })
        
        if (erroComplemento) {
          console.error("Erro ao criar titulo complementar:", erroComplemento)
          throw erroComplemento
        }
        
        // Atualizar conta original com valor_complemento
        await supabase
          .from("contas_pagar")
          .update({
            valor_complemento: valorRestante,
          })
          .eq("id", conta.id)
      }
      
      // 1. Atualizar a conta como paga
      const { error: erroConta } = await supabase
        .from("contas_pagar")
        .update({
          valor_pago: valorLiquido,
          descontos: descontosNum,
          juros: jurosNum,
          acrescimos: acrescimosNum,
          data_pagamento: dataPagamento,
          local_cobranca_id: localCobrancaId,
          status: "PAGO"
        })
        .eq("id", conta.id)
      
      if (erroConta) throw erroConta
      
      // 2. Registrar movimento na conta de cobranca (DEBITO - saida de dinheiro)
      const { error: erroMov } = await supabase
        .from("movimentos_cobranca")
        .insert({
          empresa_id: empresaId,
          local_cobranca_id: localCobrancaId,
          data_movimento: new Date().toISOString(),
          tipo: "DEBITO", // Pagamento = dinheiro SAI da conta
          valor: valorLiquido,
          origem: "BAIXA_PAGAR",
          documento_id: conta.id,
          descricao: `Pagamento ${conta.documento || conta.numero_nf || "Titulo"} - ${conta.fornecedor_nome || "Fornecedor"}${isParcial ? " (PARCIAL)" : ""}`,
          operador_id: operadorId,
        })
      
      if (erroMov) {
        console.error("Erro ao registrar movimento:", erroMov)
      }
      
      if (isParcial) {
        alert(`Baixa parcial realizada com sucesso!\n\nValor pago: R$ ${valorNum.toFixed(2)}\nValor restante: R$ ${valorRestante.toFixed(2)}\n\nFoi gerado um novo titulo complementar.`)
      } else {
        alert("Baixa realizada com sucesso!")
      }
      onSuccess()
      onClose()
    } catch (err) {
      console.error("Erro ao baixar conta:", err)
      alert("Erro ao realizar baixa")
    } finally {
      setLoading(false)
    }
  }

  if (!conta) return null

  const valorDocumento = Number(conta.valor_documento) || 0

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-red-600" />
            Baixar Conta a Pagar
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Info da conta */}
          <div className="p-4 bg-red-50 rounded-lg border border-red-200">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-gray-500">Documento:</span>
                <p className="font-medium">{conta.documento || conta.numero_nf || "-"}</p>
              </div>
              <div>
                <span className="text-gray-500">Fornecedor:</span>
                <p className="font-medium">{conta.fornecedor_nome || "-"}</p>
              </div>
              <div>
                <span className="text-gray-500">Vencimento:</span>
                <p className="font-medium">
                  {conta.data_vencimento ? new Date(conta.data_vencimento).toLocaleDateString("pt-BR") : "-"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">Valor:</span>
                <p className="font-bold text-red-600">
                  R$ {valorDocumento.toFixed(2).replace(".", ",")}
                </p>
              </div>
            </div>
          </div>
          
          {/* Local de Cobranca */}
          <div className="space-y-2">
            <Label htmlFor="localCobranca" className="flex items-center gap-1">
              <CreditCard className="h-4 w-4" />
              Local de Cobranca (Conta) *
            </Label>
            <Select value={localCobrancaId} onValueChange={setLocalCobrancaId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione a conta para debito" />
              </SelectTrigger>
              <SelectContent>
                {locaisCobranca.map((local) => (
                  <SelectItem key={local.id} value={local.id}>
                    {local.descricao}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-gray-500">
              O valor sera DEBITADO desta conta (saida de dinheiro)
            </p>
          </div>
          
          {/* Data Pagamento */}
          <div className="space-y-2">
            <Label htmlFor="dataPagamento">Data do Pagamento</Label>
            <Input
              id="dataPagamento"
              type="date"
              value={dataPagamento}
              onChange={(e) => setDataPagamento(e.target.value)}
            />
          </div>
          
          {/* Checkbox Pagamento Parcial */}
          <div className="flex items-center gap-2 p-3 bg-amber-50 rounded-lg border border-amber-200">
            <input
              type="checkbox"
              id="pagamentoParcial"
              checked={pagamentoParcial}
              onChange={(e) => setPagamentoParcial(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            <Label htmlFor="pagamentoParcial" className="text-amber-700 cursor-pointer">
              Pagamento Parcial (gerar titulo complementar com o restante)
            </Label>
          </div>
          
          {/* Valores */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="valorPago">Valor Pago</Label>
              <Input
                id="valorPago"
                type="number"
                step="0.01"
                value={valorPago}
                onChange={(e) => setValorPago(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="descontos" className="text-green-600">Descontos (-)</Label>
              <Input
                id="descontos"
                type="number"
                step="0.01"
                value={descontos}
                onChange={(e) => setDescontos(e.target.value)}
                className="border-green-300"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="juros" className="text-amber-600">Juros/Multa (+)</Label>
              <Input
                id="juros"
                type="number"
                step="0.01"
                value={juros}
                onChange={(e) => setJuros(e.target.value)}
                className="border-amber-300"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="acrescimos" className="text-amber-600">Acrescimos (+)</Label>
              <Input
                id="acrescimos"
                type="number"
                step="0.01"
                value={acrescimos}
                onChange={(e) => setAcrescimos(e.target.value)}
                className="border-amber-300"
              />
            </div>
          </div>
          
          {/* Aviso de Pagamento Parcial */}
          {pagamentoParcial && (parseFloat(valorPago) || 0) < valorDocumento && (
            <div className="p-3 bg-amber-100 rounded-lg text-sm text-amber-800">
              <strong>Atencao:</strong> Sera gerado um titulo complementar no valor de{" "}
              <strong>R$ {(valorDocumento - (parseFloat(valorPago) || 0)).toFixed(2).replace(".", ",")}</strong>{" "}
              com o documento <strong>{(conta.documento || conta.numero_nf || "DOC")}p01</strong>
            </div>
          )}
          
          {/* Total Liquido */}
          <div className="p-3 bg-gray-100 rounded-lg flex justify-between items-center">
            <span className="font-medium">Valor Liquido:</span>
            <span className="text-xl font-bold">
              R$ {((parseFloat(valorPago) || 0) - (parseFloat(descontos) || 0) + (parseFloat(juros) || 0) + (parseFloat(acrescimos) || 0)).toFixed(2).replace(".", ",")}
            </span>
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleBaixar} disabled={loading || !localCobrancaId}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <DollarSign className="mr-2 h-4 w-4" />
                Confirmar Baixa
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
