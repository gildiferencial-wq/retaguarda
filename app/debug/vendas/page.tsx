"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

export default function DebugVendasPage() {
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  async function carregarDados() {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch("/api/debug/vendas-teste")
      if (!response.ok) {
        throw new Error(`Erro ${response.status}: ${response.statusText}`)
      }
      const json = await response.json()
      setData(json)
    } catch (err: any) {
      setError(err.message || "Erro ao carregar dados")
    }
    setLoading(false)
  }

  useEffect(() => {
    carregarDados()
  }, [])

  const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Debug - Comparativo de Vendas</h1>
        <p className="text-muted-foreground mb-6">Comparando vendas com adminClient vs cliente normal (RLS)</p>

        <Button onClick={carregarDados} disabled={loading} className="mb-6">
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Recarregar Dados
        </Button>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            {error}
          </div>
        )}

        {data && (
          <>
            <Card className="mb-6">
              <CardHeader>
                <CardTitle>Periodo: {data.periodo?.inicio} a {data.periodo?.fim}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-green-100 p-4 rounded">
                    <p className="text-sm text-green-700">Admin (sem RLS)</p>
                    <p className="text-2xl font-bold text-green-800">{data.totais?.admin}</p>
                  </div>
                  <div className="bg-blue-100 p-4 rounded">
                    <p className="text-sm text-blue-700">Normal (com RLS)</p>
                    <p className="text-2xl font-bold text-blue-800">{data.totais?.normal}</p>
                  </div>
                  <div className="bg-orange-100 p-4 rounded">
                    <p className="text-sm text-orange-700">Diferenca</p>
                    <p className="text-2xl font-bold text-orange-800">{data.totais?.diferenca}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <h2 className="text-xl font-semibold mb-4">Por Filial</h2>
            
            {data.filiais?.map((f: any) => (
              <Card key={f.filial_id} className="mb-4">
                <CardHeader>
                  <CardTitle className="text-lg">{f.filial}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="bg-green-50 p-3 rounded">
                      <p className="text-xs text-green-600">Admin (sem RLS)</p>
                      <p className="font-bold text-green-700">{f.admin.totalFormatado}</p>
                      <p className="text-xs text-gray-500">{f.admin.qtd} vendas</p>
                    </div>
                    <div className="bg-blue-50 p-3 rounded">
                      <p className="text-xs text-blue-600">Normal (com RLS)</p>
                      <p className="font-bold text-blue-700">{f.normal.totalFormatado}</p>
                      <p className="text-xs text-gray-500">{f.normal.qtd} vendas</p>
                    </div>
                    <div className={`p-3 rounded ${f.diferenca.total !== 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
                      <p className={`text-xs ${f.diferenca.total !== 0 ? 'text-red-600' : 'text-gray-600'}`}>Diferenca</p>
                      <p className={`font-bold ${f.diferenca.total !== 0 ? 'text-red-700' : 'text-gray-700'}`}>{f.diferenca.totalFormatado}</p>
                      <p className="text-xs text-gray-500">{f.diferenca.qtd} vendas</p>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-xs font-semibold mb-2">Vendas por Status (todas, sem filtro de status):</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(f.porStatus || {}).map(([status, info]: [string, any]) => (
                        <div key={status} className="bg-white border px-3 py-1 rounded text-sm">
                          <span className="font-medium">{status}:</span> {info.qtd} vendas, {fmt(info.total)}
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </>
        )}

        {loading && !data && (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
      </div>
    </div>
  )
}
