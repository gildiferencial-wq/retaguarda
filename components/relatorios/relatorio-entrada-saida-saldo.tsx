"use client"

import { useEffect, useState, useMemo } from "react"
import { createClient } from "@/lib/supabase/client"
import { Loader2, ChevronDown, ChevronUp } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"

interface Movimentacao {
  id: string
  produto_id: string
  filial_id?: string
  tipo: string
  quantidade: number
  saldo_anterior: number
  saldo_posterior: number
  created_at: string
  origem?: string
  origem_id?: string
  numero_lote?: string
  numero_documento?: string
  observacao?: string
  produtos?: {
    id: string
    codigo: string
    codigo_barras?: string
    descricao: string
    preco_custo: number
    estoque_atual: number
  }
}

interface Filial {
  id: string
  nome: string
  codigo?: string
}

interface Props {
  empresaId: string
  dataInicio?: string
  dataFim?: string
  filialId?: string
  produtoIds?: string[]
}

const TIPOS_MOVIMENTO: Record<string, { label: string; cor: string }> = {
  VENDA_PDV: { label: "Venda PDV", cor: "text-red-600" },
  VENDA_BALCAO: { label: "Venda Balcao", cor: "text-red-600" },
  PEDIDO_ONLINE: { label: "Pedido Online", cor: "text-red-600" },
  ENTRADA: { label: "Entrada", cor: "text-green-600" },
  ENTRADA_MANUAL: { label: "Entrada Manual", cor: "text-green-600" },
  ENTRADA_NOTA: { label: "Entrada NF", cor: "text-green-600" },
  SAIDA: { label: "Saida", cor: "text-red-600" },
  SAIDA_MANUAL: { label: "Saida Manual", cor: "text-red-600" },
  INVENTARIO: { label: "Inventario", cor: "text-blue-600" },
  ENTRADA_INVENTARIO: { label: "Inventario", cor: "text-blue-600" },
  AJUSTE_MANUAL: { label: "Ajuste", cor: "text-orange-600" },
  TRANSFERENCIA_SAIDA: { label: "Transf. Saida", cor: "text-purple-600" },
  TRANSFERENCIA_ENTRADA: { label: "Transf. Entrada", cor: "text-purple-600" },
}

