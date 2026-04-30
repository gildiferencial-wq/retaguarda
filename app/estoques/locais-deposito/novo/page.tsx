import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Save, X } from "lucide-react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

async function salvarLocal(formData: FormData) {
  "use server"

  const supabase = await createClient()

  const codigo = Number.parseInt(formData.get("codigo") as string)
  const nome = formData.get("nome") as string
  const armazena = formData.get("armazena_produtos_diferentes") === "sim"

  const { error } = await supabase.from("locais_deposito").insert({
    codigo_interno: codigo,
    nome: nome,
    armazena_produtos_diferentes: armazena,
  })

  if (error) {
    console.error("[v0] Erro ao salvar local:", error)
    return
  }

  redirect("/estoques/locais-deposito")
}

export default function NovoLocalDepositoPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Novo Local/Depósito</h1>
        <p className="text-muted-foreground mt-1">Cadastrar novo local de armazenamento</p>
      </div>

      <form action={salvarLocal}>
        <Card>
          <CardHeader>
            <CardTitle>Dados do Local</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="codigo">Código Interno *</Label>
                <Input id="codigo" name="codigo" type="number" required placeholder="1" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nome">Local/Depósito *</Label>
                <Input id="nome" name="nome" required placeholder="LOJA" />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Armazena Produtos Diferentes</Label>
              <div className="flex gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="armazena_produtos_diferentes"
                    value="sim"
                    defaultChecked
                    className="h-4 w-4"
                  />
                  <span>Sim</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="armazena_produtos_diferentes" value="nao" className="h-4 w-4" />
                  <span>Não</span>
                </label>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="gap-2">
                <Save className="h-4 w-4" />
                Salvar
              </Button>
              <Link href="/estoques/locais-deposito">
                <Button type="button" variant="outline" className="gap-2 bg-transparent">
                  <X className="h-4 w-4" />
                  Cancelar
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}
