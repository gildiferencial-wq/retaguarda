"use client"

import { useState, useEffect, use } from "react"
import { createBrowserClient } from "@/lib/supabase-browser"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Package, ArrowDownCircle, ArrowUpCircle, Printer } from "lucide-react"
import { useRouter } from "next/navigation"

interface PageProps {
  params: Promise<{ id: string }>
}

export default function MovimentacaoDetalhesPage({ params }: PageProps) {
  const resolvedParams = use(params)
  const id = resolvedParams.id
  const router = useRouter()
  const supabase = createBrowserClient()

  const [movimentacao, setMovimentacao] = useState<any>(null)
  const [itens, setItens] = useState<any[]>([])
  const [filial, setFilial] = useState<any>(null)
  const [tipoMovimentacao, setTipoMovimentacao] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function carregarDados() {
      setLoading(true)
      
      // Carregar movimentacao
      const { data: mov } = await supabase
        .from("movimentacoes_estoque")
        .select("*")
        .eq("id", id)
        .single()

      if (!mov) {
        setLoading(false)
        return
      }

      setMovimentacao(mov)

      // Carregar filial
      if (mov.filial_id) {
        const { data: filialData } = await supabase
          .from("filiais")
          .select("id, codigo, nome")
          .eq("id", mov.filial_id)
          .single()
        setFilial(filialData)
      }

      // Carregar tipo movimentacao
      if (mov.tipo_movimentacao_id) {
        const { data: tipoData } = await supabase
          .from("tipos_movimentacao")
          .select("id, codigo, descricao, operacao")
          .eq("id", mov.tipo_movimentacao_id)
          .single()
        setTipoMovimentacao(tipoData)
      }

      // Carregar itens
      const { data: itensData } = await supabase
        .from("movimentacoes_estoque_itens")
        .select("*")
        .eq("movimentacao_id", id)
        .order("id")

      setItens(itensData || [])
      setLoading(false)
    }

    carregarDados()
  }, [id, supabase])

  const formatarData = (d: string) => {
    if (!d) return "-"
    return new Date(d + "T00:00:00").toLocaleDateString("pt-BR")
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  if (!movimentacao) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-muted-foreground">Movimentacao nao encontrada</p>
      </div>
    )
  }

  const isEntrada = tipoMovimentacao?.operacao === "ENTRADA"

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/estoques/movimentacoes")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Movimentacao #{id}</h1>
              <p className="text-xs text-muted-foreground">Detalhes da movimentacao de estoque</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
            isEntrada 
              ? "bg-green-100 text-green-800" 
              : "bg-red-100 text-red-800"
          }`}>
            {isEntrada ? (
              <ArrowDownCircle className="h-4 w-4" />
            ) : (
              <ArrowUpCircle className="h-4 w-4" />
            )}
            {isEntrada ? "Entrada" : "Saida"}
          </span>
          <Button variant="outline" size="sm">
            <Printer className="h-4 w-4 mr-2" />
            Imprimir
          </Button>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {/* Dados da movimentacao */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Dados da Movimentacao</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Filial</p>
                <p className="text-sm font-medium">
                  {filial ? `${filial.codigo} - ${filial.nome}` : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Data</p>
                <p className="text-sm font-medium">{formatarData(movimentacao.data_movimentacao)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Tipo Movimentacao</p>
                <p className="text-sm font-medium">
                  {tipoMovimentacao ? `${tipoMovimentacao.codigo} - ${tipoMovimentacao.descricao}` : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Lote/Identificacao</p>
                <p className="text-sm font-medium">
                  {movimentacao.numero_lote || movimentacao.identificacao_lote || "-"}
                </p>
              </div>
            </div>
            {movimentacao.observacoes && (
              <div className="mt-4">
                <p className="text-xs text-muted-foreground">Observacoes</p>
                <p className="text-sm">{movimentacao.observacoes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Itens */}
        <Card>
          <CardHeader className="py-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Itens ({itens.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium">Codigo</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Descricao</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Qtde</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Unidade</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Lote Fabricante</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Validade</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Local/Deposito</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {itens.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        Nenhum item encontrado
                      </td>
                    </tr>
                  ) : (
                    itens.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm font-medium">{item.produto_codigo}</td>
                        <td className="px-4 py-3 text-sm">{item.produto_descricao}</td>
                        <td className="px-4 py-3 text-sm text-center font-medium">{item.quantidade}</td>
                        <td className="px-4 py-3 text-sm text-center">{item.unidade || "UN"}</td>
                        <td className="px-4 py-3 text-sm">{item.lote_fabricante || "-"}</td>
                        <td className="px-4 py-3 text-sm">{item.data_validade ? formatarData(item.data_validade) : "-"}</td>
                        <td className="px-4 py-3 text-sm">{item.box_prateleira_deposito || "-"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
