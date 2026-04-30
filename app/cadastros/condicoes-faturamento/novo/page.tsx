import { redirect } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"

export const dynamic = "force-dynamic"

async function createCondicao(formData: FormData) {
  "use server"

  const supabase = await createClient()

  const entrada = formData.get("entrada") === "on"

  const { error } = await supabase.from("condicoes_faturamento").insert({
    codigo: Number.parseInt(formData.get("codigo") as string),
    descricao: formData.get("descricao") as string,
    qtd_parcelas: Number.parseInt(formData.get("qtd_parcelas") as string) || 1,
    intervalo_dias: Number.parseInt(formData.get("intervalo_dias") as string) || 0,
    entrada: entrada,
    percentual_entrada: entrada ? Number.parseFloat(formData.get("percentual_entrada") as string) || 0 : 0,
    ativo: formData.get("ativo") === "on",
  })

  if (error) {
    console.error("Erro ao criar condição:", error)
    return
  }

  redirect("/cadastros/condicoes-faturamento")
}

export default function NovaCondicaoPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Nova Condição de Faturamento</h1>
            <p className="text-slate-600">Cadastrar novo prazo de pagamento</p>
          </div>
          <Link href="/cadastros/condicoes-faturamento">
            <Button variant="outline">Voltar</Button>
          </Link>
        </div>

        <Card className="p-6">
          <form action={createCondicao} className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="codigo">Código *</Label>
                <Input id="codigo" name="codigo" type="number" required />
              </div>

              <div className="space-y-2">
                <Label htmlFor="descricao">Descrição *</Label>
                <Input id="descricao" name="descricao" required placeholder="Ex: 30/60/90" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="qtd_parcelas">Quantidade de Parcelas *</Label>
                <Input id="qtd_parcelas" name="qtd_parcelas" type="number" min="1" defaultValue="1" required />
              </div>

              <div className="space-y-2">
                <Label htmlFor="intervalo_dias">Intervalo (dias) *</Label>
                <Input id="intervalo_dias" name="intervalo_dias" type="number" min="0" defaultValue="30" required />
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox id="entrada" name="entrada" />
                  <Label htmlFor="entrada">Com Entrada?</Label>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="percentual_entrada">Percentual Entrada (%)</Label>
                <Input
                  id="percentual_entrada"
                  name="percentual_entrada"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  defaultValue="0"
                />
              </div>

              <div className="col-span-2 space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox id="ativo" name="ativo" defaultChecked />
                  <Label htmlFor="ativo">Ativo</Label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <Link href="/cadastros/condicoes-faturamento">
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </Link>
              <Button type="submit">Salvar</Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
