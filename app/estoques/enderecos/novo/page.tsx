import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Save, X } from "lucide-react"
import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

async function fetchLocais() {
  const supabase = await createClient()
  const { data } = await supabase
    .from("locais_deposito")
    .select("id, codigo_interno, nome")
    .eq("ativo", true)
    .order("codigo_interno")
  return data || []
}

async function salvarEndereco(formData: FormData) {
  "use server"

  const supabase = await createClient()

  const { error } = await supabase.from("enderecos_estoque").insert({
    codigo: Number.parseInt(formData.get("codigo") as string),
    local_deposito_id: Number.parseInt(formData.get("local_deposito_id") as string),
    descricao: formData.get("descricao") as string,
    rua: (formData.get("rua") as string) || null,
    prateleira: (formData.get("prateleira") as string) || null,
    nivel: (formData.get("nivel") as string) || null,
    posicao: (formData.get("posicao") as string) || null,
    capacidade_maxima: Number.parseFloat(formData.get("capacidade_maxima") as string) || null,
    observacoes: (formData.get("observacoes") as string) || null,
  })

  if (error) {
    console.error("[v0] Erro ao salvar endereço:", error)
    return
  }

  redirect("/estoques/enderecos")
}

export default async function NovoEnderecoEstoquePage() {
  const locais = await fetchLocais()

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Novo Endereço de Estoque</h1>
        <p className="text-muted-foreground mt-1">Cadastrar novo endereço de armazenamento</p>
      </div>

      <form action={salvarEndereco}>
        <Card>
          <CardHeader>
            <CardTitle>Dados do Endereço</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="codigo">Código *</Label>
                <Input id="codigo" name="codigo" type="number" required placeholder="1" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="local_deposito_id">Local/Depósito *</Label>
                <select
                  id="local_deposito_id"
                  name="local_deposito_id"
                  required
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Selecione...</option>
                  {locais.map((local) => (
                    <option key={local.id} value={local.id}>
                      {local.codigo_interno} - {local.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descricao">Descrição *</Label>
                <Input id="descricao" name="descricao" required placeholder="AREA A1" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="rua">Rua</Label>
                <Input id="rua" name="rua" placeholder="A" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="prateleira">Prateleira</Label>
                <Input id="prateleira" name="prateleira" placeholder="01" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nivel">Nível</Label>
                <Input id="nivel" name="nivel" placeholder="1" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="posicao">Posição</Label>
                <Input id="posicao" name="posicao" placeholder="A" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="capacidade_maxima">Capacidade Máxima</Label>
                <Input
                  id="capacidade_maxima"
                  name="capacidade_maxima"
                  type="number"
                  step="0.001"
                  placeholder="1000.000"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="observacoes">Observações</Label>
              <textarea
                id="observacoes"
                name="observacoes"
                rows={3}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="Informações adicionais..."
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="gap-2">
                <Save className="h-4 w-4" />
                Salvar
              </Button>
              <Link href="/estoques/enderecos">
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
