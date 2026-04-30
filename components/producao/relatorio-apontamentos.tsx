"use client"

import { useState, useMemo, useRef } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { useRouter } from "next/navigation"
import { Calendar, Clock, FileText, Filter, Package, Printer, Search } from "lucide-react"

interface Apontamento {
  id: string
  etapa_id: string
  etapa_nome: string
  ordem_etapa: number
  status: string
  inicio: string | null
  fim: string | null
  tempo_real_minutos: number | null
  quantidade_entrada: number | null
  quantidade_saida: number | null
  quantidade_perda: number | null
  tipo_execucao: string | null
  ordens_producao: {
    id: string
    numero: string
    empresa_id: string
    status: string
    quantidade: number
    produtos: {
      id: string
      descricao: string
      codigo: string
    }
  }
}

interface Etapa {
  etapa_id: string
  etapa_nome: string
}

interface Props {
  apontamentos: Apontamento[]
  dataInicio: string
  dataFim: string
  etapas: Etapa[]
  etapaSelecionada: string
}

export function RelatorioApontamentosInterface({
  apontamentos,
  dataInicio,
  dataFim,
  etapas,
  etapaSelecionada,
}: Props) {
  const router = useRouter()
  const printRef = useRef<HTMLDivElement>(null)
  const [filtroDataInicio, setFiltroDataInicio] = useState(dataInicio)
  const [filtroDataFim, setFiltroDataFim] = useState(dataFim)
  const [filtroEtapa, setFiltroEtapa] = useState(etapaSelecionada || "todas")
  const [busca, setBusca] = useState("")

  // Aplicar filtro de busca local
  const apontamentosFiltrados = useMemo(() => {
    if (!busca) return apontamentos
    const termoBusca = busca.toLowerCase()
    return apontamentos.filter(apt => 
      apt.ordens_producao?.numero?.toLowerCase().includes(termoBusca) ||
      apt.ordens_producao?.produtos?.descricao?.toLowerCase().includes(termoBusca) ||
      apt.ordens_producao?.produtos?.codigo?.toLowerCase().includes(termoBusca) ||
      apt.etapa_nome?.toLowerCase().includes(termoBusca)
    )
  }, [apontamentos, busca])

  // Agrupar por ordem de produção
  const apontamentosAgrupados = useMemo(() => {
    const grupos: Record<string, { ordem: any; etapas: Apontamento[] }> = {}
    
    apontamentosFiltrados.forEach(apt => {
      const ordemId = apt.ordens_producao?.id
      if (!ordemId) return
      
      if (!grupos[ordemId]) {
        grupos[ordemId] = {
          ordem: apt.ordens_producao,
          etapas: []
        }
      }
      grupos[ordemId].etapas.push(apt)
    })

    // Ordenar etapas dentro de cada grupo por ordem_etapa
    Object.values(grupos).forEach(grupo => {
      grupo.etapas.sort((a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0))
    })

    return Object.values(grupos)
  }, [apontamentosFiltrados])

  // Totalizadores
  const totais = useMemo(() => {
    let totalQuantidade = 0
    let totalTempoMinutos = 0
    let totalPerdas = 0

    apontamentosFiltrados.forEach(apt => {
      totalQuantidade += apt.quantidade_saida || 0
      totalTempoMinutos += apt.tempo_real_minutos || 0
      totalPerdas += apt.quantidade_perda || 0
    })

    return {
      totalApontamentos: apontamentosFiltrados.length,
      totalOrdens: apontamentosAgrupados.length,
      totalQuantidade,
      totalTempoMinutos,
      totalPerdas,
    }
  }, [apontamentosFiltrados, apontamentosAgrupados])

  const aplicarFiltros = () => {
    const params = new URLSearchParams()
    params.set("dataInicio", filtroDataInicio)
    params.set("dataFim", filtroDataFim)
    if (filtroEtapa && filtroEtapa !== "todas") {
      params.set("etapaId", filtroEtapa)
    }
    router.push(`/producao/relatorios/apontamentos?${params.toString()}`)
  }

  const formatarTempo = (minutos: number | null) => {
    if (!minutos) return "-"
    const horas = Math.floor(minutos / 60)
    const mins = minutos % 60
    if (horas > 0) {
      return `${horas}h ${mins}min`
    }
    return `${mins}min`
  }

  const formatarData = (data: string | null) => {
    if (!data) return "-"
    return new Date(data).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })
  }

  const imprimir = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <Card className="p-6 print:hidden">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="h-5 w-5 text-muted-foreground" />
          <h2 className="font-semibold">Filtros</h2>
        </div>
        
        <div className="grid gap-4 md:grid-cols-5">
          <div className="space-y-2">
            <Label htmlFor="dataInicio">Data Início</Label>
            <Input
              id="dataInicio"
              type="date"
              value={filtroDataInicio}
              onChange={(e) => setFiltroDataInicio(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dataFim">Data Fim</Label>
            <Input
              id="dataFim"
              type="date"
              value={filtroDataFim}
              onChange={(e) => setFiltroDataFim(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="etapa">Etapa</Label>
            <Select value={filtroEtapa} onValueChange={setFiltroEtapa}>
              <SelectTrigger>
                <SelectValue placeholder="Todas as etapas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as etapas</SelectItem>
                {etapas.map((etapa) => (
                  <SelectItem key={etapa.etapa_id} value={etapa.etapa_id}>
                    {etapa.etapa_nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="busca">Buscar</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="busca"
                placeholder="Ordem, produto..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <Button onClick={aplicarFiltros} className="flex-1">
              <Filter className="h-4 w-4 mr-2" />
              Aplicar
            </Button>
            <Button variant="outline" onClick={imprimir}>
              <Printer className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>

      {/* Resumo */}
      <div className="grid gap-4 md:grid-cols-5 print:grid-cols-5">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <FileText className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Apontamentos</p>
              <p className="text-2xl font-bold">{totais.totalApontamentos}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-lg">
              <Package className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ordens</p>
              <p className="text-2xl font-bold">{totais.totalOrdens}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <Package className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Quantidade</p>
              <p className="text-2xl font-bold">{totais.totalQuantidade.toLocaleString()}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <Clock className="h-5 w-5 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tempo Total</p>
              <p className="text-2xl font-bold">{formatarTempo(totais.totalTempoMinutos)}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-lg">
              <Package className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Perdas</p>
              <p className="text-2xl font-bold">{totais.totalPerdas.toLocaleString()}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Cabeçalho para impressão */}
      <div className="hidden print:block mb-6">
        <h1 className="text-2xl font-bold text-center">Relatório Analítico de Apontamentos</h1>
        <p className="text-center text-muted-foreground">
          Período: {new Date(dataInicio).toLocaleDateString("pt-BR")} a {new Date(dataFim).toLocaleDateString("pt-BR")}
        </p>
      </div>

      {/* Lista de apontamentos agrupados por ordem */}
      <div ref={printRef} className="space-y-4">
        {apontamentosAgrupados.length === 0 ? (
          <Card className="p-8 text-center">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">Nenhum apontamento encontrado</h3>
            <p className="text-muted-foreground">
              Não há apontamentos de produção para o período e filtros selecionados.
            </p>
          </Card>
        ) : (
          apontamentosAgrupados.map((grupo) => (
            <Card key={grupo.ordem.id} className="overflow-hidden print:break-inside-avoid">
              {/* Cabeçalho da Ordem */}
              <div className="bg-muted/50 px-6 py-4 border-b">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-4">
                    <Badge variant="outline" className="text-base font-mono">
                      #{grupo.ordem.numero}
                    </Badge>
                    <div>
                      <p className="font-semibold">{grupo.ordem.produtos?.descricao}</p>
                      <p className="text-sm text-muted-foreground">
                        Código: {grupo.ordem.produtos?.codigo}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Quantidade da Ordem</p>
                    <p className="text-lg font-bold">{grupo.ordem.quantidade} un</p>
                  </div>
                </div>
              </div>

              {/* Tabela de Etapas */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">#</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Etapa</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Tipo</th>
                      <th className="px-4 py-3 text-right text-sm font-medium text-muted-foreground">Qtd Produzida</th>
                      <th className="px-4 py-3 text-right text-sm font-medium text-muted-foreground">Perdas</th>
                      <th className="px-4 py-3 text-right text-sm font-medium text-muted-foreground">Tempo</th>
                      <th className="px-4 py-3 text-left text-sm font-medium text-muted-foreground">Data Execução</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {grupo.etapas.map((etapa, index) => (
                      <tr key={etapa.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-sm font-medium">
                            {etapa.ordem_etapa || index + 1}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium">{etapa.etapa_nome}</td>
                        <td className="px-4 py-3">
                          <Badge variant={etapa.tipo_execucao === "EXTERNO" ? "secondary" : "default"}>
                            {etapa.tipo_execucao || "Interno"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-mono">
                          {etapa.quantidade_saida?.toLocaleString() || "-"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-600">
                          {etapa.quantidade_perda ? etapa.quantidade_perda.toLocaleString() : "-"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatarTempo(etapa.tempo_real_minutos)}
                        </td>
                        <td className="px-4 py-3 text-sm text-muted-foreground">
                          {formatarData(etapa.fim)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Rodapé para impressão */}
      <div className="hidden print:block mt-8 pt-4 border-t text-sm text-muted-foreground">
        <p>Impresso em: {new Date().toLocaleString("pt-BR")}</p>
      </div>
    </div>
  )
}
