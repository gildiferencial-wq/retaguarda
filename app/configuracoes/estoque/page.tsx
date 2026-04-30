"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { ArrowLeft, Settings, AlertTriangle, CheckCircle, Package, RefreshCw, FileText } from "lucide-react"
import { Input } from "@/components/ui/input"
import Link from "next/link"
import { toast } from "sonner"

interface TipoMovimento {
  id: number
  codigo: number
  descricao: string
  tipo: string
  operacao: string
  usar_como_estoque_inicial: boolean
}

interface ConfiguracaoSistema {
  id?: string
  empresa_id: string
  filial_id?: string
  tipo_movimento_venda_pdv_id?: string
  tipo_movimento_venda_nf_id?: string
  tipo_movimento_compra_nf_id?: string
  tipo_movimento_inventario_id?: string
  data_estoque_inicial?: string
}

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface ResumoInventario {
  totalProdutos: number
  totalItensEstoque: number
  estoqueValorizado: number
  dataInventario: string
  filialNome: string
}

interface CstOption {
  id: string
  codigo: string
  descricao: string
}

interface DadosFiscaisEmMassa {
  cst_icms_id: string
  cst_pis_id: string
  cst_cofins_id: string
  cst_ipi_id: string
  cfop_id: string
  aliquota_icms: string
  aliquota_pis: string
  aliquota_cofins: string
  aliquota_ipi: string
}

interface CfopFiscalMapping {
  id?: string
  empresa_id?: string
  cfop_entrada_codigo: string
  cfop_saida_id: string
  cst_icms_id: string
  cst_pis_id: string
  cst_cofins_id: string
  aliquota_icms: string
}

