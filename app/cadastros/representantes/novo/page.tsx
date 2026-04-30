import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"
import { ArrowLeft, Save } from "lucide-react"
import { redirect } from "next/navigation"

async function createRepresentante(formData: FormData) {
  "use server"

  const supabase = await createClient()
  
  // Buscar o usuário logado para pegar a empresa_id
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    console.error("[v0] Usuário não autenticado")
    throw new Error("Usuário não autenticado")
  }
  
  // Buscar empresa_id - tentar primeiro em usuarios, depois em operadores
  let empresaId = null
  
  const { data: usuario } = await supabase
    .from("usuarios")
    .select("empresa_id")
    .eq("id", user.id)
    .single()
  
  if (usuario?.empresa_id) {
    empresaId = usuario.empresa_id
  } else {
    // Fallback para operadores
    const { data: operador } = await supabase
      .from("operadores")
      .select("empresa_id")
      .eq("id", user.id)
      .single()
    
    if (operador?.empresa_id) {
      empresaId = operador.empresa_id
    }
  }
  
  if (!empresaId) {
    console.error("[v0] Usuário sem empresa vinculada")
    throw new Error("Usuário sem empresa vinculada")
  }

  // Gerar código automático
  const { data: ultimoRep } = await supabase
    .from("representantes")
    .select("codigo")
    .eq("empresa_id", empresaId)
    .order("codigo", { ascending: false })
    .limit(1)
    .maybeSingle()
  
  const proximoCodigo = ultimoRep?.codigo ? Number(ultimoRep.codigo) + 1 : 1

  const representante = {
    empresa_id: empresaId,
    codigo: proximoCodigo,
    nome: formData.get("nome") as string,
    email: (formData.get("email") as string) || null,
    telefone: (formData.get("telefone") as string) || null,
    comissao_percentual: Number.parseFloat(formData.get("comissao") as string) || 0,
    tipo: formData.get("tipo") as string,
    ativo: true,
  }

  console.log("[v0] Inserindo representante:", representante)

  const { error } = await supabase.from("representantes").insert(representante)

  if (error) {
    console.error("[v0] Erro ao criar representante:", error)
    throw new Error("Erro ao criar representante: " + error.message)
  }

  redirect("/cadastros/representantes")
}

export default async function NovoRepresentantePage() {
  const supabase = await createClient()

  // Buscar empresa_id do usuário logado
  const { data: { user } } = await supabase.auth.getUser()
  let empresaId = null
  
  if (user) {
    const { data: usuario } = await supabase
      .from("usuarios")
      .select("empresa_id")
      .eq("id", user.id)
      .single()
    empresaId = usuario?.empresa_id
  }

  // Gerar próximo código considerando apenas a empresa do usuário
  let proximoCodigo = 1
  
  if (empresaId) {
    const { data: ultimoRep } = await supabase
      .from("representantes")
      .select("codigo")
      .eq("empresa_id", empresaId)
      .order("codigo", { ascending: false })
      .limit(1)
      .maybeSingle()
    
    proximoCodigo = ultimoRep?.codigo ? Number(ultimoRep.codigo) + 1 : 1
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
          <h1 className="text-3xl font-bold">Novo Representante</h1>
          <p className="text-muted-foreground mt-1">Cadastrar representante/vendedor externo ou de balcão</p>
        </div>
      </div>

      <form action={createRepresentante}>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Dados do Representante</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="codigo">Código</Label>
                  <Input id="codigo" name="codigo" defaultValue={proximoCodigo} disabled className="bg-muted" />
                  <p className="text-xs text-muted-foreground mt-1">Código gerado automaticamente</p>
                </div>

                <div>
                  <Label htmlFor="tipo">Tipo *</Label>
                  <Select name="tipo" defaultValue="EXTERNO" required>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o tipo" />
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
                <Input id="nome" name="nome" placeholder="Ex: José da Silva" required />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" name="email" type="email" placeholder="email@exemplo.com" />
                </div>

                <div>
                  <Label htmlFor="telefone">Telefone</Label>
                  <Input id="telefone" name="telefone" placeholder="(00) 00000-0000" />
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
                  defaultValue="0"
                  placeholder="Ex: 5.00"
                />
                <p className="text-sm text-muted-foreground mt-1">Percentual de comissão sobre vendas</p>
              </div>

              <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
                <CardContent className="p-4">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    <strong>Próximo passo:</strong> Após cadastrar, clique em "Gerar Senha" para configurar o acesso ao
                    App de Vendas (apenas para vendedores externos).
                  </p>
                </CardContent>
              </Card>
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
              Salvar
            </Button>
          </div>
        </div>
      </form>
    </div>
  )
}
