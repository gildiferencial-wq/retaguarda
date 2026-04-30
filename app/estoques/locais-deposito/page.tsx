import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, Search, Edit, Trash2, ArrowLeft } from "lucide-react"
import Link from "next/link"

async function fetchLocaisDeposito() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("locais_deposito")
    .select("*")
    .order("codigo_interno", { ascending: true })

  if (error) throw error
  return data || []
}

export default async function LocaisDepositoPage() {
  const locais = await fetchLocaisDeposito()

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
            <h1 className="text-3xl font-bold text-foreground">Locais / Depósitos</h1>
            <p className="text-muted-foreground mt-1">Gerenciar locais de armazenamento</p>
          </div>
        </div>
        <Link href="/estoques/locais-deposito/novo">
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            Novo Local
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
                  <th className="p-3 text-left font-semibold">Produtos Diferentes</th>
                  <th className="p-3 text-left font-semibold">Total Itens</th>
                  <th className="p-3 text-center font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {locais.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-muted-foreground">
                      Nenhum local encontrado
                    </td>
                  </tr>
                ) : (
                  locais.map((local: any) => (
                    <tr key={local.id} className="border-b hover:bg-muted/50">
                      <td className="p-3 font-mono">{local.codigo_interno}</td>
                      <td className="p-3 font-medium">{local.nome}</td>
                      <td className="p-3">{local.produtos_diferentes || 0}</td>
                      <td className="p-3">{local.total_itens || 0}</td>
                      <td className="p-3">
                        <div className="flex justify-center gap-2">
                          <Link href={`/estoques/locais-deposito/${local.id}/editar`}>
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
