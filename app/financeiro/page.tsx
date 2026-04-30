"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import Link from "next/link"
import { ArrowLeft, TrendingUp, TrendingDown, Banknote, ScrollText, ShoppingCart, Landmark, Smartphone } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export default function FinanceiroPage() {
  useBlockBrowserKeys()
  const supabase = createBrowserClient()
  const [totalReceber, setTotalReceber] = useState(0)
  const [totalPagar, setTotalPagar] = useState(0)

  useEffect(() => {
    async function carregarDados() {
      const { data: contasReceber } = await supabase.from("contas_receber").select("valor_documento").is("data_baixa", null)
      const { data: contasPagar } = await supabase.from("contas_pagar").select("valor_documento").is("data_pagamento", null)
      setTotalReceber(contasReceber?.reduce((acc, t) => acc + Number(t.valor_documento || 0), 0) || 0)
      setTotalPagar(contasPagar?.reduce((acc, t) => acc + Number(t.valor_documento || 0), 0) || 0)
    }
    carregarDados()
  }, [supabase])

  const menuItems = [
    {
      title: "Contas a Receber",
      description: "Gerencie títulos e recebimentos",
      href: "/financeiro/contas-receber",
      icon: TrendingUp,
      color: "bg-green-500",
      stats: `R$ ${totalReceber.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    },
    {
      title: "Contas a Pagar",
      description: "Gerencie títulos e pagamentos",
      href: "/financeiro/contas-pagar",
      icon: TrendingDown,
      color: "bg-red-500",
      stats: `R$ ${totalPagar.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
    },
    {
      title: "Movimento de Vendas",
      description: "Relatório de vendas por filial",
      href: "/financeiro/movimento-vendas",
      icon: ShoppingCart,
      color: "bg-indigo-500",
    },
    {
      title: "Movimento Diario",
      description: "Movimento de caixa",
      href: "/financeiro/tesouraria",
      icon: Banknote,
      color: "bg-teal-500",
    },
    {
      title: "Extrato de Movimento",
      description: "Relatório de movimentações",
      href: "/financeiro/tesouraria/extrato",
      icon: ScrollText,
      color: "bg-cyan-500",
    },
    {
      title: "Painel Gerencial Mobile",
      description: "QR Code e link para acesso mobile",
      href: "/configuracoes/painel-mobile",
      icon: Smartphone,
      color: "bg-violet-600",
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link href="/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Financeiro</h1>
              <p className="text-sm text-gray-500">Gestão financeira completa</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {/* Menu de Opções */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {menuItems.map((item) => (
            <Link key={item.href} href={item.href}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-lg ${item.color}`}>
                      <item.icon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{item.title}</CardTitle>
                      <CardDescription>{item.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                {item.stats && (
                  <CardContent>
                    <p className="text-lg font-semibold text-gray-700">{item.stats}</p>
                  </CardContent>
                )}
              </Card>
            </Link>
          ))}
        </div>

        {/* Botão Voltar */}
        <div className="mt-8 flex justify-center">
          <Link href="/dashboard">
            <Button variant="outline" size="lg" className="gap-2 bg-transparent">
              <ArrowLeft className="h-4 w-4" />
              Voltar ao Menu Principal
            </Button>
          </Link>
        </div>
      </main>
    </div>
  )
}
