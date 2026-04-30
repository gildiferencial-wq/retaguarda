import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Plus, Search, Users, UserCheck, ArrowLeft, Key } from "lucide-react"
import { redirect } from "next/navigation"
import { RepresentanteActions } from "./representante-actions"

async function fetchRepresentantes(tipo?: string, busca?: string) {
  const supabase = await createClient()

  // Buscar o usuário logado para pegar a empresa_id
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    console.error("Usuário não autenticado")
    return []
  }
  
  // CORRECAO: Buscar empresa_id via company_users (tabela correta)
  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .maybeSingle()
  
  if (!companyUser?.empresa_id) {
    console.error("Usuário sem empresa vinculada")
    return []
  }
  
  const empresaId = companyUser.empresa_id

  // Filtrar representantes APENAS da empresa do usuário logado
  let query = supabase
    .from("representantes")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("codigo", { ascending: true })

  if (tipo && tipo !== "TODOS") {
    query = query.eq("tipo", tipo)
  }

  if (busca) {
    query = query.or(`nome.ilike.%${busca}%,codigo.eq.${busca}`)
  }

  const { data, error } = await query

  if (error) {
    console.error("Erro ao buscar representantes:", error)
    return []
  }

  return data || []
}

async function filtrarRepresentantes(formData: FormData) {
  "use server"

  const tipo = formData.get("tipo") as string
  const busca = formData.get("busca") as string

  const params = new URLSearchParams()
  if (tipo) params.set("tipo", tipo)
  if (busca) params.set("busca", busca)

  redirect(`/cadastros/representantes?${params.toString()}`)
}

export default async function RepresentantesPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string; busca?: string }>
}) {
  const params = await searchParams
  const representantes = await fetchRepresentantes(params.tipo, params.busca)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Moldura superior com seta voltar */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard?module=0&level=submenus">
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-slate-100">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Users className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Representantes Externos</h1>
                  <p className="text-sm text-slate-500">
                    Gerenciar vendedores externos e de balcão com acesso ao App de Vendas
                  </p>
                </div>
              </div>
            </div>
            <Link href="/cadastros/representantes/novo">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Novo Representante
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16 space-y-6">
        <Card className="bg-white">
          <CardHeader>
            <CardTitle>Filtros de Pesquisa</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={filtrarRepresentantes} className="flex gap-4">
              <div className="flex-1">
                <Input
                  name="busca"
                  placeholder="Buscar por código ou nome..."
                  defaultValue={params.busca}
                  className="h-10"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  name="tipo"
                  value="TODOS"
                  variant={!params.tipo || params.tipo === "TODOS" ? "default" : "outline"}
                  className="gap-2"
                >
                  <Users className="h-4 w-4" />
                  Todos
                </Button>
                <Button
                  type="submit"
                  name="tipo"
                  value="EXTERNO"
                  variant={params.tipo === "EXTERNO" ? "default" : "outline"}
                  className="gap-2"
                >
                  <UserCheck className="h-4 w-4" />
                  Externo
                </Button>
                <Button
                  type="submit"
                  name="tipo"
                  value="BALCAO"
                  variant={params.tipo === "BALCAO" ? "default" : "outline"}
                  className="gap-2"
                >
                  <Users className="h-4 w-4" />
                  Balcão
                </Button>
              </div>
              <Button type="submit" variant="secondary" className="gap-2">
                <Search className="h-4 w-4" />
                Buscar
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="bg-white">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left p-4 font-medium">Código</th>
                    <th className="text-left p-4 font-medium">Nome</th>
                    <th className="text-left p-4 font-medium">Usuário App</th>
                    <th className="text-left p-4 font-medium">Email</th>
                    <th className="text-left p-4 font-medium">Telefone</th>
                    <th className="text-left p-4 font-medium">Tipo</th>
                    <th className="text-left p-4 font-medium">Comissão</th>
                    <th className="text-left p-4 font-medium">Senha App</th>
                    <th className="text-left p-4 font-medium">Status</th>
                    <th className="text-center p-4 font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {representantes.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-12 text-muted-foreground">
                        Nenhum representante encontrado
                      </td>
                    </tr>
                  ) : (
                    representantes.map((rep) => (
                      <tr key={rep.id} className="hover:bg-muted/50 transition-colors">
                        <td className="p-4 font-mono">{rep.codigo}</td>
                        <td className="p-4 font-medium">{rep.nome}</td>
                        <td className="p-4">
                          {rep.usuario_app ? (
                            <span className="font-mono text-sm bg-muted px-2 py-1 rounded">{rep.usuario_app}</span>
                          ) : (
                            <span className="text-muted-foreground text-sm">-</span>
                          )}
                        </td>
                        <td className="p-4 text-sm">{rep.email || "-"}</td>
                        <td className="p-4 text-sm">{rep.telefone || "-"}</td>
                        <td className="p-4">
                          <Badge variant={rep.tipo === "EXTERNO" ? "default" : "secondary"}>
                            {rep.tipo === "EXTERNO" ? "Externo" : "Balcão"}
                          </Badge>
                        </td>
                        <td className="p-4">{rep.comissao_percentual}%</td>
                        <td className="p-4">
                          <Badge variant={rep.senha_app ? "default" : "outline"} className="gap-1">
                            <Key className="h-3 w-3" />
                            {rep.senha_app ? "Configurada" : "Não configurada"}
                          </Badge>
                        </td>
                        <td className="p-4">
                          <Badge variant={rep.ativo ? "default" : "destructive"}>
                            {rep.ativo ? "Ativo" : "Inativo"}
                          </Badge>
                        </td>
                        <td className="p-4">
                          <RepresentanteActions representante={rep} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Rodapé removido - usar PageLayout */}
    </div>
  )
}
