"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Edit, Trash2, Search, Boxes } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { PageLayout } from "@/components/layout/page-layout"
import { Suspense } from "react"

function SecoesContent() {
  const router = useRouter()
  const [secoes, setSecoes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  useEffect(() => {
    fetchSecoes()
  }, [])

  async function fetchSecoes() {
    try {
      setLoading(true)

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) return

      // CORRECAO: Buscar empresa_id via company_users (tabela correta)
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (!companyUser?.empresa_id) {
        console.error("Usuário sem empresa vinculada")
        return
      }

      const { data, error } = await supabase
        .from("secoes")
        .select("*")
        .eq("empresa_id", companyUser.empresa_id)
        .order("codigo")

      if (error) throw error
      setSecoes(data || [])
    } catch (error) {
      console.error("Erro ao buscar seções:", error)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Deseja realmente excluir esta seção?")) return

    try {
      const { error } = await supabase.from("secoes").delete().eq("id", id)

      if (error) throw error
      fetchSecoes()
    } catch (error) {
      console.error("Erro ao excluir seção:", error)
      alert("Erro ao excluir seção")
    }
  }

  const filteredSecoes = secoes.filter(
    (secao) =>
      secao.codigo?.toString().includes(searchTerm.toLowerCase()) ||
      secao.descricao?.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  return (
    <PageLayout
      title="Seções / Tipos de Produtos"
      subtitle="Gerenciar seções de produtos"
      icon={<Boxes className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={7}
    >
      <div className="flex justify-end mb-4">
        <Button onClick={() => router.push("/cadastros/secoes/novo")}>
          <Plus className="mr-2 h-4 w-4" />
          Nova Seção
        </Button>
      </div>

      <div className="mb-6 flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            placeholder="Buscar por código ou descrição..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-gray-500">Carregando seções...</div>
      ) : filteredSecoes.length === 0 ? (
        <div className="py-12 text-center">
          <p className="mb-4 text-gray-500">Nenhuma seção encontrada</p>
          <Button onClick={() => router.push("/cadastros/secoes/novo")}>
            <Plus className="mr-2 h-4 w-4" />
            Cadastrar Primeira Seção
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-32">Código</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="w-32 text-center">Ordem</TableHead>
                <TableHead className="w-32 text-center">Status</TableHead>
                <TableHead className="w-40 text-center">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSecoes.map((secao) => (
                <TableRow key={secao.id} className="hover:bg-gray-50">
                  <TableCell className="font-mono font-semibold">{secao.codigo}</TableCell>
                  <TableCell>{secao.descricao}</TableCell>
                  <TableCell className="text-center">{secao.ordem || "-"}</TableCell>
                  <TableCell className="text-center">
                    {secao.ativo ? (
                      <Badge className="bg-green-500">Ativo</Badge>
                    ) : (
                      <Badge variant="secondary">Inativo</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/cadastros/secoes/editar?id=${secao.id}`)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDelete(secao.id)}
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

      <div className="mt-4 text-sm text-gray-600">Total: {filteredSecoes.length} seção(ões)</div>
    </PageLayout>
  )
}

export default function SecoesPage() {
  return (
    <Suspense fallback={null}>
      <SecoesContent />
    </Suspense>
  )
}
