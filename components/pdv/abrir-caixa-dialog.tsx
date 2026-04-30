"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertCircle, CheckCircle, Banknote } from "lucide-react"
import { LoginOperadorForm } from "@/components/pdv/login-operador-form"

export function AbrirCaixaDialog({
  open,
  onClose,
  operadorId,
  empresaId,
  filialId,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  operadorId: string
  empresaId: string
  filialId?: string
  onSuccess: (caixa: any) => void
}) {
  const [valorAbertura, setValorAbertura] = useState("100.00")
  const [loading, setLoading] = useState(false)
  const [caixaExistente, setCaixaExistente] = useState<any>(null)
  const [verificando, setVerificando] = useState(true)
  const [numeroCaixa, setNumeroCaixa] = useState(1)
  const [caixaFixoConfigurado, setCaixaFixoConfigurado] = useState(false)
  const [locaisCobranca, setLocaisCobranca] = useState<{ id: string; nome: string; codigo: string }[]>([])
  const [localCobrancaOrigem, setLocalCobrancaOrigem] = useState<string>("")
  const [localCobrancaNome, setLocalCobrancaNome] = useState<string>("")

  // Continuar no caixa ja aberto (apenas vincular operador)
  useEffect(() => {
    if (caixaExistente && !verificando && operadorId) {
      // Continuar direto no caixa ja aberto
      handleContinuarCaixa(operadorId)
    }
  }, [caixaExistente, verificando, operadorId])

  // Verificar se existe caixa aberto ao montar
  useEffect(() => {
    const verificarCaixa = async () => {
      if (!open) return
      
      // Se nao tem empresaId, apenas mostrar o formulario
      if (!empresaId) {
        setVerificando(false)
        return
      }
      
      setVerificando(true)
      
      // Verificar se existe numero de caixa fixo configurado para esta maquina
      const caixaFixo = localStorage.getItem("pdv_caixa_numero")
      if (caixaFixo) {
        setNumeroCaixa(parseInt(caixaFixo, 10))
        setCaixaFixoConfigurado(true)
      }
      
      const supabase = createClient()
      const numCaixa = caixaFixo ? parseInt(caixaFixo, 10) : 1
      
      // Carregar locais de cobranca disponiveis
      const { data: locais } = await supabase
        .from("locais_cobranca")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("codigo")
      
      setLocaisCobranca(locais || [])
      
      // Carregar configuracao do PDV para obter local de cobranca de origem
      const { data: configPdv } = await supabase
        .from("configuracoes_pdv")
        .select("local_cobranca_origem_caixa_id")
        .eq("empresa_id", empresaId)
        .maybeSingle()
      
      if (configPdv?.local_cobranca_origem_caixa_id) {
        setLocalCobrancaOrigem(configPdv.local_cobranca_origem_caixa_id)
        // Buscar nome do local
        const local = locais?.find(l => l.id === configPdv.local_cobranca_origem_caixa_id)
        if (local) {
          setLocalCobrancaNome(`${local.codigo} - ${local.nome}`)
        }
      }
      
      // Buscar caixa da empresa pelo numero configurado
      const { data: caixa } = await supabase
        .from("caixas")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("numero", numCaixa)
        .single()
      
      const hoje = new Date()
      hoje.setHours(0, 0, 0, 0)
      
      // Verificar se o caixa DESTE NÚMERO está aberto HOJE
      if (caixa && caixa.status === "ABERTO") {
        const dataAberturaCaixa = new Date(caixa.data_abertura)
        dataAberturaCaixa.setHours(0, 0, 0, 0)
        
        if (dataAberturaCaixa.getTime() === hoje.getTime()) {
          // Caixa ja aberto HOJE - apenas vincular operador
          setCaixaExistente(caixa)
        }
        // Se o caixa está aberto de dia anterior, NÃO bloqueia - permite abrir novo
        // O aviso será mostrado através de caixasPendentes
      }
      
      setVerificando(false)
    }
    
    verificarCaixa()
  }, [open, empresaId])

  // Se caixa ja esta aberto hoje - continuar direto sem pedir login novamente
  // O operador ja foi autenticado no LoginPDVDialog
  const handleContinuarCaixa = async (novoOperadorId?: string) => {
    if (!caixaExistente) return
    
    setLoading(true)
    const supabase = createClient()
    
    try {
      // Usar o operadorId passado ou o operador atual
      const opId = novoOperadorId || operadorId
      
      // Apenas atualizar o operador atual
      await supabase
        .from("caixas")
        .update({ operador_atual_id: opId })
        .eq("id", caixaExistente.id)
      
      onSuccess(caixaExistente)
    } catch (err) {
      console.error("[v0] Erro ao continuar caixa:", err)
      alert("Erro ao continuar no caixa")
    } finally {
      setLoading(false)
    }
  }

  

  const handleAbrirCaixa = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!operadorId || operadorId === "") {
      alert("Erro: Operador nao identificado. Faca login novamente.")
      return
    }
    
    if (!empresaId || empresaId === "") {
      alert("Erro: Empresa nao identificada. Verifique sua configuracao.")
      return
    }
    
    setLoading(true)

    const supabase = createClient()

    try {
      console.log("[v0] Tentando abrir caixa:", { empresaId, numeroCaixa, operadorId, filialId })
      
      // Buscar caixa existente pelo numero configurado
      const { data: caixaExistente, error: erroBusca } = await supabase
        .from("caixas")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("numero", numeroCaixa)
        .maybeSingle()

      console.log("[v0] Resultado busca caixa:", { caixaExistente, erroBusca })

      let caixa = caixaExistente

      // Se nao encontrou, criar novo caixa
      // NOTA: A tabela caixas NAO tem coluna filial_id
      if (!caixa) {
        console.log("[v0] Criando novo caixa...")
        const { data: novoCaixa, error: erroCaixa } = await supabase
          .from("caixas")
          .insert({
            empresa_id: empresaId,
            numero: numeroCaixa,
            descricao: `Caixa ${numeroCaixa}`,
            status: "FECHADO",
            ativo: true,
          })
          .select()
          .single()

        if (erroCaixa) {
          console.error("[v0] Erro ao criar caixa:", erroCaixa)
          throw new Error(`Erro ao criar caixa: ${erroCaixa.message}`)
        }
        
        console.log("[v0] Novo caixa criado:", novoCaixa)
        caixa = novoCaixa
      }

      if (!caixa || !caixa.id) {
        throw new Error("Nao foi possivel obter o caixa")
      }

      // Atualizar caixa para ABERTO
      // Usar data no fuso horario de Brasilia para evitar data futura
      const dataAbertura = getDataBrasil()
      console.log("[v0] Atualizando caixa para ABERTO com data:", dataAbertura)
      const { error: erroUpdate } = await supabase
        .from("caixas")
        .update({
          status: "ABERTO",
          operador_atual_id: operadorId,
          data_abertura: dataAbertura,
          valor_abertura: Number.parseFloat(valorAbertura),
        })
        .eq("id", caixa.id)

      if (erroUpdate) {
        console.error("[v0] Erro ao atualizar caixa:", erroUpdate)
        throw new Error(`Erro ao atualizar caixa: ${erroUpdate.message}`)
      }

      // Criar movimento de abertura
      console.log("[v0] Criando movimento de abertura...")
      const { error: erroMovimento } = await supabase.from("movimentos_caixa").insert({
        caixa_id: caixa.id,
        operador_id: operadorId,
        tipo: "ABERTURA",
        valor_inicial: Number.parseFloat(valorAbertura),
        valor_vendas: 0,
        valor_sangrias: 0,
        valor_final_sistema: Number.parseFloat(valorAbertura),
        valor_final_informado: 0,
        valor_diferenca: 0,
      })

      if (erroMovimento) {
        console.error("[v0] Erro ao criar movimento (nao bloqueante):", erroMovimento)
      }
      
      // Se tem local de cobranca de origem configurado e valor > 0, criar movimentação de saída
      const valorAberturaNum = Number.parseFloat(valorAbertura)
      if (localCobrancaOrigem && valorAberturaNum > 0) {
        console.log("[v0] Criando movimentação de saída do local de cobrança de origem...")
        
        // Criar movimentação de DÉBITO (saída) no local de cobrança de origem
        const { error: erroMovFinanceiro } = await supabase.from("movimentacoes_financeiras").insert({
          empresa_id: empresaId,
          local_cobranca_id: localCobrancaOrigem,
          tipo: "DEBITO",
          valor: valorAberturaNum,
          descricao: `Abertura Caixa ${numeroCaixa} - Troco Inicial`,
          data_movimento: dataAbertura,
          referencia_tipo: "caixa",
          referencia_id: caixa.id,
          operador_id: operadorId,
        })
        
        if (erroMovFinanceiro) {
          console.error("[v0] Erro ao criar movimentação financeira (nao bloqueante):", erroMovFinanceiro)
        } else {
          console.log("[v0] Movimentação de saída criada com sucesso")
        }
      }

      console.log("[v0] Caixa aberto com sucesso!")
      onSuccess({ 
        ...caixa, 
        status: "ABERTO", 
        valor_abertura: Number.parseFloat(valorAbertura),
        data_abertura: dataAbertura
      })
    } catch (err: any) {
      console.error("[v0] Erro ao abrir caixa:", err)
      alert(`Erro ao abrir caixa: ${err.message || "Erro desconhecido"}`)
    } finally {
      setLoading(false)
    }
  }

  // Caixa fechado - pedir valor de abertura
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Abertura de Caixa {numeroCaixa}</DialogTitle>
          <DialogDescription>
            {caixaFixoConfigurado 
              ? `Caixa ${numeroCaixa} configurado para esta maquina. Informe o valor de abertura.`
              : "Informe o valor em dinheiro para iniciar o caixa"
            }
          </DialogDescription>
        </DialogHeader>
        
        {verificando ? (
          <div className="py-8 text-center text-muted-foreground">
            Verificando status do caixa...
          </div>
        ) : (
          <form onSubmit={handleAbrirCaixa} className="space-y-4">
            {caixaFixoConfigurado && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Caixa {numeroCaixa}</strong> sera aberto automaticamente conforme configurado no F10.
                </p>
              </div>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="valorAbertura">Valor de Abertura (R$)</Label>
              <Input
                id="valorAbertura"
                type="number"
                step="0.01"
                required
                value={valorAbertura}
                onChange={(e) => setValorAbertura(e.target.value)}
                placeholder="100.00"
              />
              <p className="text-sm text-muted-foreground">Informe o valor em dinheiro que esta na gaveta do caixa</p>
            </div>
            
            {/* Local de Cobrança de Origem */}
            {locaisCobranca.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="localCobrancaOrigem" className="flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-blue-600" />
                  Origem do Dinheiro
                </Label>
                <Select value={localCobrancaOrigem} onValueChange={(value) => {
                  setLocalCobrancaOrigem(value)
                  const local = locaisCobranca.find(l => l.id === value)
                  if (local) setLocalCobrancaNome(`${local.codigo} - ${local.nome}`)
                }}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione de onde vem o dinheiro" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.map((local) => (
                      <SelectItem key={local.id} value={local.id}>
                        {local.codigo} - {local.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  O valor sera debitado desta conta (ex: Tesouraria, Cofre)
                </p>
              </div>
            )}
            
            {localCobrancaOrigem && Number.parseFloat(valorAbertura) > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Movimentação:</strong> R$ {Number.parseFloat(valorAbertura).toFixed(2)} sera debitado de <strong>{localCobrancaNome}</strong> e transferido para o Caixa {numeroCaixa}.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Abrindo..." : `Abrir Caixa ${numeroCaixa}`}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
