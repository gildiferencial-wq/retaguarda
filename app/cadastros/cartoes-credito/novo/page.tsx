import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ArrowLeft, Save } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

async function fetchBandeiras() {
  const supabase = await createClient()
  const { data } = await supabase.from("bandeiras_cartao").select("*").eq("ativo", true).order("nome")
  return data || []
}

async function salvarCartao(formData: FormData) {
  "use server"
  const supabase = await createClient()

  const dados = {
    codigo: Number.parseInt(formData.get("codigo") as string),
    cod_cartao: formData.get("cod_cartao") as string,
    nome_cartao: formData.get("nome_cartao") as string,
    bandeira_id: formData.get("bandeira_id") ? Number.parseInt(formData.get("bandeira_id") as string) : null,
    telefones: formData.get("telefones") as string,
    fax: formData.get("fax") as string,
    email: formData.get("email") as string,
    contato: formData.get("contato") as string,
    local_credito: formData.get("local_credito") as string,
    encargos: Number.parseFloat((formData.get("encargos") as string) || "0"),
    taxa_administracao: Number.parseFloat((formData.get("taxa_administracao") as string) || "0"),
    valor_por_operacao: Number.parseFloat((formData.get("valor_por_operacao") as string) || "0"),
    periodo_credito: formData.get("periodo_credito") as string,
    dia_semana_credito: formData.get("dia_semana_credito") as string,
    prazo_pagamento_dias: Number.parseInt((formData.get("prazo_pagamento_dias") as string) || "0"),
    cartao_fidelidade: formData.get("cartao_fidelidade") === "sim",
    historico_financeiro: formData.get("historico_financeiro") as string,
  }

  const { error } = await supabase.from("cartoes_credito").insert(dados)

  if (error) {
    console.error("Erro ao salvar cartão:", error)
    return
  }

  redirect("/cadastros/cartoes-credito")
}

export default async function NovoCartaoPage() {
  const bandeiras = await fetchBandeiras()

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/cadastros/cartoes-credito">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">Novo Cartão de Crédito/Débito</h1>
      </div>

      <form action={salvarCartao}>
        <Card>
          <CardHeader>
            <CardTitle>Dados do Cartão</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="codigo">Código *</Label>
                <Input id="codigo" name="codigo" type="number" required />
              </div>
              <div>
                <Label htmlFor="cod_cartao">Cód. Cartão *</Label>
                <Input id="cod_cartao" name="cod_cartao" required />
              </div>
              <div className="md:col-span-1">
                <Label htmlFor="nome_cartao">Nome do Cartão *</Label>
                <Input id="nome_cartao" name="nome_cartao" required />
              </div>
            </div>

            <div>
              <Label htmlFor="bandeira_id">Bandeiras</Label>
              <Select name="bandeira_id">
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a bandeira" />
                </SelectTrigger>
                <SelectContent>
                  {bandeiras.map((bandeira) => (
                    <SelectItem key={bandeira.id} value={bandeira.id.toString()}>
                      {bandeira.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="telefones">Telefones</Label>
                <Input id="telefones" name="telefones" />
              </div>
              <div>
                <Label htmlFor="fax">Fax</Label>
                <Input id="fax" name="fax" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" name="email" type="email" />
              </div>
              <div>
                <Label htmlFor="contato">Contato</Label>
                <Input id="contato" name="contato" />
              </div>
            </div>

            <div>
              <Label htmlFor="local_credito">Local do Crédito</Label>
              <Input id="local_credito" name="local_credito" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="encargos">Encargos (%)</Label>
                <Input id="encargos" name="encargos" type="number" step="0.01" defaultValue="0" />
              </div>
              <div>
                <Label htmlFor="taxa_administracao">Taxa de Administração (%)</Label>
                <Input id="taxa_administracao" name="taxa_administracao" type="number" step="0.01" defaultValue="0" />
              </div>
              <div>
                <Label htmlFor="valor_por_operacao">Valor por Operação (R$)</Label>
                <Input id="valor_por_operacao" name="valor_por_operacao" type="number" step="0.01" defaultValue="0" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="periodo_credito">Período de Crédito</Label>
                <Input id="periodo_credito" name="periodo_credito" placeholder="Ex: 30 dias" />
              </div>
              <div>
                <Label htmlFor="dia_semana_credito">Dia da Semana do Crédito</Label>
                <Select name="dia_semana_credito">
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o dia" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Segunda">Segunda-feira</SelectItem>
                    <SelectItem value="Terça">Terça-feira</SelectItem>
                    <SelectItem value="Quarta">Quarta-feira</SelectItem>
                    <SelectItem value="Quinta">Quinta-feira</SelectItem>
                    <SelectItem value="Sexta">Sexta-feira</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="prazo_pagamento_dias">Prazo de Pagto/Crédito (Dias)</Label>
                <Input id="prazo_pagamento_dias" name="prazo_pagamento_dias" type="number" defaultValue="0" />
              </div>
            </div>

            <div>
              <Label>Cartão Fidelidade</Label>
              <RadioGroup defaultValue="nao" name="cartao_fidelidade" className="flex gap-4">
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sim" id="fidelidade-sim" />
                  <Label htmlFor="fidelidade-sim">Sim</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="nao" id="fidelidade-nao" />
                  <Label htmlFor="fidelidade-nao">Não</Label>
                </div>
              </RadioGroup>
            </div>

            <div>
              <Label htmlFor="historico_financeiro">Histórico para Lançamento no Financeiro</Label>
              <Textarea id="historico_financeiro" name="historico_financeiro" rows={3} />
            </div>

            <div className="flex gap-2 justify-end">
              <Link href="/cadastros/cartoes-credito">
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </Link>
              <Button type="submit">
                <Save className="mr-2 h-4 w-4" />
                Salvar
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