export function RelatorioEntradaSaidaSaldo({ empresaId, dataInicio, dataFim, filialId: filialIdProp, produtoIds }: Props) {
  const [loading, setLoading] = useState(true)
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>(filialIdProp || "todas")
  const [estoqueValorizado, setEstoqueValorizado] = useState<{ valor: number; qtd: number; produtos: number }>({ valor: 0, qtd: 0, produtos: 0 })
  const [error, setError] = useState<string | null>(null)
  const [produtosExpandidos, setProdutosExpandidos] = useState<Set<string>>(new Set())

  // Carregar filiais
  useEffect(() => {
    const carregarFiliais = async () => {
      const supabase = createClient()
      const { data } = await supabase
        .from("filiais")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativa", true)
        .order("codigo")
      
      if (data && data.length > 0) {
        setFiliais(data)
      }
    }
    carregarFiliais()
  }, [empresaId])

  useEffect(() => {
    const carregarDados = async () => {
      setLoading(true)
      setError(null)
      
      const supabase = createClient()
      
      try {
        // 1. Buscar estoque valorizado
        let valorEstoque = 0
        let qtdEstoque = 0
        let qtdProdutos = 0

        if (filialSelecionada && filialSelecionada !== "todas") {
          // Estoque da filial especifica via estoque_filiais
          const allEstoque: any[] = []
          let offset = 0
          while (true) {
            const { data } = await supabase
              .from("estoque_filiais")
              .select("quantidade, custo_medio, produto:produtos(preco_custo)")
              .eq("filial_id", filialSelecionada)
              .neq("quantidade", 0)
              .range(offset, offset + 999)
            if (!data || data.length === 0) break
            allEstoque.push(...data)
            if (data.length < 1000) break
            offset += 1000
          }
          valorEstoque = allEstoque.reduce((acc, ef: any) => acc + (Number(ef.quantidade) * Number(ef.custo_medio || ef.produto?.preco_custo || 0)), 0)
          qtdEstoque = allEstoque.reduce((acc, ef: any) => acc + Number(ef.quantidade), 0)
          qtdProdutos = allEstoque.length
        } else {
          // Todas: usar produtos.estoque_atual (global)
          let offset = 0
          while (true) {
            const { data } = await supabase
              .from("produtos")
              .select("estoque_atual, preco_custo")
              .eq("empresa_id", empresaId)
              .neq("estoque_atual", 0)
              .range(offset, offset + 999)
            if (!data || data.length === 0) break
            for (const p of data) {
              valorEstoque += Number(p.estoque_atual) * Number(p.preco_custo || 0)
              qtdEstoque += Number(p.estoque_atual)
              qtdProdutos++
            }
            if (data.length < 1000) break
            offset += 1000
          }
        }
        
        setEstoqueValorizado({ valor: valorEstoque, qtd: qtdEstoque, produtos: qtdProdutos })
        
        // 2. Buscar movimentações
        let queryMov = supabase
          .from("estoque_historico")
          .select(`
            id,
            produto_id,
            filial_id,
            tipo,
            quantidade,
            saldo_anterior,
            saldo_posterior,
            created_at,
            origem,
            origem_id,
            numero_documento,
            observacao,
            numero_lote,
            produtos (id, codigo, codigo_barras, descricao, preco_custo, estoque_atual)
          `)
          .eq("empresa_id", empresaId)
          .order("created_at", { ascending: true })
        
        if (filialSelecionada && filialSelecionada !== "todas") {
          queryMov = queryMov.eq("filial_id", filialSelecionada)
        }

        // Filtrar por produto se informado (do filtro de secao/grupo/subgrupo)
        if (produtoIds && produtoIds.length > 0 && produtoIds.length <= 500) {
          queryMov = queryMov.in("produto_id", produtoIds)
        }

        // Filtrar por período se informado
        if (dataInicio) {
          queryMov = queryMov.gte("created_at", `${dataInicio}T00:00:00`)
        }
        if (dataFim) {
          queryMov = queryMov.lte("created_at", `${dataFim}T23:59:59`)
        }
        
        const { data: movData, error: queryError } = await queryMov.limit(10000)
        
        if (queryError) throw queryError
        
        setMovimentacoes(movData || [])
      } catch (err: any) {
        console.error("Erro ao carregar dados:", err)
        setError(err.message || "Erro ao carregar dados")
      } finally {
        setLoading(false)
      }
    }
    
    carregarDados()
  }, [empresaId, filialSelecionada, dataInicio, dataFim, produtoIds])

  // Agrupar movimentacoes por produto + filial (cada filial separada)
  const movimentacoesPorProduto = useMemo(() => {
    const mapa: Record<string, {
      produto: { id: string; codigo: string; codigo_barras?: string; descricao: string; preco_custo: number; estoque_atual: number }
      movimentacoes: Movimentacao[]
      saldoInicial: number
      saldoFinal: number
      totalEntradas: number
      totalSaidas: number
      filialId?: string
    }> = {}

    movimentacoes.forEach(mov => {
      if (!mov.produtos) return
      
      // Agrupar por produto + filial para separar movimentacoes de cada filial
      const chave = `${mov.produto_id}_${mov.filial_id || "sem"}`
      
      if (!mapa[chave]) {
        mapa[chave] = {
          produto: mov.produtos,
          movimentacoes: [],
          saldoInicial: 0,
          saldoFinal: 0,
          totalEntradas: 0,
          totalSaidas: 0,
          filialId: mov.filial_id
        }
      }
      
      mapa[chave].movimentacoes.push(mov)
      
      // Calcular totais
      const qtd = Math.abs(Number(mov.quantidade))
      if (Number(mov.quantidade) > 0) {
        mapa[chave].totalEntradas += qtd
      } else {
        mapa[chave].totalSaidas += qtd
      }
    })

    // Ordenar movimentacoes de cada grupo por data e recalcular saldos sequencialmente
    Object.values(mapa).forEach(item => {
      item.movimentacoes.sort((a, b) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
      
      if (item.movimentacoes.length > 0) {
        // Usar saldo_anterior do primeiro movimento como saldo inicial
        item.saldoInicial = Number(item.movimentacoes[0].saldo_anterior || 0)
        
        // Recalcular saldos sequenciais para garantir consistencia
        let saldoCorrente = item.saldoInicial
        item.movimentacoes.forEach(mov => {
          mov.saldo_anterior = saldoCorrente
          saldoCorrente += Number(mov.quantidade)
          mov.saldo_posterior = saldoCorrente
        })
        item.saldoFinal = saldoCorrente
      }
    })

    return mapa
  }, [movimentacoes])

  // Calcular totais gerais
  const totais = useMemo(() => {
    const origensVenda = ["VENDA_PDV", "VENDA_BALCAO", "PEDIDO_ONLINE"]
    const vendasPDV = movimentacoes.filter(m => 
      m.tipo === "SAIDA" && origensVenda.includes(m.origem || "")
    )
    
    const totalSaidasValor = vendasPDV.reduce((acc, m) => {
      const quantidade = Math.abs(Number(m.quantidade))
      const custo = Number(m.produtos?.preco_custo) || 0
      return acc + (custo * quantidade)
    }, 0)
    
    const totalSaidasQtd = vendasPDV.reduce((acc, m) => 
      acc + Math.abs(Number(m.quantidade)), 0)
    
    const outrasEntradas = movimentacoes.filter(m => 
      (m.tipo === "ENTRADA" && 
      m.origem !== "INVENTARIO" && 
      m.origem !== "ENTRADA_INVENTARIO") ||
      m.origem === "ENTRADA_MANUAL"
    )
    
    const totalEntradasValor = outrasEntradas.reduce((acc, m) => {
      const custo = Number(m.produtos?.preco_custo) || 0
      return acc + (custo * Math.abs(Number(m.quantidade)))
    }, 0)
    
    const totalEntradasQtd = outrasEntradas.reduce((acc, m) => 
      acc + Math.abs(Number(m.quantidade)), 0)
    
    const estoqueAtualValor = estoqueValorizado.valor
    const estoqueAtualQtd = estoqueValorizado.qtd
    const qtdProdutos = estoqueValorizado.produtos
    
    // Calcular saldo inicial DIRETAMENTE das entradas de inventario
    // (nao reverso do estoque atual, pois produtos com estoque 0 seriam excluidos)
    const entradasInventario = movimentacoes.filter(m => 
      m.tipo === "ENTRADA" && 
      (m.origem === "INVENTARIO" || m.origem === "ENTRADA_INVENTARIO" || !m.origem)
    )
    
    const saldoInicialInventario = entradasInventario.reduce((acc, m) => {
      const custo = Number(m.produtos?.preco_custo) || 0
      return acc + (custo * Math.abs(Number(m.quantidade)))
    }, 0)
    
    const totalItensInventario = entradasInventario.reduce((acc, m) => 
      acc + Math.abs(Number(m.quantidade)), 0)
    
    const qtdProdutosInventario = new Set(entradasInventario.map(m => m.produto_id)).size
    
    return {
      saldoInicialInventario,
      totalItensInventario,
      qtdProdutosInventario,
      totalEntradasQtd,
      totalEntradasValor,
      totalSaidasQtd,
      totalSaidasValor,
      estoqueAtualValor,
      estoqueAtualQtd,
      qtdProdutos
    }
  }, [movimentacoes, estoqueValorizado])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
  }

  const toggleProduto = (produtoId: string) => {
    const novosExpandidos = new Set(produtosExpandidos)
    if (novosExpandidos.has(produtoId)) {
      novosExpandidos.delete(produtoId)
    } else {
      novosExpandidos.add(produtoId)
    }
    setProdutosExpandidos(novosExpandidos)
  }

  const expandirTodos = () => {
    setProdutosExpandidos(new Set(Object.keys(movimentacoesPorProduto)))
  }

  const recolherTodos = () => {
    setProdutosExpandidos(new Set())
  }

  // Obter filial selecionada
  const filialNome = filialSelecionada === "todas" 
    ? "Todas" 
    : filiais.find(f => f.id === filialSelecionada)?.nome || filialSelecionada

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

  const produtosOrdenados = Object.entries(movimentacoesPorProduto)
    .sort((a, b) => {
      // Ordenar por codigo do produto, depois por filial
      const codComp = a[1].produto.codigo.localeCompare(b[1].produto.codigo)
      if (codComp !== 0) return codComp
      const filialA = a[1].filialId ? (filiais.find(f => f.id === a[1].filialId)?.codigo || "") : ""
      const filialB = b[1].filialId ? (filiais.find(f => f.id === b[1].filialId)?.codigo || "") : ""
      return filialA.localeCompare(filialB)
    })

  return (
    <div className="space-y-6">
      {/* Filtro de Filial */}
      <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg print:hidden">
        <Label className="text-sm font-medium whitespace-nowrap">Filial:</Label>
        <select
          value={filialSelecionada}
          onChange={(e) => setFilialSelecionada(e.target.value)}
          className="w-[300px] h-10 px-3 py-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
        >
          <option value="todas">Todas as Filiais</option>
          {filiais.map(filial => (
            <option key={filial.id} value={filial.id}>
              {filial.codigo ? `${filial.codigo} - ` : ""}{filial.nome}
            </option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground">({filiais.length} filiais)</span>
      </div>

      {/* Resumo Geral */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-gray-50 rounded-lg border-2 border-gray-300">
          <p className="text-sm text-gray-700 font-medium">Saldo Inicial (Inventário)</p>
          <p className="text-2xl font-bold text-gray-700">{formatCurrency(totais.saldoInicialInventario)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {totais.totalItensInventario.toFixed(0)} itens / {totais.qtdProdutosInventario} produtos
          </p>
        </div>
        <div className="p-4 bg-green-50 rounded-lg border-2 border-green-300">
          <p className="text-sm text-green-700 font-medium">Outras Entradas</p>
          <p className="text-2xl font-bold text-green-600">{formatCurrency(totais.totalEntradasValor)}</p>
          <p className="text-xs text-muted-foreground mt-1">{totais.totalEntradasQtd.toFixed(0)} unidades</p>
        </div>
        <div className="p-4 bg-red-50 rounded-lg border-2 border-red-300">
          <p className="text-sm text-red-700 font-medium">Saídas Vendas</p>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(totais.totalSaidasValor)}</p>
          <p className="text-xs text-muted-foreground mt-1">{totais.totalSaidasQtd.toFixed(0)} itens vendidos</p>
        </div>
        <div className="p-4 bg-blue-50 rounded-lg border-2 border-blue-300">
          <p className="text-sm text-blue-700 font-medium">Saldo Atual Estoque</p>
          <p className="text-2xl font-bold text-blue-600">{formatCurrency(totais.estoqueAtualValor)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {totais.estoqueAtualQtd.toFixed(0)} un / {totais.qtdProdutos} produtos
          </p>
        </div>
      </div>

      {/* Conferência */}
      <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-300">
        <p className="text-sm font-medium text-yellow-800">Conferência de Valores:</p>
        <p className="text-sm text-yellow-700">
          Saldo Inicial ({formatCurrency(totais.saldoInicialInventario)}) + 
          Entradas ({formatCurrency(totais.totalEntradasValor)}) - 
          Saídas ({formatCurrency(totais.totalSaidasValor)}) = 
          <strong className="ml-1">
            {formatCurrency(totais.saldoInicialInventario + totais.totalEntradasValor - totais.totalSaidasValor)}
          </strong>
        </p>
        <p className="text-sm text-yellow-700 mt-1">
          Saldo Atual Estoque: <strong>{formatCurrency(totais.estoqueAtualValor)}</strong>
        </p>
      </div>

      {/* Botões expandir/recolher */}
      {produtosOrdenados.length > 0 && (
        <div className="flex items-center gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={expandirTodos}>
            <ChevronDown className="h-4 w-4 mr-1" /> Expandir Todos
          </Button>
          <Button variant="outline" size="sm" onClick={recolherTodos}>
            <ChevronUp className="h-4 w-4 mr-1" /> Recolher Todos
          </Button>
          <span className="text-sm text-muted-foreground ml-2">
            {produtosOrdenados.length} produtos com movimentação
          </span>
        </div>
      )}

      {/* Extrato por Produto */}
      {produtosOrdenados.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground border rounded-lg">
          <p>Nenhuma movimentação encontrada no período.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {produtosOrdenados.map(([produtoId, dados]) => {
            const isExpandido = produtosExpandidos.has(produtoId)
            const filialMov = dados.filialId 
              ? filiais.find(f => f.id === dados.filialId)
              : null
            
            return (
              <div key={produtoId} className="border rounded-lg overflow-hidden">
                {/* Cabeçalho do Produto */}
                <div 
                  className="px-4 py-3 bg-muted/50 border-b cursor-pointer hover:bg-muted/70"
                  onClick={() => toggleProduto(produtoId)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {isExpandido ? (
                        <ChevronUp className="h-5 w-5 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-muted-foreground" />
                      )}
                      <div>
                        <span className="font-mono font-bold text-primary">{dados.produto.codigo}</span>
                        {dados.produto.codigo_barras && (
                          <>
                            <span className="mx-1">-</span>
                            <span className="font-mono text-xs text-muted-foreground">{dados.produto.codigo_barras}</span>
                          </>
                        )}
                        <span className="mx-2">-</span>
                        <span className="font-medium">{dados.produto.descricao}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-6 text-sm">
                      <div className="text-right">
                        <span className="text-muted-foreground">Saldo Inicial: </span>
                        <span className="font-medium">{dados.saldoInicial.toFixed(2)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-muted-foreground">Saldo Final: </span>
                        <span className="font-bold text-primary">{dados.saldoFinal.toFixed(2)}</span>
                      </div>
                      {filialMov && (
                        <div className="text-right">
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                            Filial: {filialMov.codigo || filialMov.nome}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Movimentações do Produto (expandido) */}
                {isExpandido && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/30">
                          <th className="px-3 py-2 text-left font-medium">Data</th>
                          <th className="px-3 py-2 text-left font-medium">Tipo Movto</th>
                          <th className="px-3 py-2 text-left font-medium">Tipo Movimentacao</th>
                          <th className="px-3 py-2 text-left font-medium">Lote</th>
                          <th className="px-3 py-2 text-right font-medium">Qtde</th>
                          <th className="px-3 py-2 text-right font-medium">Saldo</th>
                          <th className="px-3 py-2 text-left font-medium">Filial</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dados.movimentacoes.map((mov, idx) => {
                          const tipoInfo = TIPOS_MOVIMENTO[mov.origem || mov.tipo] || { label: mov.origem || mov.tipo, cor: "text-gray-600" }
                          const filialMov = mov.filial_id 
                            ? filiais.find(f => f.id === mov.filial_id)
                            : null
                          const isPositive = Number(mov.quantidade) > 0
                          
                          return (
                            <tr key={mov.id} className="border-b hover:bg-muted/20">
                              <td className="px-3 py-2">
                                {new Date(mov.created_at).toLocaleDateString("pt-BR")}
                              </td>
                              <td className={`px-3 py-2 font-medium ${tipoInfo.cor}`}>
                                {isPositive ? "Entrada" : "Saída"}
                              </td>
                              <td className="px-3 py-2">
                                {tipoInfo.label}
                              </td>
                              <td className="px-3 py-2 text-xs text-muted-foreground">
                                {mov.numero_lote || "-"}
                              </td>
                              <td className={`px-3 py-2 text-right font-medium ${isPositive ? "text-green-600" : "text-red-600"}`}>
                                {Number(mov.quantidade).toFixed(2)}
                              </td>
                              <td className="px-3 py-2 text-right font-medium">
                                {(mov.saldo_posterior || 0).toFixed(2)}
                              </td>
                              <td className="px-3 py-2">
                                {filialMov?.codigo || filialMov?.nome || "-"}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-muted/50 font-medium">
                          <td colSpan={4} className="px-3 py-2">
                            Saldo Final = {dados.saldoInicial.toFixed(2)} 
                            {dados.totalEntradas > 0 && ` + ${dados.totalEntradas.toFixed(2)}`}
                            {dados.totalSaidas > 0 && ` - ${dados.totalSaidas.toFixed(2)}`}
                          </td>
                          <td className="px-3 py-2 text-right">
                            = {dados.saldoFinal.toFixed(2)}
                          </td>
                          <td colSpan={3} className="px-3 py-2 text-right">
                            Filial = {filialMov?.codigo || filialNome}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
