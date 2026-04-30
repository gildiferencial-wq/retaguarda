import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, Search, Building2, Pencil } from "lucide-react"
import Link from "next/link"

async function fetchGruposEmpresariais(searchTerm = "") {
  const supabase = await createClient()

  let query = supabase.from("grupos_empresariais").select("*").eq("ativo", true).order("codigo", { ascending: true })

  if (searchTerm) {
    query = query.or(`nome.ilike.%${searchTerm}%,codigo.eq.${searchTerm}`)
  }

  const { data, error } = await query

  if (error) {
    console.error("Erro ao buscar grupos empresariais:", error)
    return []
  }

  return data || []
}

export default async function GruposEmpresariaisPage({
  searchParams,
}: {
  searchParams: { search?: string }
}) {
  const grupos = await fetchGruposEmpresariais(searchParams.search)

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Building2 className="h-8 w-8" />
            Grupos Empresariais
          </h1>
          <p className="text-muted-foreground mt-1">Gerencie os grupos empresariais do sistema</p>
        </div>
        <Link href="/cadastros/grupos-empresariais/novo">
          <Button size="lg">
            <Plus className="h-4 w-4 mr-2" />
            Novo Grupo
          </Button>
        </Link>
      </div>

      <Card className="p-6">
        <form className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              name="search"
              placeholder="Buscar por código ou nome..."
              className="pl-10"
              defaultValue={searchParams.search}
            />
          </div>
          <Button type="submit">Buscar</Button>
        </form>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="text-left p-4 font-semibold">Código</th>
                <th className="text-left p-4 font-semibold">Nome do Grupo</th>
                <th className="text-center p-4 font-semibold">Status</th>
                <th className="text-center p-4 font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody>
              {grupos.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center p-8 text-muted-foreground">
                    Nenhum grupo empresarial encontrado
                  </td>
                </tr>
              ) : (
                grupos.map((grupo) => (
                  <tr key={grupo.id} className="border-b hover:bg-muted/50">
                    <td className="p-4 font-mono">{grupo.codigo}</td>
                    <td className="p-4 font-medium">{grupo.nome}</td>
                    <td className="p-4 text-center">
                      <span
                        className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${
                          grupo.ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                        }`}
                      >
                        {grupo.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-center gap-2">
                        <Link href={`/cadastros/grupos-empresariais/editar?id=${grupo.id}`}>
                          <Button variant="outline" size="sm">
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
