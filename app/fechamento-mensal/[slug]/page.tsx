"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { format, subMonths } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  TrendingUp, 
  Receipt, 
  Factory, 
  Wallet, 
  Building2,
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  FileText,
  Save,
  Eye,
  FileSpreadsheet
} from "lucide-react"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface FechamentoHistorico {
  id: string
  mes_referencia: string
  tipo: string
  dados: any
  created_at: string
}

export default function FechamentoMensalPage() {
  const params = useParams()
  const router = useRouter()
  const slug = params.slug as string
  const supabase = createBrowserClient()
  
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState("")
  const [empresaLogo, setEmpresaLogo] = useState<string | null>(null)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("todas")
  
  // Mes de referencia (mes anterior por padrao)
  const [mesReferencia, setMesReferencia] = useState(subMonths(new Date(), 1))
  
  // Dialogs
  const [showVendasMensal, setShowVendasMensal] = useState(false)
  const [showDespesasMensal, setShowDespesasMensal] = useState(false)
  const [showVendasIndustria, setShowVendasIndustria] = useState(false)
  const [showMovimentacao, setShowMovimentacao] = useState(false)
  const [showPatrimonio, setShowPatrimonio] = useState(false)
  const [showHistorico, setShowHistorico] = useState(false)
  
  // Dados dos relatorios
  const [vendasData, setVendasData] = useState<any>(null)
  const [vendasPorFilial, setVendasPorFilial] = useState<any[]>([])
  const [filialDetalhes, setFilialDetalhes] = useState<any>(null)
  const [despesasData, setDespesasData] = useState<any>(null)
  const [despesaDetalhes, setDespesaDetalhes] = useState<any>(null)
  const [movimentacaoDetalhes, setMovimentacaoDetalhes] = useState<any>(null)
  const [industriaData, setIndustriaData] = useState<any>(null)
  const [industriaDetalhes, setIndustriaDetalhes] = useState<any>(null)
  const [showEscolhaRelatorio, setShowEscolhaRelatorio] = useState(false)
  const [tipoRelatorioFornecedor, setTipoRelatorioFornecedor] = useState<"fornecedor" | "subgrupo" | null>(null)
  const [grupoExpandido, setGrupoExpandido] = useState<string | null>(null)
  const [movimentacaoData, setMovimentacaoData] = useState<any>(null)
  const [patrimonioData, setPatrimonioData] = useState<any>(null)
  
  // Historico
  const [historico, setHistorico] = useState<FechamentoHistorico[]>([])
  const [historicoTipo, setHistoricoTipo] = useState<string>("VENDAS")
  
  const [loadingRelatorio, setLoadingRelatorio] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    carregarDados()
  }, [slug])

  async function carregarDados() {
    if (!slug) return
    setLoading(true)
    
    // Buscar empresa
    let { data: empresa } = await supabase
      .from("empresas")
      .select("id, razao_social, fantasia, logo_url, logotipo")
      .eq("slug", slug)
      .maybeSingle()
    
    if (!empresa) {
      const { data: emp2 } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia, logo_url, logotipo")
        .eq("slug_online", slug)
        .maybeSingle()
      empresa = emp2
    }
    
    if (empresa) {
      setEmpresaId(empresa.id)
      setEmpresaNome(empresa.fantasia || empresa.razao_social || "Empresa")
      setEmpresaLogo(empresa.logo_url || empresa.logotipo)
      
      // Buscar filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empresa.id)
        .eq("ativa", true)
        .order("codigo")
      
      if (filiaisData) {
        setFiliais(filiaisData)
      }
    }
    
    setLoading(false)
  }
  
  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
  }
  
  function getMesAnterior() {
    setMesReferencia(subMonths(mesReferencia, 1))
  }
  
  function getMesProximo() {
    const proximo = new Date(mesReferencia)
    proximo.setMonth(proximo.getMonth() + 1)
    // Nao permitir mes atual ou futuro
    if (proximo < new Date()) {
      setMesReferencia(proximo)
    }
  }

  // ==================== VENDAS MENSAL ====================
  // Usa a mesma logica do Relatorio de Vendas (por forma de pagamento)
  async function gerarVendasMensal() {
    if (!empresaId) return
    setLoadingRelatorio(true)
    setFilialDetalhes(null)
    
    const inicioMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth(), 1), "yyyy-MM-dd")
    const fimMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0), "yyyy-MM-dd")
    
    // Buscar vendas via API (usa service role para bypassar RLS, busca paginada e produtos)
    const res = await fetch(`/api/fechamento-mensal/vendas?empresaId=${empresaId}&dataInicio=${inicioMes}&dataFim=${fimMes}`)
    const data = await res.json()
    const vendas = data.vendas || []
    const produtos = data.produtos || {}
    
    // Agrupar por filial - usar mesma logica do calcularRelatorioPagamentos()
    const porFilial: Record<string, any> = {}
    let totalGeralVendas = 0
    let totalGeralCusto = 0
    
    for (const venda of vendas) {
      const filial = venda.filiais as any
      const fid = venda.filial_id || "sem-filial"
      const fname = filial ? `${filial.codigo} - ${filial.nome}` : "Sem Filial"
      
      if (!porFilial[fid]) {
        porFilial[fid] = {
          filial_id: fid,
          filial_nome: fname,
          qtd_vendas: 0,
          total_vendas: 0,
          total_custo: 0,
          receita: 0,
          margem: 0
        }
      }
      
      // Calcular valor recebido somando pagamentos (valor - troco) - igual ao relatorio
      let valorRecebido = 0
      for (const pg of venda.vendas_pagamentos || []) {
        valorRecebido += (Number(pg.valor) || 0) - (Number(pg.troco) || 0)
      }
      
      porFilial[fid].total_vendas += valorRecebido
      porFilial[fid].qtd_vendas += 1
      totalGeralVendas += valorRecebido
      
      // Calcular custo usando mapa de produtos (igual ao relatorio)
      const itens = (venda.vendas_itens as any[]) || []
      for (const item of itens) {
        if (item.cancelado) continue
        const prod = produtos[item.produto_id] || {}
        const custo = (Number(prod.preco_custo) || 0) * (Number(item.quantidade) || 1)
        porFilial[fid].total_custo += custo
        totalGeralCusto += custo
      }
    }
    
    // Calcular receita e margem por filial
    const filiaisArray = Object.values(porFilial).map((f: any) => {
      f.receita = f.total_vendas - f.total_custo
      f.margem = f.total_vendas > 0 ? (f.receita / f.total_vendas) * 100 : 0
      return f
    }).sort((a: any, b: any) => b.total_vendas - a.total_vendas)
    
    setVendasPorFilial(filiaisArray)
    setVendasData({
      mes: format(mesReferencia, "MMMM/yyyy", { locale: ptBR }),
      totalVendas: totalGeralVendas,
      custoMercadoria: totalGeralCusto,
      receitaTotal: totalGeralVendas - totalGeralCusto
    })
    
    setLoadingRelatorio(false)
    setShowVendasMensal(true)
  }
  
  // Carregar detalhes de uma filial especifica (por forma de pagamento)
  async function carregarDetalhesFilial(filialId: string, filialNome: string) {
    if (!empresaId) return
    setLoadingRelatorio(true)
    
    const inicioMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth(), 1), "yyyy-MM-dd")
    const fimMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0), "yyyy-MM-dd")
    
    // Buscar vendas via API (usa service role para bypassar RLS - retorna vendas e produtos)
    const res = await fetch(`/api/fechamento-mensal/vendas?empresaId=${empresaId}&dataInicio=${inicioMes}&dataFim=${fimMes}`)
    const data = await res.json()
    const todasVendas = data.vendas || []
    const produtos = data.produtos || {}
    
    // Filtrar por filial se necessario
    const vendas = filialId !== "todas" 
      ? todasVendas.filter((v: any) => v.filial_id === filialId) 
      : todasVendas
    
    // Agrupar por forma de pagamento - usar mesma logica do gerarVendasMensal
    const porForma: Record<string, { cupons: number, valor: number }> = {}
    let totalVendas = 0
    let totalCusto = 0
    
    for (const venda of vendas) {
      // Calcular valor recebido somando pagamentos (valor - troco) - igual ao relatorio
      let valorRecebido = 0
      for (const pg of venda.vendas_pagamentos || []) {
        valorRecebido += (Number(pg.valor) || 0) - (Number(pg.troco) || 0)
      }
      totalVendas += valorRecebido
      
      // Calcular custo usando mapa de produtos (igual ao relatorio)
      const itens = (venda.vendas_itens as any[]) || []
      for (const item of itens) {
        if (item.cancelado) continue
        const prod = produtos[item.produto_id] || {}
        const custo = (Number(prod.preco_custo) || 0) * (Number(item.quantidade) || 1)
        totalCusto += custo
      }
      
      // Agrupar pagamentos por forma
      const pagamentos = (venda.vendas_pagamentos as any[]) || []
      // Função para normalizar strings (remover acentos)
      const normalizar = (str: string) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      for (const pag of pagamentos) {
        const forma = pag.formas_pagamento?.descricao || "Outros"
        const formaNorm = normalizar(forma)
        const formaKey = formaNorm.includes("dinheiro") ? "Dinheiro" :
                        formaNorm.includes("debito") ? "Cartão de Débito" :
                        formaNorm.includes("credito") ? "Cartão de Crédito" :
                        formaNorm.includes("pix") ? "Pix" :
                        formaNorm.includes("convenio") || formaNorm.includes("funcionario") ? "Convênio" :
                        "Outros (Trocas de produtos)"
        if (!porForma[formaKey]) {
          porForma[formaKey] = { cupons: 0, valor: 0 }
        }
        porForma[formaKey].cupons += 1
        porForma[formaKey].valor += (Number(pag.valor) || 0) - (Number(pag.troco) || 0)
      }
    }
    
    setFilialDetalhes({
      filial_id: filialId,
      filial_nome: filialNome,
      formasPagamento: Object.entries(porForma).map(([forma, dados]) => ({
        forma,
        cupons: dados.cupons,
        valor: dados.valor
      })).sort((a, b) => b.valor - a.valor),
      totalVendas,
      custoMercadoria: totalCusto,
      receitaTotal: totalVendas - totalCusto
    })
    
    setLoadingRelatorio(false)
  }
  
  async function salvarVendasMensal() {
    if (!empresaId || !vendasData) return
    setSalvando(true)
    
    const mesRef = format(mesReferencia, "yyyy-MM-01")
    
    // Salvar dados consolidados com detalhes por filial
    await supabase
      .from("fechamentos_mensais")
      .upsert({
        empresa_id: empresaId,
        filial_id: null, // Sempre null porque estamos salvando consolidado
        mes_referencia: mesRef,
        tipo: "VENDAS",
        dados: {
          ...vendasData,
          filiais: vendasPorFilial
        }
      }, { onConflict: "empresa_id,filial_id,mes_referencia,tipo" })
    
    setSalvando(false)
    setShowVendasMensal(false)
  }

  // ==================== DESPESAS MENSAL ====================
  // Busca contas_pagar LIQUIDADAS no periodo (mesmo padrão da API de vendas)
  async function gerarDespesasMensal() {
    if (!empresaId) return
    setLoadingRelatorio(true)
    setDespesaDetalhes(null)
    
    const inicioMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth(), 1), "yyyy-MM-dd")
    const fimMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0), "yyyy-MM-dd")
    
    // Buscar despesas via API (mesmo padrão da API de vendas - usa empresa_id)
    // Passa filialId se uma filial específica estiver selecionada
    const filialParam = filialSelecionada !== "todas" ? `&filialId=${filialSelecionada}` : ""
    console.log("[v0] Chamando API despesas - empresaId:", empresaId, "inicio:", inicioMes, "fim:", fimMes, "filial:", filialSelecionada)
    const res = await fetch(`/api/fechamento-mensal/despesas?empresaId=${empresaId}&dataInicio=${inicioMes}&dataFim=${fimMes}${filialParam}`)
    const data = await res.json()
    console.log("[v0] Resposta API despesas:", JSON.stringify(data))
    
    // A API retorna despesas já agrupadas por categoria
    const despesasAgrupadas = data.despesas || []
    const totalGeral = data.totalGeral || 0
    console.log("[v0] Despesas agrupadas:", despesasAgrupadas.length, "Total:", totalGeral)
    
    const filialInfo = filialSelecionada === "todas" ? "Todas as Filiais" : 
      filiais.find(f => f.id === filialSelecionada)?.nome || ""
    
    setDespesasData({
      filial: filialInfo,
      mes: format(mesReferencia, "MMMM/yyyy", { locale: ptBR }),
      despesas: despesasAgrupadas, // Array de { categoria, total, lancamentos }
      total: totalGeral,
      inicioMes,
      fimMes
    })
    
    setLoadingRelatorio(false)
    setShowDespesasMensal(true)
  }
  
  // Exibir lançamentos de uma categoria específica (já vem nos dados)
  function verLancamentosDespesa(categoria: string, lancamentos: any[]) {
    setDespesaDetalhes({
      nome: categoria,
      lancamentos
    })
  }
  
  // Exibir lançamentos de movimentação de uma categoria específica
  function verLancamentosMovimentacao(categoria: string, lancamentos: any[]) {
    setMovimentacaoDetalhes({
      nome: categoria,
      lancamentos
    })
  }
  
  async function salvarDespesasMensal() {
    if (!empresaId || !despesasData) return
    setSalvando(true)
    
    const mesRef = format(mesReferencia, "yyyy-MM-01")
    
    await supabase
      .from("fechamentos_mensais")
      .upsert({
        empresa_id: empresaId,
        filial_id: filialSelecionada === "todas" ? null : filialSelecionada,
        mes_referencia: mesRef,
        tipo: "DESPESAS",
        dados: despesasData
      }, { onConflict: "empresa_id,filial_id,mes_referencia,tipo" })
    
    setSalvando(false)
    setShowDespesasMensal(false)
  }

  // ==================== VENDAS POR FORNECEDORES/SUBGRUPO ====================
  async function gerarVendasIndustria(tipo: "fornecedor" | "subgrupo") {
    if (!empresaId) return
    setLoadingRelatorio(true)
    setShowEscolhaRelatorio(false)
    setTipoRelatorioFornecedor(tipo)
    
    const inicioMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth(), 1), "yyyy-MM-dd")
    const fimMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0), "yyyy-MM-dd")
    
    // 1. Buscar fornecedores e subgrupos separadamente (evita problemas de FK)
    const { data: fornecedores } = await supabase.from("fornecedores").select("id, razao_social")
    const { data: subgruposData } = await supabase.from("subgrupos").select("id, descricao")
    
    // Criar mapas usando string como chave para evitar problemas de tipo
    const fornecedoresMap: Record<string, string> = {}
    for (const f of fornecedores || []) {
      fornecedoresMap[String(f.id)] = f.razao_social || "Sem Nome"
    }
    
    const subgruposMap: Record<string, string> = {}
    for (const s of subgruposData || []) {
      subgruposMap[String(s.id)] = s.descricao || "Sem Nome"
    }
    
    // 2. Buscar vendas com produtos - usando preco_final para venda e preco_custo do produto para custo
    let query = supabase
      .from("vendas_itens")
      .select(`
        quantidade,
        preco_final,
        produto_id,
        produtos(id, descricao, codigo_barras, preco_custo, fornecedor_id, subgrupo_id),
        vendas!inner(empresa_id, status, data_venda, filial_id)
      `)
      .eq("vendas.empresa_id", empresaId)
      .eq("vendas.status", "FINALIZADO")
      .gte("vendas.data_venda", `${inicioMes}T00:00:00`)
      .lte("vendas.data_venda", `${fimMes}T23:59:59`)
    
    if (filialSelecionada !== "todas") {
      query = query.eq("vendas.filial_id", filialSelecionada)
    }
    
    const { data: itens } = await query
    
    // Agrupar por fornecedor ou subgrupo
    const porGrupo: Record<string, { 
      custo: number; 
      venda: number; 
      lucro: number;
      produtos: { codigo: string; nome: string; quantidade: number; custo: number; venda: number; lucro: number; margem: number }[] 
    }> = {}
    
    // Primeiro, agrupar por grupo (fornecedor/subgrupo) E por produto (codigo_barras)
    const porGrupoProduto: Record<string, Record<string, { codigo: string; nome: string; quantidade: number; custo: number; venda: number }>> = {}
    
    for (const item of itens || []) {
      const produto = item.produtos as any
      if (!produto) continue
      
      const qtd = Number(item.quantidade) || 1
      // preco_final já vem calculado (qtd * preco_unitario), custo usa preco_custo do produto * qtd
      const custoTotal = (Number(produto.preco_custo) || 0) * qtd
      const vendaTotal = Number(item.preco_final) || 0
      
      // Determinar grupo (fornecedor ou subgrupo) usando os mapas com String para chave
      let grupoNome: string
      if (tipo === "fornecedor") {
        grupoNome = fornecedoresMap[String(produto.fornecedor_id)] || "Sem Fornecedor"
      } else {
        grupoNome = subgruposMap[String(produto.subgrupo_id)] || "Sem Subgrupo"
      }
      
      const codigoProduto = produto.codigo_barras || produto.id?.toString() || "-"
      
      if (!porGrupoProduto[grupoNome]) {
        porGrupoProduto[grupoNome] = {}
      }
      
      // Agrupar produtos iguais somando quantidades e valores
      if (!porGrupoProduto[grupoNome][codigoProduto]) {
        porGrupoProduto[grupoNome][codigoProduto] = {
          codigo: codigoProduto,
          nome: produto.descricao || "Produto",
          quantidade: 0,
          custo: 0,
          venda: 0
        }
      }
      
      porGrupoProduto[grupoNome][codigoProduto].quantidade += qtd
      porGrupoProduto[grupoNome][codigoProduto].custo += custoTotal
      porGrupoProduto[grupoNome][codigoProduto].venda += vendaTotal
    }
    
    // Converter para estrutura final com totais por grupo
    for (const [grupoNome, produtos] of Object.entries(porGrupoProduto)) {
      const produtosArray = Object.values(produtos).map(p => ({
        ...p,
        lucro: p.venda - p.custo,
        margem: p.venda > 0 ? ((p.venda - p.custo) / p.venda * 100) : 0
      }))
      
      const custoGrupo = produtosArray.reduce((a, b) => a + b.custo, 0)
      const vendaGrupo = produtosArray.reduce((a, b) => a + b.venda, 0)
      const lucroGrupo = vendaGrupo - custoGrupo
      
      porGrupo[grupoNome] = {
        custo: custoGrupo,
        venda: vendaGrupo,
        lucro: lucroGrupo,
        produtos: produtosArray
      }
    }
    
    const filialInfo = filialSelecionada === "todas" ? "Todas as Filiais" : 
      filiais.find(f => f.id === filialSelecionada)?.nome || ""
    
    const totalCusto = Object.values(porGrupo).reduce((a, b) => a + b.custo, 0)
    const totalVenda = Object.values(porGrupo).reduce((a, b) => a + b.venda, 0)
    const totalLucro = Object.values(porGrupo).reduce((a, b) => a + b.lucro, 0)
    
    // Ordenar por lucro (maior primeiro)
    const gruposOrdenados = Object.entries(porGrupo)
      .map(([nome, dados]) => ({ nome, ...dados, margem: dados.venda > 0 ? (dados.lucro / dados.venda * 100) : 0 }))
      .sort((a, b) => b.lucro - a.lucro)
    
    setIndustriaData({
      filial: filialInfo,
      mes: format(mesReferencia, "MMMM/yyyy", { locale: ptBR }),
      tipo,
      grupos: gruposOrdenados,
      totalCusto,
      totalVenda,
      totalLucro,
      margemTotal: totalVenda > 0 ? (totalLucro / totalVenda * 100) : 0
    })
    
    setLoadingRelatorio(false)
    setShowVendasIndustria(true)
  }
  
  // Exibir produtos de um grupo (fornecedor ou subgrupo)
  function verProdutosGrupo(grupoNome: string, produtos: any[]) {
    setIndustriaDetalhes({
      nome: grupoNome,
      produtos
    })
  }
  
  async function salvarVendasIndustria() {
    if (!empresaId || !industriaData) return
    setSalvando(true)
    
    const mesRef = format(mesReferencia, "yyyy-MM-01")
    const tipoSalvar = tipoRelatorioFornecedor === "subgrupo" ? "INDUSTRIA_SUBGRUPO" : "INDUSTRIA_FORNECEDOR"
    
    await supabase
      .from("fechamentos_mensais")
      .upsert({
        empresa_id: empresaId,
        filial_id: filialSelecionada === "todas" ? null : filialSelecionada,
        mes_referencia: mesRef,
        tipo: tipoSalvar,
        dados: industriaData
      }, { onConflict: "empresa_id,filial_id,mes_referencia,tipo" })
    
    setSalvando(false)
    setShowVendasIndustria(false)
  }

  // ==================== MOVIMENTACAO CONTAS ====================
  async function gerarMovimentacao() {
    if (!empresaId) return
    setLoadingRelatorio(true)
    
    const inicioMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth(), 1), "yyyy-MM-dd")
    const fimMes = format(new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0), "yyyy-MM-dd")
    
    // 1. Buscar tipos de despesa da tabela "despesas" 
    // Filtrar apenas Ativo Circulante e Apuração de Haveres
    const { data: tiposDespesa } = await supabase
      .from("despesas")
      .select("id, descricao, ativo_circulante, apuracao_haveres")
    
    // Criar mapa e set de IDs incluídos (Ativo Circulante OU Apuração de Haveres)
    const tiposDespesaMap: Record<string, string> = {}
    const despesasIncluidas = new Set<string>()
    
    for (const tipo of (tiposDespesa || [])) {
      tiposDespesaMap[tipo.id] = tipo.descricao
      if (tipo.ativo_circulante === true || tipo.apuracao_haveres === true) {
        despesasIncluidas.add(tipo.id)
      }
    }
    
    // 2. Buscar lançamentos de contas_pagar PAGOS no período
    const filiaisIds = filiais.map(f => f.id)
    
    const { data: pagamentos } = await supabase
      .from("contas_pagar")
      .select(`
        id,
        valor_pago,
        valor_documento,
        data_pagamento,
        observacao,
        documento,
        fornecedor_nome,
        tipo_despesa_id,
        categoria_despesa
      `)
      .in("filial_id", filialSelecionada !== "todas" ? [filialSelecionada] : filiaisIds)
      .eq("ativo", true)
      .in("situacao", ["LIQUIDADO", "PAGO", "QUITADO"])
      .gte("data_pagamento", inicioMes)
      .lte("data_pagamento", fimMes)
    
    // 3. Filtrar apenas lançamentos com tipo de despesa Ativo Circulante ou Apuração de Haveres
    const lancamentosFiltrados = (pagamentos || []).filter(p => {
      const tipoDespesaId = p.tipo_despesa_id || p.categoria_despesa
      return tipoDespesaId && despesasIncluidas.has(tipoDespesaId)
    })
    
    // 4. Agrupar por tipo de despesa (igual à API de despesas)
    const movimentacoesPorCategoria: { [key: string]: { total: number; lancamentos: any[] } } = {}
    
    lancamentosFiltrados.forEach((p: any) => {
      const tipoDespesaId = p.tipo_despesa_id || p.categoria_despesa || ""
      const categoria = tiposDespesaMap[tipoDespesaId] || "Outras Movimentacoes"
      
      if (!movimentacoesPorCategoria[categoria]) {
        movimentacoesPorCategoria[categoria] = { total: 0, lancamentos: [] }
      }
      
      const valor = Number(p.valor_pago) || Number(p.valor_documento) || 0
      movimentacoesPorCategoria[categoria].total += valor
      movimentacoesPorCategoria[categoria].lancamentos.push({
        id: p.id,
        descricao: p.observacao || categoria,
        fornecedor: p.fornecedor_nome,
        documento: p.documento,
        valor: valor,
        data_pagamento: p.data_pagamento
      })
    })
    
    // Converter para array e ordenar por valor
    const movimentacoesAgrupadas = Object.entries(movimentacoesPorCategoria)
      .map(([categoria, dados]) => ({
        categoria,
        total: dados.total,
        lancamentos: dados.lancamentos
      }))
      .sort((a, b) => b.total - a.total)
    
    const filialInfo = filialSelecionada === "todas" ? "Todas as Filiais" : 
      filiais.find(f => f.id === filialSelecionada)?.nome || ""
    
    setMovimentacaoData({
      filial: filialInfo,
      mes: format(mesReferencia, "MMMM/yyyy", { locale: ptBR }),
      movimentacoes: movimentacoesAgrupadas,
      total: movimentacoesAgrupadas.reduce((a, m) => a + m.total, 0)
    })
    
    setLoadingRelatorio(false)
    setShowMovimentacao(true)
  }
  
  async function salvarMovimentacao() {
    if (!empresaId || !movimentacaoData) return
    setSalvando(true)
    
    const mesRef = format(mesReferencia, "yyyy-MM-01")
    
    await supabase
      .from("fechamentos_mensais")
      .upsert({
        empresa_id: empresaId,
        filial_id: filialSelecionada === "todas" ? null : filialSelecionada,
        mes_referencia: mesRef,
        tipo: "MOVIMENTACAO",
        dados: movimentacaoData
      }, { onConflict: "empresa_id,filial_id,mes_referencia,tipo" })
    
    setSalvando(false)
    setShowMovimentacao(false)
  }

  // ==================== PATRIMONIO ====================
  async function gerarPatrimonio() {
    if (!empresaId) return
    setLoadingRelatorio(true)
    
    const filialId = filialSelecionada === "todas" ? null : filialSelecionada
    
    // 1. Saldo dos locais de cobranca (bancos)
    const { data: locais } = await supabase
      .from("locais_cobranca")
      .select("id, descricao, saldo")
      .eq("empresa_id", empresaId)
    
    const saldoBancos = (locais || []).reduce((acc, l) => acc + (Number(l.saldo) || 0), 0)
    
    // 2. Saldo tesouraria
    const { data: tesouraria } = await supabase
      .from("tesourarias")
      .select("saldo_atual")
      .eq("empresa_id", empresaId)
      .eq(filialId ? "filial_id" : "empresa_id", filialId || empresaId)
    
    const saldoTesouraria = (tesouraria || []).reduce((acc, t) => acc + (Number(t.saldo_atual) || 0), 0)
    
    // 3. Estoque valorizado
    let queryEstoque = supabase
      .from("estoque")
      .select("quantidade, preco_custo")
      .eq("empresa_id", empresaId)
    
    if (filialId) {
      queryEstoque = queryEstoque.eq("filial_id", filialId)
    }
    
    const { data: estoque } = await queryEstoque
    const valorEstoque = (estoque || []).reduce((acc, e) => 
      acc + (Number(e.quantidade) || 0) * (Number(e.preco_custo) || 0), 0)
    
    // 4. Contas a pagar (proximos meses) - filtrar por filiais da empresa
    const hoje = new Date()
    const contasPorMes: Record<string, number> = {}
    const filiaisIds = filiais.map(f => f.id)
    
    for (let i = 0; i < 6; i++) {
      const mesRef = new Date(hoje.getFullYear(), hoje.getMonth() + i, 1)
      const inicioMes = format(mesRef, "yyyy-MM-dd")
      const fimMes = format(new Date(mesRef.getFullYear(), mesRef.getMonth() + 1, 0), "yyyy-MM-dd")
      
      // Filtrar por filiais da empresa - incluir apenas registros ativos (nao excluidos/arquivados)
      let queryContas = supabase
        .from("contas_pagar")
        .select("id, valor_documento, valor_pago")
        .eq("ativo", true)
        .in("situacao", ["ABERTO", "PARCIAL"])
        .gte("data_vencimento", inicioMes)
        .lte("data_vencimento", fimMes)
      
      // Filtrar por filial - se especifica, usa ela; senao usa todas da empresa
      if (filialId) {
        queryContas = queryContas.eq("filial_id", filialId)
      } else if (filiaisIds.length > 0) {
        queryContas = queryContas.in("filial_id", filiaisIds)
      }
      
      const { data: contas } = await queryContas
      const mesNome = format(mesRef, "MMMM/yyyy", { locale: ptBR })
      // Usar valor_documento - valor_pago para contas parcialmente pagas
      contasPorMes[mesNome] = (contas || []).reduce((acc, c) => {
        const valorDoc = Number((c as any).valor_documento) || 0
        const valorPago = Number((c as any).valor_pago) || 0
        return acc + (valorDoc - valorPago)
      }, 0)
    }
    
    const totalContasPagar = Object.values(contasPorMes).reduce((a, b) => a + b, 0)
    
    const filialInfo = filialSelecionada === "todas" ? "Todas as Filiais" : 
      filiais.find(f => f.id === filialSelecionada)?.nome || ""
    
    const ativo = saldoBancos + saldoTesouraria + valorEstoque
    const passivo = totalContasPagar
    
    setPatrimonioData({
      filial: filialInfo,
      mes: format(mesReferencia, "MMMM/yyyy", { locale: ptBR }),
      saldoBancos,
      saldoTesouraria,
      valorEstoque,
      contasPorMes,
      totalContasPagar,
      ativo,
      passivo,
      valorPatrimonial: ativo - passivo
    })
    
    setLoadingRelatorio(false)
    setShowPatrimonio(true)
  }
  
  async function salvarPatrimonio() {
    if (!empresaId || !patrimonioData) return
    setSalvando(true)
    
    const mesRef = format(mesReferencia, "yyyy-MM-01")
    
    await supabase
      .from("fechamentos_mensais")
      .upsert({
        empresa_id: empresaId,
        filial_id: filialSelecionada === "todas" ? null : filialSelecionada,
        mes_referencia: mesRef,
        tipo: "PATRIMONIO",
        dados: patrimonioData
      }, { onConflict: "empresa_id,filial_id,mes_referencia,tipo" })
    
    setSalvando(false)
    setShowPatrimonio(false)
  }

  // ==================== HISTORICO ====================
  async function carregarHistorico(tipo: string) {
    if (!empresaId) return
    setHistoricoTipo(tipo)
    setLoadingRelatorio(true)
    
    const { data } = await supabase
      .from("fechamentos_mensais")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("tipo", tipo)
      .order("mes_referencia", { ascending: false })
      .limit(12)
    
    setHistorico(data || [])
    setLoadingRelatorio(false)
    setShowHistorico(true)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <Loader2 className="h-8 w-8 animate-spin text-white" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Header */}
      <div className="p-4 flex items-center gap-4 border-b border-slate-700">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-3 flex-1">
          {empresaLogo && (
            <img src={empresaLogo} alt="Logo" className="h-10 w-10 rounded-lg object-cover" />
          )}
          <div>
            <h1 className="font-bold">{empresaNome}</h1>
            <p className="text-xs text-slate-400">Fechamento Mensal</p>
          </div>
        </div>
      </div>
      
      {/* Seletor de Mes e Filial */}
      <div className="p-4 space-y-4">
        <Card className="bg-slate-800/90 border-slate-700 backdrop-blur-sm">
          <CardContent className="p-4 space-y-4">
            {/* Mes de Referencia */}
            <div className="flex items-center justify-center gap-4">
              <Button variant="ghost" size="icon" onClick={getMesAnterior}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-amber-500" />
                <span className="font-semibold text-lg">
                  {format(mesReferencia, "MMMM yyyy", { locale: ptBR })}
                </span>
              </div>
              <Button variant="ghost" size="icon" onClick={getMesProximo}>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
            
            {/* Filial */}
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-slate-400" />
              <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                <SelectTrigger className="flex-1 bg-slate-700 border-slate-600">
                  <SelectValue placeholder="Selecione a filial" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas as Filiais</SelectItem>
                  {filiais.map(f => (
                    <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
        
        {/* Botoes */}
        <div className="space-y-3">
          {/* 1. Vendas Mensal */}
          <Button 
            className="w-full h-16 text-white font-semibold justify-start pl-4 text-base bg-emerald-600 hover:bg-emerald-700"
            onClick={gerarVendasMensal}
            disabled={loadingRelatorio}
          >
            <TrendingUp className="h-6 w-6 mr-3" />
            <div className="text-left">
              <p>Vendas Mensal</p>
              <p className="text-xs font-normal opacity-80">Receitas por forma de pagamento</p>
            </div>
          </Button>
          
          {/* 2. Despesas Mensal */}
          <Button 
            className="w-full h-16 text-white font-semibold justify-start pl-4 text-base bg-red-600 hover:bg-red-700"
            onClick={gerarDespesasMensal}
            disabled={loadingRelatorio}
          >
            <Receipt className="h-6 w-6 mr-3" />
            <div className="text-left">
              <p>Despesas Mensal</p>
              <p className="text-xs font-normal opacity-80">Exceto aquisicao de mercadorias</p>
            </div>
          </Button>
          
          {/* 3. Vendas Industria */}
          <Button 
            className="w-full h-16 text-white font-semibold justify-start pl-4 text-base bg-blue-600 hover:bg-blue-700"
            onClick={() => setShowEscolhaRelatorio(true)}
            disabled={loadingRelatorio}
          >
            <Factory className="h-6 w-6 mr-3" />
            <div className="text-left">
              <p>Vendas Por Fornecedores</p>
              <p className="text-xs font-normal opacity-80">Lucratividade por fornecedor ou subgrupo</p>
            </div>
          </Button>
          
          {/* 4. Movimentacao Contas */}
          <Button 
            className="w-full h-16 text-white font-semibold justify-start pl-4 text-base bg-purple-600 hover:bg-purple-700"
            onClick={gerarMovimentacao}
            disabled={loadingRelatorio}
          >
            <Wallet className="h-6 w-6 mr-3" />
            <div className="text-left">
              <p>Movimentacao de Contas Principais</p>
              <p className="text-xs font-normal opacity-80">Despesas listadas individualmente</p>
            </div>
          </Button>
          
          {/* 5. Valor Patrimonial */}
          <Button 
            className="w-full h-16 text-white font-semibold justify-start pl-4 text-base bg-amber-600 hover:bg-amber-700"
            onClick={gerarPatrimonio}
            disabled={loadingRelatorio}
          >
            <Building2 className="h-6 w-6 mr-3" />
            <div className="text-left">
              <p>Valor Patrimonial</p>
              <p className="text-xs font-normal opacity-80">Balanco patrimonial da filial</p>
            </div>
          </Button>
          
          {/* 6. DRE - Planilha de Despesas */}
          <Button
            className="w-full h-16 text-white font-semibold justify-start pl-4 text-base bg-cyan-600 hover:bg-cyan-700"
            onClick={() => router.push(`/fechamento-mensal/${slug}/dre`)}
          >
            <FileSpreadsheet className="h-6 w-6 mr-3" />
            <div className="text-left">
              <p>Planilha DRE</p>
              <p className="text-xs font-normal opacity-80">Demonstrativo de Resultados por filial</p>
            </div>
          </Button>
        </div>
        
        {/* Historico */}
        <Card className="bg-slate-800 border-slate-700 mt-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-slate-400 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Fechamentos Anteriores
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-5 gap-2">
            <Button variant="outline" size="sm" className="text-xs" onClick={() => carregarHistorico("VENDAS")}>
              Vendas
            </Button>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => carregarHistorico("DESPESAS")}>
              Despesas
            </Button>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => carregarHistorico("INDUSTRIA")}>
              Industria
            </Button>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => carregarHistorico("MOVIMENTACAO")}>
              Movim.
            </Button>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => carregarHistorico("PATRIMONIO")}>
              Patrim.
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ==================== DIALOGS ==================== */}
      
      {/* Dialog Vendas Mensal - Resumo por Filial */}
      <Dialog open={showVendasMensal} onOpenChange={(open) => {
        setShowVendasMensal(open)
        if (!open) setFilialDetalhes(null)
      }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-600">
              {filialDetalhes ? (
                <>
                  <Button size="icon" variant="ghost" onClick={() => setFilialDetalhes(null)} className="mr-1 h-8 w-8">
                    <ArrowLeft className="w-4 h-4" />
                  </Button>
                  {filialDetalhes.filial_nome}
                </>
              ) : (
                "Vendas Mensal - Por Filial"
              )}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">{vendasData?.mes}</p>
          </DialogHeader>
          
          {loadingRelatorio ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : !filialDetalhes ? (
            /* TELA 1: Lista de Filiais */
            <div className="space-y-3">
              {vendasPorFilial.map(f => (
                <Card 
                  key={f.filial_id} 
                  className="bg-emerald-50 cursor-pointer hover:bg-emerald-100 transition-colors"
                  onClick={() => carregarDetalhesFilial(f.filial_id, f.filial_nome)}
                >
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{f.filial_nome}</p>
                        <p className="text-sm text-muted-foreground">{f.qtd_vendas} cupons</p>
                      </div>
                      <Eye className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-sm mt-2 pt-2 border-t border-emerald-200">
                      <div>
                        <p className="text-muted-foreground">Vendas</p>
                        <p className="font-semibold text-emerald-700">{formatCurrency(f.total_vendas)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Custo</p>
                        <p className="font-medium text-gray-600">{formatCurrency(f.total_custo)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Receita</p>
                        <p className="font-bold text-emerald-700">{formatCurrency(f.receita)}</p>
                      </div>
                    </div>
                    <div className="text-right text-sm mt-1">
                      <span className="text-muted-foreground">Margem: </span>
                      <span className="font-semibold text-emerald-700">{f.margem.toFixed(2)}%</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              {/* Totais */}
              {vendasData && (
                <Card className="bg-emerald-600 text-white">
                  <CardContent className="p-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-emerald-100">Total Vendas</span>
                        <span className="font-bold text-lg">{formatCurrency(vendasData.totalVendas)}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-emerald-100">Total Custo</span>
                        <span className="font-bold text-lg">{formatCurrency(vendasData.custoMercadoria)}</span>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-emerald-500">
                        <span className="text-emerald-100 font-semibold">Total Receita</span>
                        <span className="font-bold text-xl">{formatCurrency(vendasData.receitaTotal)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            /* TELA 2: Detalhes da Filial por Forma de Pagamento */
            <div className="space-y-4">
              {/* Tabela por Forma de Pagamento */}
              <div className="border rounded-lg overflow-hidden">
                <div className="bg-gray-100 px-4 py-2 font-semibold text-sm grid grid-cols-3">
                  <span>Forma Pagamento</span>
                  <span className="text-center">Cupons</span>
                  <span className="text-right">Valor</span>
                </div>
                {filialDetalhes.formasPagamento.map((fp: any, idx: number) => (
                  <div key={idx} className="px-4 py-2 text-sm grid grid-cols-3 border-t">
                    <span>{fp.forma}</span>
                    <span className="text-center">{fp.cupons}</span>
                    <span className="text-right font-medium">{formatCurrency(fp.valor)}</span>
                  </div>
                ))}
              </div>
              
              {/* Resumo */}
              <div className="border-t pt-3 space-y-2">
                <div className="flex justify-between font-semibold">
                  <span>Total de Vendas</span>
                  <span className="text-emerald-600">{formatCurrency(filialDetalhes.totalVendas)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Custo das Mercadorias</span>
                  <span>{formatCurrency(filialDetalhes.custoMercadoria)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg">
                  <span>Receita Total</span>
                  <span className="text-emerald-600">{formatCurrency(filialDetalhes.receitaTotal)}</span>
                </div>
              </div>
              
              <Button variant="outline" onClick={() => setFilialDetalhes(null)} className="w-full">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar para Resumo
              </Button>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVendasMensal(false)}>Fechar</Button>
            {!filialDetalhes && (
              <Button onClick={salvarVendasMensal} disabled={salvando} className="bg-emerald-600 hover:bg-emerald-700">
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-2" /> Gravar</>}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Despesas Mensal */}
      <Dialog open={showDespesasMensal} onOpenChange={(open) => {
        setShowDespesasMensal(open)
        if (!open) setDespesaDetalhes(null)
      }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-red-600">
              {despesaDetalhes ? `Lançamentos - ${despesaDetalhes.nome}` : `Despesas Mensal - ${despesasData?.filial}`}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">{despesasData?.mes}</p>
          </DialogHeader>
          
          {loadingRelatorio ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : !despesaDetalhes ? (
            /* TELA 1: Lista de Despesas por Categoria */
            despesasData && (
              <div className="space-y-2">
                {(despesasData.despesas || []).length === 0 ? (
                  <p className="text-center text-muted-foreground py-4">Nenhuma despesa encontrada no periodo selecionado</p>
                ) : (
                  (despesasData.despesas || []).map((desp: any) => (
                    <button
                      key={desp.categoria}
                      onClick={() => verLancamentosDespesa(desp.categoria, desp.lancamentos)}
                      className="w-full flex justify-between items-center p-3 bg-gray-50 rounded text-sm hover:bg-gray-100 transition-colors text-left"
                    >
                      <div className="flex flex-col">
                        <span>{desp.categoria}</span>
                        <span className="text-xs text-muted-foreground">{desp.lancamentos?.length || 0} lancamento(s)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{formatCurrency(desp.total)}</span>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </div>
                    </button>
                  ))
                )}
                <div className="border-t pt-3">
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total Despesas</span>
                    <span className="text-red-600">{formatCurrency(despesasData.total)}</span>
                  </div>
                </div>
              </div>
            )
          ) : (
            /* TELA 2: Detalhes dos Lançamentos da Categoria */
            <div className="space-y-3">
              {despesaDetalhes.lancamentos.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhum lancamento encontrado</p>
              ) : (
                despesaDetalhes.lancamentos.map((lanc: any) => (
                  <div key={lanc.id} className="p-3 bg-gray-50 rounded text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{lanc.descricao || lanc.fornecedor || "Sem descricao"}</span>
                      <span className="font-semibold text-red-600">{formatCurrency(Number(lanc.valor) || 0)}</span>
                    </div>
                    {lanc.documento && (
                      <p className="text-xs text-muted-foreground">Doc: {lanc.documento}</p>
                    )}
                    {lanc.fornecedor && lanc.descricao && (
                      <p className="text-xs text-muted-foreground">Forn: {lanc.fornecedor}</p>
                    )}
                    {lanc.data_pagamento && (
                      <p className="text-xs text-muted-foreground">Pago em: {format(new Date(lanc.data_pagamento), "dd/MM/yyyy")}</p>
                    )}
                  </div>
                ))
              )}
              
              <Button variant="outline" onClick={() => setDespesaDetalhes(null)} className="w-full">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar para Resumo
              </Button>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowDespesasMensal(false)
              setDespesaDetalhes(null)
            }}>Fechar</Button>
            {!despesaDetalhes && (
              <Button onClick={salvarDespesasMensal} disabled={salvando} className="bg-red-600 hover:bg-red-700">
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-2" /> Gravar</>}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Escolha do Relatorio (Por Fornecedor ou Subgrupo) */}
      <Dialog open={showEscolhaRelatorio} onOpenChange={setShowEscolhaRelatorio}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-blue-600">Selecione a forma do Relatorio</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-3 py-4">
            <button
              onClick={() => gerarVendasIndustria("subgrupo")}
              className="w-full flex items-center gap-3 p-4 border rounded-lg hover:bg-gray-50 transition-colors text-left"
            >
              <div className="w-5 h-5 rounded-full border-2 border-blue-600 flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-full bg-transparent" />
              </div>
              <span className="font-medium">Por Subgrupo</span>
            </button>
            
            <button
              onClick={() => gerarVendasIndustria("fornecedor")}
              className="w-full flex items-center gap-3 p-4 border rounded-lg hover:bg-gray-50 transition-colors text-left"
            >
              <div className="w-5 h-5 rounded-full border-2 border-blue-600 flex items-center justify-center">
                <div className="w-2.5 h-2.5 rounded-full bg-transparent" />
              </div>
              <span className="font-medium">Por Fornecedores</span>
            </button>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEscolhaRelatorio(false)}>Cancelar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Vendas Por Fornecedores/Subgrupo */}
      <Dialog open={showVendasIndustria} onOpenChange={(open) => {
        setShowVendasIndustria(open)
        if (!open) setGrupoExpandido(null)
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-blue-600">
              Por {tipoRelatorioFornecedor === "subgrupo" ? "SubGrupos" : "Fornecedores"} - {industriaData?.filial}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">{industriaData?.mes}</p>
          </DialogHeader>
          
          {loadingRelatorio ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : industriaData && (
            <div className="space-y-4">
              {industriaData.grupos?.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">
                  Nenhum {tipoRelatorioFornecedor === "subgrupo" ? "subgrupo" : "fornecedor"} encontrado
                </p>
              ) : (
                industriaData.grupos.map((grupo: any) => (
                  <div key={grupo.nome} className="border rounded-lg overflow-hidden">
                    {/* Header do Card - Clicavel */}
                    <button
                      onClick={() => setGrupoExpandido(grupoExpandido === grupo.nome ? null : grupo.nome)}
                      className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <span className="font-bold text-gray-800 uppercase">{grupo.nome}</span>
                      <div className="flex items-center gap-4 text-sm">
                        <span>Custo: <strong>{formatCurrency(grupo.custo)}</strong></span>
                        <span>Venda: <strong>{formatCurrency(grupo.venda)}</strong></span>
                        <span className={`font-semibold ${grupo.margem >= 20 ? "text-emerald-600" : grupo.margem >= 10 ? "text-amber-600" : "text-red-600"}`}>
                          Lucro: {formatCurrency(grupo.lucro)} ({grupo.margem.toFixed(2)}%)
                        </span>
                        <ChevronRight className={`w-5 h-5 transition-transform ${grupoExpandido === grupo.nome ? "rotate-90" : ""}`} />
                      </div>
                    </button>
                    
                    {/* Tabela de Produtos - Expandivel */}
                    {grupoExpandido === grupo.nome && (
                      <div className="border-t">
                        {/* Cabecalho da Tabela */}
                        <div className="grid grid-cols-7 gap-2 px-4 py-2 bg-gray-100 text-xs font-semibold text-gray-600">
                          <span>Cod. Barras</span>
                          <span className="col-span-2">Descricao</span>
                          <span className="text-right">Qtd</span>
                          <span className="text-right">Custo</span>
                          <span className="text-right">Venda</span>
                          <span className="text-right">Lucro</span>
                        </div>
                        
                        {/* Linhas de Produtos */}
                        {grupo.produtos.map((prod: any, idx: number) => (
                          <div key={idx} className="grid grid-cols-7 gap-2 px-4 py-2 border-b last:border-b-0 text-sm hover:bg-gray-50">
                            <span className="text-blue-600 font-medium">{prod.codigo}</span>
                            <span className="col-span-2 truncate" title={prod.nome}>{prod.nome}</span>
                            <span className="text-right">{prod.quantidade}</span>
                            <span className="text-right">{formatCurrency(prod.custo)}</span>
                            <span className="text-right">{formatCurrency(prod.venda)}</span>
                            <span className={`text-right font-semibold ${prod.margem >= 20 ? "text-emerald-600" : prod.margem >= 10 ? "text-amber-600" : "text-red-600"}`}>
                              {formatCurrency(prod.lucro)} <span className="text-xs">({prod.margem.toFixed(2)}%)</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              
              {/* Total Geral */}
              <div className="flex items-center justify-between p-4 bg-gray-800 text-white rounded-lg font-bold">
                <span>TOTAL GERAL</span>
                <div className="flex items-center gap-6 text-sm">
                  <span>Custo: {formatCurrency(industriaData.totalCusto)}</span>
                  <span>Venda: {formatCurrency(industriaData.totalVenda)}</span>
                  <span className={`${industriaData.margemTotal >= 20 ? "text-emerald-400" : industriaData.margemTotal >= 10 ? "text-amber-400" : "text-red-400"}`}>
                    Lucro: {formatCurrency(industriaData.totalLucro)} ({industriaData.margemTotal.toFixed(2)}%)
                  </span>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowVendasIndustria(false)
              setGrupoExpandido(null)
            }}>Fechar</Button>
            <Button onClick={salvarVendasIndustria} disabled={salvando} className="bg-blue-600 hover:bg-blue-700">
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-2" /> Gravar</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Movimentacao */}
      <Dialog open={showMovimentacao} onOpenChange={setShowMovimentacao}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-purple-600">Movimentacao de Contas - {movimentacaoData?.filial}</DialogTitle>
            <p className="text-sm text-muted-foreground">{movimentacaoData?.mes}</p>
          </DialogHeader>
          
          {loadingRelatorio ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : !movimentacaoDetalhes ? (
            /* TELA 1: Lista de Movimentações por Categoria */
            movimentacaoData && (
              <div className="space-y-2">
                {movimentacaoData.movimentacoes.length === 0 ? (
                  <p className="text-center text-muted-foreground py-4">Nenhuma movimentacao encontrada</p>
                ) : (
                  movimentacaoData.movimentacoes.map((m: any) => (
                    <button
                      key={m.categoria}
                      onClick={() => verLancamentosMovimentacao(m.categoria, m.lancamentos)}
                      className="w-full flex justify-between items-center p-3 bg-gray-50 rounded text-sm hover:bg-gray-100 transition-colors text-left"
                    >
                      <div className="flex flex-col">
                        <span>{m.categoria}</span>
                        <span className="text-xs text-muted-foreground">{m.lancamentos?.length || 0} lancamento(s)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{formatCurrency(m.total)}</span>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </div>
                    </button>
                  ))
                )}
                <div className="border-t pt-3">
                  <div className="flex justify-between font-bold text-lg">
                    <span>Total</span>
                    <span className="text-purple-600">{formatCurrency(movimentacaoData.total)}</span>
                  </div>
                </div>
              </div>
            )
          ) : (
            /* TELA 2: Detalhes dos Lançamentos da Categoria */
            <div className="space-y-3">
              {movimentacaoDetalhes.lancamentos.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhum lancamento encontrado</p>
              ) : (
                movimentacaoDetalhes.lancamentos.map((lanc: any) => (
                  <div key={lanc.id} className="p-3 bg-gray-50 rounded text-sm space-y-1">
                    <div className="flex justify-between">
                      <span className="font-medium">{lanc.fornecedor || lanc.descricao || "Sem descricao"}</span>
                      <span className="font-semibold text-purple-600">{formatCurrency(Number(lanc.valor) || 0)}</span>
                    </div>
                    {lanc.documento && (
                      <p className="text-xs text-muted-foreground">Doc: {lanc.documento}</p>
                    )}
                    {lanc.fornecedor && lanc.descricao && (
                      <p className="text-xs text-muted-foreground">Obs: {lanc.descricao}</p>
                    )}
                    {lanc.data_pagamento && (
                      <p className="text-xs text-muted-foreground">Pago em: {format(new Date(lanc.data_pagamento), "dd/MM/yyyy")}</p>
                    )}
                  </div>
                ))
              )}
              
              <Button variant="outline" onClick={() => setMovimentacaoDetalhes(null)} className="w-full">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar para Resumo
              </Button>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowMovimentacao(false)
              setMovimentacaoDetalhes(null)
            }}>Fechar</Button>
            {!movimentacaoDetalhes && (
              <Button onClick={salvarMovimentacao} disabled={salvando} className="bg-purple-600 hover:bg-purple-700">
                {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-2" /> Gravar</>}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Patrimonio */}
      <Dialog open={showPatrimonio} onOpenChange={setShowPatrimonio}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-amber-600">Balanco Patrimonial - {patrimonioData?.filial}</DialogTitle>
            <p className="text-sm text-muted-foreground">{patrimonioData?.mes}</p>
          </DialogHeader>
          
          {loadingRelatorio ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : patrimonioData && (
            <div className="space-y-4">
              {/* Ativo */}
              <div>
                <h3 className="font-semibold text-sm text-slate-500 mb-2">ATIVO</h3>
                <div className="space-y-1">
                  <div className="flex justify-between p-2 bg-green-50 rounded text-sm">
                    <span>Saldo no Banco</span>
                    <span className="font-semibold">{formatCurrency(patrimonioData.saldoBancos)}</span>
                  </div>
                  <div className="flex justify-between p-2 bg-green-50 rounded text-sm">
                    <span>Tesouraria</span>
                    <span className="font-semibold">{formatCurrency(patrimonioData.saldoTesouraria)}</span>
                  </div>
                  <div className="flex justify-between p-2 bg-green-50 rounded text-sm">
                    <span>Valor do Estoque</span>
                    <span className="font-semibold">{formatCurrency(patrimonioData.valorEstoque)}</span>
                  </div>
                  <div className="flex justify-between p-2 bg-green-100 rounded font-semibold">
                    <span>Total Ativo</span>
                    <span className="text-green-600">{formatCurrency(patrimonioData.ativo)}</span>
                  </div>
                </div>
              </div>
              
              {/* Passivo */}
              <div>
                <h3 className="font-semibold text-sm text-slate-500 mb-2">PASSIVO (Contas a Pagar)</h3>
                <div className="space-y-1">
                  {Object.entries(patrimonioData.contasPorMes).map(([mes, valor]) => (
                    <div key={mes} className="flex justify-between p-2 bg-red-50 rounded text-sm">
                      <span>Contas a Pagar {mes}</span>
                      <span className="font-semibold">{formatCurrency(valor as number)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between p-2 bg-red-100 rounded font-semibold">
                    <span>Total Passivo</span>
                    <span className="text-red-600">{formatCurrency(patrimonioData.passivo)}</span>
                  </div>
                </div>
              </div>
              
              {/* Valor Patrimonial */}
              <div className="border-t-2 pt-4">
                <div className="flex justify-between p-4 bg-amber-100 rounded-lg">
                  <span className="font-bold text-lg">VALOR PATRIMONIAL</span>
                  <span className={`font-bold text-xl ${patrimonioData.valorPatrimonial >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {formatCurrency(patrimonioData.valorPatrimonial)}
                  </span>
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPatrimonio(false)}>Fechar</Button>
            <Button onClick={salvarPatrimonio} disabled={salvando} className="bg-amber-600 hover:bg-amber-700">
              {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Save className="h-4 w-4 mr-2" /> Gravar</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog Historico */}
      <Dialog open={showHistorico} onOpenChange={setShowHistorico}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Historico - {historicoTipo}</DialogTitle>
          </DialogHeader>
          
          {loadingRelatorio ? (
            <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : (
            <div className="space-y-2">
              {historico.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">Nenhum fechamento encontrado</p>
              ) : (
                historico.map(h => (
                  <Card key={h.id} className="cursor-pointer hover:bg-gray-50" onClick={() => {
                    // Abrir o fechamento salvo
                    if (h.tipo === "VENDAS") { setVendasData(h.dados); setShowVendasMensal(true) }
                    if (h.tipo === "DESPESAS") { setDespesasData(h.dados); setShowDespesasMensal(true) }
                    if (h.tipo === "INDUSTRIA") { setIndustriaData(h.dados); setShowVendasIndustria(true) }
                    if (h.tipo === "MOVIMENTACAO") { setMovimentacaoData(h.dados); setShowMovimentacao(true) }
                    if (h.tipo === "PATRIMONIO") { setPatrimonioData(h.dados); setShowPatrimonio(true) }
                    setShowHistorico(false)
                  }}>
                    <CardContent className="p-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium">{format(new Date(h.mes_referencia), "MMMM/yyyy", { locale: ptBR })}</p>
                        <p className="text-xs text-muted-foreground">
                          Gerado em {format(new Date(h.created_at), "dd/MM/yyyy HH:mm")}
                        </p>
                      </div>
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