export default function ConfiguracoesEstoquePage() {
  const [tiposMovimento, setTiposMovimento] = useState<TipoMovimento[]>([])
  const [config, setConfig] = useState<ConfiguracaoSistema | null>(null)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [corrigindo, setCorrigindo] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [statusCorrecao, setStatusCorrecao] = useState("")
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [empresaId, setEmpresaId] = useState<string>("")
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [resumoInventario, setResumoInventario] = useState<ResumoInventario | null>(null)
  const [carregandoResumo, setCarregandoResumo] = useState(false)
  const [resultadoCorrecao, setResultadoCorrecao] = useState<{
    produtosCorrigidos: number
    totalProdutos: number
    estoqueValorizado: number
    filialNome: string
  } | null>(null)

  // Estados para atualização fiscal em massa
  const [cstIcmsOptions, setCstIcmsOptions] = useState<CstOption[]>([])
  const [cstPisOptions, setCstPisOptions] = useState<CstOption[]>([])
  const [cstCofinsOptions, setCstCofinsOptions] = useState<CstOption[]>([])
  const [cstIpiOptions, setCstIpiOptions] = useState<CstOption[]>([])
  const [cfopOptions, setCfopOptions] = useState<CstOption[]>([])
  const [dadosFiscais, setDadosFiscais] = useState<DadosFiscaisEmMassa>({
    cst_icms_id: "",
    cst_pis_id: "",
    cst_cofins_id: "",
    cst_ipi_id: "",
    cfop_id: "",
    aliquota_icms: "",
    aliquota_pis: "",
    aliquota_cofins: "",
    aliquota_ipi: "",
  })
  const [atualizandoFiscal, setAtualizandoFiscal] = useState(false)
  const [progressoFiscal, setProgressoFiscal] = useState(0)
  const [statusFiscal, setStatusFiscal] = useState("")
  const [showConfirmFiscal, setShowConfirmFiscal] = useState(false)
  const [resultadoFiscal, setResultadoFiscal] = useState<{
    totalProdutos: number
    produtosAtualizados: number
  } | null>(null)

  // Estados para mapeamento CFOP -> Dados Fiscais
  const [cfopMappings, setCfopMappings] = useState<CfopFiscalMapping[]>([])
  const [cfopEntradaOptions, setCfopEntradaOptions] = useState<CstOption[]>([])
  const [novoMapping, setNovoMapping] = useState<CfopFiscalMapping>({
    cfop_entrada_codigo: "",
    cfop_saida_id: "",
    cst_icms_id: "",
    cst_pis_id: "",
    cst_cofins_id: "",
    aliquota_icms: "",
  })
  const [salvandoMapping, setSalvandoMapping] = useState(false)
  const [editandoMapping, setEditandoMapping] = useState<string | null>(null)
  
  // Estados para cadastro de novos CFOPs
  const [novoCfopEntrada, setNovoCfopEntrada] = useState({ codigo: "", descricao: "" })
  const [novoCfopSaida, setNovoCfopSaida] = useState({ codigo: "", descricao: "" })
  const [salvandoCfop, setSalvandoCfop] = useState(false)
  
  // Estados para edição de descrição do CFOP
  const [editandoCfop, setEditandoCfop] = useState<{ id: string; codigo: string; descricao: string; tipo: string } | null>(null)
  const [novaDescricaoCfop, setNovaDescricaoCfop] = useState("")
  const [salvandoDescricao, setSalvandoDescricao] = useState(false)

  const supabase = createClient()

  // Helper: buscar todos os registros paginando (Supabase limita a 1000 por query)
  // queryBuilder deve retornar a query SEM .range() - a paginacao e adicionada automaticamente
  async function fetchAllPaginated<T>(
    queryBuilder: () => any,
    pageSize = 1000
  ): Promise<T[]> {
    const allData: T[] = []
    let offset = 0

    while (true) {
      const query = queryBuilder()
      const { data, error } = await query.range(offset, offset + pageSize - 1)
      
      if (error) throw error
      if (!data || data.length === 0) break
      
      allData.push(...data)
      if (data.length < pageSize) break
      offset += pageSize
    }
    return allData
  }

  useEffect(() => {
    carregarDados()
  }, [])

  const carregarDados = async () => {
    try {
      // 1. Buscar tipos de movimento PRIMEIRO - independente do usuario
      const { data: tipos, error: erroTipos } = await supabase
        .from("tipos_movimentacao")
        .select("*")
        .eq("ativo", true)
        .order("codigo")

      if (tipos && tipos.length > 0) {
        setTiposMovimento(tipos)
      }

      // 2. Buscar empresa do usuario (tabela correta: company_users)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)

        // 3. Buscar filiais da empresa
        const { data: filiaisData } = await supabase
          .from("filiais")
          .select("id, codigo, nome")
          .eq("empresa_id", companyUser.empresa_id)
          .eq("ativa", true)
          .order("codigo")

        if (filiaisData && filiaisData.length > 0) {
          setFiliais(filiaisData)
          setFilialSelecionada(filiaisData[0].id)
        }

        // Buscar CSTs e CFOPs para os selects fiscais
        const [{ data: cstIcms }, { data: cstPis }, { data: cstCofins }, { data: cstIpi }, { data: cfopsSaida }, { data: cfopsEntrada }, { data: mappings }] = await Promise.all([
          supabase.from("cst_icms").select("id, codigo, descricao").eq("ativo", true).order("codigo"),
          supabase.from("cst_pis").select("id, codigo, descricao").eq("ativo", true).order("codigo"),
          supabase.from("cst_cofins").select("id, codigo, descricao").eq("ativo", true).order("codigo"),
          supabase.from("cst_ipi").select("id, codigo, descricao").eq("ativo", true).order("codigo"),
          supabase.from("cfop").select("id, codigo, descricao").eq("ativo", true).eq("tipo", "SAIDA").order("codigo"),
          supabase.from("cfop").select("id, codigo, descricao").eq("ativo", true).eq("tipo", "ENTRADA").order("codigo"),
          supabase.from("cfop_fiscal_mapping").select("*").eq("empresa_id", companyUser.empresa_id).order("cfop_entrada_codigo"),
        ])
        if (cstIcms) setCstIcmsOptions(cstIcms)
        if (cstPis) setCstPisOptions(cstPis)
        if (cstCofins) setCstCofinsOptions(cstCofins)
        if (cstIpi) setCstIpiOptions(cstIpi)
        if (cfopsSaida) setCfopOptions(cfopsSaida)
        if (cfopsEntrada) setCfopEntradaOptions(cfopsEntrada)
        if (mappings) setCfopMappings(mappings)

        // 4. Buscar configuracao existente
        const { data: configExistente } = await supabase
          .from("configuracoes_sistema")
          .select("*")
          .eq("empresa_id", companyUser.empresa_id)
          .is("filial_id", null)
          .maybeSingle()

        if (configExistente) {
          // Converter IDs para string para os selects
          setConfig({
            ...configExistente,
            tipo_movimento_venda_pdv_id: configExistente.tipo_movimento_venda_pdv_id ? String(configExistente.tipo_movimento_venda_pdv_id) : "",
            tipo_movimento_venda_nf_id: configExistente.tipo_movimento_venda_nf_id ? String(configExistente.tipo_movimento_venda_nf_id) : "",
            tipo_movimento_compra_nf_id: configExistente.tipo_movimento_compra_nf_id ? String(configExistente.tipo_movimento_compra_nf_id) : "",
            tipo_movimento_inventario_id: configExistente.tipo_movimento_inventario_id ? String(configExistente.tipo_movimento_inventario_id) : "",
          })
        } else {
          // Config padrao: 4 = SAIDA POR VENDA, 1 = ENTRADA POR COMPRA, 6 = AJUSTE DE INVENTARIO
          const tipoVendaPDV = tipos?.find((t: any) => t.codigo === 4)
          const tipoCompraNF = tipos?.find((t: any) => t.codigo === 1)
          const tipoInventario = tipos?.find((t: any) => t.codigo === 6)

          setConfig({
            empresa_id: companyUser.empresa_id,
            tipo_movimento_venda_pdv_id: tipoVendaPDV ? String(tipoVendaPDV.id) : "",
            tipo_movimento_venda_nf_id: tipoVendaPDV ? String(tipoVendaPDV.id) : "",
            tipo_movimento_compra_nf_id: tipoCompraNF ? String(tipoCompraNF.id) : "",
            tipo_movimento_inventario_id: tipoInventario ? String(tipoInventario.id) : "",
          })
        }
      } else {
        // Sem empresa, criar config vazio
        setConfig({
          empresa_id: "",
          tipo_movimento_venda_pdv_id: "",
          tipo_movimento_venda_nf_id: "",
          tipo_movimento_compra_nf_id: "",
          tipo_movimento_inventario_id: "",
        })
      }
    } catch (err) {
      console.error("[v0] Erro ao carregar dados:", err)
    } finally {
      setLoading(false)
    }
  }

  // Carregar resumo do inventario quando filial ou data mudam
  const carregarResumoInventario = async () => {
    if (!empresaId || !filialSelecionada || !config?.data_estoque_inicial) {
      setResumoInventario(null)
      return
    }

    setCarregandoResumo(true)
    try {
      const dataInicial = config.data_estoque_inicial

      // Buscar TODOS os movimentos de inventario na data (paginando)
      // Inventario identificado por observacao "Inventario importado%" (tipo_movimento_id pode ser NULL)
      const movInventarios: any[] = []
      let offset = 0
      const pageSize = 1000

      while (true) {
        const { data: batch } = await supabase
          .from("estoque_historico")
          .select("quantidade, saldo_posterior, produto_id, created_at")
          .like("observacao", "Inventario importado%")
          .gte("created_at", dataInicial + "T00:00:00")
          .lte("created_at", dataInicial + "T23:59:59")
          .range(offset, offset + pageSize - 1)

        if (!batch || batch.length === 0) break
        movInventarios.push(...batch)
        if (batch.length < pageSize) break
        offset += pageSize
      }

      // Se nao encontrou por observacao, tentar pelo tipo_movimento_id = 6
      if (movInventarios.length === 0) {
        let offset2 = 0
        while (true) {
          const { data: batch } = await supabase
            .from("estoque_historico")
            .select("quantidade, saldo_posterior, produto_id, created_at")
            .eq("tipo_movimento_id", 6)
            .gte("created_at", dataInicial + "T00:00:00")
            .lte("created_at", dataInicial + "T23:59:59")
            .range(offset2, offset2 + pageSize - 1)

          if (!batch || batch.length === 0) break
          movInventarios.push(...batch)
          if (batch.length < pageSize) break
          offset2 += pageSize
        }
      }

      if (movInventarios.length === 0) {
        setResumoInventario(null)
        setCarregandoResumo(false)
        return
      }

      // Buscar precos de custo dos produtos do inventario
      const produtoIds = [...new Set(movInventarios.map(m => m.produto_id))]
      
      // Paginar a busca de produtos em lotes de 100 IDs (limite do .in())
      const precosMap = new Map<string, number>()
      for (let i = 0; i < produtoIds.length; i += 100) {
        const batch = produtoIds.slice(i, i + 100)
        const { data: prods } = await supabase
          .from("produtos")
          .select("id, preco_custo")
          .in("id", batch)
        if (prods) {
          for (const p of prods) {
            precosMap.set(p.id, Number(p.preco_custo) || 0)
          }
        }
      }

      // Para produtos com multiplos lancamentos de inventario (arquivos diferentes),
      // o saldo_posterior do ULTIMO registro ja tem o valor acumulado correto.
      // Usar MAX(saldo_posterior) por produto = mesma logica validada no SQL.
      const inventarioPorProduto = new Map<string, number>()
      for (const mov of movInventarios) {
        const qtd = Number(mov.saldo_posterior) || Number(mov.quantidade) || 0
        const atual = inventarioPorProduto.get(mov.produto_id) || 0
        // MAX: pegar o maior saldo_posterior (que e o acumulado final)
        if (qtd > atual) {
          inventarioPorProduto.set(mov.produto_id, qtd)
        }
      }

      let totalItens = 0
      let valorTotal = 0
      for (const [prodId, qtd] of inventarioPorProduto) {
        const custo = precosMap.get(prodId) || 0
        totalItens += qtd
        valorTotal += qtd * custo
      }

      const filialNome = filiais.find(f => f.id === filialSelecionada)?.nome || ""
      setResumoInventario({
        totalProdutos: inventarioPorProduto.size,
        totalItensEstoque: totalItens,
        estoqueValorizado: valorTotal,
        dataInventario: dataInicial,
        filialNome,
      })
    } catch (err) {
      console.error("[v0] Erro ao carregar resumo:", err)
      setResumoInventario(null)
    } finally {
      setCarregandoResumo(false)
    }
  }

  // Recarregar resumo quando filial ou config mudam
  useEffect(() => {
    if (empresaId && filialSelecionada && config?.data_estoque_inicial) {
      carregarResumoInventario()
    }
  }, [filialSelecionada, config?.data_estoque_inicial, empresaId])

  const salvarConfiguracoes = async () => {
    if (!config || !empresaId) return
    setSalvando(true)

    try {
      // Preparar dados convertendo strings para numeros (bigint no banco)
      const dados = {
        empresa_id: empresaId,
        tipo_movimento_venda_pdv_id: config.tipo_movimento_venda_pdv_id ? Number(config.tipo_movimento_venda_pdv_id) : null,
        tipo_movimento_venda_nf_id: config.tipo_movimento_venda_nf_id ? Number(config.tipo_movimento_venda_nf_id) : null,
        tipo_movimento_compra_nf_id: config.tipo_movimento_compra_nf_id ? Number(config.tipo_movimento_compra_nf_id) : null,
        tipo_movimento_inventario_id: config.tipo_movimento_inventario_id ? Number(config.tipo_movimento_inventario_id) : null,
        data_estoque_inicial: config.data_estoque_inicial || null,
        updated_at: new Date().toISOString()
      }

      if (config.id) {
        // Atualizar
        const { error } = await supabase
          .from("configuracoes_sistema")
          .update(dados)
          .eq("id", config.id)

        if (error) throw error
      } else {
        // Inserir novo
        const { data, error } = await supabase
          .from("configuracoes_sistema")
          .insert(dados)
          .select()
          .single()

        if (error) throw error
        if (data) setConfig({ ...config, id: data.id })
      }

      toast.success("Configuracoes salvas com sucesso!")
    } catch (err: any) {
      console.error("[v0] Erro ao salvar:", err)
      toast.error("Erro ao salvar: " + (err.message || "Erro desconhecido"))
    } finally {
      setSalvando(false)
    }
  }

  const iniciarCorrecao = () => {
    if (!config?.data_estoque_inicial) {
      toast.error("Defina a data do estoque inicial antes de corrigir")
      return
    }
    if (!filialSelecionada) {
      toast.error("Selecione a filial para corrigir o estoque")
      return
    }
    setShowConfirmDialog(true)
  }

  const executarCorrecaoEstoque = async () => {
    setShowConfirmDialog(false)
    setCorrigindo(true)
    setProgresso(0)
    setStatusCorrecao("Iniciando correcao...")

    try {
      // 1. Buscar data do estoque inicial
      const dataInicial = config?.data_estoque_inicial
      if (!dataInicial) throw new Error("Data do estoque inicial nao definida")

      setStatusCorrecao("Buscando configuracoes de movimentos...")
      setProgresso(5)

      // 2. Buscar filial selecionada
      if (!filialSelecionada) throw new Error("Filial nao selecionada")
      const filialNome = filiais.find(f => f.id === filialSelecionada)?.nome || "Filial"
      
      // 3. Buscar TODOS os produtos da empresa (paginando para nao limitar a 1000)
      setStatusCorrecao(`Carregando todos os produtos...`)
      const produtos = await fetchAllPaginated<any>(() =>
        supabase
          .from("produtos")
          .select("id, codigo, descricao, estoque_atual, preco_custo")
          .eq("empresa_id", empresaId)
          .order("codigo")
      )

      if (!produtos || produtos.length === 0) throw new Error("Nenhum produto encontrado")
      setStatusCorrecao(`${produtos.length} produtos encontrados. Iniciando recalculo...`)
      setProgresso(10)

      // 4. Para cada produto, calcular o saldo correto
      // Logica baseada nos dados REAIS do banco:
      //   - Inventario: observacao LIKE 'Inventario importado%' (tipo_movimento_id pode ser NULL)
      //   - Vendas/Movimentos: registros APOS o inventario (quantidade ja vem com sinal: negativo = saida)
      const totalProdutos = produtos.length
      let produtosProcessados = 0
      let produtosCorrigidos = 0
      let estoqueValorizadoTotal = 0

      for (const produto of produtos) {
        setStatusCorrecao(`Processando ${produto.codigo} - ${(produto.descricao || "").substring(0, 30)}... (${produtosProcessados + 1}/${totalProdutos})`)

        // a) Buscar TODOS os registros de inventario do produto na data informada
        //    Pode ter multiplos lancamentos de arquivos diferentes - o saldo_posterior
        //    acumula, entao o MAX(saldo_posterior) e o valor correto do estoque inicial
        const { data: movsInventario } = await supabase
          .from("estoque_historico")
          .select("quantidade, saldo_posterior, created_at")
          .eq("produto_id", produto.id)
          .like("observacao", "Inventario importado%")
          .gte("created_at", dataInicial + "T00:00:00")
          .lte("created_at", dataInicial + "T23:59:59")
          .order("created_at", { ascending: false })

        let estoqueInicial = 0
        let dataInventario = dataInicial + "T23:59:59"
        
        if (movsInventario && movsInventario.length > 0) {
          // MAX(saldo_posterior) = valor acumulado correto do inventario
          for (const mov of movsInventario) {
            const qtd = Number(mov.saldo_posterior) || Number(mov.quantidade) || 0
            if (qtd > estoqueInicial) {
              estoqueInicial = qtd
              dataInventario = mov.created_at
            }
          }
        } else {
          // Tentar buscar pelo tipo_movimento_id = 6 (AJUSTE DE INVENTARIO)
          const { data: movsInvByTipo } = await supabase
            .from("estoque_historico")
            .select("quantidade, saldo_posterior, created_at")
            .eq("produto_id", produto.id)
            .eq("tipo_movimento_id", 6)
            .gte("created_at", dataInicial + "T00:00:00")
            .lte("created_at", dataInicial + "T23:59:59")
            .order("created_at", { ascending: false })
          
          if (movsInvByTipo && movsInvByTipo.length > 0) {
            for (const mov of movsInvByTipo) {
              const qtd = Number(mov.saldo_posterior) || Number(mov.quantidade) || 0
              if (qtd > estoqueInicial) {
                estoqueInicial = qtd
                dataInventario = mov.created_at
              }
            }
          }
        }

        // b) Buscar TODAS as movimentacoes APOS o inventario
        //    As quantidades ja vem com sinal: negativo = saida, positivo = entrada
        //    Exclui o proprio registro de inventario (que ja usamos como ponto de partida)
        const movimentos = await fetchAllPaginated<any>(() =>
          supabase
            .from("estoque_historico")
            .select("quantidade, observacao")
            .eq("produto_id", produto.id)
            .gt("created_at", dataInventario)
            .not("observacao", "like", "Inventario importado%")
            .order("created_at", { ascending: true })
        )

        // c) Calcular saldo: Estoque Inicial + soma de todas as movimentacoes
        //    (as quantidades ja sao negativas para saidas e positivas para entradas)
        let saldoCalculado = estoqueInicial

        if (movimentos && movimentos.length > 0) {
          for (const mov of movimentos) {
            const quantidade = Number(mov.quantidade) || 0
            saldoCalculado += quantidade
          }
        }

        // Garantir que estoque nao fique negativo
        if (saldoCalculado < 0) saldoCalculado = 0

        // d) Calcular estoque valorizado do produto (estoque x custo)
        const precoCusto = Number(produto.preco_custo) || 0
        estoqueValorizadoTotal += saldoCalculado * precoCusto

        // e) Atualizar estoque do produto se estiver diferente
        const estoqueAtual = Number(produto.estoque_atual) || 0
        if (Math.abs(saldoCalculado - estoqueAtual) > 0.001) {
          await supabase
            .from("produtos")
            .update({ 
              estoque_atual: saldoCalculado,
              updated_at: new Date().toISOString()
            })
            .eq("id", produto.id)

          produtosCorrigidos++
        }

        produtosProcessados++
        setProgresso(10 + Math.round((produtosProcessados / totalProdutos) * 85))
      }

      setProgresso(100)
      const filialNomeResult = filiais.find(f => f.id === filialSelecionada)?.nome || "Filial"
      const valorFormatado = estoqueValorizadoTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      
      setResultadoCorrecao({
        produtosCorrigidos,
        totalProdutos,
        estoqueValorizado: estoqueValorizadoTotal,
        filialNome: filialNomeResult,
      })
      
      setStatusCorrecao(
        `Correcao finalizada (${filialNomeResult})! ${produtosCorrigidos} de ${totalProdutos} produtos corrigidos. ` +
        `Estoque Valorizado: ${valorFormatado}`
      )
      toast.success(
        `Correcao concluida! ${produtosCorrigidos} produtos corrigidos. Estoque Valorizado: ${valorFormatado}`
      )
      
      // Recarregar resumo do inventario
      carregarResumoInventario()

    } catch (err: any) {
      toast.error("Erro na correcao: " + err.message)
      setStatusCorrecao("Erro: " + err.message)
    } finally {
      setTimeout(() => {
        setCorrigindo(false)
        setProgresso(0)
        setStatusCorrecao("")
      }, 5000)
    }
  }

  // Função para verificar se há dados fiscais preenchidos
  const temDadosFiscaisParaAtualizar = () => {
    return (
      dadosFiscais.cst_icms_id ||
      dadosFiscais.cst_pis_id ||
      dadosFiscais.cst_cofins_id ||
      dadosFiscais.cfop_id ||
      dadosFiscais.aliquota_icms ||
      dadosFiscais.aliquota_pis ||
      dadosFiscais.aliquota_cofins ||
      dadosFiscais.aliquota_ipi
    )
  }

  // Função para executar a atualização fiscal em massa
  const executarAtualizacaoFiscal = async () => {
    setShowConfirmFiscal(false)
    setAtualizandoFiscal(true)
    setProgressoFiscal(0)
    setStatusFiscal("Iniciando atualizacao fiscal...")

    try {
      // 1. Buscar todos os produtos da empresa
      setStatusFiscal("Carregando produtos...")
      const produtos = await fetchAllPaginated<any>(() =>
        supabase
          .from("produtos")
          .select("id, codigo, descricao")
          .eq("empresa_id", empresaId)
          .eq("ativo", true)
          .order("codigo")
      )

      if (!produtos || produtos.length === 0) {
        throw new Error("Nenhum produto ativo encontrado")
      }

      setStatusFiscal(`${produtos.length} produtos encontrados. Atualizando dados fiscais...`)
      setProgressoFiscal(10)

      // 2. Preparar os dados para atualização
      const dadosParaAtualizar: any = {
        updated_at: new Date().toISOString()
      }

      // Só incluir campos que foram preenchidos
      if (dadosFiscais.cst_icms_id) {
        dadosParaAtualizar.cst_icms_id = dadosFiscais.cst_icms_id
      }
      if (dadosFiscais.cst_pis_id) {
        dadosParaAtualizar.cst_pis_id = dadosFiscais.cst_pis_id
      }
      if (dadosFiscais.cst_cofins_id) {
        dadosParaAtualizar.cst_cofins_id = dadosFiscais.cst_cofins_id
      }
      if (dadosFiscais.cst_ipi_id) {
        dadosParaAtualizar.cst_ipi_id = dadosFiscais.cst_ipi_id
      }
      if (dadosFiscais.cfop_id) {
        dadosParaAtualizar.cfop_id = dadosFiscais.cfop_id
      }
      if (dadosFiscais.aliquota_icms) {
        dadosParaAtualizar.aliquota_icms = parseFloat(dadosFiscais.aliquota_icms) || 0
      }
      if (dadosFiscais.aliquota_pis) {
        dadosParaAtualizar.aliquota_pis = parseFloat(dadosFiscais.aliquota_pis) || 0
      }
      if (dadosFiscais.aliquota_cofins) {
        dadosParaAtualizar.aliquota_cofins = parseFloat(dadosFiscais.aliquota_cofins) || 0
      }
      if (dadosFiscais.aliquota_ipi) {
        dadosParaAtualizar.aliquota_ipi = parseFloat(dadosFiscais.aliquota_ipi) || 0
      }

      // 3. Atualizar produtos em lotes de 100
      const totalProdutos = produtos.length
      let produtosAtualizados = 0
      const batchSize = 100

      for (let i = 0; i < produtos.length; i += batchSize) {
        const batch = produtos.slice(i, i + batchSize)
        const ids = batch.map((p: any) => p.id)

        const { error } = await supabase
          .from("produtos")
          .update(dadosParaAtualizar)
          .in("id", ids)

        if (error) {
          console.error("[v0] Erro ao atualizar lote:", error)
        } else {
          produtosAtualizados += batch.length
        }

        setProgressoFiscal(10 + Math.round((i / totalProdutos) * 85))
        setStatusFiscal(`Atualizando... ${Math.min(i + batchSize, totalProdutos)}/${totalProdutos} produtos`)
      }

      setProgressoFiscal(100)
      setResultadoFiscal({
        totalProdutos,
        produtosAtualizados,
      })
      setStatusFiscal(`Atualizacao concluida! ${produtosAtualizados} produtos atualizados.`)
      toast.success(`Dados fiscais atualizados em ${produtosAtualizados} produtos!`)

      // Limpar os campos após sucesso
      setDadosFiscais({
        cst_icms_id: "",
        cst_pis_id: "",
        cst_cofins_id: "",
        cst_ipi_id: "",
        cfop_id: "",
        aliquota_icms: "",
        aliquota_pis: "",
        aliquota_cofins: "",
        aliquota_ipi: "",
      })

    } catch (err: any) {
      toast.error("Erro na atualizacao: " + err.message)
      setStatusFiscal("Erro: " + err.message)
    } finally {
      setTimeout(() => {
        setAtualizandoFiscal(false)
        setProgressoFiscal(0)
        setStatusFiscal("")
      }, 5000)
    }
  }

  // Funções para gerenciar mapeamento CFOP -> Dados Fiscais
  const salvarMapping = async () => {
    if (!novoMapping.cfop_entrada_codigo) {
      toast.error("Selecione o CFOP de Entrada")
      return
    }

    setSalvandoMapping(true)
    try {
      const dadosMapping: any = {
        empresa_id: empresaId,
        cfop_entrada_codigo: novoMapping.cfop_entrada_codigo,
        cfop_saida_id: novoMapping.cfop_saida_id || null,
        cst_icms_id: novoMapping.cst_icms_id || null,
        cst_pis_id: novoMapping.cst_pis_id || null,
        cst_cofins_id: novoMapping.cst_cofins_id || null,
        aliquota_icms: novoMapping.aliquota_icms ? parseFloat(novoMapping.aliquota_icms) : null,
      }

      if (editandoMapping) {
        // Atualizar existente
        const { error } = await supabase
          .from("cfop_fiscal_mapping")
          .update(dadosMapping)
          .eq("id", editandoMapping)

        if (error) throw error
        toast.success("Mapeamento atualizado!")
      } else {
        // Verificar se já existe mapeamento para este CFOP de entrada exato
        const { data: existente } = await supabase
          .from("cfop_fiscal_mapping")
          .select("id, cfop_entrada_codigo")
          .eq("empresa_id", empresaId)
          .eq("cfop_entrada_codigo", novoMapping.cfop_entrada_codigo)
          .maybeSingle()

        if (existente) {
          toast.error("Já existe um mapeamento para o CFOP de entrada " + novoMapping.cfop_entrada_codigo)
          setSalvandoMapping(false)
          return
        }

        // Criar novo
        const { error } = await supabase
          .from("cfop_fiscal_mapping")
          .insert(dadosMapping)

        if (error) {
          console.error("[v0] Erro ao salvar mapeamento CFOP:", error)
          throw error
        }
        toast.success("Mapeamento criado!")
      }

      // Recarregar mapeamentos
      const { data: mappings } = await supabase
        .from("cfop_fiscal_mapping")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("cfop_entrada_codigo")
      
      if (mappings) setCfopMappings(mappings)

      // Limpar formulário
      setNovoMapping({
        cfop_entrada_codigo: "",
        cfop_saida_id: "",
        cst_icms_id: "",
        cst_pis_id: "",
        cst_cofins_id: "",
        aliquota_icms: "",
      })
      setEditandoMapping(null)

    } catch (err: any) {
      toast.error("Erro ao salvar: " + err.message)
    } finally {
      setSalvandoMapping(false)
    }
  }

  const editarMapping = (mapping: any) => {
    setEditandoMapping(mapping.id)
    setNovoMapping({
      cfop_entrada_codigo: mapping.cfop_entrada_codigo || "",
      cfop_saida_id: mapping.cfop_saida_id || "",
      cst_icms_id: mapping.cst_icms_id || "",
      cst_pis_id: mapping.cst_pis_id || "",
      cst_cofins_id: mapping.cst_cofins_id || "",
      aliquota_icms: mapping.aliquota_icms?.toString() || "",
    })
  }

  const excluirMapping = async (id: string) => {
    if (!confirm("Deseja excluir este mapeamento?")) return

    try {
      const { error } = await supabase
        .from("cfop_fiscal_mapping")
        .delete()
        .eq("id", id)

      if (error) throw error
      toast.success("Mapeamento excluido!")

      setCfopMappings(prev => prev.filter(m => m.id !== id))
    } catch (err: any) {
      toast.error("Erro ao excluir: " + err.message)
    }
  }

  const cancelarEdicao = () => {
    setEditandoMapping(null)
    setNovoMapping({
      cfop_entrada_codigo: "",
      cfop_saida_id: "",
      cst_icms_id: "",
      cst_pis_id: "",
      cst_cofins_id: "",
      aliquota_icms: "",
    })
  }

  // Funções para cadastrar novos CFOPs
  const adicionarCfopEntrada = async () => {
    if (!novoCfopEntrada.codigo.trim()) {
      toast.error("Informe o codigo do CFOP")
      return
    }
    setSalvandoCfop(true)
    try {
      // Verificar se já existe como ENTRADA (mesmo codigo pode existir como entrada e saida)
      const { data: existente } = await supabase
        .from("cfop")
        .select("id")
        .eq("codigo", novoCfopEntrada.codigo.trim())
        .eq("tipo", "ENTRADA")
        .maybeSingle()
      
      if (existente) {
        toast.error("CFOP de Entrada já cadastrado!")
        setSalvandoCfop(false)
        return
      }
      
      const dadosInsert = {
        codigo: novoCfopEntrada.codigo.trim(),
        descricao: novoCfopEntrada.descricao.trim() || `CFOP ${novoCfopEntrada.codigo.trim()}`,
        tipo: "ENTRADA",
        ativo: true
      }
      
      const { error } = await supabase.from("cfop").insert(dadosInsert)
      
      if (error) throw error
      toast.success("CFOP de Entrada adicionado!")
      setNovoCfopEntrada({ codigo: "", descricao: "" })
      
      // Recarregar lista de CFOPs de entrada
      const { data: cfopsEntrada } = await supabase
        .from("cfop")
        .select("id, codigo, descricao")
        .eq("ativo", true)
        .eq("tipo", "ENTRADA")
        .order("codigo")
      if (cfopsEntrada) setCfopEntradaOptions(cfopsEntrada)
    } catch (err: any) {
      toast.error("Erro ao adicionar CFOP: " + err.message)
    } finally {
      setSalvandoCfop(false)
    }
  }

  // Função para editar descrição do CFOP
  const abrirEdicaoDescricaoCfop = (cfop: CstOption, tipo: "ENTRADA" | "SAIDA") => {
    setEditandoCfop({ id: cfop.id, codigo: cfop.codigo, descricao: cfop.descricao, tipo })
    setNovaDescricaoCfop(cfop.descricao)
  }

  const salvarDescricaoCfop = async () => {
    if (!editandoCfop) return
    setSalvandoDescricao(true)
    
    try {
      const { error } = await supabase
        .from("cfop")
        .update({ descricao: novaDescricaoCfop.trim().toUpperCase() })
        .eq("id", editandoCfop.id)
      
      if (error) throw error
      
      toast.success("Descricao do CFOP atualizada!")
      
      // Recarregar CFOPs
      if (editandoCfop.tipo === "ENTRADA") {
        const { data: cfopsEntrada } = await supabase
          .from("cfop")
          .select("id, codigo, descricao")
          .eq("ativo", true)
          .eq("tipo", "ENTRADA")
          .order("codigo")
        if (cfopsEntrada) setCfopEntradaOptions(cfopsEntrada)
      } else {
        const { data: cfopsSaida } = await supabase
          .from("cfop")
          .select("id, codigo, descricao")
          .eq("ativo", true)
          .eq("tipo", "SAIDA")
          .order("codigo")
        if (cfopsSaida) setCfopOptions(cfopsSaida)
      }
      
      setEditandoCfop(null)
      setNovaDescricaoCfop("")
    } catch (err: any) {
      toast.error("Erro ao atualizar: " + err.message)
    } finally {
      setSalvandoDescricao(false)
    }
  }

  const adicionarCfopSaida = async () => {
    if (!novoCfopSaida.codigo.trim()) {
      toast.error("Informe o codigo do CFOP")
      return
    }
    setSalvandoCfop(true)
    try {
      // Verificar se já existe como SAIDA
      const { data: existente } = await supabase
        .from("cfop")
        .select("id")
        .eq("codigo", novoCfopSaida.codigo.trim())
        .eq("tipo", "SAIDA")
        .maybeSingle()
      
      if (existente) {
        toast.error("CFOP de Saida já cadastrado!")
        setSalvandoCfop(false)
        return
      }
      
      const dadosInsert = {
        codigo: novoCfopSaida.codigo.trim(),
        descricao: novoCfopSaida.descricao.trim() || `CFOP ${novoCfopSaida.codigo.trim()}`,
        tipo: "SAIDA",
        ativo: true
      }
      
      const { error } = await supabase.from("cfop").insert(dadosInsert)
      
      if (error) throw error
      toast.success("CFOP de Saida adicionado!")
      setNovoCfopSaida({ codigo: "", descricao: "" })
      
      // Recarregar lista de CFOPs de saída
      const { data: cfopsSaida } = await supabase
        .from("cfop")
        .select("id, codigo, descricao")
        .eq("ativo", true)
        .eq("tipo", "SAIDA")
        .order("codigo")
      if (cfopsSaida) setCfopOptions(cfopsSaida)
    } catch (err: any) {
      toast.error("Erro ao adicionar CFOP: " + err.message)
    } finally {
      setSalvandoCfop(false)
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/3"></div>
          <div className="h-64 bg-muted rounded"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/configuracoes">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Package className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Configuracoes de Estoque</h1>
            <p className="text-muted-foreground">Configure os tipos de movimento e corrija o estoque</p>
          </div>
        </div>
      </div>

      {/* Configuracoes de Tipos de Movimento */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Tipos de Movimento por Operacao
          </CardTitle>
          <CardDescription>
            Defina qual tipo de movimento sera usado em cada operacao do sistema
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Venda no PDV</Label>
              <Select 
                value={config?.tipo_movimento_venda_pdv_id || ""} 
                onValueChange={v => setConfig(prev => prev ? {...prev, tipo_movimento_venda_pdv_id: v} : null)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {tiposMovimento.filter(t => t.tipo === "SAIDA").map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.descricao}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Venda por Nota Fiscal</Label>
              <Select 
                value={config?.tipo_movimento_venda_nf_id || ""} 
                onValueChange={v => setConfig(prev => prev ? {...prev, tipo_movimento_venda_nf_id: v} : null)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {tiposMovimento.filter(t => t.tipo === "SAIDA").map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.descricao}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Compra por Nota Fiscal</Label>
              <Select 
                value={config?.tipo_movimento_compra_nf_id || ""} 
                onValueChange={v => setConfig(prev => prev ? {...prev, tipo_movimento_compra_nf_id: v} : null)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {tiposMovimento.filter(t => t.tipo === "ENTRADA").map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.descricao}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Inventario/Balanco</Label>
              <Select 
                value={config?.tipo_movimento_inventario_id || ""} 
                onValueChange={v => setConfig(prev => prev ? {...prev, tipo_movimento_inventario_id: v} : null)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {tiposMovimento.filter(t => t.tipo === "ENTRADA").map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.descricao} {t.usar_como_estoque_inicial && "(Estoque Inicial)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={salvarConfiguracoes} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar Configuracoes"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Resumo do Inventario / Estoque Valorizado */}
      {(resumoInventario || resultadoCorrecao || carregandoResumo) && (
        <Card className="border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-700">
              <Package className="h-5 w-5" />
              Estoque Valorizado
            </CardTitle>
            <CardDescription>
              {resumoInventario 
                ? `Resumo do inventario da filial ${resumoInventario.filialNome} em ${new Date(resumoInventario.dataInventario + "T12:00:00").toLocaleDateString("pt-BR")}`
                : "Carregando..."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {carregandoResumo ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Calculando resumo do inventario...</span>
              </div>
            ) : resumoInventario ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-blue-600 font-medium">Produtos no Inventario</p>
                  <p className="text-3xl font-bold text-blue-800 mt-1">
                    {resumoInventario.totalProdutos.toLocaleString("pt-BR")}
                  </p>
                </div>
                <div className="bg-green-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-green-600 font-medium">Total de Itens em Estoque</p>
                  <p className="text-3xl font-bold text-green-800 mt-1">
                    {resumoInventario.totalItensEstoque.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
                  </p>
                </div>
                <div className="bg-amber-50 rounded-lg p-4 text-center">
                  <p className="text-sm text-amber-600 font-medium">Estoque Valorizado (Custo)</p>
                  <p className="text-3xl font-bold text-amber-800 mt-1">
                    {resumoInventario.estoqueValorizado.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </p>
                </div>
              </div>
            ) : null}

            {/* Resultado da ultima correcao */}
            {resultadoCorrecao && (
              <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-green-700 mb-2">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-bold">Ultima Correcao Executada ({resultadoCorrecao.filialNome})</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="text-muted-foreground">Produtos processados:</span>
                    <span className="ml-2 font-bold">{resultadoCorrecao.totalProdutos.toLocaleString("pt-BR")}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Produtos corrigidos:</span>
                    <span className="ml-2 font-bold text-orange-700">{resultadoCorrecao.produtosCorrigidos.toLocaleString("pt-BR")}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Estoque Valorizado:</span>
                    <span className="ml-2 font-bold text-green-700">
                      {resultadoCorrecao.estoqueValorizado.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Correcao de Estoque */}
      <Card className="border-orange-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-orange-700">
            <RefreshCw className="h-5 w-5" />
            Corrigir Estoque
          </CardTitle>
          <CardDescription>
            Recalcula o estoque de todos os produtos baseado nos movimentos registrados
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Esta operacao vai recalcular o estoque de todos os produtos baseado na data do estoque inicial
              e nas movimentacoes registradas (vendas, compras, ajustes). Use com cuidado.
            </AlertDescription>
          </Alert>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data do Estoque Inicial *</Label>
              <input 
                type="date"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={config?.data_estoque_inicial || ""}
                onChange={e => setConfig(prev => prev ? {...prev, data_estoque_inicial: e.target.value} : null)}
              />
              <p className="text-xs text-muted-foreground">
                Data em que o inventario foi realizado. As movimentacoes serao calculadas a partir desta data (inclusive).
              </p>
            </div>
            <div className="space-y-2">
              <Label>Filial *</Label>
              <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a filial..." />
                </SelectTrigger>
                <SelectContent>
                  {filiais.map(f => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.codigo} - {f.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Selecione a filial para recalcular o estoque. Apenas movimentacoes desta filial serao consideradas.
              </p>
            </div>
          </div>

          {corrigindo && (
            <div className="space-y-2 p-4 bg-muted rounded-lg">
              <Progress value={progresso} className="h-3" />
              <p className="text-sm text-center">{statusCorrecao}</p>
            </div>
          )}

          <div className="flex justify-end">
            <Button 
              variant="destructive" 
              onClick={iniciarCorrecao}
              disabled={corrigindo || !config?.data_estoque_inicial || !filialSelecionada}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Corrigir Estoque
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Card Atualização Fiscal em Massa */}
      <Card className="border-blue-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-blue-700">
            <FileText className="h-5 w-5" />
            Atualizar Dados Fiscais em Massa
          </CardTitle>
          <CardDescription>
            Atualize os dados fiscais (CSOSN, CST PIS/COFINS, Aliquotas) de todos os produtos de uma só vez
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Esta operacao vai atualizar os dados fiscais de <strong>todos os produtos ativos</strong>. 
              Somente os campos preenchidos serao atualizados - campos vazios serao mantidos.
            </AlertDescription>
          </Alert>

          {/* CSTs / CSOSN e CFOP */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>CSOSN / CST ICMS</Label>
              <Select 
                value={dadosFiscais.cst_icms_id || "_none"} 
                onValueChange={v => setDadosFiscais(prev => ({...prev, cst_icms_id: v === "_none" ? "" : v}))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nao alterar</SelectItem>
                  {cstIcmsOptions.map(cst => (
                    <SelectItem key={cst.id} value={cst.id}>
                      {cst.codigo} - {cst.descricao?.substring(0, 40)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>CST PIS</Label>
              <Select 
                value={dadosFiscais.cst_pis_id || "_none"} 
                onValueChange={v => setDadosFiscais(prev => ({...prev, cst_pis_id: v === "_none" ? "" : v}))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nao alterar</SelectItem>
                  {cstPisOptions.map(cst => (
                    <SelectItem key={cst.id} value={cst.id}>
                      {cst.codigo} - {cst.descricao?.substring(0, 40)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>CST COFINS</Label>
              <Select 
                value={dadosFiscais.cst_cofins_id || "_none"} 
                onValueChange={v => setDadosFiscais(prev => ({...prev, cst_cofins_id: v === "_none" ? "" : v}))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nao alterar</SelectItem>
                  {cstCofinsOptions.map(cst => (
                    <SelectItem key={cst.id} value={cst.id}>
                      {cst.codigo} - {cst.descricao?.substring(0, 40)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>CST IPI</Label>
              <Select 
                value={dadosFiscais.cst_ipi_id || "_none"} 
                onValueChange={v => setDadosFiscais(prev => ({...prev, cst_ipi_id: v === "_none" ? "" : v}))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nao alterar</SelectItem>
                  {cstIpiOptions.map(cst => (
                    <SelectItem key={cst.id} value={cst.id}>
                      {cst.codigo} - {cst.descricao?.substring(0, 40)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>CFOP Saida</Label>
              <Select 
                value={dadosFiscais.cfop_id || "_none"} 
                onValueChange={v => setDadosFiscais(prev => ({...prev, cfop_id: v === "_none" ? "" : v}))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="_none">Nao alterar</SelectItem>
                  {cfopOptions.map(cfop => (
                    <SelectItem key={cfop.id} value={cfop.id}>
                      {cfop.codigo} - {cfop.descricao?.substring(0, 40)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Aliquotas */}
          <div className="grid md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Aliquota ICMS (%)</Label>
              <Input 
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="Ex: 18.00"
                value={dadosFiscais.aliquota_icms}
                onChange={e => setDadosFiscais(prev => ({...prev, aliquota_icms: e.target.value}))}
              />
            </div>

            <div className="space-y-2">
              <Label>Aliquota PIS (%)</Label>
              <Input 
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="Ex: 0.65"
                value={dadosFiscais.aliquota_pis}
                onChange={e => setDadosFiscais(prev => ({...prev, aliquota_pis: e.target.value}))}
              />
            </div>

            <div className="space-y-2">
              <Label>Aliquota COFINS (%)</Label>
              <Input 
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="Ex: 3.00"
                value={dadosFiscais.aliquota_cofins}
                onChange={e => setDadosFiscais(prev => ({...prev, aliquota_cofins: e.target.value}))}
              />
            </div>

            <div className="space-y-2">
              <Label>Aliquota IPI (%)</Label>
              <Input 
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="Ex: 0.00"
                value={dadosFiscais.aliquota_ipi}
                onChange={e => setDadosFiscais(prev => ({...prev, aliquota_ipi: e.target.value}))}
              />
            </div>
          </div>

          {/* Progresso */}
          {atualizandoFiscal && (
            <div className="space-y-2 p-4 bg-muted rounded-lg">
              <Progress value={progressoFiscal} className="h-3" />
              <p className="text-sm text-center">{statusFiscal}</p>
            </div>
          )}

          {/* Resultado */}
          {resultadoFiscal && !atualizandoFiscal && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-green-700">
                <CheckCircle className="h-5 w-5" />
                <span className="font-bold">
                  {resultadoFiscal.produtosAtualizados} de {resultadoFiscal.totalProdutos} produtos atualizados com sucesso!
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <Button 
              onClick={() => setShowConfirmFiscal(true)}
              disabled={atualizandoFiscal || !temDadosFiscaisParaAtualizar()}
            >
              <FileText className="h-4 w-4 mr-2" />
              Atualizar Dados Fiscais
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Card Mapeamento CFOP -> Dados Fiscais */}
      <Card className="border-purple-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-purple-700">
            <Settings className="h-5 w-5" />
            Mapeamento CFOP Entrada → Dados Fiscais
          </CardTitle>
          <CardDescription>
            Configure os dados fiscais que serao aplicados automaticamente aos produtos quando uma nota de entrada for aceita.
            Quando o CFOP de entrada da nota bater com um mapeamento, os dados fiscais do produto serao atualizados.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Ao aceitar uma nota de entrada, se o produto tiver um CFOP diferente do mapeamento, 
              os dados fiscais (CFOP Saida, CSOSN, CST PIS, CST COFINS, Aliquota ICMS) serao atualizados automaticamente.
            </AlertDescription>
          </Alert>

          {/* Seção para cadastrar novos CFOPs */}
          <div className="border rounded-lg p-3 bg-blue-50/50 border-blue-200">
            <h4 className="font-medium text-sm text-blue-800 mb-2">Cadastrar Novos CFOPs</h4>
            <div className="grid md:grid-cols-2 gap-4">
              {/* CFOP Entrada */}
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-blue-700">Novo CFOP Entrada (ex: 1101, 2101)</Label>
                  <div className="flex gap-1">
                    <Input
                      placeholder="Codigo"
                      className="h-8 w-20"
                      value={novoCfopEntrada.codigo}
                      onChange={(e) => setNovoCfopEntrada(prev => ({ ...prev, codigo: e.target.value }))}
                    />
                    <Input
                      placeholder="Descricao (opcional)"
                      className="h-8 flex-1"
                      value={novoCfopEntrada.descricao}
                      onChange={(e) => setNovoCfopEntrada(prev => ({ ...prev, descricao: e.target.value }))}
                    />
                  </div>
                </div>
                <Button size="sm" className="h-8" onClick={adicionarCfopEntrada} disabled={salvandoCfop}>
                  + Entrada
                </Button>
              </div>
              
              {/* CFOP Saída */}
              <div className="flex items-end gap-2">
                <div className="flex-1 space-y-1">
                  <Label className="text-xs text-blue-700">Novo CFOP Saida (ex: 5102, 6102)</Label>
                  <div className="flex gap-1">
                    <Input
                      placeholder="Codigo"
                      className="h-8 w-20"
                      value={novoCfopSaida.codigo}
                      onChange={(e) => setNovoCfopSaida(prev => ({ ...prev, codigo: e.target.value }))}
                    />
                    <Input
                      placeholder="Descricao (opcional)"
                      className="h-8 flex-1"
                      value={novoCfopSaida.descricao}
                      onChange={(e) => setNovoCfopSaida(prev => ({ ...prev, descricao: e.target.value }))}
                    />
                  </div>
                </div>
                <Button size="sm" className="h-8" onClick={adicionarCfopSaida} disabled={salvandoCfop}>
                  + Saida
                </Button>
              </div>
            </div>
            {/* Lista de CFOPs com opção de editar */}
            <div className="mt-3 grid md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-medium text-blue-700 mb-1">CFOPs de Entrada</p>
                <div className="flex flex-wrap gap-1">
                  {cfopEntradaOptions.length === 0 ? (
                    <span className="text-xs text-muted-foreground">Nenhum cadastrado</span>
                  ) : (
                    cfopEntradaOptions.map(cfop => (
                      <button
                        key={cfop.id}
                        type="button"
                        onClick={() => abrirEdicaoDescricaoCfop(cfop, "ENTRADA")}
                        className="text-xs px-2 py-1 bg-blue-100 hover:bg-blue-200 rounded text-blue-800 transition-colors"
                        title={`${cfop.codigo} - ${cfop.descricao}. Clique para editar.`}
                      >
                        {cfop.codigo}
                      </button>
                    ))
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-blue-700 mb-1">CFOPs de Saída</p>
                <div className="flex flex-wrap gap-1">
                  {cfopOptions.length === 0 ? (
                    <span className="text-xs text-muted-foreground">Nenhum cadastrado</span>
                  ) : (
                    cfopOptions.map(cfop => (
                      <button
                        key={cfop.id}
                        type="button"
                        onClick={() => abrirEdicaoDescricaoCfop(cfop, "SAIDA")}
                        className="text-xs px-2 py-1 bg-green-100 hover:bg-green-200 rounded text-green-800 transition-colors"
                        title={`${cfop.codigo} - ${cfop.descricao}. Clique para editar.`}
                      >
                        {cfop.codigo}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Formulário de novo mapeamento */}
          <div className="border rounded-lg p-4 bg-muted/30">
            <h4 className="font-medium mb-3">{editandoMapping ? "Editar Mapeamento" : "Novo Mapeamento"}</h4>
            <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">CFOP Entrada *</Label>
                <Select 
                  value={novoMapping.cfop_entrada_codigo || "_none"} 
                  onValueChange={v => setNovoMapping(prev => ({...prev, cfop_entrada_codigo: v === "_none" ? "" : v}))}
                  disabled={!!editandoMapping}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Selecione...</SelectItem>
                    {cfopEntradaOptions.map(cfop => (
                      <SelectItem key={cfop.id} value={cfop.codigo}>
                        {cfop.codigo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">CFOP Saida</Label>
                <Select 
                  value={novoMapping.cfop_saida_id || "_none"} 
                  onValueChange={v => setNovoMapping(prev => ({...prev, cfop_saida_id: v === "_none" ? "" : v}))}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nao alterar</SelectItem>
                    {cfopOptions.map(cfop => (
                      <SelectItem key={cfop.id} value={cfop.id}>
                        {cfop.codigo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">CSOSN</Label>
                <Select 
                  value={novoMapping.cst_icms_id || "_none"} 
                  onValueChange={v => setNovoMapping(prev => ({...prev, cst_icms_id: v === "_none" ? "" : v}))}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nao alterar</SelectItem>
                    {cstIcmsOptions.map(cst => (
                      <SelectItem key={cst.id} value={cst.id}>
                        {cst.codigo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">CST PIS</Label>
                <Select 
                  value={novoMapping.cst_pis_id || "_none"} 
                  onValueChange={v => setNovoMapping(prev => ({...prev, cst_pis_id: v === "_none" ? "" : v}))}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nao alterar</SelectItem>
                    {cstPisOptions.map(cst => (
                      <SelectItem key={cst.id} value={cst.id}>
                        {cst.codigo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">CST COFINS</Label>
                <Select 
                  value={novoMapping.cst_cofins_id || "_none"} 
                  onValueChange={v => setNovoMapping(prev => ({...prev, cst_cofins_id: v === "_none" ? "" : v}))}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Nao alterar</SelectItem>
                    {cstCofinsOptions.map(cst => (
                      <SelectItem key={cst.id} value={cst.id}>
                        {cst.codigo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Aliq. ICMS (%)</Label>
                <Input 
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  placeholder="Ex: 18"
                  className="h-9"
                  value={novoMapping.aliquota_icms}
                  onChange={e => setNovoMapping(prev => ({...prev, aliquota_icms: e.target.value}))}
                />
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <Button size="sm" onClick={salvarMapping} disabled={salvandoMapping}>
                {salvandoMapping ? "Salvando..." : editandoMapping ? "Atualizar" : "Adicionar"}
              </Button>
              {editandoMapping && (
                <Button size="sm" variant="outline" onClick={cancelarEdicao}>Cancelar</Button>
              )}
            </div>
          </div>

          {/* Lista de mapeamentos */}
          {cfopMappings.length > 0 && (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">CFOP Entrada</th>
                    <th className="px-3 py-2 text-left font-medium">CFOP Saida</th>
                    <th className="px-3 py-2 text-left font-medium">CSOSN</th>
                    <th className="px-3 py-2 text-left font-medium">CST PIS</th>
                    <th className="px-3 py-2 text-left font-medium">CST COFINS</th>
                    <th className="px-3 py-2 text-left font-medium">Aliq. ICMS</th>
                    <th className="px-3 py-2 text-center font-medium">Acoes</th>
                  </tr>
                </thead>
                <tbody>
                  {cfopMappings.map((mapping: any) => (
                    <tr key={mapping.id} className="border-t hover:bg-muted/50">
                      <td className="px-3 py-2 font-medium">{mapping.cfop_entrada_codigo}</td>
                      <td className="px-3 py-2">
                        {cfopOptions.find(c => c.id === mapping.cfop_saida_id)?.codigo || "-"}
                      </td>
                      <td className="px-3 py-2">
                        {cstIcmsOptions.find(c => c.id === mapping.cst_icms_id)?.codigo || "-"}
                      </td>
                      <td className="px-3 py-2">
                        {cstPisOptions.find(c => c.id === mapping.cst_pis_id)?.codigo || "-"}
                      </td>
                      <td className="px-3 py-2">
                        {cstCofinsOptions.find(c => c.id === mapping.cst_cofins_id)?.codigo || "-"}
                      </td>
                      <td className="px-3 py-2">
                        {mapping.aliquota_icms != null ? `${mapping.aliquota_icms}%` : "-"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <Button size="sm" variant="ghost" onClick={() => editarMapping(mapping)}>
                          Editar
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-600" onClick={() => excluirMapping(mapping.id)}>
                          Excluir
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {cfopMappings.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              Nenhum mapeamento configurado. Adicione mapeamentos acima para automatizar a atualizacao fiscal.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog de Confirmacao Correcao Estoque */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-orange-700">
              <AlertTriangle className="h-5 w-5" />
              Confirmar Correcao de Estoque
            </DialogTitle>
            <DialogDescription>
              Esta operacao vai:
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <div className="bg-muted p-3 rounded-lg text-sm font-mono">
              <p className="font-bold mb-1">Equacao aplicada:</p>
              <p>Estoque Final = Estoque Inicial (Inventario)</p>
              <p className="text-green-700 ml-4">+ Entradas (Compras, Devolucoes)</p>
              <p className="text-red-600 ml-4">- Saidas (Vendas PDV, Vendas Balcao/Pedidos)</p>
            </div>
            <ul className="list-disc list-inside space-y-1 text-sm">
              <li>Buscar o estoque inicial de cada produto pelo inventario</li>
              <li>Somar todas as entradas a partir de <strong>{config?.data_estoque_inicial}</strong> (inclusive)</li>
              <li>Subtrair todas as saidas (vendas PDV + vendas balcao)</li>
              <li>Filtrar apenas movimentacoes da filial: <strong>{filiais.find(f => f.id === filialSelecionada)?.nome || "N/A"}</strong></li>
              <li>Atualizar o estoque de cada produto</li>
              <li>Calcular o Estoque Valorizado (estoque x custo)</li>
            </ul>
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Esta operacao pode levar alguns minutos dependendo da quantidade de produtos.
                Nao feche esta pagina durante o processo.
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={executarCorrecaoEstoque}>
              Confirmar e Executar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog para Editar Descrição do CFOP */}
      <Dialog open={!!editandoCfop} onOpenChange={(open) => !open && setEditandoCfop(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Descrição do CFOP</DialogTitle>
            <DialogDescription>
              CFOP {editandoCfop?.codigo} ({editandoCfop?.tipo === "ENTRADA" ? "Entrada" : "Saída"})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Código</Label>
              <Input value={editandoCfop?.codigo || ""} disabled className="bg-muted" />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Input 
                value={novaDescricaoCfop}
                onChange={(e) => setNovaDescricaoCfop(e.target.value)}
                placeholder="Descrição do CFOP"
                className="uppercase"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditandoCfop(null)}>Cancelar</Button>
            <Button onClick={salvarDescricaoCfop} disabled={salvandoDescricao}>
              {salvandoDescricao ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Confirmacao Atualizacao Fiscal */}
      <Dialog open={showConfirmFiscal} onOpenChange={setShowConfirmFiscal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-blue-700">
              <FileText className="h-5 w-5" />
              Confirmar Atualizacao Fiscal
            </DialogTitle>
            <DialogDescription>
              Voce esta prestes a atualizar os dados fiscais de todos os produtos ativos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <p className="text-sm font-medium">Dados que serao atualizados:</p>
            <ul className="list-disc list-inside space-y-1 text-sm">
              {dadosFiscais.cst_icms_id && (
                <li>CSOSN/CST ICMS: <strong>{cstIcmsOptions.find(c => c.id === dadosFiscais.cst_icms_id)?.codigo}</strong></li>
              )}
              {dadosFiscais.cst_pis_id && (
                <li>CST PIS: <strong>{cstPisOptions.find(c => c.id === dadosFiscais.cst_pis_id)?.codigo}</strong></li>
              )}
              {dadosFiscais.cst_cofins_id && (
                <li>CST COFINS: <strong>{cstCofinsOptions.find(c => c.id === dadosFiscais.cst_cofins_id)?.codigo}</strong></li>
              )}
              {dadosFiscais.cfop_id && (
                <li>CFOP: <strong>{cfopOptions.find(c => c.id === dadosFiscais.cfop_id)?.codigo}</strong></li>
              )}
              {dadosFiscais.aliquota_icms && (
                <li>Aliquota ICMS: <strong>{dadosFiscais.aliquota_icms}%</strong></li>
              )}
              {dadosFiscais.aliquota_pis && (
                <li>Aliquota PIS: <strong>{dadosFiscais.aliquota_pis}%</strong></li>
              )}
              {dadosFiscais.aliquota_cofins && (
                <li>Aliquota COFINS: <strong>{dadosFiscais.aliquota_cofins}%</strong></li>
              )}
              {dadosFiscais.aliquota_ipi && (
                <li>Aliquota IPI: <strong>{dadosFiscais.aliquota_ipi}%</strong></li>
              )}
            </ul>
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Esta operacao ira atualizar todos os produtos ativos da empresa.
                Campos nao preenchidos serao mantidos com os valores atuais.
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmFiscal(false)}>Cancelar</Button>
            <Button onClick={executarAtualizacaoFiscal}>
              Confirmar e Atualizar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
