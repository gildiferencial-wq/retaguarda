import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { ArrowLeft, Save } from "lucide-react"
import { redirect } from "next/navigation"
import bcrypt from "bcryptjs"
import { WhatsAppButton } from "./whatsapp-button"

function gerarUsuario(nome: string): string {
  const normalized = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()

  const partes = normalized.split(" ").filter((p) => p.length > 0)
  if (partes.length === 1) {
    return partes[0]
  }
  return `${partes[0]}.${partes[partes.length - 1]}`
}

async function fetchRepresentante(id: string) {
  const supabase = await createClient()
  const { data } = await supabase.from("representantes").select("*").eq("id", id).single()
  return data
}

async function gerarSenha(formData: FormData) {
  "use server"

  const supabase = await createClient()
  const id = formData.get("id") as string
  const senha = formData.get("senha") as string
  const usuario = formData.get("usuario") as string

  const senha_hash = await bcrypt.hash(senha, 10)

  const { error } = await supabase
    .from("representantes")
    .update({ senha_app: senha_hash, usuario_app: usuario })
    .eq("id", id)

  if (error) {
    console.error("Erro ao gerar senha:", error)
    return
  }

  redirect("/cadastros/representantes")
}

export default async function GerarSenhaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const representante = await fetchRepresentante(id)

  if (!representante) {
    redirect("/cadastros/representantes")
  }

  const usuarioSugerido = representante.usuario_app || gerarUsuario(representante.nome)

  return (
    <div className="p-6 space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-4">
        <Link href="/cadastros/representantes">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Gerar Senha do App</h1>
          <p className="text-muted-foreground mt-1">Configurar acesso ao App de Vendas</p>
        </div>
        <WhatsAppButton representante={representante} />
      </div>

      <form action={gerarSenha}>
        <input type="hidden" name="id" value={id} />

        <Card>
          <CardHeader>
            <CardTitle>Credenciais de Acesso</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="nome">Nome do Representante</Label>
              <Input id="nome" value={representante.nome} disabled className="bg-muted" />
            </div>

            <div>
              <Label htmlFor="usuario">Usuário *</Label>
              <Input
                id="usuario"
                name="usuario"
                type="text"
                required
                defaultValue={usuarioSugerido}
                placeholder="Ex: silva, jose.silva"
              />
              <p className="text-sm text-muted-foreground mt-2">Nome de usuário para login (sem espaços)</p>
            </div>

            <div>
              <Label htmlFor="senha">Senha *</Label>
              <Input id="senha" name="senha" type="password" required minLength={4} placeholder="Defina uma senha" />
              <p className="text-sm text-muted-foreground mt-2">Senha para acesso ao app (mínimo 4 caracteres)</p>
            </div>

            {representante.senha_app && (
              <Card className="bg-yellow-50 dark:bg-yellow-950 border-yellow-200 dark:border-yellow-800">
                <CardContent className="p-4">
                  <p className="text-sm text-yellow-800 dark:text-yellow-200">
                    <strong>Atenção:</strong> Já existe uma senha cadastrada. Ao salvar, a senha anterior será
                    substituída.
                  </p>
                </CardContent>
              </Card>
            )}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4 mt-6">
          <Link href="/cadastros/representantes">
            <Button type="button" variant="outline">
              Cancelar
            </Button>
          </Link>
          <Button type="submit" className="gap-2">
            <Save className="h-4 w-4" />
            Salvar Credenciais
          </Button>
        </div>
      </form>
    </div>
  )
}
