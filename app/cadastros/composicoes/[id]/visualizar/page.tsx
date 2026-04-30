"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Package, Calendar, TrendingUp, Edit, Loader2 } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  preco_custo: number
  imagem_url?: string
}

interface ItemCombo {
  quantidade: number
  preco_unitario: number
  valor_item: number
  produtos: Produto
}

interface Composicao {
  id: number
  codigo: string
  nome: string
  descricao: string
  desconto_percentual: number
  desconto_valor: number
  valor_original: number
  valor_combo: number
  destaque: boolean
  ativa: boolean
  data_inicio: string
  data_fim: string
}

export default function VisualizarComposicaoPage() {
  const params = useParams()
  const id = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [composicao, setComposicao] = useState<Composicao | null>(null)
  const [itens, setItens] = useState<ItemCombo[]>([])
  const [error, setError] = useState<string | null>(null)
  
  const supabase = createBrowserClient()

  useEffect(() => {
    async function carregarDados() {
      try {
        // Carregar composição
        const { data: comp, error: errorComp } = await supabase
          .from("composicoes")
          .select("*")
          .eq("id", id)
          .single()
        
        if (errorComp || !comp) {
          setError("Composição não encontrada")
          setLoading(false)
          return
        }
        
        setComposicao(comp)
        
        // Carregar itens
        const { data: itensData } = await supabase
          .from("composicoes_itens")
          .select(`
            quantidade,
            preco_unitario,
            valor_item,
            produtos (
              id,
              codigo,
              descricao,
              preco_venda,
              preco_custo,
              imagem_url
            )
          `)
          .eq("composicao_id", id)
          .order("ordem")
        
        if (itensData) {
          setItens(itensData as any)
        }
        
        setLoading(false)
      } catch (err) {
        console.error("Erro ao carregar:", err)
        setError("Erro ao carregar dados")
        setLoading(false)
      }
    }
    
    carregarDados()
  }, [id, supabase])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error || !composicao) {
    return (
      <div className="container mx-auto p-6">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-6 text-center">
            <p className="text-destructive mb-4">{error || "Composição não encontrada"}</p>
            <Link href="/cadastros/composicoes">
              <Button>Voltar</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  const totalCusto = itens.reduce((acc, item) => {
    const custo = item.produtos?.preco_custo || 0
    return acc + custo * item.quantidade
  }, 0)
  
  const totalVenda = itens.reduce((acc, item) => acc + (item.valor_item || 0), 0)
  const lucro = (composicao.valor_combo || totalVenda) - totalCusto
  const margem = composicao.valor_combo > 0 ? (lucro / composicao.valor_combo) * 100 : 0
  const economia = totalVenda - (composicao.valor_combo || totalVenda)

  return (
    <div className="container mx-auto p-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/cadastros/composicoes">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{composicao.nome}</h1>
              {composicao.ativa ? (
                <Badge className="bg-green-500">Ativa</Badge>
              ) : (
                <Badge variant="secondary">Inativa</Badge>
              )}
              {composicao.destaque && (
                <Badge className="bg-amber-500">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  Destaque
                </Badge>
              )}
            </div>
            <p className="text-muted-foreground">Código: {composicao.codigo}</p>
          </div>
        </div>
        <Link href={`/cadastros/composicoes/${id}`}>
          <Button>
            <Edit className="h-4 w-4 mr-2" />
            Editar
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Informações do Combo */}
        <div className="lg:col-span-2 space-y-6">
          {/* Descrição */}
          {composicao.descricao && (
            <Card>
              <CardHeader>
                <CardTitle>Descrição</CardTitle>
              </CardHeader>
              <CardContent>
                <p>{composicao.descricao}</p>
              </CardContent>
            </Card>
          )}

          {/* Período de Vigência */}
          {(composicao.data_inicio || composicao.data_fim) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Período de Vigência
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-8">
                  {composicao.data_inicio && (
                    <div>
                      <p className="text-sm text-muted-foreground">Início</p>
                      <p className="font-medium">{new Date(composicao.data_inicio).toLocaleDateString("pt-BR")}</p>
                    </div>
                  )}
                  {composicao.data_fim && (
                    <div>
                      <p className="text-sm text-muted-foreground">Fim</p>
                      <p className="font-medium">{new Date(composicao.data_fim).toLocaleDateString("pt-BR")}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Produtos do Combo */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Produtos do Combo ({itens.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {itens.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">Nenhum produto adicionado ao combo</p>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-3 font-medium">Produto</th>
                        <th className="text-center p-3 font-medium">Qtd</th>
                        <th className="text-right p-3 font-medium">Preço Un.</th>
                        <th className="text-right p-3 font-medium">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itens.map((item, idx) => (
                        <tr key={idx} className="border-t">
                          <td className="p-3">
                            <div className="flex items-center gap-3">
                              {item.produtos?.imagem_url ? (
                                <img 
                                  src={item.produtos.imagem_url || "/placeholder.svg"} 
                                  alt={item.produtos.descricao}
                                  className="w-10 h-10 object-cover rounded"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                                  <Package className="h-5 w-5 text-muted-foreground" />
                                </div>
                              )}
                              <div>
                                <p className="font-medium">{item.produtos?.descricao}</p>
                                <p className="text-xs text-muted-foreground">{item.produtos?.codigo}</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-center font-medium">{item.quantidade}</td>
                          <td className="p-3 text-right">
                            {(item.preco_unitario || item.produtos?.preco_venda || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </td>
                          <td className="p-3 text-right font-medium">
                            {(item.valor_item || (item.preco_unitario || item.produtos?.preco_venda || 0) * item.quantidade).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-muted">
                      <tr className="border-t">
                        <td colSpan={3} className="p-3 text-right font-medium">Total:</td>
                        <td className="p-3 text-right font-bold">
                          {totalVenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Resumo de Valores */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Resumo de Valores</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Valor Original:</span>
                <span className="line-through text-muted-foreground">
                  {totalVenda.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              
              {(composicao.desconto_percentual > 0 || composicao.desconto_valor > 0) && (
                <div className="flex justify-between text-green-600">
                  <span>Desconto:</span>
                  <span>
                    {composicao.desconto_percentual > 0 
                      ? `${composicao.desconto_percentual}%` 
                      : composicao.desconto_valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
                    }
                  </span>
                </div>
              )}
              
              <div className="flex justify-between text-lg font-bold border-t pt-4">
                <span>Valor do Combo:</span>
                <span className="text-primary">
                  {(composicao.valor_combo || totalVenda).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              
              {economia > 0 && (
                <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg text-center">
                  <p className="text-sm text-green-600">Economia para o cliente</p>
                  <p className="text-xl font-bold text-green-600">
                    {economia.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Análise de Margem</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Custo Total:</span>
                <span>{totalCusto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Lucro:</span>
                <span className={lucro >= 0 ? "text-green-600" : "text-red-600"}>
                  {lucro.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Margem:</span>
                <span className={margem >= 0 ? "text-green-600" : "text-red-600"}>
                  {margem.toFixed(2)}%
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
