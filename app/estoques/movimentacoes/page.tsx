"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase-browser"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Search, Plus, Eye, Trash2, Package, Pencil, ArrowDownCircle, ArrowUpCircle, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface TipoMovimentacao {
  id: number
  codigo: number
  descricao: string
  tipo: string  // ENTRADA ou SAIDA
  operacao: string  // SOMAR, SUBTRAIR, SUBSTITUIR
}

interface Movimentacao {
  id: number
  numero_lote: string | null
  identificacao_lote: string | null
  data_movimentacao: string
  status: string
  saldo_anterior: number
  saldo_posterior: number
  total_itens: number
  filial_id: string
  tipo_movimentacao_id: number
  tipos_movimentacao?: TipoMovimentacao | null
  filiais?: Filial | null
}

const statusConfig: Record<string, { label: string; bg: string; text: string }> = {
  PENDENTE: { label: "Pendente", bg: "bg-amber-100", text: "text-amber-800" },
  PROCESSADO: { label: "Processado", bg: "bg-green-100", text: "text-green-800" },
  CANCELADO: { label: "Cancelado", bg: "bg-red-100", text: "text-red-800" },
}

export default function MovimentacoesPage() {
  useBlockBrowserKeys()
  const router = useRouter()
  const supabase = createBrowserClient()

  const [filiais, setFiliais] = useState<Filial[]>([])
  const [tiposMovimentacao, setTiposMovimentacao] = useState<TipoMovimentacao[]>([])
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [loading, setLoading] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)

  // Filtros
  const [numero, setNumero] = useState("")
  const [filialFiltro, setFilialFiltro] = useState("")
  const [tipoFiltro, setTipoFiltro] = useState("todos") // ENTRADA, SAIDA, todos
  const [tipoMovimentacaoFiltro, setTipoMovimentacaoFiltro] = useState("")
  const [statusFiltro, setStatusFiltro] = useState("todos")
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dataFim, setDataFim] = useState(new Date().toISOString().split("T")[0])
  const [autoCarregou, setAutoCarregou] = useState(false)

  useEffect(() => {
    async function loadDados() {
      // Obter empresa_id da sessao
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      // Tentar company_users primeiro
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", session.user.id)
        .maybeSingle()

      let empId = companyUser?.empresa_id
      
      if (!empId) {
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("id", session.user.id)
          .maybeSingle()
        empId = operador?.empresa_id
      }

      if (!empId) return
      setEmpresaId(empId)

      // Carregar filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("codigo")
      setFiliais(filiaisData || [])

      // Carregar tipos de movimentacao
      const { data: tiposData } = await supabase
        .from("tipos_movimentacao")
        .select("id, codigo, descricao, tipo, operacao")
        .eq("ativo", true)
        .order("codigo")
      setTiposMovimentacao(tiposData || [])

      // Auto-carregar movimentacoes do periodo
      if (!autoCarregou) {
        setAutoCarregou(true)
        setTimeout(() => buscar(empId), 100)
      }
    }
    loadDados()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const buscar = async (empId?: string) => {
    const empresaIdBusca = empId || empresaId
    if (!empresaIdBusca) return

    setLoading(true)
    try {
      let query = supabase
        .from("movimentacoes_estoque")
        .select(`
          id,
          numero_lote,
          identificacao_lote,
          data_movimentacao,
          status,
          saldo_anterior,
          saldo_posterior,
          total_itens,
          filial_id,
          tipo_movimentacao_id,
          tipos_movimentacao:tipo_movimentacao_id (id, codigo, descricao, tipo, operacao),
          filiais:filial_id (id, codigo, nome)
        `)
        .eq("empresa_id", empresaIdBusca)
        .gte("data_movimentacao", dataInicio)
        .lte("data_movimentacao", dataFim)
        .order("data_movimentacao", { ascending: false })
        .order("id", { ascending: false })
        .limit(100)

      if (numero) {
        query = query.ilike("numero_lote", `%${numero}%`)
      }

      if (filialFiltro) {
        query = query.eq("filial_id", filialFiltro)
      }

      if (tipoMovimentacaoFiltro) {
        query = query.eq("tipo_movimentacao_id", tipoMovimentacaoFiltro)
      }

      if (statusFiltro !== "todos") {
        query = query.eq("status", statusFiltro)
      }

      const { data, error } = await query

      if (error) {
        console.error("Erro ao buscar movimentacoes:", error)
        toast.error("Erro ao buscar movimentacoes")
        setMovimentacoes([])
        return
      }

      // Filtrar por tipo (ENTRADA/SAIDA) se necessario
      let resultado = data || []
      if (tipoFiltro !== "todos") {
        resultado = resultado.filter((m: any) => 
          m.tipos_movimentacao?.tipo === tipoFiltro
        )
      }

      setMovimentacoes(resultado as Movimentacao[])
    } catch (err) {
      console.error("Erro:", err)
      setMovimentacoes([])
    } finally {
      setLoading(false)
    }
  }

  const limpar = () => {
    setNumero("")
    setFilialFiltro("")
    setTipoFiltro("todos")
    setTipoMovimentacaoFiltro("")
    setStatusFiltro("todos")
    const d = new Date()
    d.setDate(d.getDate() - 30)
    setDataInicio(d.toISOString().split("T")[0])
    setDataFim(new Date().toISOString().split("T")[0])
    setMovimentacoes([])
  }

  const excluir = async (id: number) => {
    if (!confirm("Deseja excluir esta movimentacao? O estoque sera estornado.")) return

    try {
      // Buscar itens da movimentacao para estornar
      const { data: movData } = await supabase
        .from("movimentacoes_estoque")
        .select(`
          *,
          itens:movimentacoes_estoque_itens(*)
        `)
        .eq("id", id)
        .single()

      if (!movData) {
        toast.error("Movimentacao nao encontrada")
        return
      }

      // Estornar estoque de cada item
      const tipoMov = tiposMovimentacao.find(t => t.id === movData.tipo_movimentacao_id)
      const isEntrada = tipoMov?.tipo === "ENTRADA"

      for (const item of (movData.itens || [])) {
        // Buscar produto pelo codigo
        const { data: produto } = await supabase
          .from("produtos")
          .select("id")
          .eq("codigo", item.produto_codigo)
          .eq("empresa_id", empresaId)
          .single()

        if (!produto) continue

        // Atualizar estoque_filiais - inverter a operacao
        const { data: estoqueFilial } = await supabase
          .from("estoque_filiais")
          .select("id, quantidade")
          .eq("filial_id", movData.filial_id)
          .eq("produto_id", produto.id)
          .maybeSingle()

        if (estoqueFilial) {
          const novaQtd = isEntrada
            ? (estoqueFilial.quantidade || 0) - item.quantidade  // Estornar entrada = subtrair
            : (estoqueFilial.quantidade || 0) + item.quantidade  // Estornar saida = adicionar

          await supabase
            .from("estoque_filiais")
            .update({ quantidade: novaQtd })
            .eq("id", estoqueFilial.id)
        }

        // Recalcular estoque global
        const { data: todosEstoques } = await supabase
          .from("estoque_filiais")
          .select("quantidade")
          .eq("produto_id", produto.id)

        const novoEstoqueGlobal = (todosEstoques || []).reduce((sum, ef) => sum + Number(ef.quantidade || 0), 0)

        await supabase
          .from("produtos")
          .update({ estoque_atual: novoEstoqueGlobal })
          .eq("id", produto.id)
      }

      // Excluir itens
      await supabase
        .from("movimentacoes_estoque_itens")
        .delete()
        .eq("movimentacao_id", id)

      // Excluir movimentacao
      await supabase
        .from("movimentacoes_estoque")
        .delete()
        .eq("id", id)

      toast.success("Movimentacao excluida e estoque estornado")
      buscar()
    } catch (err) {
      console.error("Erro ao excluir:", err)
      toast.error("Erro ao excluir movimentacao")
    }
  }

  const formatarData = (d: string) => {
    if (!d) return "-"
    return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
  }

  const tiposEntrada = tiposMovimentacao.filter(t => t.tipo === "ENTRADA")
  const tiposSaida = tiposMovimentacao.filter(t => t.tipo === "SAIDA")

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Movimentacoes de Estoque</h1>
              <p className="text-xs text-muted-foreground">Gerenciar entradas e saidas de mercadorias</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/estoques/movimentacoes/entradas">
            <Button size="sm" variant="outline" className="text-green-600 border-green-300 hover:bg-green-50">
              <ArrowDownCircle className="h-4 w-4 mr-2" />
              Nova Entrada
            </Button>
          </Link>
          <Link href="/estoques/movimentacoes/saidas">
            <Button size="sm" variant="outline" className="text-red-600 border-red-300 hover:bg-red-50">
              <ArrowUpCircle className="h-4 w-4 mr-2" />
              Nova Saida
            </Button>
          </Link>
        </div>
      </header>

      <div className="flex-1 flex flex-col overflow-hidden p-4 gap-4">
        {/* Filtros */}
        <Card className="flex-shrink-0">
          <CardHeader className="py-2">
            <CardTitle className="text-sm">Opcoes de Pesquisa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-3">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Lote/Identificacao</label>
                <input
                  type="text"
                  value={numero}
                  onChange={(e) => setNumero(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                  placeholder="Buscar..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Filial</label>
                <select
                  value={filialFiltro}
                  onChange={(e) => setFilialFiltro(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="">Todas</option>
                  {filiais.map((f) => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tipo Operacao</label>
                <select
                  value={tipoFiltro}
                  onChange={(e) => setTipoFiltro(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="todos">Todas</option>
                  <option value="ENTRADA">Entradas</option>
                  <option value="SAIDA">Saidas</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tipo Movimentacao</label>
                <select
                  value={tipoMovimentacaoFiltro}
                  onChange={(e) => setTipoMovimentacaoFiltro(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="">Todas</option>
                  <optgroup label="Entradas">
                    {tiposEntrada.map((t) => (
                      <option key={t.id} value={t.id}>{t.codigo} - {t.descricao}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Saidas">
                    {tiposSaida.map((t) => (
                      <option key={t.id} value={t.id}>{t.codigo} - {t.descricao}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1">Periodo</label>
                <div className="flex gap-1 items-center">
                  <input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} className="flex-1 h-9 px-2 border rounded-md text-xs" />
                  <span className="text-xs">a</span>
                  <input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} className="flex-1 h-9 px-2 border rounded-md text-xs" />
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => buscar()} disabled={loading}>
                <Search className="h-4 w-4 mr-2" />
                {loading ? "Buscando..." : "Encontrar"}
              </Button>
              <Button variant="outline" size="sm" onClick={limpar}>
                <X className="h-4 w-4 mr-2" />
                Limpar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tabela com scroll interno */}
        <Card className="flex-1 flex flex-col overflow-hidden">
          <CardContent className="p-0 flex-1 flex flex-col overflow-hidden">
            <div className="flex-1 overflow-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium">ID</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Lote/Identificacao</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Data</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Filial</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Tipo Movimentacao</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Operacao</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Itens</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Acoes</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {movimentacoes.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        {loading ? "Carregando..." : "Nenhuma movimentacao encontrada no periodo selecionado."}
                      </td>
                    </tr>
                  ) : (
                    movimentacoes.map((m) => {
                      const tipoMov = m.tipos_movimentacao as any
                      const filial = m.filiais as any
                      const isEntrada = tipoMov?.tipo === "ENTRADA"
                      
                      return (
                        <tr key={m.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 text-sm font-medium">#{m.id}</td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {m.numero_lote || m.identificacao_lote || "-"}
                          </td>
                          <td className="px-4 py-3 text-sm">{formatarData(m.data_movimentacao)}</td>
                          <td className="px-4 py-3 text-sm">
                            {filial ? `${filial.codigo} - ${filial.nome}` : "-"}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {tipoMov ? `${tipoMov.codigo} - ${tipoMov.descricao}` : "-"}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium ${
                              isEntrada 
                                ? "bg-green-100 text-green-800" 
                                : "bg-red-100 text-red-800"
                            }`}>
                              {isEntrada ? (
                                <ArrowDownCircle className="h-3 w-3" />
                              ) : (
                                <ArrowUpCircle className="h-3 w-3" />
                              )}
                              {isEntrada ? "Entrada" : "Saida"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-center">{m.total_itens || 0}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <Link href={`/estoques/movimentacoes/${m.id}`}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" title="Ver detalhes">
                                  <Eye className="h-4 w-4" />
                                </Button>
                              </Link>
                              <Link href={`/estoques/movimentacoes/${m.id}/editar`}>
                                <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600" title="Editar">
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </Link>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-red-600" 
                                title="Excluir" 
                                onClick={() => excluir(m.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
            {movimentacoes.length > 0 && (
              <div className="border-t px-4 py-2 text-xs text-muted-foreground flex-shrink-0">
                {movimentacoes.length} movimentacao(es) encontrada(s)
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
