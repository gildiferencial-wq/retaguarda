import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Save } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"

async function salvarMaquina(formData: FormData) {
  "use server"
  const supabase = await createClient()

  const dados = {
    codigo: Number.parseInt(formData.get("codigo") as string),
    numero_serie: formData.get("numero_serie") as string,
    modelo: formData.get("modelo") as string,
    fabricante: formData.get("fabricante") as string,
    operadora: formData.get("operadora") as string,
    numero_logico: formData.get("numero_logico") as string,
    taxa_debito: Number.parseFloat((formData.get("taxa_debito") as string) || "0"),
    taxa_credito_vista: Number.parseFloat((formData.get("taxa_credito_vista") as string) || "0"),
    taxa_credito_parcelado: Number.parseFloat((formData.get("taxa_credito_parcelado") as string) || "0"),
    aluguel_mensal: Number.parseFloat((formData.get("aluguel_mensal") as string) || "0"),
    data_instalacao: (formData.get("data_instalacao") as string) || null,
    data_vencimento_contrato: (formData.get("data_vencimento_contrato") as string) || null,
    status: (formData.get("status") as string) || "ATIVA",
    observacoes: formData.get("observacoes") as string,
  }

  const { error } = await supabase.from("maquinas_pdv").insert(dados)

  if (error) {
    console.error("Erro ao salvar máquina:", error)
    return
  }

  redirect("/cadastros/maquinas-pdv")
}

export default async function NovaMaquinaPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/cadastros/maquinas-pdv">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Voltar
          </Button>
        </Link>
        <h1 className="text-3xl font-bold">Nova Máquina de PDV</h1>
      </div>

      <form action={salvarMaquina}>
        <Card>
          <CardHeader>
            <CardTitle>Dados da Máquina</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="codigo">Código *</Label>
                <Input id="codigo" name="codigo" type="number" required />
              </div>
              <div className="md:col-span-2">
                <Label htmlFor="numero_serie">Número de Série *</Label>
                <Input id="numero_serie" name="numero_serie" required />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="modelo">Modelo *</Label>
                <Input id="modelo" name="modelo" required />
              </div>
              <div>
                <Label htmlFor="fabricante">Fabricante</Label>
                <Input id="fabricante" name="fabricante" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="operadora">Operadora</Label>
                <Input id="operadora" name="operadora" placeholder="Ex: Cielo, Rede, Stone" />
              </div>
              <div>
                <Label htmlFor="numero_logico">Número Lógico</Label>
                <Input id="numero_logico" name="numero_logico" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="taxa_debito">Taxa Débito (%)</Label>
                <Input id="taxa_debito" name="taxa_debito" type="number" step="0.01" defaultValue="0" />
              </div>
              <div>
                <Label htmlFor="taxa_credito_vista">Taxa Créd. à Vista (%)</Label>
                <Input id="taxa_credito_vista" name="taxa_credito_vista" type="number" step="0.01" defaultValue="0" />
              </div>
              <div>
                <Label htmlFor="taxa_credito_parcelado">Taxa Créd. Parcelado (%)</Label>
                <Input
                  id="taxa_credito_parcelado"
                  name="taxa_credito_parcelado"
                  type="number"
                  step="0.01"
                  defaultValue="0"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="aluguel_mensal">Aluguel Mensal (R$)</Label>
                <Input id="aluguel_mensal" name="aluguel_mensal" type="number" step="0.01" defaultValue="0" />
              </div>
              <div>
                <Label htmlFor="data_instalacao">Data Instalação</Label>
                <Input id="data_instalacao" name="data_instalacao" type="date" />
              </div>
              <div>
                <Label htmlFor="data_vencimento_contrato">Venc. Contrato</Label>
                <Input id="data_vencimento_contrato" name="data_vencimento_contrato" type="date" />
              </div>
            </div>

            <div>
              <Label htmlFor="status">Status</Label>
              <Select name="status" defaultValue="ATIVA">
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ATIVA">Ativa</SelectItem>
                  <SelectItem value="INATIVA">Inativa</SelectItem>
                  <SelectItem value="MANUTENCAO">Manutenção</SelectItem>
                  <SelectItem value="DESATIVADA">Desativada</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="observacoes">Observações</Label>
              <Textarea id="observacoes" name="observacoes" rows={3} />
            </div>

            <div className="flex gap-2 justify-end">
              <Link href="/cadastros/maquinas-pdv">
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
