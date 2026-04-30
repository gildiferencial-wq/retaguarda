import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"
import { ArrowLeft, Save } from "lucide-react"
import { redirect } from "next/navigation"
import { notFound } from "next/navigation"

async function fetchRepresentante(id: string) {
  const supabase = await createClient()
  const { data } = await supabase.from("representantes").select("*").eq("id", id).single()
  return data
}

async function updateRepresentante(id: string, formData: FormData) {
  "use server"

  const supabase = await createClient()

  const updates = {
    codigo: formData.get("codigo") as string,
    nome: formData.get("nome") as string,
    email: (formData.get("email") as string) || null,
    telefone: (formData.get("telefone") as string) || null,
    comissao_percentual: Number.parseFloat(formData.get("comissao") as string) || 0,
    tipo: formData.get("tipo") as string,
  }

  const { error } = await supabase.from("representantes").update(updates).eq("id", id)

  if (error) {
    console.error("Erro ao atualizar representante:", error)
    return
  }

  redirect("/cadastros/representantes")
}

export default async function EditarRepresentantePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const representante = await fetchRepresentante(id)

  if (!representante) {
    notFound()
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/cadastros/representantes">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Editar Representante</h1>
          <p className="text-muted-foreground mt-1">Alterar dados de {representante.nome}</p>
        </div>
      </div>

      <form action={updateRepresentante.bind(null, id)}>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Dados do Representante</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="codigo">Código *</Label>
                  <Input id="codigo" name="codigo" defaultValue={representante.codigo} required />
                </div>

                <div>
                  <Label htmlFor="tipo">Tipo *</Label>
                  <Select name="tipo" defaultValue={representante.tipo} required>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="EXTERNO">Vendedor Externo</SelectItem>
                      <SelectItem value="BALCAO">Vendedor de Balcão</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="nome">Nome Completo *</Label>
                <Input id="nome" name="nome" defaultValue={representante.nome} required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" defaultValue={representante.email || ""} />
                </div>

                <div>
                  <Label htmlFor="telefone">Telefone</Label>
                  <Input id="telefone" name="telefone" defaultValue={representante.telefone || ""} />
                </div>
              </div>

              <div>
                <Label htmlFor="comissao">Comissão (%)</Label>
                <Input
                  id="comissao"
                  name="comissao"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  defaultValue={representante.comissao_percentual || 0}
                />
                <p className="text-sm text-muted-foreground mt-1">Percentual de comissão sobre vendas</p>
              </div>

              {representante.tipo === "EXTERNO" && (
                <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
                  <CardContent className="p-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      <strong>Acesso ao App:</strong>{" "}
                      {representante.senha_app ? (
                        <>
                          Usuário configurado: <strong>{representante.usuario_app}</strong>. Para alterar a senha,
                          clique no botão "Gerar Senha" na listagem.
                        </>
                      ) : (
                        <>Clique no botão "Gerar Senha" na listagem para configurar acesso ao App de Vendas.</>
                      )}
                    </p>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Link href="/cadastros/representantes">
              <Button type="button" variant="outline">
                Cancelar
              </Button>
            </Link>
            <Button type="submit" className="gap-2">
              <Save className="h-4 w-4" />
              Salvar Alterações
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
