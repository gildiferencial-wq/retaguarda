import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, Search, Edit, Trash2, ArrowLeft } from "lucide-react"
import Link from "next/link"

async function fetchEnderecos() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("enderecos_estoque")
    .select("*, locais_deposito(nome)")
    .order("codigo", { ascending: true })

  if (error) throw error
  return data || []
}

export default async function EnderecosEstoquePage() {
  const enderecos = await fetchEnderecos()

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard?module=4&level=submenus">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Endereços de Estoque</h1>
            <p className="text-muted-foreground mt-1">Gerenciar endereços de armazenamento</p>
          </div>
        </div>
        <Link href="/estoques/enderecos/novo">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            Novo Endereço
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5" />
            Consulta
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr className="border-b">
                  <th className="p-3 text-left font-semibold">Código</th>
                  <th className="p-3 text-left font-semibold">Local/Depósito</th>
                  <th className="p-3 text-left font-semibold">Descrição</th>
                  <th className="p-3 text-center font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {enderecos.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center text-muted-foreground">
                      Nenhum endereço encontrado
                    </td>
                  </tr>
                ) : (
                  enderecos.map((endereco: any) => (
                    <tr key={endereco.id} className="border-b hover:bg-muted/50">
                      <td className="p-3 font-mono">{endereco.codigo}</td>
                      <td className="p-3">{endereco.locais_deposito?.nome || "-"}</td>
                      <td className="p-3 font-medium">{endereco.descricao}</td>
                      <td className="p-3">
                        <div className="flex justify-center gap-2">
                          <Link href={`/estoques/enderecos/${endereco.id}/editar`}>
                            <Button variant="ghost" size="icon">
                              <Edit className="h-4 w-4" />
                            </Button>
                          </Link>
                          <Button variant="ghost" size="icon" className="text-destructive">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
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
  )
}
