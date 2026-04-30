"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createBrowserClient } from "@/lib/supabase-client"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { 
  DollarSign, 
  ShoppingCart, 
  TrendingUp, 
  Receipt, 
  Package, 
  LogOut,
  RefreshCw
} from "lucide-react"

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface ResumoVendas {
  total_vendas: number
  total_tickets: number
  ticket_medio: number
  total_itens: number
  valor_medio_item: number
  formas_pagamento: {
    forma: string
    total: number
  }[]
}

export default function PainelFinanceiroDashboardPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  
  const [usuario, setUsuario] = useState<{ id: string; nome: string } | null>(null)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("todas")
  const [dataInicio, setDataInicio] = useState(format(new Date(), "yyyy-MM-dd"))
  const [dataFim, setDataFim] = useState(format(new Date(), "yyyy-MM-dd"))
  const [resumo, setResumo] = useState<ResumoVendas | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Verificar autenticação
    const usuarioSalvo = sessionStorage.getItem("painel_financeiro_usuario")
    if (!usuarioSalvo) {
      router.push("/painel-financeiro")
      return
    }
    setUsuario(JSON.parse(usuarioSalvo))
    carregarFiliais()
  }, [])

  useEffect(() => {
    if (usuario) {
      carregarResumo()
    }
  }, [usuario, filialSelecionada, dataInicio, dataFim])

  const carregarFiliais = async () => {
    const { data } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("ativa", true)
      .order("codigo")
    
    setFiliais(data || [])
  }

  const carregarResumo = async () => {
    setLoading(true)
    try {
      // Query base para vendas
      let queryVendas = supabase
        .from("vendas")
        .select("id, total, filial_id")
        .eq("status", "FINALIZADO")
        .gte("data_venda", `${dataInicio}T00:00:00`)
        .lte("data_venda", `${dataFim}T23:59:59`)

      if (filialSelecionada !== "todas") {
        queryVendas = queryVendas.eq("filial_id", filialSelecionada)
      }

      const { data: vendas } = await queryVendas

      // Query para itens vendidos
      let queryItens = supabase
        .from("vendas_itens")
        .select("quantidade, valor_total, vendas!inner(status, data_venda, filial_id)")
        .eq("vendas.status", "FINALIZADO")
        .gte("vendas.data_venda", `${dataInicio}T00:00:00`)
        .lte("vendas.data_venda", `${dataFim}T23:59:59`)

      if (filialSelecionada !== "todas") {
        queryItens = queryItens.eq("vendas.filial_id", filialSelecionada)
      }

      const { data: itens } = await queryItens

      // Query para formas de pagamento
      let queryPagamentos = supabase
        .from("vendas_pagamentos")
        .select("valor, forma_pagamento:formas_pagamento(descricao), vendas!inner(status, data_venda, filial_id)")
        .eq("vendas.status", "FINALIZADO")
        .gte("vendas.data_venda", `${dataInicio}T00:00:00`)
        .lte("vendas.data_venda", `${dataFim}T23:59:59`)

      if (filialSelecionada !== "todas") {
        queryPagamentos = queryPagamentos.eq("vendas.filial_id", filialSelecionada)
      }

      const { data: pagamentos } = await queryPagamentos

      // Calcular resumo
      const totalVendas = vendas?.reduce((acc, v) => acc + Number(v.total || 0), 0) || 0
      const totalTickets = vendas?.length || 0
      const ticketMedio = totalTickets > 0 ? totalVendas / totalTickets : 0
      const totalItens = itens?.reduce((acc, i) => acc + Number(i.quantidade || 0), 0) || 0
      const valorMedioItem = totalItens > 0 ? totalVendas / totalItens : 0

      // Agrupar por forma de pagamento
      const formasPagamento: Record<string, number> = {}
      pagamentos?.forEach((p: any) => {
        const forma = p.forma_pagamento?.descricao || "Outros"
        formasPagamento[forma] = (formasPagamento[forma] || 0) + Number(p.valor || 0)
      })

      setResumo({
        total_vendas: totalVendas,
        total_tickets: totalTickets,
        ticket_medio: ticketMedio,
        total_itens: totalItens,
        valor_medio_item: valorMedioItem,
        formas_pagamento: Object.entries(formasPagamento).map(([forma, total]) => ({
          forma,
          total: total as number
        })).sort((a, b) => b.total - a.total)
      })
    } catch (error) {
      console.error("Erro ao carregar resumo:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    sessionStorage.removeItem("painel_financeiro_usuario")
    router.push("/painel-financeiro")
  }

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  if (!usuario) return null

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-blue-900 text-white p-4 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <DollarSign className="h-6 w-6" />
            <div>
              <h1 className="font-bold">Painel Financeiro</h1>
              <p className="text-xs text-blue-200">{usuario.nome}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} className="text-white hover:bg-blue-800">
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Filtros */}
      <div className="p-4 bg-white border-b shadow-sm">
        <div className="flex flex-wrap gap-3">
          <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Filial" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas Filiais</SelectItem>
              {filiais.map((f) => (
                <SelectItem key={f.id} value={f.id}>
                  {f.codigo} - {f.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          />
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          />
          <Button variant="outline" size="sm" onClick={carregarResumo} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Cards Resumo */}
      <div className="p-4 space-y-4">
        {/* Total de Vendas */}
        <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm opacity-90">Total de Vendas</p>
                <p className="text-3xl font-bold">{formatCurrency(resumo?.total_vendas || 0)}</p>
              </div>
              <TrendingUp className="h-10 w-10 opacity-50" />
            </div>
          </CardContent>
        </Card>

        {/* Grid de métricas */}
        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                  <Receipt className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Tickets</p>
                  <p className="text-xl font-bold">{resumo?.total_tickets || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                  <ShoppingCart className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Ticket Médio</p>
                  <p className="text-xl font-bold">{formatCurrency(resumo?.ticket_medio || 0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-orange-100 flex items-center justify-center">
                  <Package className="h-5 w-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Itens Vendidos</p>
                  <p className="text-xl font-bold">{resumo?.total_itens || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center">
                  <DollarSign className="h-5 w-5 text-teal-600" />
                </div>
                <div>
                  <p className="text-xs text-gray-500">Valor Médio/Item</p>
                  <p className="text-xl font-bold">{formatCurrency(resumo?.valor_medio_item || 0)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Formas de Pagamento */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Formas de Pagamento</CardTitle>
          </CardHeader>
          <CardContent>
            {resumo?.formas_pagamento && resumo.formas_pagamento.length > 0 ? (
              <div className="space-y-3">
                {resumo.formas_pagamento.map((fp, index) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">{fp.forma}</span>
                    <span className="font-semibold">{formatCurrency(fp.total)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-4">Nenhum pagamento no período</p>
            )}
          </CardContent>
        </Card>

        {/* Link para Movimento de Vendas detalhado */}
        <Button 
          variant="outline" 
          className="w-full bg-transparent" 
          onClick={() => router.push("/financeiro/movimento-vendas")}
        >
          Ver Movimento de Vendas Detalhado
        </Button>
      </div>
    </div>
  )
}
