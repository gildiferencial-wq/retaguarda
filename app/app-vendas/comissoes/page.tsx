"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, TrendingUp, DollarSign, Calendar, CheckCircle, Clock } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"

interface Comissao {
  id: number
  mes_referencia: string
  valor_vendas: number
  percentual_comissao: number
  valor_comissao: number
  status: string
  data_pagamento: string | null
}

export default function ComissoesPage() {
  const [comissoes, setComissoes] = useState<Comissao[]>([])
  const [loading, setLoading] = useState(true)
  const [percentual, setPercentual] = useState(0)
  const [totalPendente, setTotalPendente] = useState(0)
  const [totalPago, setTotalPago] = useState(0)
  const router = useRouter()

  useEffect(() => {
    loadComissoes()
  }, [])

  async function loadComissoes() {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    const representante = JSON.parse(repData)
    const supabase = createClient()

    // Buscar percentual de comissão do representante
    const { data: repInfo } = await supabase
      .from("representantes")
      .select("comissao_percentual")
      .eq("id", representante.id)
      .single()

    if (repInfo) {
      setPercentual(repInfo.comissao_percentual || 0)
    }

    // Buscar comissões do representante
    const { data } = await supabase
      .from("comissoes_representantes")
      .select("*")
      .eq("representante_id", representante.id)
      .order("mes_referencia", { ascending: false })

    if (data) {
      setComissoes(data)
      
      // Calcular totais
      const pendente = data
        .filter(c => c.status !== "pago")
        .reduce((acc, c) => acc + (c.valor_comissao || 0), 0)
      
      const pago = data
        .filter(c => c.status === "pago")
        .reduce((acc, c) => acc + (c.valor_comissao || 0), 0)
      
      setTotalPendente(pendente)
      setTotalPago(pago)
    }

    setLoading(false)
  }

  function getStatusBadge(status: string) {
    switch (status?.toLowerCase()) {
      case "pago":
        return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />Pago</Badge>
      case "pendente":
        return <Badge className="bg-yellow-500"><Clock className="h-3 w-3 mr-1" />Pendente</Badge>
      default:
        return <Badge variant="secondary">{status}</Badge>
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 h-16">
            <Link href="/app-vendas/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold">Minhas Comissões</h1>
              <p className="text-sm text-muted-foreground">Percentual atual: {percentual}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Cards de Resumo */}
        <div className="grid gap-6 md:grid-cols-3 mb-8">
          <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-orange-100">Taxa de Comissão</p>
                  <p className="text-3xl font-bold mt-2">{percentual}%</p>
                </div>
                <TrendingUp className="h-12 w-12 text-orange-200" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-yellow-500 to-yellow-600 text-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-yellow-100">Pendente</p>
                  <p className="text-3xl font-bold mt-2">
                    R$ {totalPendente.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <Clock className="h-12 w-12 text-yellow-200" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-green-100">Total Recebido</p>
                  <p className="text-3xl font-bold mt-2">
                    R$ {totalPago.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <CheckCircle className="h-12 w-12 text-green-200" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lista de Comissões */}
        <Card>
          <CardHeader>
            <CardTitle>Histórico de Comissões</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-12">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
              </div>
            ) : comissoes.length === 0 ? (
              <div className="text-center py-12">
                <DollarSign className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
                <p className="text-lg text-muted-foreground">Nenhuma comissão registrada</p>
                <p className="text-sm text-muted-foreground mt-2">
                  As comissões são geradas automaticamente com base nas suas vendas
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {comissoes.map((comissao) => (
                  <div key={comissao.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span className="font-semibold">{comissao.mes_referencia}</span>
                        {getStatusBadge(comissao.status)}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Vendas: R$ {comissao.valor_vendas?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })} x {comissao.percentual_comissao}%
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-bold text-green-600">
                        R$ {comissao.valor_comissao?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                      {comissao.data_pagamento && (
                        <p className="text-xs text-muted-foreground">
                          Pago em {new Date(comissao.data_pagamento).toLocaleDateString("pt-BR")}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
