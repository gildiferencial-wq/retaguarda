"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PlusCircle, Store, Loader2 } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

export default function LojasGrupoPage() {
  const [lojas, setLojas] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const supabase = createBrowserClient()

  useEffect(() => {
    async function fetchLojas() {
      try {
        const { data, error } = await supabase
          .from("lojas_grupo")
          .select(`
            *,
            tabelas_precos:tabela_preco_id (
              nome
            )
          `)
          .order("codigo", { ascending: true })

        if (error) {
          console.error("Erro ao buscar lojas:", error)
        } else {
          setLojas(data || [])
        }
      } catch (error) {
        console.error("Erro ao buscar lojas:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchLojas()
  }, [supabase])

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Store className="h-8 w-8" />
              Lojas do Grupo
            </h1>
            <p className="text-muted-foreground mt-1">Gerencie as lojas e suas tabelas de preços</p>
          </div>
          <div className="flex gap-2">
            <Button asChild>
              <Link href="/cadastros/lojas-grupo/novo">
                <PlusCircle className="mr-2 h-4 w-4" />
                Nova Loja
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard?module=0&level=submenus&submenu=19">Voltar ao Dashboard</Link>
            </Button>
          </div>
        </div>

        {/* Lista */}
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nome da Loja</TableHead>
                <TableHead>Tabela de Preços</TableHead>
                <TableHead>Cidade</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : lojas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhuma loja cadastrada
                  </TableCell>
                </TableRow>
              ) : (
                lojas.map((loja) => (
                  <TableRow key={loja.id}>
                    <TableCell className="font-mono">{loja.codigo}</TableCell>
                    <TableCell className="font-medium">{loja.nome}</TableCell>
                    <TableCell>
                      {loja.tabelas_precos ? (
                        <Badge variant="outline">{loja.tabelas_precos.nome}</Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>{loja.cidade || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={loja.ativo ? "default" : "secondary"}>{loja.ativo ? "Ativo" : "Inativo"}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/cadastros/lojas-grupo/editar?id=${loja.id}`}>Editar</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
