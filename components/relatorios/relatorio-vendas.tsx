"use client"

import type React from "react"

import { useState } from "react"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, ShoppingCart, DollarSign, Download } from "lucide-react"
import { useRouter } from "next/navigation"

interface Venda {
  id: string
  numero_cupom: string
  data_venda: string
  valor_total: number
  valor_desconto: number
  filial_id?: string
  caixa_id?: string
  operadores: { nome: string }
  filiais?: { nome: string; codigo: string }
  caixas?: { numero: number; filial_id: string }
  vendas_itens: Array<{ quantidade: number; preco_final: number }>
  vendas_pagamentos: Array<{
    valor: number
    formas_pagamento: { descricao: string }
  }>
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

export function RelatorioVendasInterface({
  vendas,
  dataInicio,
  dataFim,
  filiais = [],
  filialSelecionada = "",
}: {
  vendas: Venda[]
  dataInicio: string
  dataFim: string
  filiais?: Filial[]
  filialSelecionada?: string
}) {
  useBlockBrowserKeys()
  const router = useRouter()
  const [inicio, setInicio] = useState(dataInicio)
  const [fim, setFim] = useState(dataFim)
  const [filialFiltro, setFilialFiltro] = useState<string>(filialSelecionada || "todas")

  // As vendas já vêm filtradas do servidor quando uma filial é selecionada
  const vendasFiltradas = vendas

  const totalVendas = vendasFiltradas.reduce((sum, v) => sum + Number(v.valor_total), 0)
  const totalDescontos = vendasFiltradas.reduce((sum, v) => sum + Number(v.valor_desconto), 0)
  const totalItens = vendasFiltradas.reduce((sum, v) => sum + v.vendas_itens.reduce((s, i) => s + Number(i.quantidade), 0), 0)
  const ticketMedio = vendasFiltradas.length > 0 ? totalVendas / vendasFiltradas.length : 0

  const vendasPorDia = vendasFiltradas.reduce(
    (acc, venda) => {
      const data = new Date(venda.data_venda).toLocaleDateString("pt-BR")
      if (!acc[data]) acc[data] = { total: 0, quantidade: 0 }
      acc[data].total += Number(venda.valor_total)
      acc[data].quantidade += 1
      return acc
    },
    {} as Record<string, { total: number; quantidade: number }>,
  )

  const handleFiltrar = (e: React.FormEvent) => {
    e.preventDefault()
    // Incluir filial na URL para filtrar no servidor (IMPORTANTE!)
    const filialParam = filialFiltro && filialFiltro !== "todas" ? `&filialId=${filialFiltro}` : ""
    router.push(`/relatorios/vendas?dataInicio=${inicio}&dataFim=${fim}${filialParam}`)
  }

  const exportarCSV = () => {
    const headers = ["Data", "Cupom", "Operador", "Valor", "Desconto", "Itens", "Forma Pagamento"]
    const rows = vendas.map((v) => [
      new Date(v.data_venda).toLocaleString("pt-BR"),
      v.numero_cupom || "-",
      v.operadores?.nome || "-",
      v.valor_total.toFixed(2),
      v.valor_desconto.toFixed(2),
      v.vendas_itens.length,
      v.vendas_pagamentos.map((p) => p.formas_pagamento.descricao).join("; "),
    ])

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `vendas_${inicio}_${fim}.csv`
    a.click()
  }

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <Card>
        <CardHeader>
          <CardTitle>Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleFiltrar} className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[150px] space-y-2">
              <Label htmlFor="dataInicio">Data Início</Label>
              <Input id="dataInicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </div>
            <div className="flex-1 min-w-[150px] space-y-2">
              <Label htmlFor="dataFim">Data Fim</Label>
              <Input id="dataFim" type="date" value={fim} onChange={(e) => setFim(e.target.value)} />
            </div>
            <div className="flex-1 min-w-[200px] space-y-2">
              <Label htmlFor="filial">Filial</Label>
              <select
                id="filial"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                value={filialFiltro}
                onChange={(e) => setFilialFiltro(e.target.value)}
              >
              <option value="todas">Todas as Filiais</option>
              {filiais.map((f) => (
                <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
              ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit">Filtrar</Button>
              <Button type="button" variant="outline" onClick={exportarCSV}>
                <Download className="mr-2 h-4 w-4" />
                Exportar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Cards resumo */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Total de Vendas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-green-600" />
              <span className="text-2xl font-bold text-green-600">R$ {totalVendas.toFixed(2).replace(".", ",")}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Quantidade</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-blue-600" />
              <span className="text-2xl font-bold">{vendasFiltradas.length}</span>
            </div>
            <p className="text-sm text-gray-500">{totalItens.toFixed(0)} itens</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Ticket Médio</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-purple-600" />
              <span className="text-2xl font-bold">R$ {ticketMedio.toFixed(2).replace(".", ",")}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-600">Descontos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-2xl font-bold text-orange-600">
                R$ {totalDescontos.toFixed(2).replace(".", ",")}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Vendas por dia */}
      <Card>
        <CardHeader>
          <CardTitle>Vendas por Dia</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Object.entries(vendasPorDia).map(([data, info]) => (
              <div key={data} className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="font-semibold">{data}</p>
                  <p className="text-sm text-gray-600">{info.quantidade} vendas</p>
                </div>
                <span className="text-xl font-bold">R$ {info.total.toFixed(2).replace(".", ",")}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Lista de vendas */}
      <Card>
        <CardHeader>
          <CardTitle>Detalhamento de Vendas</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data/Hora</TableHead>
                <TableHead>Cupom</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead>Caixa</TableHead>
                <TableHead>Operador</TableHead>
                <TableHead className="text-right">Valor</TableHead>
                <TableHead className="text-right">Desconto</TableHead>
                <TableHead>Itens</TableHead>
                <TableHead>Pagamento</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vendasFiltradas.map((venda) => (
                <TableRow key={venda.id}>
                  <TableCell>{new Date(venda.data_venda).toLocaleString("pt-BR")}</TableCell>
                  <TableCell>{venda.numero_cupom || "-"}</TableCell>
                  <TableCell className="text-blue-600">{venda.filiais?.nome || "-"}</TableCell>
                  <TableCell>Cx {venda.caixas?.numero || "-"}</TableCell>
                  <TableCell>{venda.operadores?.nome || "-"}</TableCell>
                  <TableCell className="text-right font-semibold">
                    R$ {Number(venda.valor_total).toFixed(2).replace(".", ",")}
                  </TableCell>
                  <TableCell className="text-right text-orange-600">
                    {Number(venda.valor_desconto) > 0
                      ? `R$ ${Number(venda.valor_desconto).toFixed(2).replace(".", ",")}`
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{venda.vendas_itens.length} itens</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {venda.vendas_pagamentos.map((pag, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs">
                          {pag.formas_pagamento.descricao}
                        </Badge>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {vendasFiltradas.length === 0 && <p className="py-8 text-center text-gray-500">Nenhuma venda encontrada no período</p>}
        </CardContent>
      </Card>
    </div>
  )
}
