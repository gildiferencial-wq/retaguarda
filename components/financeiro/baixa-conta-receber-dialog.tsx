"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DollarSign, CreditCard, Loader2, TrendingUp } from "lucide-react"

interface BaixaContaReceberDialogProps {
  open: boolean
  onClose: () => void
  conta: any
  empresaId: string
  operadorId: string
  onSuccess: () => void
}

export function BaixaContaReceberDialog({
  open,
  onClose,
  conta,
  empresaId,
  operadorId,
  onSuccess,
}: BaixaContaReceberDialogProps) {
  const [loading, setLoading] = useState(false)
  const [locaisCobranca, setLocaisCobranca] = useState<{ id: string; descricao: string }[]>([])
  const [localCobrancaId, setLocalCobrancaId] = useState("")
  const [valorRecebido, setValorRecebido] = useState("")
  const [descontos, setDescontos] = useState("0")
  const [juros, setJuros] = useState("0")
  const [acrescimos, setAcrescimos] = useState("0")
  const [dataBaixa, setDataBaixa] = useState(new Date().toISOString().split("T")[0])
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
        setValorRecebido(String(conta.valor_documento || 0))
      }
    }
  }, [open, empresaId, conta])

  const handleBaixar = async () => {
    if (!localCobrancaId) {
      alert("Selecione o local de cobranca (conta) para a baixa")
      return
    }
    
    const valorNum = parseFloat(valorRecebido) || 0
    const descontosNum = parseFloat(descontos) || 0
    const jurosNum = parseFloat(juros) || 0
    const acrescimosNum = parseFloat(acrescimos) || 0
    const valorDocOriginal = Number(conta.valor_documento) || 0
    const valorComplemento = Number(conta.valor_complemento) || 0
    const valorABaixar = valorDocOriginal - valorComplemento
    const valorLiquido = valorNum - descontosNum + jurosNum + acrescimosNum
    
    if (valorLiquido <= 0) {
      alert("O valor da baixa deve ser maior que zero")
      return
    }
    
    // Verificar se e recebimento parcial
    const isParcial = pagamentoParcial && valorNum < valorABaixar
    const valorRestante = valorABaixar - valorNum
    
    setLoading(true)
    const supabase = createClient()
    
    try {
      // Se for recebimento parcial, criar titulo complementar
      if (isParcial && valorRestante > 0) {
        // Gerar numero do documento complementar
        const docOriginal = conta.titulo || conta.numero_bancario || "DOC"
        const novoDoc = `${docOriginal}p01`
        
        // Criar titulo complementar
        const { error: erroComplemento } = await supabase
          .from("contas_receber")
          .insert({
            empresa_id: conta.empresa_id,
            filial_id: conta.filial_id,
            titulo: novoDoc,
            numero_bancario: conta.numero_bancario,
            cliente_id: conta.cliente_id,
            cliente_nome: conta.cliente_nome,
            data_emissao: conta.data_emissao,
            data_vencimento: conta.data_vencimento,
            valor_documento: valorRestante,
            local_cobranca_id: conta.local_cobranca_id,
            forma_pagamento_id: conta.forma_pagamento_id,
            observacao: `Recebimento parcial do titulo ${conta.titulo || conta.numero_bancario || "-"}. Valor original: R$ ${valorDocOriginal.toFixed(2)}. Recebido: R$ ${valorNum.toFixed(2)}`,
            situacao: "ABERTO",
            titulo_origem_id: conta.id,
          })
        
        if (erroComplemento) {
          console.error("Erro ao criar titulo complementar:", erroComplemento)
          throw erroComplemento
        }
        
        // Atualizar conta original com valor_complemento
        await supabase
          .from("contas_receber")
          .update({
            valor_complemento: valorRestante,
          })
          .eq("id", conta.id)
      }
      
      // 1. Atualizar a conta como recebida
      const { error: erroConta } = await supabase
        .from("contas_receber")
        .update({
          valor_baixa: valorLiquido,
          descontos: descontosNum,
          juros: jurosNum,
          acrescimos: acrescimosNum,
          data_baixa: dataBaixa,
          local_cobranca_id: localCobrancaId,
          status: "RECEBIDO"
        })
        .eq("id", conta.id)
      
      if (erroConta) throw erroConta
      
      // 2. Registrar movimento na conta de cobranca (CREDITO - entrada de dinheiro)
      const { error: erroMov } = await supabase
        .from("movimentos_cobranca")
        .insert({
          empresa_id: empresaId,
          local_cobranca_id: localCobrancaId,
          data_movimento: new Date().toISOString(),
          tipo: "CREDITO",
          valor: valorLiquido,
          origem: "BAIXA_RECEBER",
          documento_id: conta.id,
          descricao: `Recebimento ${conta.titulo || "Titulo"} - ${conta.cliente_nome || "Cliente"}${isParcial ? " (PARCIAL)" : ""}`,
          operador_id: operadorId,
        })
      
      if (erroMov) {
        console.error("Erro ao registrar movimento:", erroMov)
      }
      
      if (isParcial) {
        alert(`Baixa parcial realizada com sucesso!\n\nValor recebido: R$ ${valorNum.toFixed(2)}\nValor restante: R$ ${valorRestante.toFixed(2)}\n\nFoi gerado um novo titulo complementar.`)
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
            <TrendingUp className="h-5 w-5 text-green-600" />
            Baixar Conta a Receber
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Info da conta */}
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-gray-500">Titulo:</span>
                <p className="font-medium">{conta.titulo || "-"}</p>
              </div>
              <div>
                <span className="text-gray-500">Cliente:</span>
                <p className="font-medium">{conta.cliente_nome || "-"}</p>
              </div>
              <div>
                <span className="text-gray-500">Vencimento:</span>
                <p className="font-medium">
                  {conta.data_vencimento ? new Date(conta.data_vencimento).toLocaleDateString("pt-BR") : "-"}
                </p>
              </div>
              <div>
                <span className="text-gray-500">Valor:</span>
                <p className="font-bold text-green-600">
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
                <SelectValue placeholder="Selecione a conta para credito" />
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
              O valor sera CREDITADO nesta conta (entrada de dinheiro)
            </p>
          </div>
          
          {/* Data Baixa */}
          <div className="space-y-2">
            <Label htmlFor="dataBaixa">Data do Recebimento</Label>
            <Input
              id="dataBaixa"
              type="date"
              value={dataBaixa}
              onChange={(e) => setDataBaixa(e.target.value)}
            />
          </div>
          
          {/* Checkbox Recebimento Parcial */}
          <div className="flex items-center gap-2 p-3 bg-amber-50 rounded-lg border border-amber-200">
            <input
              type="checkbox"
              id="pagamentoParcial"
              checked={pagamentoParcial}
              onChange={(e) => setPagamentoParcial(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            <Label htmlFor="pagamentoParcial" className="text-amber-700 cursor-pointer">
              Recebimento Parcial (gerar titulo complementar com o restante)
            </Label>
          </div>
          
          {/* Valores */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="valorRecebido">Valor Recebido</Label>
              <Input
                id="valorRecebido"
                type="number"
                step="0.01"
                value={valorRecebido}
                onChange={(e) => setValorRecebido(e.target.value)}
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
          
          {/* Aviso de Recebimento Parcial */}
          {pagamentoParcial && (parseFloat(valorRecebido) || 0) < valorDocumento && (
            <div className="p-3 bg-amber-100 rounded-lg text-sm text-amber-800">
              <strong>Atencao:</strong> Sera gerado um titulo complementar no valor de{" "}
              <strong>R$ {(valorDocumento - (parseFloat(valorRecebido) || 0)).toFixed(2).replace(".", ",")}</strong>{" "}
              com o documento <strong>{(conta.titulo || conta.numero_bancario || "DOC")}p01</strong>
            </div>
          )}
          
          {/* Total Liquido */}
          <div className="p-3 bg-green-100 rounded-lg flex justify-between items-center">
            <span className="font-medium">Valor Liquido:</span>
            <span className="text-xl font-bold text-green-700">
              R$ {((parseFloat(valorRecebido) || 0) - (parseFloat(descontos) || 0) + (parseFloat(juros) || 0) + (parseFloat(acrescimos) || 0)).toFixed(2).replace(".", ",")}
            </span>
          </div>
        </div>
        
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleBaixar} disabled={loading || !localCobrancaId} className="bg-green-600 hover:bg-green-700">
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
