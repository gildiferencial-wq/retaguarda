import Link from "next/link"
import { Plus, Edit, Trash2, PuzzleIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/server"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PageLayout } from "@/components/layout/page-layout"

async function getFamilias() {
  const supabase = await createClient()
  
  // Buscar empresa do usuário logado
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []
  
  const { data: usuario } = await supabase
    .from("usuarios")
    .select("empresa_id")
    .eq("id", user.id)
    .single()
  
  if (!usuario?.empresa_id) return []
  
  const { data, error } = await supabase
    .from("familias_produtos")
    .select("*")
    .eq("empresa_id", usuario.empresa_id)
    .order("descricao", { ascending: true })

  if (error) {
    console.error("Erro ao buscar famílias:", error)
    return []
  }

  return data || []
}

export default async function FamiliasPage() {
  const familias = await getFamilias()

  return (
    <PageLayout
      title="Famílias"
      subtitle="Gerenciar famílias de produtos"
      icon={<PuzzleIcon className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={8}
    >
      <div className="flex justify-end mb-4">
        <Link href="/cadastros/familias/novo">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nova Família
          </Button>
        </Link>
      </div>

      {familias.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">Nenhuma família cadastrada</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Ordem</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {familias.map((familia: any) => (
              <TableRow key={familia.id}>
                <TableCell>{familia.codigo}</TableCell>
                <TableCell className="font-medium">{familia.descricao}</TableCell>
                <TableCell>{familia.ordem}</TableCell>
                <TableCell>
                  <span
                    className={`px-2 py-1 rounded-full text-xs ${familia.ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                  >
                    {familia.ativo ? "Ativo" : "Inativo"}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Link href={`/cadastros/familias/${familia.id}/editar`}>
                      <Button variant="ghost" size="icon">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button variant="ghost" size="icon" className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </PageLayout>
  )
}
