"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Plus, Search, Pencil, Trash2, Tag } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase-browser"
import { PageLayout } from "@/components/layout/page-layout"
import { Suspense } from "react"

interface Subgrupo {
  id: number
  codigo: number
  descricao: string
  grupo_id: number | null
  secao_id: number | null
  ativo: boolean
  grupos?: { descricao: string }
  secoes?: { descricao: string }
}

function SubgruposContent() {
  const router = useRouter()
  const [subgrupos, setSubgrupos] = useState<Subgrupo[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")

  useEffect(() => {
    fetchSubgrupos()
  }, [])

  const fetchSubgrupos = async () => {
    try {
      const supabase = createBrowserClient()
      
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
      
      // Buscar subgrupos da empresa do usuário
      const { data, error } = await supabase
        .from("subgrupos")
        .select(`
          *,
          grupos(descricao),
          secoes(descricao)
        `)
        .eq("empresa_id", companyUser.empresa_id)
        .order("codigo", { ascending: true })

      if (error) throw error
      setSubgrupos(data || [])
    } catch (error: any) {
      console.error("Erro ao buscar subgrupos:", error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: number) => {
    if (!confirm("Deseja realmente excluir este subgrupo?")) return

    try {
      const supabase = createBrowserClient()
      const { error } = await supabase.from("subgrupos").delete().eq("id", id)

      if (error) throw error
      fetchSubgrupos()
    } catch (error: any) {
      alert("Erro ao excluir subgrupo: " + error.message)
    }
  }

  const subgruposFiltrados = subgrupos.filter(
    (s) => s.descricao.toLowerCase().includes(busca.toLowerCase()) || s.codigo.toString().includes(busca),
  )

  return (
    <PageLayout
      title="SubGrupos / Categorias"
      subtitle="Gerenciar subgrupos de produtos"
      icon={<Tag className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={6}
    >
      <div className="flex justify-end mb-4">
        <Button onClick={() => router.push("/cadastros/subgrupos/novo")} className="gap-2">
          <Plus className="h-4 w-4" />
          Novo SubGrupo
        </Button>
      </div>

      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por código ou descrição..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-10">Carregando...</div>
      ) : subgruposFiltrados.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground">Nenhum subgrupo encontrado</div>
      ) : (
        <div className="rounded-md border">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="p-3 text-left font-semibold">Código</th>
                <th className="p-3 text-left font-semibold">Descrição</th>
                <th className="p-3 text-left font-semibold">Grupo</th>
                <th className="p-3 text-left font-semibold">Seção</th>
                <th className="p-3 text-left font-semibold">Status</th>
                <th className="p-3 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody>
              {subgruposFiltrados.map((subgrupo) => (
                <tr key={subgrupo.id} className="border-b hover:bg-muted/50">
                  <td className="p-3 font-mono">{subgrupo.codigo}</td>
                  <td className="p-3 font-medium">{subgrupo.descricao}</td>
                  <td className="p-3">{subgrupo.grupos?.descricao || "-"}</td>
                  <td className="p-3">{subgrupo.secoes?.descricao || "-"}</td>
                  <td className="p-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-1 text-xs ${
                        subgrupo.ativo ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                      }`}
                    >
                      {subgrupo.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/cadastros/subgrupos/editar?id=${subgrupo.id}`)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(subgrupo.id)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 text-sm text-muted-foreground">Total: {subgruposFiltrados.length} subgrupo(s)</div>
    </PageLayout>
  )
}

export default function SubgruposPage() {
  return (
    <Suspense fallback={null}>
      <SubgruposContent />
    </Suspense>
  )
}
