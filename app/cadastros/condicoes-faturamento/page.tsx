import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { createClient } from "@/lib/supabase/server"
import { Plus, Search } from "lucide-react"

export const dynamic = "force-dynamic"

async function fetchCondicoes(searchTerm?: string) {
  const supabase = await createClient()

  let query = supabase.from("condicoes_faturamento").select("*").order("codigo", { ascending: true })

  if (searchTerm) {
    query = query.or(`descricao.ilike.%${searchTerm}%,codigo.eq.${searchTerm}`)
  }

  const { data, error } = await query

  if (error) {
    console.error("Erro ao buscar condições:", error)
    return []
  }

  return data || []
}

export default async function CondicoesFaturamentoPage({
  searchParams,
}: {
  searchParams: { search?: string }
}) {
  const condicoes = await fetchCondicoes(searchParams.search)

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Condições de Faturamento</h1>
            <p className="text-slate-600">Gerenciamento de prazos de pagamento</p>
          </div>
          <Link href="/dashboard?module=0&level=submenus&submenu=15">
            <Button variant="outline">Voltar ao Dashboard</Button>
          </Link>
        </div>

        {/* Filtros e Ações */}
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <form className="flex-1 flex gap-2" action="/cadastros/condicoes-faturamento" method="GET">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  name="search"
                  placeholder="Buscar por código ou descrição..."
                  defaultValue={searchParams.search}
                  className="pl-10"
                />
              </div>
              <Button type="submit" variant="secondary">
                Buscar
              </Button>
            </form>
            <Link href="/cadastros/condicoes-faturamento/novo">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Nova Condição
              </Button>
            </Link>
          </div>
        </Card>

        {/* Tabela */}
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b bg-slate-50">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Código</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Descrição</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Parcelas</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Intervalo (dias)</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Entrada</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Valor Minimo</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-slate-900">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {condicoes.map((condicao) => (
                  <tr key={condicao.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 text-sm text-slate-900">{condicao.codigo}</td>
                    <td className="px-6 py-4 text-sm font-medium text-slate-900">{condicao.descricao}</td>
                    <td className="px-6 py-4 text-sm text-slate-600">{condicao.qtd_parcelas}x</td>
                    <td className="px-6 py-4 text-sm text-slate-600">{condicao.intervalo_dias}</td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {condicao.entrada ? `Sim (${condicao.percentual_entrada}%)` : "Não"}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {condicao.valor_minimo > 0 ? `R$ ${Number(condicao.valor_minimo).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "Sem minimo"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          condicao.ativo ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                        }`}
                      >
                        {condicao.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <Link href={`/cadastros/condicoes-faturamento/${condicao.id}/editar`}>
                        <Button variant="ghost" size="sm">
                          Editar
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
                {condicoes.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-slate-500">
                      Nenhuma condição de faturamento encontrada
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  )
}
