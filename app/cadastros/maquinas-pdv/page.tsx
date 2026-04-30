import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Edit, Trash2 } from "lucide-react"
import Link from "next/link"

async function fetchMaquinas() {
  const supabase = await createClient()
  const { data, error } = await supabase.from("maquinas_pdv").select("*").order("codigo", { ascending: true })

  if (error) {
    console.error("Erro ao buscar máquinas:", error)
    return []
  }

  return data || []
}

export default async function MaquinasPDVPage() {
  const maquinas = await fetchMaquinas()

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Máquinas de PDV</h1>
        <Link href="/cadastros/maquinas-pdv/novo">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Nova Máquina
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Listagem de Máquinas</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Número Série</TableHead>
                <TableHead>Modelo</TableHead>
                <TableHead>Fabricante</TableHead>
                <TableHead>Operadora</TableHead>
                <TableHead>Taxa Débito</TableHead>
                <TableHead>Taxa Crédito</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {maquinas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground">
                    Nenhuma máquina cadastrada
                  </TableCell>
                </TableRow>
              ) : (
                maquinas.map((maquina) => (
                  <TableRow key={maquina.id}>
                    <TableCell>{maquina.codigo}</TableCell>
                    <TableCell>{maquina.numero_serie}</TableCell>
                    <TableCell>{maquina.modelo}</TableCell>
                    <TableCell>{maquina.fabricante}</TableCell>
                    <TableCell>{maquina.operadora}</TableCell>
                    <TableCell>{maquina.taxa_debito}%</TableCell>
                    <TableCell>{maquina.taxa_credito_vista}%</TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-1 rounded text-xs ${
                          maquina.status === "ATIVA"
                            ? "bg-green-100 text-green-800"
                            : maquina.status === "INATIVA"
                              ? "bg-gray-100 text-gray-800"
                              : maquina.status === "MANUTENCAO"
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-red-100 text-red-800"
                        }`}
                      >
                        {maquina.status}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
