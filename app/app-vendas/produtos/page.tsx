"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Search, ArrowLeft, Package, AlertCircle } from "lucide-react"
import Link from "next/link"

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  imagens: string[] | null
}

interface EstoqueProduto {
  quantidade_disponivel: number
  quantidade_reservada: number
}

export default function ProdutosPage() {
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [estoque, setEstoque] = useState<Record<string, EstoqueProduto>>({})
  const [busca, setBusca] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadProdutos()
  }, [])

  async function loadProdutos() {
    const supabase = createClient()

    // Buscar empresa_id do representante logado
    const repData = localStorage.getItem("representante_app")
    
    if (!repData) {
      setLoading(false)
      return
    }
    
    const representante = JSON.parse(repData)
    const empresaId = representante.empresa_id

    if (!empresaId) {
      // Se nao tem empresa_id, nao mostra nenhum produto (seguranca)
      setProdutos([])
      setLoading(false)
      return
    }

    // Buscar produtos APENAS da empresa do representante
    const { data: produtosData } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, imagens")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("descricao")

    if (produtosData) {
      setProdutos(produtosData)

      const estoqueData: Record<string, EstoqueProduto> = {}
      for (const produto of produtosData) {
        const { data: est } = await supabase
          .from("estoque_produtos")
          .select("quantidade_disponivel, quantidade_reservada")
          .eq("produto_id", produto.id)
          .single()

        if (est) {
          estoqueData[produto.id] = est
        }
      }
      setEstoque(estoqueData)
    }

    setLoading(false)
  }

  const produtosFiltrados = produtos.filter(
    (p) =>
      p.codigo.toLowerCase().includes(busca.toLowerCase()) || p.descricao.toLowerCase().includes(busca.toLowerCase()),
  )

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
              <h1 className="text-xl font-bold">Produtos</h1>
              <p className="text-sm text-muted-foreground">Catálogo com estoque em tempo real</p>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Busca */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
            <Input
              placeholder="Buscar por código ou descrição..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Lista de Produtos */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {produtosFiltrados.map((produto) => {
            const est = estoque[produto.id]
            const temEstoque = est && est.quantidade_disponivel > 0

            return (
              <Card key={produto.id} className="overflow-hidden">
                {produto.imagens && produto.imagens.length > 0 ? (
                  <div className="relative h-48 bg-gray-100">
                    <img
                      src={produto.imagens[0] || "/placeholder.svg"}
                      alt={produto.descricao}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-48 bg-gradient-to-br from-gray-200 to-gray-300 flex items-center justify-center">
                    <Package className="h-16 w-16 text-gray-400" />
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-start justify-between mb-2">
                    <Badge variant="outline">{produto.codigo}</Badge>
                    {temEstoque ? (
                      <Badge className="bg-green-500">Em estoque</Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1">
                        <AlertCircle className="h-3 w-3" />
                        Indisponível
                      </Badge>
                    )}
                  </div>

                  <h3 className="font-semibold mb-2 line-clamp-2">{produto.descricao}</h3>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-2xl font-bold text-blue-600">R$ {produto.preco_venda.toFixed(2)}</p>
                      {est && (
                        <p className="text-sm text-muted-foreground">
                          Disponível: {est.quantidade_disponivel.toFixed(0)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>

        {produtosFiltrados.length === 0 && !loading && (
          <div className="text-center py-12">
            <Package className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg text-muted-foreground">Nenhum produto encontrado</p>
          </div>
        )}
      </div>
    </div>
  )
}
