"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { format, subMonths, startOfMonth, endOfMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  TrendingUp,
  TrendingDown,
  DollarSign,
  FileSpreadsheet,
  Printer
} from "lucide-react"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface LocalCobranca {
  id: string
  codigo: string
  nome: string
}

interface DespesaAgrupada {
  tipo_despesa_nome: string
  valores_por_local: { [localId: string]: number }
  total: number
}

export default function DREPage() {
  const params = useParams()
  const router = useRouter()
  const slug = params?.slug as string
  const supabase = createBrowserClient()
  
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState("")
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [locaisCobranca, setLocaisCobranca] = useState<LocalCobranca[]>([])
  
  // Mes de referencia (mes anterior por padrao)
  const [mesReferencia, setMesReferencia] = useState(subMonths(new Date(), 1))
  
  // Dados do DRE
  const [vendasMes, setVendasMes] = useState(0)
  const [custoMercadorias, setCustoMercadorias] = useState(0)
  const [despesasAgrupadas, setDespesasAgrupadas] = useState<DespesaAgrupada[]>([])
  const [loadingDados, setLoadingDados] = useState(false)

  useEffect(() => {
    if (slug) {
      carregarDadosIniciais()
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug])

  useEffect(() => {
    if (filialSelecionada) {
      carregarDadosDRE()
    }
  }, [filialSelecionada, mesReferencia])

  async function carregarDadosIniciais() {
    if (!slug) return
    setLoading(true)
    
    // Buscar empresa (mesmo padrão do fechamento mensal)
    let { data: empresa } = await supabase
      .from("empresas")
      .select("id, razao_social, fantasia")
      .eq("slug", slug)
      .maybeSingle()
    
    if (!empresa) {
      const { data: emp2 } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia")
        .eq("slug_online", slug)
        .maybeSingle()
      empresa = emp2
    }
      
    if (empresa) {
      setEmpresaId(empresa.id)
      setEmpresaNome(empresa.fantasia || empresa.razao_social || "Empresa")
      
      // Buscar filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empresa.id)
        .eq("ativa", true)
        .order("codigo")
      
      if (filiaisData) {
        setFiliais(filiaisData)
        if (filiaisData.length > 0) {
          setFilialSelecionada(filiaisData[0].id)
        }
      }
      
      // Buscar locais de cobrança
      const { data: locaisData } = await supabase
        .from("locais_cobranca")
        .select("id, codigo, nome")
        .eq("empresa_id", empresa.id)
        .eq("ativo", true)
        .order("codigo")
      
      if (locaisData) {
        setLocaisCobranca(locaisData)
      }
    }
    
    setLoading(false)
  }

  async function carregarDadosDRE() {
    if (!filialSelecionada || !empresaId) return
    setLoadingDados(true)
    
    try {
      const dataInicio = format(startOfMonth(mesReferencia), "yyyy-MM-dd")
      const dataFim = format(endOfMonth(mesReferencia), "yyyy-MM-dd")
      
      // 1. Buscar vendas via API (mesmo padrão do fechamento mensal)
      const resVendas = await fetch(`/api/fechamento-mensal/vendas?empresaId=${empresaId}&dataInicio=${dataInicio}&dataFim=${dataFim}`)
      const dataVendas = await resVendas.json()
      const todasVendas = dataVendas.vendas || []
      const produtos = dataVendas.produtos || {}
      
      // Filtrar por filial
      const vendasFilial = todasVendas.filter((v: any) => v.filial_id === filialSelecionada)
      
      // Calcular vendas e custo (mesmo cálculo do fechamento mensal)
      let totalVendas = 0
      let totalCusto = 0
      
      for (const venda of vendasFilial) {
        // Calcular valor recebido somando pagamentos (valor - troco)
        let valorRecebido = 0
        for (const pg of venda.vendas_pagamentos || []) {
          valorRecebido += (Number(pg.valor) || 0) - (Number(pg.troco) || 0)
        }
        totalVendas += valorRecebido
        
        // Calcular custo usando mapa de produtos
        const itens = (venda.vendas_itens as any[]) || []
        for (const item of itens) {
          if (item.cancelado) continue
          const prod = produtos[item.produto_id] || {}
          const custo = (Number(prod.preco_custo) || 0) * (Number(item.quantidade) || 1)
          totalCusto += custo
        }
      }
      
      setVendasMes(totalVendas)
      setCustoMercadorias(totalCusto)
      
      // 2. Buscar despesas via API (mesmo padrão do fechamento mensal)
      const resDespesas = await fetch(`/api/fechamento-mensal/despesas?empresaId=${empresaId}&dataInicio=${dataInicio}&dataFim=${dataFim}&filialId=${filialSelecionada}`)
      const dataDespesas = await resDespesas.json()
      const despesasCategoria = dataDespesas.despesas || []
      
      // 3. Buscar detalhes dos pagamentos para saber local de cobrança
      const { data: contasPagas } = await supabase
        .from("contas_pagar")
        .select(`id, valor_pago, local_cobranca_id, tipo_despesa_id`)
        .eq("filial_id", filialSelecionada)
        .in("situacao", ["LIQUIDADO", "PAGO", "QUITADO"])
        .gte("data_pagamento", dataInicio)
        .lte("data_pagamento", dataFim)
      
      // Mapear despesas da API para o formato do DRE com locais de cobrança
      const despesasMap = new Map<string, DespesaAgrupada>()
      
      // Usar os dados da API (já agrupados por categoria)
      for (const cat of despesasCategoria) {
        const tipoNome = cat.categoria || "Outras Despesas"
        
        if (!despesasMap.has(tipoNome)) {
          despesasMap.set(tipoNome, {
            tipo_despesa_nome: tipoNome,
            valores_por_local: {},
            total: cat.total || 0
          })
        }
        
        // Distribuir pelos locais de cobrança baseado nos lançamentos
        const despesa = despesasMap.get(tipoNome)!
        for (const lanc of cat.lancamentos || []) {
          // Buscar local de cobrança do lançamento
          const cp = contasPagas?.find(c => c.id === lanc.id)
          const localId = cp?.local_cobranca_id || "sem_local"
          despesa.valores_por_local[localId] = (despesa.valores_por_local[localId] || 0) + (lanc.valor || 0)
        }
      }
      
      // Filtrar apenas despesas com valor > 0 e ordenar por total
      const despesasArray = Array.from(despesasMap.values())
        .filter(d => d.total > 0)
        .sort((a, b) => b.total - a.total)
      
      setDespesasAgrupadas(despesasArray)
    } catch (err) {
      console.error("[v0] Erro ao carregar dados DRE:", err)
    } finally {
      setLoadingDados(false)
    }
  }

  function navegarMes(direcao: "anterior" | "proximo") {
    if (direcao === "anterior") {
      setMesReferencia(prev => subMonths(prev, 1))
    } else {
      setMesReferencia(prev => {
        const novaData = new Date(prev)
        novaData.setMonth(novaData.getMonth() + 1)
        return novaData
      })
    }
  }

  function formatarMoeda(valor: number) {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  // Cálculos
  const receitaBruta = vendasMes
  const lucroMercadorias = receitaBruta - custoMercadorias
  const totalDespesas = despesasAgrupadas.reduce((acc, d) => acc + d.total, 0)
  const lucroOperacional = lucroMercadorias - totalDespesas
  const margemBruta = receitaBruta > 0 ? (lucroMercadorias / receitaBruta) * 100 : 0
  const margemOperacional = receitaBruta > 0 ? (lucroOperacional / receitaBruta) * 100 : 0

  // Totais por local de cobrança
  const totaisPorLocal: { [localId: string]: number } = {}
  despesasAgrupadas.forEach(d => {
    Object.entries(d.valores_por_local).forEach(([localId, valor]) => {
      totaisPorLocal[localId] = (totaisPorLocal[localId] || 0) + valor
    })
  })

  const filialAtual = filiais.find(f => f.id === filialSelecionada)

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-white" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-900 border-b border-slate-700 px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => router.push(`/fechamento-mensal/${slug}`)}
              className="text-white hover:bg-slate-700"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <FileSpreadsheet className="h-6 w-6 text-emerald-400" />
                DRE - Demonstrativo de Resultados
              </h1>
              <p className="text-sm text-slate-400">{empresaNome}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* Seletor de Filial */}
            <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
              <SelectTrigger className="w-[200px] bg-slate-800 border-slate-600 text-white">
                <SelectValue placeholder="Selecione a filial" />
              </SelectTrigger>
              <SelectContent>
                {filiais.map(f => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.codigo} - {f.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            {/* Navegação de mês */}
            <div className="flex items-center gap-2 bg-slate-800 rounded-lg px-3 py-2">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => navegarMes("anterior")}
                className="h-8 w-8 text-white hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-2 min-w-[140px] justify-center">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span className="font-medium capitalize">
                  {format(mesReferencia, "MMMM/yyyy", { locale: ptBR })}
                </span>
              </div>
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => navegarMes("proximo")}
                className="h-8 w-8 text-white hover:bg-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            
            <Button 
              variant="outline" 
              size="sm"
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4 mr-2" />
              Imprimir
            </Button>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="p-4 max-w-7xl mx-auto space-y-4">
        {loadingDados ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
          </div>
        ) : (
          <>
            {/* Card 1 - Cabeçalho: Receitas (Fixo) */}
            <Card className="bg-gradient-to-r from-emerald-900/50 to-emerald-800/30 border-emerald-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg text-emerald-300 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  RECEITAS - {filialAtual?.nome || ""}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-emerald-900/40 rounded-lg p-4">
                    <p className="text-sm text-emerald-300">Vendas do Mês</p>
                    <p className="text-2xl font-bold text-white">{formatarMoeda(receitaBruta)}</p>
                  </div>
                  <div className="bg-orange-900/40 rounded-lg p-4">
                    <p className="text-sm text-orange-300">(-) CMV</p>
                    <p className="text-2xl font-bold text-white">{formatarMoeda(custoMercadorias)}</p>
                  </div>
                  <div className="bg-blue-900/40 rounded-lg p-4">
                    <p className="text-sm text-blue-300">Lucro Bruto</p>
                    <p className="text-2xl font-bold text-white">{formatarMoeda(lucroMercadorias)}</p>
                    <p className="text-xs text-blue-400">Margem: {margemBruta.toFixed(1)}%</p>
                  </div>
                  <div className="bg-slate-800/60 rounded-lg p-4">
                    <p className="text-sm text-slate-300">Período</p>
                    <p className="text-lg font-semibold text-white capitalize">
                      {format(mesReferencia, "MMMM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Card 2 - Despesas (Com scroll vertical) */}
            <Card className="bg-slate-800/50 border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg text-red-300 flex items-center gap-2">
                  <TrendingDown className="h-5 w-5" />
                  DESPESAS OPERACIONAIS
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <div className="max-h-[400px] overflow-y-auto">
                    <table className="w-full text-sm">
                      <thead className="sticky top-0 bg-slate-800">
                        <tr className="border-b border-slate-600">
                          <th className="text-left py-3 px-2 text-slate-300 font-medium">Descrição da Despesa</th>
                          {locaisCobranca.map(local => (
                            <th key={local.id} className="text-right py-3 px-2 text-slate-300 font-medium min-w-[120px]">
                              {local.nome}
                            </th>
                          ))}
                          <th className="text-right py-3 px-2 text-white font-bold min-w-[120px] bg-slate-700">
                            TOTAL
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {despesasAgrupadas.length === 0 ? (
                          <tr>
                            <td colSpan={locaisCobranca.length + 2} className="text-center py-8 text-slate-400">
                              Nenhuma despesa encontrada no período
                            </td>
                          </tr>
                        ) : (
                          despesasAgrupadas.map((despesa, idx) => (
                            <tr key={idx} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                              <td className="py-2 px-2 text-white">{despesa.tipo_despesa_nome}</td>
                              {locaisCobranca.map(local => (
                                <td key={local.id} className="text-right py-2 px-2 text-slate-300">
                                  {despesa.valores_por_local[local.id] 
                                    ? formatarMoeda(despesa.valores_por_local[local.id])
                                    : "-"
                                  }
                                </td>
                              ))}
                              <td className="text-right py-2 px-2 text-red-400 font-semibold bg-slate-700/30">
                                {formatarMoeda(despesa.total)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot className="sticky bottom-0 bg-slate-800">
                        <tr className="border-t-2 border-slate-600">
                          <td className="py-3 px-2 text-white font-bold">TOTAL DESPESAS</td>
                          {locaisCobranca.map(local => (
                            <td key={local.id} className="text-right py-3 px-2 text-red-400 font-bold">
                              {totaisPorLocal[local.id] ? formatarMoeda(totaisPorLocal[local.id]) : "-"}
                            </td>
                          ))}
                          <td className="text-right py-3 px-2 text-red-400 font-bold bg-slate-700">
                            {formatarMoeda(totalDespesas)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Card 3 - Rodapé: Resultado (Fixo) */}
            <Card className={`border-2 ${lucroOperacional >= 0 ? 'bg-gradient-to-r from-emerald-900/50 to-emerald-800/30 border-emerald-600' : 'bg-gradient-to-r from-red-900/50 to-red-800/30 border-red-600'}`}>
              <CardContent className="py-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                  <div className="md:col-span-2">
                    <div className="flex items-center gap-3">
                      <DollarSign className={`h-10 w-10 ${lucroOperacional >= 0 ? 'text-emerald-400' : 'text-red-400'}`} />
                      <div>
                        <p className="text-sm text-slate-300">RESULTADO OPERACIONAL</p>
                        <p className="text-sm text-slate-400">
                          Lucro Bruto ({formatarMoeda(lucroMercadorias)}) - Despesas ({formatarMoeda(totalDespesas)})
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="text-center md:text-right">
                    <p className="text-sm text-slate-300">Margem Operacional</p>
                    <p className={`text-2xl font-bold ${lucroOperacional >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {margemOperacional.toFixed(1)}%
                    </p>
                  </div>
                  <div className="text-center md:text-right">
                    <p className="text-sm text-slate-300">Lucro/Prejuízo</p>
                    <p className={`text-3xl font-bold ${lucroOperacional >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {formatarMoeda(lucroOperacional)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
