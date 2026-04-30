"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase-browser"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Search, Edit, Trash2, Layers } from "lucide-react"
import Link from "next/link"
import { PageLayout } from "@/components/layout/page-layout"
import { Suspense } from "react"

interface Grupo {
  id: number
  codigo: number
  descricao: string
  margem_grupo: number
  plano_contas: string | null
  ativo: boolean
}

function GruposContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createBrowserClient()
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [showInactive, setShowInactive] = useState(false)

  useEffect(() => {
    fetchGrupos()
  }, [showInactive])

  async function fetchGrupos() {
    try {
      setLoading(true)
      
      // Buscar empresa_id do usuário logado via company_users
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        console.error("Usuário não logado")
        setLoading(false)
        return
      }
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .eq("ativo", true)
        .limit(1)
        .single()
      
      if (!companyUser?.empresa_id) {
        console.error("Usuário sem empresa vinculada")
        setLoading(false)
        return
      }
      
      // Buscar grupos da empresa do usuário
      let query = supabase
        .from("grupos")
        .select("*")
        .eq("empresa_id", companyUser.empresa_id)
        .order("codigo", { ascending: true })

      if (!showInactive) {
        query = query.eq("ativo", true)
      }

      const { data, error } = await query

      if (error) throw error
      setGrupos(data || [])
    } catch (error: any) {
      console.error("Erro ao buscar grupos:", error.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Deseja realmente excluir este grupo?")) return

    try {
      const { error } = await supabase.from("grupos").delete().eq("id", id)
      if (error) throw error
      fetchGrupos()
    } catch (error: any) {
      console.error("Erro ao excluir grupo:", error.message)
      alert("Erro ao excluir grupo")
    }
  }

  const filteredGrupos = grupos.filter(
    (grupo) =>
      grupo.descricao.toLowerCase().includes(searchTerm.toLowerCase()) || grupo.codigo.toString().includes(searchTerm),
  )

  return (
    <PageLayout
      title="Grupos / Segmentos"
      subtitle="Gerenciar grupos de produtos"
      icon={<Layers className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={5}
    >
      <div className="flex justify-end mb-4">
        <Link href="/cadastros/grupos/novo">
          <Button className="bg-emerald-600 hover:bg-emerald-700">
            <Plus className="mr-2 h-4 w-4" />
            Novo Grupo
          </Button>
        </Link>
      </div>

      {/* Filtros */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Buscar por código ou descrição..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="showInactive"
            checked={showInactive}
            onChange={(e) => setShowInactive(e.target.checked)}
            className="h-4 w-4"
          />
          <label htmlFor="showInactive" className="text-sm text-slate-700">
            Mostrar inativos
          </label>
        </div>
      </div>

      {/* Tabela */}
      {loading ? (
        <div className="py-8 text-center text-slate-500">Carregando...</div>
      ) : filteredGrupos.length === 0 ? (
        <div className="py-8 text-center text-slate-500">Nenhum grupo encontrado</div>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">Código</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="w-32">Margem (%)</TableHead>
                <TableHead className="w-48">Plano de Contas</TableHead>
                <TableHead className="w-24">Status</TableHead>
                <TableHead className="w-32 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredGrupos.map((grupo) => (
                <TableRow key={grupo.id}>
                  <TableCell className="font-medium">{grupo.codigo}</TableCell>
                  <TableCell>{grupo.descricao}</TableCell>
                  <TableCell>{grupo.margem_grupo.toFixed(2)}%</TableCell>
                  <TableCell>{grupo.plano_contas || "-"}</TableCell>
                  <TableCell>
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        grupo.ativo ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {grupo.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Link href={`/cadastros/grupos/editar?id=${grupo.id}`}>
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      </Link>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(grupo.id)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="mt-4 text-sm text-slate-500">Total: {filteredGrupos.length} grupo(s)</div>
    </PageLayout>
  )
}

export default function GruposPage() {
  return (
    <Suspense fallback={null}>
      <GruposContent />
    </Suspense>
  )
}
