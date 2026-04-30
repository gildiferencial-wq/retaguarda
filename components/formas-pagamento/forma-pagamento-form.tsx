"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

interface LocalCobranca {
  id: string
  nome: string
  codigo: string
}

interface FormaPagamentoFormProps {
  empresaId: string
  formaPagamento?: any
}

export default function FormaPagamentoForm({ empresaId, formaPagamento }: FormaPagamentoFormProps) {
  const router = useRouter()
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [locaisCobranca, setLocaisCobranca] = useState<LocalCobranca[]>([])

  // Carregar locais de cobrança
  useEffect(() => {
    const carregarLocais = async () => {
      const { data } = await supabase
        .from("locais_cobranca")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("codigo")
      setLocaisCobranca(data || [])
    }
    carregarLocais()
  }, [empresaId, supabase])

  const [formData, setFormData] = useState({
    codigo: formaPagamento?.codigo || "",
    descricao: formaPagamento?.descricao || "",
    tipo: formaPagamento?.tipo || "DINHEIRO",
    usa_tef: formaPagamento?.usa_tef || false,
    tef_tipo: formaPagamento?.tef_tipo || "",
    tef_codigo_loja: formaPagamento?.tef_codigo_loja || "",
    tef_codigo_terminal: formaPagamento?.tef_codigo_terminal || "",
    permite_troco: formaPagamento?.permite_troco || false,
    gera_conta_receber: formaPagamento?.gera_conta_receber || false,
    dias_prazo: formaPagamento?.dias_prazo || 0,
    taxa_operacional: formaPagamento?.taxa_operacional || 0,
    conta_contabil: formaPagamento?.conta_contabil || "",
    local_cobranca_id: formaPagamento?.local_cobranca_id || "",
    usa_cliente: formaPagamento?.usa_cliente || false,
    ocultar_pdv: formaPagamento?.ocultar_pdv || false,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const payload = {
        empresa_id: empresaId,
        ...formData,
        dias_prazo: Number(formData.dias_prazo),
        taxa_operacional: Number(formData.taxa_operacional),
        local_cobranca_id: formData.local_cobranca_id || null,
        usa_cliente: formData.usa_cliente,
        ocultar_pdv: formData.ocultar_pdv,
      }

      const { error } = formaPagamento
        ? await supabase.from("formas_pagamento").update(payload).eq("id", formaPagamento.id)
        : await supabase.from("formas_pagamento").insert([payload])

      if (error) throw error

      toast.success(
        formaPagamento ? "Forma de pagamento atualizada com sucesso!" : "Forma de pagamento cadastrada com sucesso!",
      )
      router.push("/cadastros/formas-pagamento")
      router.refresh()
    } catch (error: any) {
      console.error("Erro ao salvar forma de pagamento:", error)
      toast.error(error.message || "Erro ao salvar forma de pagamento")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Informações Básicas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="codigo">
                Código <span className="text-red-500">*</span>
              </Label>
              <Input
                id="codigo"
                value={formData.codigo}
                onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                placeholder="Ex: 01"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="descricao">
                Descrição <span className="text-red-500">*</span>
              </Label>
              <Input
                id="descricao"
                value={formData.descricao}
                onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                placeholder="Ex: Dinheiro"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="tipo">
              Tipo <span className="text-red-500">*</span>
            </Label>
            <Select value={formData.tipo} onValueChange={(value) => setFormData({ ...formData, tipo: value })}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DINHEIRO">Dinheiro</SelectItem>
                <SelectItem value="CARTAO_CREDITO">Cartão de Crédito</SelectItem>
                <SelectItem value="CARTAO_DEBITO">Cartão de Débito</SelectItem>
                <SelectItem value="PIX">PIX</SelectItem>
                <SelectItem value="BOLETO">Boleto</SelectItem>
                <SelectItem value="VALE_ALIMENTACAO">Vale Alimentação</SelectItem>
                <SelectItem value="VALE_REFEICAO">Vale Refeição</SelectItem>
                <SelectItem value="CREDIARIO">Crediário</SelectItem>
                <SelectItem value="CHEQUE">Cheque</SelectItem>
                <SelectItem value="OUTROS">Outros</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="dias_prazo">Dias de Prazo</Label>
              <Input
                id="dias_prazo"
                type="number"
                min="0"
                value={formData.dias_prazo}
                onChange={(e) => setFormData({ ...formData, dias_prazo: Number(e.target.value) })}
                placeholder="0"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="taxa_operacional">Taxa Operacional (%)</Label>
              <Input
                id="taxa_operacional"
                type="number"
                step="0.01"
                min="0"
                value={formData.taxa_operacional}
                onChange={(e) => setFormData({ ...formData, taxa_operacional: Number(e.target.value) })}
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="permite_troco"
                checked={formData.permite_troco}
                onCheckedChange={(checked) => setFormData({ ...formData, permite_troco: checked as boolean })}
              />
              <Label htmlFor="permite_troco" className="cursor-pointer font-normal">
                Permite troco
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="gera_conta_receber"
                checked={formData.gera_conta_receber}
                onCheckedChange={(checked) => setFormData({ ...formData, gera_conta_receber: checked as boolean })}
              />
              <Label htmlFor="gera_conta_receber" className="cursor-pointer font-normal">
                Gerar movimento de cobranca
              </Label>
            </div>

            {formData.gera_conta_receber && (
              <div className="ml-6 mt-2 space-y-2">
                <Label htmlFor="local_cobranca_id">Local de Cobranca</Label>
                <Select 
                  value={formData.local_cobranca_id} 
                  onValueChange={(value) => setFormData({ ...formData, local_cobranca_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o local de cobranca" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisCobranca.map((local) => (
                      <SelectItem key={local.id} value={local.id}>
                        {local.codigo} - {local.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-gray-500">
                  Local onde serao lancados os movimentos de cobranca desta forma de pagamento
                </p>
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Checkbox
                id="usa_cliente"
                checked={formData.usa_cliente}
                onCheckedChange={(checked) => setFormData({ ...formData, usa_cliente: checked as boolean })}
              />
              <Label htmlFor="usa_cliente" className="cursor-pointer font-normal">
                Usa Cliente (exige selecao de cliente no PDV)
              </Label>
            </div>

            {formData.usa_cliente && (
              <div className="ml-6 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                Ao usar esta forma de pagamento no PDV, o operador devera selecionar um cliente. 
                O sistema verificara o limite de credito do cliente antes de finalizar.
              </div>
            )}

            <div className="flex items-center space-x-2">
              <Checkbox
                id="usa_tef"
                checked={formData.usa_tef}
                onCheckedChange={(checked) => setFormData({ ...formData, usa_tef: checked as boolean })}
              />
              <Label htmlFor="usa_tef" className="cursor-pointer font-normal">
                Usa TEF (Transferência Eletrônica de Fundos)
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="ocultar_pdv"
                checked={formData.ocultar_pdv}
                onCheckedChange={(checked) => setFormData({ ...formData, ocultar_pdv: checked as boolean })}
              />
              <Label htmlFor="ocultar_pdv" className="cursor-pointer font-normal">
                Nao exibir no PDV esta forma de pagamento
              </Label>
            </div>
          </div>
        </CardContent>
      </Card>

      {formData.usa_tef && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>Configurações TEF</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="tef_tipo">Tipo de TEF</Label>
              <Select
                value={formData.tef_tipo}
                onValueChange={(value) => setFormData({ ...formData, tef_tipo: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo de TEF" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SITEF">SiTef</SelectItem>
                  <SelectItem value="PAYGO">PayGo</SelectItem>
                  <SelectItem value="ELGIN">Elgin</SelectItem>
                  <SelectItem value="OUTROS">Outros</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="tef_codigo_loja">Código da Loja</Label>
                <Input
                  id="tef_codigo_loja"
                  value={formData.tef_codigo_loja}
                  onChange={(e) => setFormData({ ...formData, tef_codigo_loja: e.target.value })}
                  placeholder="Código fornecido pelo TEF"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tef_codigo_terminal">Código do Terminal</Label>
                <Input
                  id="tef_codigo_terminal"
                  value={formData.tef_codigo_terminal}
                  onChange={(e) => setFormData({ ...formData, tef_codigo_terminal: e.target.value })}
                  placeholder="Código do terminal TEF"
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader>
          <CardTitle>Integração Contábil</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="conta_contabil">Conta Contábil</Label>
            <Input
              id="conta_contabil"
              value={formData.conta_contabil}
              onChange={(e) => setFormData({ ...formData, conta_contabil: e.target.value })}
              placeholder="Ex: 1.1.01.001"
            />
            <p className="text-xs text-gray-500">
              Código da conta contábil para integração com sistema de contabilidade
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="mt-6 flex justify-end gap-4">
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>
          Cancelar
        </Button>
        <Button type="submit" disabled={loading}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {formaPagamento ? "Atualizar" : "Cadastrar"}
        </Button>
      </div>
    </form>
  )
}
