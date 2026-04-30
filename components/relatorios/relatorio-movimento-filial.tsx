"use client"

import { useEffect, useState, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Loader2 } from "lucide-react"

interface Movimentacao {
  id: string
  produto_id: string
  filial_id?: string
  tipo: string
  quantidade: number
  created_at: string
  origem?: string
  produtos?: {
    id: string
    codigo: string
    descricao: string
    preco_custo: number
    estoque_atual: number
  }
}

interface Props {
  empresaId: string
  filialId?: string
  filialNome: string
  produtoIds?: string[]
}

export function RelatorioMovimentoFilial({ empresaId, filialId, filialNome, produtoIds }: Props) {
  const [loading, setLoading] = useState(true)
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const carregarDados = async () => {
      setLoading(true)
      setError(null)
      
      const supabase = createClient()
      
      try {
        let query = supabase
          .from("estoque_historico")
          .select(`
            id,
            produto_id,
            filial_id,
            tipo,
            quantidade,
            created_at,
            origem,
            produtos (id, codigo, descricao, preco_custo, estoque_atual)
          `)
          .eq("empresa_id", empresaId)
          .order("created_at", { ascending: false })
        
        if (filialId) {
          query = query.eq("filial_id", filialId)
        }
        if (produtoIds && produtoIds.length > 0) {
          query = query.in("produto_id", produtoIds)
        }
        
        const { data, error: queryError } = await query.limit(5000)
        
        if (queryError) throw queryError
        
        setMovimentacoes(data || [])
      } catch (err: any) {
        console.error("Erro ao carregar dados:", err)
        setError(err.message || "Erro ao carregar dados")
      } finally {
        setLoading(false)
      }
    }
    
    carregarDados()
  }, [empresaId, filialId, produtoIds])

  // Agrupar por produto e calcular totais
  const produtosMovimentados = useMemo(() => {
    const mapa: Record<string, {
      produto: { codigo: string; descricao: string; preco_custo: number }
      totalEntradas: number
      totalSaidas: number
      valorCustoEntradas: number
      valorCustoSaidas: number
    }> = {}

    movimentacoes.forEach(mov => {
      if (!mov.produtos) return
      
      const produtoId = mov.produto_id
      const custo = Number(mov.produtos.preco_custo) || 0
      const qtd = Math.abs(Number(mov.quantidade))
      
      if (!mapa[produtoId]) {
        mapa[produtoId] = {
          produto: mov.produtos,
          totalEntradas: 0,
          totalSaidas: 0,
          valorCustoEntradas: 0,
          valorCustoSaidas: 0
        }
      }
      
      if (Number(mov.quantidade) > 0) {
        mapa[produtoId].totalEntradas += qtd
        mapa[produtoId].valorCustoEntradas += qtd * custo
      } else {
        mapa[produtoId].totalSaidas += qtd
        mapa[produtoId].valorCustoSaidas += qtd * custo
      }
    })

    return Object.values(mapa).sort((a, b) => 
      a.produto.codigo.localeCompare(b.produto.codigo)
    )
  }, [movimentacoes])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
  }

  // Calcular totais gerais
  const totais = useMemo(() => {
    return produtosMovimentados.reduce((acc, p) => ({
      entradas: acc.entradas + p.totalEntradas,
      saidas: acc.saidas + p.totalSaidas,
      valorEntradas: acc.valorEntradas + p.valorCustoEntradas,
      valorSaidas: acc.valorSaidas + p.valorCustoSaidas
    }), { entradas: 0, saidas: 0, valorEntradas: 0, valorSaidas: 0 })
  }, [produtosMovimentados])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Carregando movimentações...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-600 rounded-lg">
        <p>Erro: {error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="mb-4 p-3 bg-primary/10 rounded-lg flex items-center justify-between">
        <p className="font-medium">Filial: {filialNome}</p>
        <p className="text-sm text-muted-foreground">
          {produtosMovimentados.length} produtos com movimentação
        </p>
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="p-3 bg-green-50 rounded-lg border border-green-200">
          <p className="text-xs text-green-700 font-medium">Total Entradas</p>
          <p className="text-lg font-bold text-green-600">{totais.entradas.toFixed(2)} un</p>
          <p className="text-sm text-green-700">{formatCurrency(totais.valorEntradas)}</p>
        </div>
        <div className="p-3 bg-red-50 rounded-lg border border-red-200">
          <p className="text-xs text-red-700 font-medium">Total Saídas</p>
          <p className="text-lg font-bold text-red-600">{totais.saidas.toFixed(2)} un</p>
          <p className="text-sm text-red-700">{formatCurrency(totais.valorSaidas)}</p>
        </div>
        <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-xs text-blue-700 font-medium">Saldo Movimento</p>
          <p className="text-lg font-bold text-blue-600">
            {(totais.entradas - totais.saidas).toFixed(2)} un
          </p>
          <p className="text-sm text-blue-700">
            {formatCurrency(totais.valorEntradas - totais.valorSaidas)}
          </p>
        </div>
        <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
          <p className="text-xs text-gray-700 font-medium">Total Movimentações</p>
          <p className="text-lg font-bold text-gray-700">{movimentacoes.length}</p>
          <p className="text-sm text-gray-600">{produtosMovimentados.length} produtos</p>
        </div>
      </div>

      {/* Tabela de Produtos Movimentados */}
      {produtosMovimentados.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground border rounded-lg">
          <p>Nenhuma movimentação encontrada para esta filial.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-3 py-2 text-left font-medium">Código</th>
                <th className="px-3 py-2 text-left font-medium">Produto</th>
                <th className="px-3 py-2 text-right font-medium">Custo Unit.</th>
                <th className="px-3 py-2 text-right font-medium text-green-700">Entradas</th>
                <th className="px-3 py-2 text-right font-medium text-green-700">Valor Entradas</th>
                <th className="px-3 py-2 text-right font-medium text-red-700">Saídas</th>
                <th className="px-3 py-2 text-right font-medium text-red-700">Valor Saídas</th>
                <th className="px-3 py-2 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {produtosMovimentados.map((p, idx) => {
                const saldo = p.totalEntradas - p.totalSaidas
                const valorSaldo = p.valorCustoEntradas - p.valorCustoSaidas
                
                return (
                  <tr key={idx} className="border-b hover:bg-muted/30">
                    <td className="px-3 py-2 font-mono">{p.produto.codigo}</td>
                    <td className="px-3 py-2">{p.produto.descricao}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground">
                      {formatCurrency(p.produto.preco_custo)}
                    </td>
                    <td className="px-3 py-2 text-right text-green-600 font-medium">
                      {p.totalEntradas > 0 ? `+${p.totalEntradas.toFixed(2)}` : "-"}
                    </td>
                    <td className="px-3 py-2 text-right text-green-600">
                      {p.valorCustoEntradas > 0 ? formatCurrency(p.valorCustoEntradas) : "-"}
                    </td>
                    <td className="px-3 py-2 text-right text-red-600 font-medium">
                      {p.totalSaidas > 0 ? `-${p.totalSaidas.toFixed(2)}` : "-"}
                    </td>
                    <td className="px-3 py-2 text-right text-red-600">
                      {p.valorCustoSaidas > 0 ? formatCurrency(p.valorCustoSaidas) : "-"}
                    </td>
                    <td className={`px-3 py-2 text-right font-medium ${saldo >= 0 ? "text-green-600" : "text-red-600"}`}>
                      {saldo.toFixed(2)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/50 font-medium">
                <td colSpan={3} className="px-3 py-2">
                  Total: {produtosMovimentados.length} produtos
                </td>
                <td className="px-3 py-2 text-right text-green-600">
                  +{totais.entradas.toFixed(2)}
                </td>
                <td className="px-3 py-2 text-right text-green-600">
                  {formatCurrency(totais.valorEntradas)}
                </td>
                <td className="px-3 py-2 text-right text-red-600">
                  -{totais.saidas.toFixed(2)}
                </td>
                <td className="px-3 py-2 text-right text-red-600">
                  {formatCurrency(totais.valorSaidas)}
                </td>
                <td className={`px-3 py-2 text-right ${(totais.entradas - totais.saidas) >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {(totais.entradas - totais.saidas).toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  )
}
