"use client"

import { useState, useEffect, useCallback } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Plus, Pencil, Trash2, Truck, Search, ArrowLeft, Tags } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TiposClienteFornecedorDialog } from "@/components/cadastros/tipos-cliente-fornecedor-dialog"
import Link from "next/link"
import { useRouter } from "next/navigation"

export default function FornecedoresPage() {
  const supabase = createBrowserClient()
  const router = useRouter()
  const [fornecedores, setFornecedores] = useState<any[]>([])
  const [busca, setBusca] = useState("")
  const [filtro, setFiltro] = useState<"todos" | "ativos" | "inativos">("todos")
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [total, setTotal] = useState(0)
  const [tipos, setTipos] = useState<any[]>([])
  const [filtroTipo, setFiltroTipo] = useState<string>("todos")
  const [showTiposDialog, setShowTiposDialog] = useState(false)

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }

      const { data: cu } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (cu?.empresa_id) {
        setEmpresaId(cu.empresa_id)
        // Carregar tipos de fornecedor
        const { data: tiposData } = await supabase
          .from("tipos_cliente_fornecedor")
          .select("*")
          .eq("empresa_id", cu.empresa_id)
          .eq("aplica_fornecedor", true)
          .eq("ativo", true)
          .order("codigo")
        setTipos(tiposData || [])
      }
    }
    init()
  }, [])

  const carregarFornecedores = useCallback(async () => {
    if (!empresaId) return
    setLoading(true)

    let query = supabase
      .from("fornecedores")
      .select("*, tipos_cliente_fornecedor(codigo, descricao)", { count: "exact" })
      .eq("empresa_id", empresaId)

    if (filtro === "ativos") query = query.eq("ativo", true)
    if (filtro === "inativos") query = query.eq("ativo", false)
    if (filtroTipo && filtroTipo !== "todos") query = query.eq("tipo_id", filtroTipo)

    if (busca.trim()) {
      const termo = `%${busca.trim()}%`
      query = query.or(`razao_social.ilike.${termo},nome_fantasia.ilike.${termo},cpf_cnpj.ilike.${termo},codigo.eq.${isNaN(Number(busca)) ? 0 : Number(busca)}`)
    }

    query = query.order("razao_social", { ascending: true }).limit(100)

    const { data, count } = await query
    setFornecedores(data || [])
    setTotal(count || 0)
    setLoading(false)
  }, [empresaId, busca, filtro, filtroTipo])

  useEffect(() => {
    if (empresaId) carregarFornecedores()
  }, [empresaId, filtro, filtroTipo, carregarFornecedores])

  // Busca com debounce ao digitar
  useEffect(() => {
    if (!empresaId) return
    const timer = setTimeout(() => {
      carregarFornecedores()
    }, 400)
    return () => clearTimeout(timer)
  }, [busca])

  const excluirFornecedor = async (id: string, nome: string) => {
    if (!confirm(`Excluir fornecedor "${nome}"?`)) return
    const { error } = await supabase.from("fornecedores").delete().eq("id", id)
    if (error) {
      alert(`Erro ao excluir: ${error.message}`)
    } else {
      carregarFornecedores()
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Header */}
      <div className="bg-background border-b px-4 py-3 flex items-center gap-4">
        <Link href="/dashboard?module=0&level=submenus">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <Truck className="h-6 w-6 text-blue-600" />
        <div className="flex-1">
          <h1 className="text-lg font-bold">Fornecedores</h1>
          <p className="text-xs text-muted-foreground">Gerencie os fornecedores cadastrados</p>
        </div>
        <Button asChild>
          <Link href="/cadastros/fornecedores/novo">
            <Plus className="mr-2 h-4 w-4" />
            Novo Fornecedor
          </Link>
        </Button>
      </div>

      {/* Filtros */}
      <div className="px-4 py-3 bg-background border-b flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 min-w-[250px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, fantasia, CNPJ ou codigo..."
            value={busca}
            onChange={e => setBusca(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex gap-1">
          {(["todos", "ativos", "inativos"] as const).map(f => (
            <Button
              key={f}
              variant={filtro === f ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltro(f)}
              className="capitalize"
            >
              {f}
            </Button>
          ))}
        </div>
        
        {/* Filtro por Tipo */}
        <div className="flex items-center gap-2">
          <Select value={filtroTipo} onValueChange={setFiltroTipo}>
            <SelectTrigger className="w-[180px] h-9">
              <SelectValue placeholder="Filtrar por tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os tipos</SelectItem>
              {tipos.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.codigo} - {t.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => setShowTiposDialog(true)}>
            <Tags className="h-4 w-4 mr-1" />
            Tipos
          </Button>
        </div>
        
        <span className="text-sm text-muted-foreground ml-auto">
          {total} fornecedor(es)
        </span>
      </div>

      {/* Tabela */}
      <div className="px-4 py-3">
        <Card className="border-slate-200">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-100 border-b">
                <tr>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">Codigo</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">Razao Social</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">Nome Fantasia</th>
                  <th className="text-center px-4 py-3 text-sm font-semibold text-slate-900">Tipo</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">CNPJ/CPF</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">Telefone</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">Cidade</th>
                  <th className="text-left px-4 py-3 text-sm font-semibold text-slate-900">UF</th>
                  <th className="text-right px-4 py-3 text-sm font-semibold text-slate-900">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                      Carregando...
                    </td>
                  </tr>
                ) : fornecedores.length > 0 ? (
                  fornecedores.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => router.push(`/cadastros/fornecedores/${f.id}`)}>
                      <td className="px-4 py-3 text-sm font-medium text-slate-700">{f.codigo || "-"}</td>
                      <td className="px-4 py-3 text-sm font-medium">{f.razao_social || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{f.nome_fantasia || "-"}</td>
                      <td className="px-4 py-3 text-sm text-center">
                        {f.tipos_cliente_fornecedor ? (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-purple-100 text-purple-700">
                            {f.tipos_cliente_fornecedor.nome}
                          </span>
                        ) : (
                          <span className={`px-2 py-1 rounded text-xs font-medium ${f.tipo_pessoa === "F" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}`}>
                            {f.tipo_pessoa === "F" ? "PF" : "PJ"}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">{f.cpf_cnpj || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{f.telefone || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{f.cidade || "-"}</td>
                      <td className="px-4 py-3 text-sm text-slate-600">{f.uf || "-"}</td>
                      <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/cadastros/fornecedores/${f.id}`}>
                              <Pencil className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => excluirFornecedor(f.id, f.razao_social)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                      {busca ? "Nenhum fornecedor encontrado para esta busca" : "Nenhum fornecedor cadastrado"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      
      {/* Dialog de Tipos */}
      {empresaId && (
        <TiposClienteFornecedorDialog
          open={showTiposDialog}
          onClose={() => setShowTiposDialog(false)}
          empresaId={empresaId}
          filtroTipo="FORNECEDOR"
          onTipoAdicionado={async () => {
            // Recarregar tipos
            const { data: tiposData } = await supabase
              .from("tipos_cliente_fornecedor")
              .select("*")
              .eq("empresa_id", empresaId)
              .or("tipo.eq.FORNECEDOR,tipo.eq.AMBOS")
              .eq("ativo", true)
              .order("codigo")
            setTipos(tiposData || [])
          }}
        />
      )}
    </div>
  )
}
