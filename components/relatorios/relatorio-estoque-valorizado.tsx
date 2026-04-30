"use client"

import { useEffect, useState, useMemo, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Loader2, Printer } from "lucide-react"
import { Label } from "@/components/ui/label"

interface Produto {
  id: string
  codigo: string
  descricao: string
  estoque_atual: number
  preco_custo: number
  preco_venda: number
  fornecedores?: { razao_social: string } | null
}

interface Filial {
  id: string
  nome: string
  codigo?: string
}

interface DadosFilial {
  filialId: string
  filialNome: string
  filialCodigo: string
  produtos: Produto[]
}

interface Props {
  empresaId: string
  filialId?: string
  filialNome: string
  formato?: string
}

export function RelatorioEstoqueValorizado({ empresaId, filialId, filialNome, formato: formatoInicial }: Props) {
  const [loading, setLoading] = useState(true)
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [dadosPorFilial, setDadosPorFilial] = useState<DadosFilial[]>([])
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>(filialId || "todas")
  const [formato, setFormato] = useState<"analitico" | "sintetico">(
    (formatoInicial as "analitico" | "sintetico") || "analitico"
  )
  const [error, setError] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState<string>("")
  const printRef = useRef<HTMLDivElement>(null)

  // Carregar filiais e nome da empresa
  useEffect(() => {
    const carregarDadosBase = async () => {
      const supabase = createClient()
      
      // Filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaId)
        .eq("ativa", true)
        .order("codigo")
      
      if (filiaisData && filiaisData.length > 0) {
        setFiliais(filiaisData)
      }

      // Nome da empresa
      const { data: empresa } = await supabase
        .from("empresas")
        .select("razao_social, nome_fantasia")
        .eq("id", empresaId)
        .single()
      
      if (empresa) {
        setEmpresaNome(empresa.nome_fantasia || empresa.razao_social || "")
      }
    }
    carregarDadosBase()
  }, [empresaId])

  // Funcao auxiliar para buscar estoque de uma filial
  const buscarEstoqueFilial = async (supabase: any, fId: string): Promise<Produto[]> => {
    const prods: Produto[] = []
    let offset = 0
    const pageSize = 1000
    while (true) {
      const { data, error: queryError } = await supabase
        .from("estoque_filiais")
        .select(`
          quantidade,
          custo_medio,
          produto:produtos(id, codigo, descricao, preco_custo, preco_venda, fornecedores(razao_social))
        `)
        .eq("filial_id", fId)
        .neq("quantidade", 0)
        .range(offset, offset + pageSize - 1)

      if (queryError) throw queryError
      if (!data || data.length === 0) break

      for (const ef of data as any[]) {
        if (ef.produto) {
          prods.push({
            id: ef.produto.id,
            codigo: ef.produto.codigo,
            descricao: ef.produto.descricao,
            estoque_atual: ef.quantidade,
            preco_custo: ef.custo_medio || ef.produto.preco_custo,
            preco_venda: ef.produto.preco_venda,
            fornecedores: ef.produto.fornecedores,
          })
        }
      }
      if (data.length < pageSize) break
      offset += pageSize
    }
    prods.sort((a, b) => a.codigo.localeCompare(b.codigo))
    return prods
  }

  useEffect(() => {
    const carregarDados = async () => {
      setLoading(true)
      setError(null)
      
      const supabase = createClient()
      
      try {
        if (filialSelecionada && filialSelecionada !== "todas") {
          // Filial especifica
          const prods = await buscarEstoqueFilial(supabase, filialSelecionada)
          setProdutos(prods)
          setDadosPorFilial([])
        } else {
          // Todas: buscar cada filial individualmente
          const todasFiliais: DadosFilial[] = []
          const todosProds: Produto[] = []

          for (const f of filiais) {
            const prods = await buscarEstoqueFilial(supabase, f.id)
            todasFiliais.push({
              filialId: f.id,
              filialNome: f.nome,
              filialCodigo: f.codigo || "",
              produtos: prods,
            })
            todosProds.push(...prods)
          }

          setDadosPorFilial(todasFiliais)
          todosProds.sort((a, b) => a.codigo.localeCompare(b.codigo))
          setProdutos(todosProds)
        }
      } catch (err: any) {
        console.error("Erro ao carregar dados:", err)
        setError(err.message || "Erro ao carregar dados")
      } finally {
        setLoading(false)
      }
    }
    
    if (filiais.length > 0 || (filialSelecionada && filialSelecionada !== "todas")) {
      carregarDados()
    }
  }, [empresaId, filialSelecionada, filiais])

  // Funcao para calcular totais de um array de produtos
  const calcTotais = (prods: Produto[]) => {
    const totalCusto = prods.reduce((acc, p) => 
      acc + (Number(p.preco_custo) || 0) * (Number(p.estoque_atual) || 0), 0)
    const totalVenda = prods.reduce((acc, p) => 
      acc + (Number(p.preco_venda) || 0) * (Number(p.estoque_atual) || 0), 0)
    const totalItens = prods.reduce((acc, p) => 
      acc + (Number(p.estoque_atual) || 0), 0)
    const margemMedia = totalCusto > 0 ? ((totalVenda - totalCusto) / totalCusto) * 100 : 0
    return { qtdProdutos: prods.length, totalItens, totalCusto, totalVenda, margemMedia }
  }

  const totais = useMemo(() => calcTotais(produtos), [produtos])

  // Agrupar por fornecedor
  const produtosPorFornecedor = useMemo(() => {
    const mapa: Record<string, Produto[]> = {}
    
    produtos.forEach(p => {
      const fornecedor = p.fornecedores?.razao_social || "Sem Fornecedor"
      if (!mapa[fornecedor]) mapa[fornecedor] = []
      mapa[fornecedor].push(p)
    })
    
    return mapa
  }, [produtos])

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
  }

  const handlePrint = () => {
    window.print()
  }

  const filialAtualNome = filialSelecionada === "todas" 
    ? "Todas as Filiais" 
    : filiais.find(f => f.id === filialSelecionada)?.nome || filialNome

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2">Carregando estoque...</span>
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
    <div className="space-y-6" ref={printRef}>
      {/* Cabecalho para impressao */}
      <div className="hidden print:block mb-6 text-center border-b-2 border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-slate-800 uppercase">{empresaNome}</h1>
        <h2 className="text-lg font-semibold text-slate-700 mt-1">Relatorio de Estoque Valorizado</h2>
        <p className="text-sm text-slate-600 mt-1">
          Filial: {filialAtualNome} | Formato: {formato === "sintetico" ? "Sintetico" : "Analitico"} | Gerado em: {new Date().toLocaleDateString("pt-BR")} as {new Date().toLocaleTimeString("pt-BR")}
        </p>
      </div>

      {/* Filtros + Botao Imprimir */}
      <div className="flex items-center justify-between gap-4 p-4 bg-muted/30 rounded-lg print:hidden">
        <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <Label className="text-sm font-medium whitespace-nowrap">Filial:</Label>
          <select
            value={filialSelecionada}
            onChange={(e) => setFilialSelecionada(e.target.value)}
            className="w-[250px] h-10 px-3 py-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
          >
            <option value="todas">Todas as Filiais</option>
            {filiais.map(filial => (
              <option key={filial.id} value={filial.id}>
                {filial.codigo ? `${filial.codigo} - ` : ""}{filial.nome}
              </option>
            ))}
          </select>
        </div>
        
        <div className="flex items-center gap-2">
          <Label className="text-sm font-medium whitespace-nowrap">Formato:</Label>
          <select
            value={formato}
            onChange={(e) => setFormato(e.target.value as "analitico" | "sintetico")}
            className="w-[180px] h-10 px-3 py-2 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring cursor-pointer"
          >
            <option value="analitico">Analítico (Detalhado)</option>
            <option value="sintetico">Sintético (Resumido)</option>
          </select>
        </div>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 text-sm font-medium shrink-0"
        >
          <Printer className="h-4 w-4" />
          Imprimir
        </button>
      </div>

      {/* FORMATO SINTÉTICO - Apenas resumo */}
      {formato === "sintetico" && (
        <div className="space-y-6">
          {/* Se "Todas", exibir cada filial individualmente */}
          {filialSelecionada === "todas" && dadosPorFilial.length > 0 && (
            <>
              {dadosPorFilial.map((df) => {
                const t = calcTotais(df.produtos)
                return (
                  <div key={df.filialId} className="p-6 bg-white rounded-lg border-2 border-slate-200">
                    <h3 className="text-lg font-bold text-slate-700 mb-4">
                      {df.filialCodigo} - {df.filialNome}
                    </h3>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                      <div className="p-4 bg-slate-50 rounded-lg border">
                        <p className="text-xs text-muted-foreground font-medium">Qtd. Produtos</p>
                        <p className="text-2xl font-bold text-primary">{t.qtdProdutos}</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border">
                        <p className="text-xs text-muted-foreground font-medium">Qtd. Itens</p>
                        <p className="text-2xl font-bold text-primary">{t.totalItens.toFixed(0)}</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border">
                        <p className="text-xs text-muted-foreground font-medium">Valor Total Custo</p>
                        <p className="text-2xl font-bold text-red-600">{formatCurrency(t.totalCusto)}</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border">
                        <p className="text-xs text-muted-foreground font-medium">Valor Total Venda</p>
                        <p className="text-2xl font-bold text-green-600">{formatCurrency(t.totalVenda)}</p>
                      </div>
                      <div className="p-4 bg-slate-50 rounded-lg border">
                        <p className="text-xs text-muted-foreground font-medium">Margem Media</p>
                        <p className="text-2xl font-bold text-blue-600">{t.margemMedia.toFixed(1)}%</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </>
          )}

          {/* Resumo Total (unico quando filial especifica, consolidado quando "Todas") */}
          <div className="p-6 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border-2 border-blue-200">
            <h3 className="text-lg font-bold text-blue-800 mb-4">
              {filialSelecionada === "todas" && dadosPorFilial.length > 0
                ? "Total Consolidado - Todas as Filiais"
                : "Resumo do Estoque Valorizado"}
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-xs text-muted-foreground font-medium">Qtd. Produtos</p>
                <p className="text-2xl font-bold text-primary">{totais.qtdProdutos}</p>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-xs text-muted-foreground font-medium">Qtd. Itens</p>
                <p className="text-2xl font-bold text-primary">{totais.totalItens.toFixed(0)}</p>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-xs text-muted-foreground font-medium">Valor Total Custo</p>
                <p className="text-2xl font-bold text-red-600">{formatCurrency(totais.totalCusto)}</p>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-xs text-muted-foreground font-medium">Valor Total Venda</p>
                <p className="text-2xl font-bold text-green-600">{formatCurrency(totais.totalVenda)}</p>
              </div>
              <div className="p-4 bg-white rounded-lg border">
                <p className="text-xs text-muted-foreground font-medium">Margem Media</p>
                <p className="text-2xl font-bold text-blue-600">{totais.margemMedia.toFixed(1)}%</p>
              </div>
            </div>
          </div>

          {/* Info adicional */}
          <div className="p-4 bg-gray-50 rounded-lg border text-sm">
            <p className="text-muted-foreground">
              <strong>Filial:</strong> {filialSelecionada === "todas" ? "Todas" : filiais.find(f => f.id === filialSelecionada)?.nome || filialNome}
            </p>
            <p className="text-muted-foreground mt-1">
              <strong>Gerado em:</strong> {new Date().toLocaleDateString("pt-BR")} as {new Date().toLocaleTimeString("pt-BR")}
            </p>
          </div>
        </div>
      )}

      {/* FORMATO ANALÍTICO - Lista completa */}
      {formato === "analitico" && (
        <div className="space-y-6">
          {/* Resumo no topo */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-4 bg-primary/10 rounded-lg">
            <div className="text-center">
              <p className="text-xs text-muted-foreground font-medium">Produtos</p>
              <p className="text-xl font-bold">{totais.qtdProdutos}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground font-medium">Itens</p>
              <p className="text-xl font-bold">{totais.totalItens.toFixed(0)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground font-medium">Total Custo</p>
              <p className="text-xl font-bold text-red-600">{formatCurrency(totais.totalCusto)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground font-medium">Total Venda</p>
              <p className="text-xl font-bold text-green-600">{formatCurrency(totais.totalVenda)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground font-medium">Margem</p>
              <p className="text-xl font-bold text-blue-600">{totais.margemMedia.toFixed(1)}%</p>
            </div>
          </div>

          {/* Lista por Fornecedor */}
          {Object.entries(produtosPorFornecedor).map(([fornecedor, prods]) => {
            const totalCustoFornecedor = prods.reduce((a, p) => 
              a + (Number(p.preco_custo) || 0) * (Number(p.estoque_atual) || 0), 0)
            const totalVendaFornecedor = prods.reduce((a, p) => 
              a + (Number(p.preco_venda) || 0) * (Number(p.estoque_atual) || 0), 0)
            
            return (
              <div key={fornecedor} className="border rounded-lg p-4">
                <h3 className="font-semibold text-lg mb-3 border-b pb-2">{fornecedor}</h3>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      <th className="px-3 py-2 text-left font-medium">Código</th>
                      <th className="px-3 py-2 text-left font-medium">Produto</th>
                      <th className="px-3 py-2 text-right font-medium">Estoque</th>
                      <th className="px-3 py-2 text-right font-medium">Custo</th>
                      <th className="px-3 py-2 text-right font-medium">Venda</th>
                      <th className="px-3 py-2 text-right font-medium">Margem %</th>
                      <th className="px-3 py-2 text-right font-medium">Total Custo</th>
                      <th className="px-3 py-2 text-right font-medium">Total Venda</th>
                    </tr>
                  </thead>
                  <tbody>
                    {prods.map((p) => {
                      const margem = Number(p.preco_custo) > 0 
                        ? ((Number(p.preco_venda) - Number(p.preco_custo)) / Number(p.preco_custo)) * 100 
                        : 0
                      return (
                        <tr key={p.id} className="border-b hover:bg-muted/30">
                          <td className="px-3 py-2 font-mono">{p.codigo}</td>
                          <td className="px-3 py-2">{p.descricao}</td>
                          <td className="px-3 py-2 text-right">{(Number(p.estoque_atual) || 0).toFixed(2)}</td>
                          <td className="px-3 py-2 text-right">{formatCurrency(Number(p.preco_custo) || 0)}</td>
                          <td className="px-3 py-2 text-right">{formatCurrency(Number(p.preco_venda) || 0)}</td>
                          <td className="px-3 py-2 text-right">{margem.toFixed(1)}%</td>
                          <td className="px-3 py-2 text-right">
                            {formatCurrency((Number(p.preco_custo) || 0) * (Number(p.estoque_atual) || 0))}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {formatCurrency((Number(p.preco_venda) || 0) * (Number(p.estoque_atual) || 0))}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-muted/30 font-medium">
                      <td colSpan={6} className="px-3 py-2">
                        Subtotal Fornecedor ({prods.length} produtos)
                      </td>
                      <td className="px-3 py-2 text-right">{formatCurrency(totalCustoFornecedor)}</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(totalVendaFornecedor)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
