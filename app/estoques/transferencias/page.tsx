"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Search, Plus, Eye, Trash2, Printer, Package, Pencil } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface Transferencia {
  id: string
  numero_requisicao: number
  numero_lote: string | null
  data_saida: string
  status: string
  valor_total: number
  custo_total_produtos: number
  filial_origem: Filial | null
  filial_destino: Filial | null
}

const statusConfig: Record<string, { label: string; bg: string; text: string }> = {
  INCLUIDO: { label: "Incluido", bg: "bg-amber-100", text: "text-amber-800" },
  ESTOQUE_BAIXADO: { label: "Estoque Baixado", bg: "bg-blue-100", text: "text-blue-800" },
  RECEBIDO: { label: "Recebido", bg: "bg-green-100", text: "text-green-800" },
  CANCELADO: { label: "Cancelado", bg: "bg-red-100", text: "text-red-800" },
}

export default function TransferenciasPage() {
  useBlockBrowserKeys()
  const router = useRouter()
  const supabase = createClient()

  const [filiais, setFiliais] = useState<Filial[]>([])
  const [transferencias, setTransferencias] = useState<Transferencia[]>([])
  const [loading, setLoading] = useState(false)

  // Filtros
  const [numero, setNumero] = useState("")
  const [filialDestinoFiltro, setFilialDestinoFiltro] = useState("")
  const [filialOrigemFiltro, setFilialOrigemFiltro] = useState("")
  const [statusFiltro, setStatusFiltro] = useState("todos")
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dataFim, setDataFim] = useState(new Date().toISOString().split("T")[0])
  const [autoCarregou, setAutoCarregou] = useState(false)

  useEffect(() => {
    async function loadFiliais() {
      // Obter empresa_id da sessao
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", session.user.id)
        .maybeSingle()

      const empId = operador?.empresa_id
      if (!empId) return

      const { data } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("codigo")
      setFiliais(data || [])

      // Auto-carregar transferencias do periodo de 30 dias ao montar
      if (!autoCarregou) {
        setAutoCarregou(true)
        // Chamar buscar apos filiais carregadas
        setTimeout(() => buscar(), 100)
      }
    }
    loadFiliais()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const buscar = async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (numero) params.set("numero", numero)
    if (filialDestinoFiltro) params.set("filialDestino", filialDestinoFiltro)
    if (filialOrigemFiltro) params.set("filialOrigem", filialOrigemFiltro)
    if (statusFiltro !== "todos") params.set("status", statusFiltro)
    if (dataInicio) params.set("dataInicio", dataInicio)
    if (dataFim) params.set("dataFim", dataFim)

    try {
      const res = await fetch(`/api/transferencias?${params.toString()}`)
      const data = await res.json()
      setTransferencias(Array.isArray(data) ? data : [])
    } catch {
      setTransferencias([])
    } finally {
      setLoading(false)
    }
  }

  const limpar = () => {
    setNumero("")
    setFilialDestinoFiltro("")
    setFilialOrigemFiltro("")
    setStatusFiltro("todos")
    const d = new Date()
    d.setDate(d.getDate() - 30)
    setDataInicio(d.toISOString().split("T")[0])
    setDataFim(new Date().toISOString().split("T")[0])
    setTransferencias([])
  }

  const excluir = async (id: string) => {
    if (!confirm("Deseja excluir esta transferencia?")) return
    await fetch(`/api/transferencias/${id}`, { method: "DELETE" })
    buscar()
  }

  const formatarData = (d: string) => {
    if (!d) return "-"
    // Formatar data diretamente da string YYYY-MM-DD para DD/MM/YYYY
    // Evita problemas de timezone ao usar new Date()
    return d.split("-").reverse().join("/")
  }

  const formatarValor = (v: number) => {
    return (v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Transferencias Entre Filiais</h1>
              <p className="text-xs text-muted-foreground">Gerenciar transferencias de mercadorias entre filiais</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground mr-2">Alt+V</span>
          <Link href="/estoques/transferencias/novo">
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Nova Transferencia
            </Button>
          </Link>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {/* Filtros */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Opcoes de Pesquisa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">No. Requisicao</label>
                <input
                  type="number"
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Filial Origem</label>
                <select
                  value={filialOrigemFiltro}
                  onChange={(e) => setFilialOrigemFiltro(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="">Todas</option>
                  {filiais.map((f) => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Filial Destino</label>
                <select
                  value={filialDestinoFiltro}
                  onChange={(e) => setFilialDestinoFiltro(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="">Todas</option>
                  {filiais.map((f) => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Situacao</label>
                <select
                  value={statusFiltro}
                  onChange={(e) => setStatusFiltro(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="todos">Todas</option>
                  <option value="INCLUIDO">Incluido</option>
                  <option value="ESTOQUE_BAIXADO">Estoque Baixado</option>
                  <option value="RECEBIDO">Recebido</option>
                  <option value="CANCELADO">Cancelado</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Periodo</label>
                <div className="flex gap-1 items-center">
                  <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="flex-1 h-9 px-2 border rounded-md text-xs" />
                  <span className="text-xs">a</span>
                  <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="flex-1 h-9 px-2 border rounded-md text-xs" />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={buscar} disabled={loading}>
                <Search className="h-4 w-4 mr-2" />
                {loading ? "Buscando..." : "Encontrar"}
              </Button>
              <Button variant="outline" size="sm" onClick={limpar}>
                Limpar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tabela */}
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium">Requisicao</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Lote</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Data</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Filial Origem</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Filial Destino</th>
                    <th className="px-4 py-3 text-right text-xs font-medium">Valor Total</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Situacao</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Acoes</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transferencias.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        {loading ? "Carregando..." : "Nenhuma transferencia encontrada no periodo selecionado."}
                      </td>
                    </tr>
                  ) : (
                    transferencias.map((t) => {
                      const st = statusConfig[t.status] || { label: t.status, bg: "bg-gray-100", text: "text-gray-800" }
                      return (
                        <tr key={t.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-sm font-medium">#{t.numero_requisicao}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{t.numero_lote || "-"}</td>
                          <td className="px-4 py-3 text-sm">{formatarData(t.data_saida)}</td>
                          <td className="px-4 py-3 text-sm">
                            {t.filial_origem ? `${t.filial_origem.codigo} - ${t.filial_origem.nome}` : "-"}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {t.filial_destino ? `${t.filial_destino.codigo} - ${t.filial_destino.nome}` : "-"}
                          </td>
                          <td className="px-4 py-3 text-sm text-right">{formatarValor(t.valor_total || t.custo_total_produtos)}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex px-2 py-1 rounded text-xs font-medium ${st.bg} ${st.text}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <Link href={`/estoques/transferencias/${t.id}`}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" title="Ver detalhes">
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </Link>
                              {t.status === "INCLUIDO" && (
                                <>
                                  <Link href={`/estoques/transferencias/${t.id}/editar`}>
                                    <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600" title="Editar produtos">
                                      <Pencil className="h-4 w-4" />
                                    </Button>
                                  </Link>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-red-600" title="Excluir" onClick={() => excluir(t.id)}>
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
            {transferencias.length > 0 && (
              <div className="border-t px-4 py-2 text-xs text-muted-foreground">
                {transferencias.length} transferencia(s) encontrada(s)
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
