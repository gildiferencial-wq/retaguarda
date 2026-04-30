"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Plus, Pencil, Trash2, Search, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { createBrowserClient } from "@/lib/supabase-browser"

interface FamiliaProdutos {
  id: number
  codigo: number
  descricao: string
  ordem: number
  ativo: boolean
  created_at: string
}

export default function FamiliasProdutosPage() {
  const router = useRouter()
  const [familias, setFamilias] = useState<FamiliaProdutos[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [filtroAtivo, setFiltroAtivo] = useState<"todos" | "ativo" | "inativo">("ativo")

  useEffect(() => {
    fetchFamilias()
  }, [filtroAtivo])

  async function fetchFamilias() {
    try {
      setLoading(true)
      const supabase = createBrowserClient()

      let query = supabase.from("familias_produtos").select("*").order("codigo", { ascending: true })

      if (filtroAtivo === "ativo") {
        query = query.eq("ativo", true)
      } else if (filtroAtivo === "inativo") {
        query = query.eq("ativo", false)
      }

      const { data, error } = await query

      if (error) throw error
      setFamilias(data || [])
    } catch (error) {
      console.error("Erro ao buscar famílias:", error)
      alert("Erro ao carregar famílias de produtos")
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Deseja realmente excluir esta família de produtos?")) return

    try {
      const supabase = createBrowserClient()
      const { error } = await supabase.from("familias_produtos").delete().eq("id", id)

      if (error) throw error

      fetchFamilias()
      alert("Família excluída com sucesso!")
    } catch (error) {
      console.error("Erro ao excluir família:", error)
      alert("Erro ao excluir família de produtos")
    }
  }

  const familiasFiltradas = familias.filter(
    (familia) =>
      familia.descricao.toLowerCase().includes(busca.toLowerCase()) || familia.codigo.toString().includes(busca),
  )

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="icon" onClick={() => router.push("/dashboard?module=0&level=submenus&submenu=8")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Família de Produtos</h1>
          <p className="text-muted-foreground">Gerencie famílias para atualizar preços em lote</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <CardTitle>Famílias Cadastradas</CardTitle>
            <Link href="/cadastros/familias-produtos/novo">
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Nova Família
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                placeholder="Buscar por código ou descrição..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Button variant={filtroAtivo === "todos" ? "default" : "outline"} onClick={() => setFiltroAtivo("todos")}>
                Todos
              </Button>
              <Button variant={filtroAtivo === "ativo" ? "default" : "outline"} onClick={() => setFiltroAtivo("ativo")}>
                Ativos
              </Button>
              <Button
                variant={filtroAtivo === "inativo" ? "default" : "outline"}
                onClick={() => setFiltroAtivo("inativo")}
              >
                Inativos
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Carregando...</div>
          ) : familiasFiltradas.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">Nenhuma família encontrada</div>
          ) : (
            <div className="border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Código</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="w-[100px]">Ordem</TableHead>
                    <TableHead className="w-[100px]">Status</TableHead>
                    <TableHead className="w-[120px] text-right">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {familiasFiltradas.map((familia) => (
                    <TableRow key={familia.id}>
                      <TableCell className="font-medium">{familia.codigo}</TableCell>
                      <TableCell>{familia.descricao}</TableCell>
                      <TableCell>{familia.ordem}</TableCell>
                      <TableCell>
                        <Badge variant={familia.ativo ? "default" : "secondary"}>
                          {familia.ativo ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => router.push(`/cadastros/familias-produtos/editar?id=${familia.id}`)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDelete(familia.id)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
