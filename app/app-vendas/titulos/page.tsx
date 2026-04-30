"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, FileText, AlertCircle, CheckCircle } from "lucide-react"
import Link from "next/link"

interface Titulo {
  id: number
  cliente_id: number
  valor: number
  dias_atraso: number
  documento: string
  data_pagamento: string
  clientes: {
    razao_social: string
  }
}

export default function TitulosPage() {
  const [titulos, setTitulos] = useState<Titulo[]>([])
  const [representanteId, setRepresentanteId] = useState<number | null>(null)

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (repData) {
      const rep = JSON.parse(repData)
      setRepresentanteId(rep.id)
      loadTitulos(rep.id)
    }
  }, [])

  async function loadTitulos(repId: number) {
    const supabase = createClient()

    // Buscar clientes do representante
    const { data: clientesRep } = await supabase
      .from("clientes_representantes")
      .select("cliente_id")
      .eq("representante_id", repId)
      .eq("ativo", true)

    if (!clientesRep || clientesRep.length === 0) {
      setTitulos([])
      return
    }

    const clienteIds = clientesRep.map((c) => c.cliente_id)

    // Buscar títulos dos clientes
    const { data } = await supabase
      .from("historico_pagamentos")
      .select(`
        *,
        clientes(razao_social)
      `)
      .in("cliente_id", clienteIds)
      .order("data_pagamento", { ascending: false })

    if (data) {
      setTitulos(data as any)
    }
  }

  const titulosEmAberto = titulos.filter((t) => t.dias_atraso >= 0)
  const totalEmAberto = titulosEmAberto.reduce((sum, t) => sum + t.valor, 0)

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
              <h1 className="text-xl font-bold">Títulos em Aberto</h1>
              <p className="text-sm text-muted-foreground">Contas a receber dos seus clientes</p>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Resumo */}
        <Card className="p-6 mb-6 bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-blue-100">Total em Aberto</p>
              <p className="text-4xl font-bold mt-2">R$ {totalEmAberto.toFixed(2)}</p>
            </div>
            <FileText className="h-16 w-16 text-blue-200" />
          </div>
        </Card>

        {/* Lista de Títulos */}
        <div className="space-y-4">
          {titulosEmAberto.map((titulo) => {
            const vencido = titulo.dias_atraso > 0

            return (
              <Card key={titulo.id} className={vencido ? "border-red-300" : ""}>
                <div className="p-6">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold">{titulo.clientes.razao_social}</h3>
                      <p className="text-sm text-muted-foreground">Doc: {titulo.documento || "N/A"}</p>
                    </div>
                    {vencido ? (
                      <Badge variant="destructive" className="gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Vencido há {titulo.dias_atraso} dias
                      </Badge>
                    ) : (
                      <Badge className="bg-green-500 gap-1">
                        <CheckCircle className="h-3 w-3" />
                        Em dia
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">Vencimento</p>
                      <p className="font-semibold">{new Date(titulo.data_pagamento).toLocaleDateString("pt-BR")}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">Valor</p>
                      <p className="text-2xl font-bold text-blue-600">R$ {titulo.valor.toFixed(2)}</p>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>

        {titulosEmAberto.length === 0 && (
          <div className="text-center py-12">
            <FileText className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg text-muted-foreground">Nenhum título em aberto</p>
          </div>
        )}
      </div>
    </div>
  )
}
