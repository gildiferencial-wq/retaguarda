"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Search, FileCheck, ClipboardCheck, RefreshCw, FileText, CheckCircle } from "lucide-react"

interface NotaFinalizada {
  id: number
  numero_nfe: string
  serie: string
  chave_nfe: string
  data_emissao: string
  data_entrada: string
  fornecedor_nome: string
  fornecedor_cnpj: string
  valor_total: number
  status: string
  conferida: boolean
  data_conferencia: string | null
  tipo_documento: string
}

export default function NotasFinalizadasPage() {
  const router = useRouter()
  const supabase = createBrowserClient()

  const [notas, setNotas] = useState<NotaFinalizada[]>([])
  const [loading, setLoading] = useState(false)
  const [busca, setBusca] = useState("")
  const [filtroConferida, setFiltroConferida] = useState<string>("PENDENTE")

  useEffect(() => {
    carregarNotas()
  }, [filtroConferida])

  async function carregarNotas() {
    setLoading(true)
    let query = supabase
      .from("nfe_entrada")
      .select("*")
      .eq("status", "FINALIZADA")
      .order("data_entrada", { ascending: false })

    if (filtroConferida === "PENDENTE") {
      query = query.or("conferida.is.null,conferida.eq.false")
    } else if (filtroConferida === "CONFERIDA") {
      query = query.eq("conferida", true)
    }

    const { data } = await query.limit(200)
    if (data) setNotas(data)
    setLoading(false)
  }

  const notasFiltradas = busca
    ? notas.filter(
        (n) =>
          n.numero_nfe?.includes(busca) ||
          n.fornecedor_nome?.toLowerCase().includes(busca.toLowerCase()) ||
          n.chave_nfe?.includes(busca)
      )
    : notas

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="bg-card border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard?module=3&level=submenus&submenu=5")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Notas Finalizadas</h1>
            <p className="text-sm text-muted-foreground">Conferir precos, embalagens e atualizar estoque</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={carregarNotas} variant="ghost" size="icon">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-card border-b px-6 py-3 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Button
            variant={filtroConferida === "PENDENTE" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroConferida("PENDENTE")}
          >
            <ClipboardCheck className="h-4 w-4 mr-1" /> Pendentes de Conferencia
          </Button>
          <Button
            variant={filtroConferida === "CONFERIDA" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroConferida("CONFERIDA")}
          >
            <FileCheck className="h-4 w-4 mr-1" /> Ja Conferidas
          </Button>
          <Button
            variant={filtroConferida === "TODAS" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroConferida("TODAS")}
          >
            Todas
          </Button>
        </div>
        <div className="flex-1" />
        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar nota ou fornecedor..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10"
          />
        </div>
        <span className="text-sm text-muted-foreground">{notasFiltradas.length} nota(s)</span>
      </div>

      {/* Tabela */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Carregando...</div>
        ) : notasFiltradas.length === 0 ? (
          <div className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground">Nenhuma nota encontrada</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted sticky top-0">
              <tr>
                <th className="p-3 text-left">Numero</th>
                <th className="p-3 text-left">Fornecedor</th>
                <th className="p-3 text-left">Data Emissao</th>
                <th className="p-3 text-left">Data Entrada</th>
                <th className="p-3 text-right">Valor Total</th>
                <th className="p-3 text-center">Tipo</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-center">Acao</th>
              </tr>
            </thead>
            <tbody>
              {notasFiltradas.map((nota) => (
                <tr key={nota.id} className="border-b hover:bg-accent/50 cursor-pointer" onClick={() => router.push(`/compras/notas/${nota.id}/conferencia`)}>
                  <td className="p-3">
                    <span className="font-semibold">{nota.numero_nfe}</span>
                    <span className="text-muted-foreground">/{nota.serie || "1"}</span>
                  </td>
                  <td className="p-3">
                    <p>{nota.fornecedor_nome}</p>
                    <p className="text-xs text-muted-foreground">{nota.fornecedor_cnpj}</p>
                  </td>
                  <td className="p-3">{nota.data_emissao ? new Date(nota.data_emissao).toLocaleDateString("pt-BR") : "-"}</td>
                  <td className="p-3">{nota.data_entrada ? new Date(nota.data_entrada).toLocaleDateString("pt-BR") : "-"}</td>
                  <td className="p-3 text-right font-semibold">R$ {nota.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                  <td className="p-3 text-center">
                    <Badge variant="outline">{nota.tipo_documento || "XML"}</Badge>
                  </td>
                  <td className="p-3 text-center">
                    {nota.conferida ? (
                      <Badge className="bg-emerald-500 text-white"><CheckCircle className="h-3 w-3 mr-1" />Conferida</Badge>
                    ) : (
                      <Badge variant="outline" className="text-amber-600 border-amber-300">Pendente</Badge>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <Button size="sm" variant={nota.conferida ? "outline" : "default"} onClick={(e) => { e.stopPropagation(); router.push(`/compras/notas/${nota.id}/conferencia`) }}>
                      <ClipboardCheck className="h-3 w-3 mr-1" />
                      {nota.conferida ? "Revisar" : "Conferir"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
