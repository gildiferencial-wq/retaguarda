"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { NCMSearch } from "./ncm-search"
import { X, ImageIcon, FileText, Loader2, Search } from "lucide-react"
import { format } from "date-fns"

interface ProdutoFormProps {
  empresaId: string
  ncms: any[]
  cfops: any[]
  cstIcms: any[]
  cstPis: any[]
  cstIpi?: any[]
  produto?: any
  produtoInicial?: any // Para copiar produto existente
  codigoSugerido?: string
  codigoBarrasSugerido?: string
  dadosIniciais?: {
    descricao?: string
    descricao_resumida?: string
    unidade?: string
    preco_custo?: number
    preco_venda?: number
    ncm?: string
    referencia?: string
  }
  onSalvarENovo?: () => void // Callback para limpar form e preparar novo
  showFixedFooter?: boolean // Se deve mostrar rodapé fixo (para páginas full-height)
}

export function ProdutoForm({ empresaId, ncms, cfops, cstIcms, cstPis, cstIpi = [], produto, produtoInicial, codigoSugerido, codigoBarrasSugerido, dadosIniciais, onSalvarENovo, showFixedFooter }: ProdutoFormProps) {
  // Se houver produtoInicial (cópia), usar como base para os dados
  const produtoBase = produto || produtoInicial
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [salvandoENovo, setSalvandoENovo] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [empresaRegime, setEmpresaRegime] = useState<string>("")
  const [loadingTributacao, setLoadingTributacao] = useState(false)
  const [ncmList, setNcmList] = useState(ncms)
  const [imagens, setImagens] = useState<string[]>(produtoBase?.imagens || [])
  const [uploadingImage, setUploadingImage] = useState(false)
  const [subgrupos, setSubgrupos] = useState<any[]>([])
  const [grupoNome, setGrupoNome] = useState("")
  const [secaoNome, setSecaoNome] = useState("")
  const [codigoGerado, setCodigoGerado] = useState(false)
  const [referencia, setReferencia] = useState(produtoBase?.referencia || dadosIniciais?.referencia || codigoBarrasSugerido || "")
  const [entradasNotas, setEntradasNotas] = useState<any[]>([])
  const [loadingEntradas, setLoadingEntradas] = useState(false)
  const [filtroFornecedor, setFiltroFornecedor] = useState("")
  
  // Entradas de Produção
  const [entradasProducao, setEntradasProducao] = useState<any[]>([])
  const [loadingProducao, setLoadingProducao] = useState(false)
  const [usaProducao, setUsaProducao] = useState(false)

  // Novo produto: sem produto existente (edição) - mas pode ter produtoInicial (cópia)
  const isNovo = !produto
  const isCopia = !!produtoInicial

  const [formData, setFormData] = useState({
    // Para cópia: código e código de barras vazios para usuário preencher novos valores únicos
    codigo: produto?.codigo || (isCopia ? "" : codigoSugerido) || "",
    codigo_barras: produto?.codigo_barras || (isCopia ? "" : codigoBarrasSugerido) || "",
    descricao: produtoBase?.descricao || dadosIniciais?.descricao || "",
    descricao_resumida: produtoBase?.descricao_resumida || dadosIniciais?.descricao_resumida || "",
    unidade: produtoBase?.unidade || dadosIniciais?.unidade || "UN",
    preco_venda: produtoBase?.preco_venda || dadosIniciais?.preco_venda || "",
    preco_custo: produtoBase?.preco_custo || dadosIniciais?.preco_custo || "",
    estoque_atual: produto?.estoque_atual || "0", // Estoque sempre zero para cópia
    estoque_minimo: produtoBase?.estoque_minimo || "0",
    ncm_id: produtoBase?.ncm_id || null,
    cfop_id: produtoBase?.cfop_id || null,
    cst_icms_id: produtoBase?.cst_icms_id || null,
    cst_pis_id: produtoBase?.cst_pis_id || null,
    cst_cofins_id: produtoBase?.cst_cofins_id || null,
    cst_ipi_id: produtoBase?.cst_ipi_id || null,
    aliquota_icms: produtoBase?.aliquota_icms || "0",
    aliquota_pis: produtoBase?.aliquota_pis || "0",
    aliquota_cofins: produtoBase?.aliquota_cofins || "0",
    aliquota_ipi: produtoBase?.aliquota_ipi || "0",
    origem_mercadoria: produtoBase?.origem_mercadoria || "0",
    cest: produtoBase?.cest || "",
    disponivel_pdv: produtoBase?.disponivel_pdv !== false,
    disponivel_app_vendas: produtoBase?.disponivel_app_vendas !== false,
    disponivel_app_online: produtoBase?.disponivel_app_online === true,
    disponivel_balcao: produtoBase?.disponivel_balcao !== false,
    valor_editavel_pdv: produtoBase?.valor_editavel_pdv === true,
    ativo: produtoBase?.ativo !== false, // Default true para novos produtos
    subgrupo_id: produtoBase?.subgrupo_id || null,
    referencia: produtoBase?.referencia || dadosIniciais?.referencia || codigoBarrasSugerido || "",
    // Campos de custo real/tributação
    custo_ipi: produtoBase?.custo_ipi || "0",
    custo_pis: produtoBase?.custo_pis || "0",
    custo_cofins: produtoBase?.custo_cofins || "0",
    custo_icms_st: produtoBase?.custo_icms_st || "0",
    custo_difal: produtoBase?.custo_difal || "0",
    custo_frete: produtoBase?.custo_frete || "0",
    custo_outros: produtoBase?.custo_outros || "0",
    custo_operacional: produtoBase?.custo_operacional || "0",
    custo_final: produtoBase?.custo_final || "0",
  })

  // Gerar codigo e codigo de barras automatico para novo produto
  useEffect(() => {
    if (isNovo && !codigoGerado && empresaId) {
      gerarCodigoAutomatico()
    }
  }, [empresaId, isNovo, codigoGerado])

  async function gerarCodigoAutomatico() {
    try {
      // Buscar proximo codigo e EAN-8 via API (busca real do MAX)
      const res = await fetch(`/api/produtos/proximo-codigo?empresa_id=${empresaId}`)
      const dados = await res.json()
      const novoCodigo = dados.codigo || "1"
      const novoEAN8 = dados.codigo_barras || ""

      setFormData(prev => ({
        ...prev,
        codigo: codigoSugerido || novoCodigo,
        codigo_barras: codigoBarrasSugerido || novoEAN8,
        referencia: prev.referencia || novoEAN8,
      }))
      if (!referencia) setReferencia(novoEAN8)
      setCodigoGerado(true)
    } catch (err) {
      console.error("[v0] Erro ao gerar codigo automatico:", err)
    }
  }

  // Carregar entradas de notas do produto
  async function carregarEntradasNotas() {
    if (!produto?.id) return
    setLoadingEntradas(true)
    const supabase = createClient()
    
    let query = supabase
      .from("nfe_entrada_itens")
      .select(`
        id,
        quantidade,
        valor_unitario,
        valor_total,
        created_at,
        nfe_entrada(
          id,
          numero_nfe,
          data_entrada,
          fornecedor_nome,
          fornecedor_cnpj
        )
      `)
      .eq("produto_id", produto.id)
      .order("created_at", { ascending: false })
      .limit(50)
    
    const { data } = await query
    
    if (data) {
      // Filtrar por fornecedor se filtro ativo
      const filtered = filtroFornecedor 
        ? data.filter((e: any) => 
            (e.nfe_entrada?.fornecedor_nome || "").toLowerCase().includes(filtroFornecedor.toLowerCase())
          )
        : data
      setEntradasNotas(filtered)
    }
    setLoadingEntradas(false)
  }

  useEffect(() => {
    if (produto?.id) {
      carregarEntradasNotas()
    }
  }, [produto?.id, filtroFornecedor])

  // Carregar entradas de produção do produto
  async function carregarEntradasProducao() {
    if (!produto?.id) return
    setLoadingProducao(true)
    const supabase = createClient()
    
    // Buscar ordens de produção concluídas onde este produto é o produto fabricado
    // Primeiro buscar os IDs das ordens onde este produto está como produto acabado
    const { data: ordensIds } = await supabase
      .from("ordens_producao_produtos")
      .select("ordem_id")
      .eq("produto_id", produto.id)
    
    if (ordensIds && ordensIds.length > 0) {
      const ids = ordensIds.map(o => o.ordem_id)
      
      const { data } = await supabase
        .from("ordens_producao")
        .select(`
          id,
          numero,
          quantidade_solicitada,
          quantidade_produzida,
          custo_total,
          custo_insumos,
          data_fim,
          created_at,
          status
        `)
        .in("id", ids)
        .eq("status", "CONCLUIDA")
        .order("data_fim", { ascending: false })
        .limit(50)
      
      if (data) {
        setEntradasProducao(data)
      }
    } else {
      setEntradasProducao([])
    }
    setLoadingProducao(false)
  }

  // Carregar parâmetro usa_producao
  async function carregarParametroProducao() {
    const supabase = createClient()
    const { data: param } = await supabase
      .from("parametros_compartilhamento")
      .select("usa_producao")
      .eq("empresa_id", empresaId)
      .maybeSingle()
    
    if (param) {
      setUsaProducao(param.usa_producao || false)
    }
  }

  useEffect(() => {
    if (produto?.id && empresaId) {
      carregarParametroProducao()
      carregarEntradasProducao()
    }
  }, [produto?.id, empresaId])

  // Carregar subgrupos através das seções da empresa
  useEffect(() => {
    const carregarSubgrupos = async () => {
      if (!empresaId) return
      const supabase = createClient()
      
      // Primeiro buscar seções da empresa
      const { data: secoesData } = await supabase
        .from("secoes")
        .select("id")
        .eq("empresa_id", empresaId)
      
      const secaoIds = secoesData?.map(s => s.id) || []
      if (secaoIds.length === 0) {
        setSubgrupos([])
        return
      }
      
      // Buscar subgrupos dessas seções
      const { data } = await supabase
        .from("subgrupos")
        .select("id, codigo, descricao, grupo_id, secao_id, grupos(id, codigo, descricao), secoes(id, codigo, descricao)")
        .in("secao_id", secaoIds)
        .order("descricao")
      if (data) setSubgrupos(data)
    }
    carregarSubgrupos()
  }, [empresaId])

  // Ao carregar o produto, preencher grupo e secao do subgrupo vinculado
  useEffect(() => {
    if (formData.subgrupo_id && subgrupos.length > 0) {
      const sub = subgrupos.find((s: any) => s.id === formData.subgrupo_id || String(s.id) === String(formData.subgrupo_id))
      if (sub) {
        setGrupoNome(sub.grupos ? `${sub.grupos.codigo} - ${sub.grupos.descricao}` : "")
        setSecaoNome(sub.secoes ? `${sub.secoes.codigo} - ${sub.secoes.descricao}` : "")
      }
    }
  }, [formData.subgrupo_id, subgrupos])

  const handleSubgrupoChange = (subgrupoId: string) => {
    setFormData({ ...formData, subgrupo_id: subgrupoId === "none" ? null : subgrupoId })
    if (subgrupoId === "none") {
      setGrupoNome("")
      setSecaoNome("")
      return
    }
    const sub = subgrupos.find((s: any) => String(s.id) === subgrupoId)
    if (sub) {
      setGrupoNome(sub.grupos ? `${sub.grupos.codigo} - ${sub.grupos.descricao}` : "")
      setSecaoNome(sub.secoes ? `${sub.secoes.codigo} - ${sub.secoes.descricao}` : "")
    }
  }

  useEffect(() => {
    const carregarRegimeEmpresa = async () => {
      const supabase = createClient()
      const { data } = await supabase.from("empresas").select("regime_tributario, custo_operacional").eq("id", empresaId).single()

      if (data) {
        setEmpresaRegime(data.regime_tributario)
        // Carregar custo operacional da empresa
        if (data.custo_operacional) {
          setFormData(prev => ({ ...prev, custo_operacional: data.custo_operacional.toString() }))
        }
      }
    }
    carregarRegimeEmpresa()
  }, [empresaId])

  // Calcular custo final automaticamente quando os valores mudam
  useEffect(() => {
    const precoCusto = parseFloat(formData.preco_custo) || 0
    const custoIpi = parseFloat(formData.custo_ipi) || 0
    const custoPis = parseFloat(formData.custo_pis) || 0
    const custoCofins = parseFloat(formData.custo_cofins) || 0
    const custoIcmsSt = parseFloat(formData.custo_icms_st) || 0
    const custoDifal = parseFloat(formData.custo_difal) || 0
    const custoFrete = parseFloat(formData.custo_frete) || 0
    const custoOutros = parseFloat(formData.custo_outros) || 0
    const custoOperacional = parseFloat(formData.custo_operacional) || 0

    // Custo Final = Soma de todos os componentes
    const custoFinal = precoCusto + custoIpi + custoPis + custoCofins + custoIcmsSt + custoDifal + custoFrete + custoOutros + custoOperacional
    
    setFormData(prev => ({ ...prev, custo_final: custoFinal.toFixed(2) }))
  }, [formData.preco_custo, formData.custo_ipi, formData.custo_pis, formData.custo_cofins, formData.custo_icms_st, formData.custo_difal, formData.custo_frete, formData.custo_outros, formData.custo_operacional])

  const carregarTributacaoAutomatica = async (ncmId: string) => {
    if (!ncmId || !empresaRegime) return

    setLoadingTributacao(true)
    const supabase = createClient()

    try {
      const { data: regra } = await supabase
        .from("regras_fiscais")
        .select(
          "*, cfop_saida:cfop_saida_id(*), cst_icms:cst_icms_id(*), cst_pis:cst_pis_id(*), cst_cofins:cst_cofins_id(*)",
        )
        .eq("regime_tributario", empresaRegime)
        .eq("ncm_id", ncmId)
        .maybeSingle()

      if (regra) {
        setFormData((prev) => ({
          ...prev,
          cfop_id: regra.cfop_saida_id || prev.cfop_id,
          cst_icms_id: regra.cst_icms_id || prev.cst_icms_id,
          cst_pis_id: regra.cst_pis_id || prev.cst_pis_id,
          cst_cofins_id: regra.cst_cofins_id || prev.cst_cofins_id,
          aliquota_icms: regra.aliquota_icms?.toString() || prev.aliquota_icms,
          aliquota_pis: regra.aliquota_pis?.toString() || prev.aliquota_pis,
          aliquota_cofins: regra.aliquota_cofins?.toString() || prev.aliquota_cofins,
          aliquota_ipi: regra.aliquota_ipi?.toString() || prev.aliquota_ipi,
          origem_mercadoria: regra.origem_mercadoria || prev.origem_mercadoria,
        }))

        console.log("[v0] Tributação aplicada automaticamente:", regra.observacao)
      } else {
        console.log("[v0] Nenhuma regra fiscal encontrada para este NCM e regime")
      }
    } catch (err) {
      console.error("[v0] Erro ao carregar tributação:", err)
    } finally {
      setLoadingTributacao(false)
    }
  }

  const recarregarNCMs = async () => {
    const supabase = createClient()
    // Buscar todos os NCMs (sem limite do Supabase default de 1000)
    const { data } = await supabase.from("ncm").select("*").eq("ativo", true).order("codigo").range(0, 50000)
    if (data) {
      // Filtrar apenas NCMs com 8 digitos (codigos completos)
      const ncmsFiltrados = data.filter((ncm: any) => {
        const codigoLimpo = (ncm.codigo || "").replace(/[.\s-]/g, "").trim()
        return codigoLimpo.length === 8
      })
      setNcmList(ncmsFiltrados)
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setUploadingImage(true)
    setError(null)
    const file = files[0]

    if (!file.type.startsWith("image/")) {
      setError("Por favor, selecione apenas arquivos de imagem")
      setUploadingImage(false)
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("A imagem deve ter no máximo 5MB")
      setUploadingImage(false)
      return
    }

    try {
      const supabase = createClient()
      
      // Gerar nome ��nico para o arquivo
      const fileExt = file.name.split('.').pop()
      const fileName = `${empresaId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
      
      // Upload para o Supabase Storage
      const { data, error: uploadError } = await supabase.storage
        .from('produtos')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        })
      
      if (uploadError) {
        // Se o bucket não existe, tentar criar
        if (uploadError.message.includes('Bucket not found')) {
          setError("Bucket de armazenamento não configurado. Entre em contato com o administrador.")
          setUploadingImage(false)
          return
        }
        throw uploadError
      }
      
      // Obter URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('produtos')
        .getPublicUrl(fileName)
      
      setImagens((prev) => [...prev, publicUrl])
      setUploadingImage(false)
    } catch (err: any) {
      console.error("[v0] Erro ao fazer upload:", err)
      setError(err.message || "Erro ao fazer upload da imagem")
      setUploadingImage(false)
    }
  }

  const handleRemoveImage = (index: number) => {
    setImagens((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: React.FormEvent, salvarENovo: boolean = false) => {
    e.preventDefault()
    setLoading(true)
    if (salvarENovo) setSalvandoENovo(true)
    setError(null)

    const supabase = createClient()

    try {
      const produtoData = {
        empresa_id: empresaId,
        ...formData,
        referencia: formData.referencia || null,
        imagens: imagens,
        ncm_id: formData.ncm_id || null,
        subgrupo_id: formData.subgrupo_id || null,
        cfop_id: formData.cfop_id || null,
        cst_icms_id: formData.cst_icms_id || null,
        cst_pis_id: formData.cst_pis_id || null,
        cst_cofins_id: formData.cst_cofins_id || null,
        cst_ipi_id: formData.cst_ipi_id || null,
        preco_venda: Number.parseFloat(formData.preco_venda),
        preco_custo: formData.preco_custo ? Number.parseFloat(formData.preco_custo) : null,
        estoque_atual: Number.parseFloat(formData.estoque_atual),
        estoque_minimo: Number.parseFloat(formData.estoque_minimo),
        aliquota_icms: Number.parseFloat(formData.aliquota_icms),
        aliquota_pis: Number.parseFloat(formData.aliquota_pis),
        aliquota_cofins: Number.parseFloat(formData.aliquota_cofins),
        aliquota_ipi: Number.parseFloat(formData.aliquota_ipi),
        // Campos de custo real
        custo_ipi: formData.custo_ipi ? Number.parseFloat(formData.custo_ipi) : 0,
        custo_pis: formData.custo_pis ? Number.parseFloat(formData.custo_pis) : 0,
        custo_cofins: formData.custo_cofins ? Number.parseFloat(formData.custo_cofins) : 0,
        custo_icms_st: formData.custo_icms_st ? Number.parseFloat(formData.custo_icms_st) : 0,
        custo_difal: formData.custo_difal ? Number.parseFloat(formData.custo_difal) : 0,
        custo_frete: formData.custo_frete ? Number.parseFloat(formData.custo_frete) : 0,
        custo_outros: formData.custo_outros ? Number.parseFloat(formData.custo_outros) : 0,
        custo_operacional: formData.custo_operacional ? Number.parseFloat(formData.custo_operacional) : 0,
        custo_final: formData.custo_final ? Number.parseFloat(formData.custo_final) : 0,
      }

      if (produto) {
        const { error } = await supabase.from("produtos").update(produtoData).eq("id", produto.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from("produtos").insert(produtoData)
        if (error) throw error
      }

      if (salvarENovo && onSalvarENovo) {
        // Limpar formulário e preparar novo
        onSalvarENovo()
      } else {
        router.push("/cadastros/produtos")
        router.refresh()
      }
    } catch (err: any) {
      setError(err.message || "Erro ao salvar produto")
    } finally {
      setLoading(false)
      setSalvandoENovo(false)
    }
  }

  const cstIcmsFiltradas = cstIcms.filter((cst) => {
    const codigo = cst.codigo

    if (empresaRegime === "simples_nacional") {
      return Number.parseInt(codigo) >= 100
    } else {
      return Number.parseInt(codigo) < 100
    }
  })

  return (
    <form onSubmit={handleSubmit}>
      <Tabs defaultValue="geral" className="space-y-4">
        <TabsList>
          <TabsTrigger value="geral">Dados Gerais</TabsTrigger>
          <TabsTrigger value="fiscal">Dados Fiscais</TabsTrigger>
          <TabsTrigger value="estoque">Estoque e Precos</TabsTrigger>
          {produto && <TabsTrigger value="entradas">Entradas de Notas</TabsTrigger>}
          {produto && usaProducao && <TabsTrigger value="producao">Entradas de Producao</TabsTrigger>}
        </TabsList>

        <TabsContent value="geral">
          <Card>
            <CardHeader>
              <CardTitle>Informações Básicas</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="codigo">Codigo *</Label>
                  <Input
                    id="codigo"
                    required
                    value={formData.codigo}
                    readOnly
                    disabled
                    className="bg-muted font-mono"
                  />
                  <p className="text-xs text-muted-foreground">Gerado automaticamente</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="codigo_barras">Codigo de Barras (EAN-8)</Label>
                  <Input
                    id="codigo_barras"
                    value={formData.codigo_barras}
                    onChange={(e) => {
                      setFormData({ ...formData, codigo_barras: e.target.value })
                    }}
                    className="font-mono"
                    placeholder="Sugerido automaticamente"
                  />
                  <p className="text-xs text-muted-foreground">Sugestivo - altere se o produto ja tem codigo de barras</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="referencia">Referencia</Label>
                  <Input
                    id="referencia"
                    value={formData.referencia}
                    onChange={(e) => setFormData({ ...formData, referencia: e.target.value })}
                    placeholder="Referencia do produto"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="descricao">Descrição *</Label>
                <Input
                  id="descricao"
                  required
                  value={formData.descricao}
                  onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="descricao_resumida">Descrição Resumida</Label>
                  <Input
                    id="descricao_resumida"
                    maxLength={50}
                    value={formData.descricao_resumida}
                    onChange={(e) => setFormData({ ...formData, descricao_resumida: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="unidade">Unidade *</Label>
                  <Select
                    value={formData.unidade}
                    onValueChange={(value) => setFormData({ ...formData, unidade: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UN">UN - Unidade</SelectItem>
                      <SelectItem value="FR">FR - Fração (permite decimais no PDV)</SelectItem>
                      <SelectItem value="KG">KG - Quilograma</SelectItem>
                      <SelectItem value="LT">LT - Litro</SelectItem>
                      <SelectItem value="MT">MT - Metro</SelectItem>
                      <SelectItem value="CX">CX - Caixa</SelectItem>
                      <SelectItem value="PC">PC - Peça</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="subgrupo_id">Subgrupo</Label>
                  <Select
                    value={formData.subgrupo_id ? String(formData.subgrupo_id) : "none"}
                    onValueChange={handleSubgrupoChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o subgrupo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Nenhum</SelectItem>
                      {subgrupos.map((sub: any) => (
                        <SelectItem key={sub.id} value={String(sub.id)}>
                          {sub.codigo} - {sub.descricao}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Grupo</Label>
                  <Input
                    value={grupoNome}
                    readOnly
                    disabled
                    className="bg-muted"
                    placeholder="Selecione um subgrupo"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Secao</Label>
                  <Input
                    value={secaoNome}
                    readOnly
                    disabled
                    className="bg-muted"
                    placeholder="Selecione um subgrupo"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Imagens do Produto</Label>
                <div className="grid gap-4">
                  {imagens.length > 0 && (
                    <div className="grid grid-cols-4 gap-4">
                      {imagens.map((img, index) => (
                        <div key={index} className="relative group">
                          <img
                            src={img || "/placeholder.svg"}
                            alt={`Imagem ${index + 1}`}
                            className="w-full h-32 object-cover rounded-lg border"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(index)}
                            className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-2 border-dashed rounded-lg p-6 text-center">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      id="image-upload"
                      disabled={uploadingImage}
                    />
                    <label htmlFor="image-upload" className="cursor-pointer flex flex-col items-center gap-2">
                      {uploadingImage ? (
                        <div className="text-blue-600">Enviando...</div>
                      ) : (
                        <>
                          <ImageIcon className="h-12 w-12 text-gray-400" />
                          <div className="text-sm text-gray-600">Clique para adicionar imagens</div>
                          <div className="text-xs text-gray-500">PNG, JPG até 5MB</div>
                        </>
                      )}
                    </label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fiscal">
          <Card>
            <CardHeader>
              <CardTitle>Configuração Fiscal</CardTitle>
              <p className="text-sm text-gray-600">
                Regime Tributário: <span className="font-semibold">{empresaRegime?.replace("_", " ")}</span>
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <NCMSearch
                    ncms={ncmList}
                    value={formData.ncm_id}
                    onChange={(value) => {
                      setFormData({ ...formData, ncm_id: value })
                      carregarTributacaoAutomatica(value)
                    }}
                    onNCMAdded={recarregarNCMs}
                    loading={loadingTributacao}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cfop_id">CFOP</Label>
                  <Select
                    value={formData.cfop_id || "default"}
                    onValueChange={(value) => setFormData({ ...formData, cfop_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Nenhum</SelectItem>
                      {cfops.map((cfop) => (
                        <SelectItem key={cfop.id} value={cfop.id}>
                          {cfop.codigo} - {cfop.descricao.substring(0, 40)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="cst_icms_id">{empresaRegime === "simples_nacional" ? "CSOSN" : "CST ICMS"}</Label>
                  <Select
                    value={formData.cst_icms_id || "default"}
                    onValueChange={(value) => setFormData({ ...formData, cst_icms_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Nenhum</SelectItem>
                      {cstIcmsFiltradas.map((cst) => (
                        <SelectItem key={cst.id} value={cst.id}>
                          {cst.codigo} - {cst.descricao.substring(0, 30)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cst_pis_id">CST PIS</Label>
                  <Select
                    value={formData.cst_pis_id || "default"}
                    onValueChange={(value) => setFormData({ ...formData, cst_pis_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Nenhum</SelectItem>
                      {cstPis.map((cst) => (
                        <SelectItem key={cst.id} value={cst.id}>
                          {cst.codigo} - {cst.descricao.substring(0, 30)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cst_cofins_id">CST COFINS</Label>
                  <Select
                    value={formData.cst_cofins_id || "default"}
                    onValueChange={(value) => setFormData({ ...formData, cst_cofins_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Nenhum</SelectItem>
                      {cstPis.map((cst) => (
                        <SelectItem key={cst.id} value={cst.id}>
                          {cst.codigo} - {cst.descricao.substring(0, 30)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cst_ipi_id">CST IPI</Label>
                  <Select
                    value={formData.cst_ipi_id || "default"}
                    onValueChange={(value) => setFormData({ ...formData, cst_ipi_id: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="default">Nenhum</SelectItem>
                      {cstIpi.map((cst) => (
                        <SelectItem key={cst.id} value={cst.id}>
                          {cst.codigo} - {cst.descricao?.substring(0, 30)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="aliquota_icms">Alíquota ICMS (%)</Label>
                  <Input
                    id="aliquota_icms"
                    type="number"
                    step="0.01"
                    value={formData.aliquota_icms}
                    onChange={(e) => setFormData({ ...formData, aliquota_icms: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="aliquota_pis">Alíquota PIS (%)</Label>
                  <Input
                    id="aliquota_pis"
                    type="number"
                    step="0.01"
                    value={formData.aliquota_pis}
                    onChange={(e) => setFormData({ ...formData, aliquota_pis: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="aliquota_cofins">Alíquota COFINS (%)</Label>
                  <Input
                    id="aliquota_cofins"
                    type="number"
                    step="0.01"
                    value={formData.aliquota_cofins}
                    onChange={(e) => setFormData({ ...formData, aliquota_cofins: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="aliquota_ipi">Alíquota IPI (%)</Label>
                  <Input
                    id="aliquota_ipi"
                    type="number"
                    step="0.01"
                    value={formData.aliquota_ipi}
                    onChange={(e) => setFormData({ ...formData, aliquota_ipi: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="origem_mercadoria">Origem da Mercadoria</Label>
                  <Select
                    value={formData.origem_mercadoria}
                    onValueChange={(value) => setFormData({ ...formData, origem_mercadoria: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">0 - Nacional</SelectItem>
                      <SelectItem value="1">1 - Estrangeira (Importação direta)</SelectItem>
                      <SelectItem value="2">2 - Estrangeira (Adquirida no mercado interno)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cest">CEST</Label>
                  <Input
                    id="cest"
                    value={formData.cest}
                    onChange={(e) => setFormData({ ...formData, cest: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="estoque">
          <div className="space-y-2">
            {/* Secao 1: Status e Canais de Venda - Cards Compactos */}
            <div className="flex items-center justify-between gap-2 p-2 border rounded-lg bg-slate-50">
              {/* Status Ativo/Inativo */}
              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all ${formData.ativo ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-red-500 bg-red-50 text-red-700'}`}>
                <input type="checkbox" checked={formData.ativo} onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })} className="sr-only" />
                {formData.ativo ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                )}
                <span className="text-xs font-medium">{formData.ativo ? 'Ativo' : 'Inativo'}</span>
              </label>
              
              <span className="text-xs font-semibold text-gray-600 whitespace-nowrap">Canais:</span>
              <div className="flex gap-2 flex-1">
                {/* PDV */}
                <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all flex-1 justify-center ${formData.disponivel_pdv ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                  <input type="checkbox" checked={formData.disponivel_pdv} onChange={(e) => setFormData({ ...formData, disponivel_pdv: e.target.checked })} className="sr-only" />
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                  <span className="text-xs font-medium">PDV</span>
                </label>
                {/* App Vendas */}
                <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all flex-1 justify-center ${formData.disponivel_app_vendas ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                  <input type="checkbox" checked={formData.disponivel_app_vendas} onChange={(e) => setFormData({ ...formData, disponivel_app_vendas: e.target.checked })} className="sr-only" />
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                  <span className="text-xs font-medium">App Vendas</span>
                </label>
                {/* Balcao */}
                <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all flex-1 justify-center ${formData.disponivel_balcao ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                  <input type="checkbox" checked={formData.disponivel_balcao} onChange={(e) => setFormData({ ...formData, disponivel_balcao: e.target.checked })} className="sr-only" />
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h18v6H3V3zm0 12h18v6H3v-6zm0-6h18v6H3v-6z" /></svg>
                  <span className="text-xs font-medium">Balcao</span>
                </label>
                {/* App Online */}
                <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all flex-1 justify-center ${formData.disponivel_app_online ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                  <input type="checkbox" checked={formData.disponivel_app_online} onChange={(e) => setFormData({ ...formData, disponivel_app_online: e.target.checked })} className="sr-only" />
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                  <span className="text-xs font-medium">App Online</span>
                </label>
                {/* Valor Editavel PDV */}
                <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all flex-1 justify-center ${formData.valor_editavel_pdv ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'}`}>
                  <input type="checkbox" checked={formData.valor_editavel_pdv} onChange={(e) => setFormData({ ...formData, valor_editavel_pdv: e.target.checked })} className="sr-only" />
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                  <span className="text-xs font-medium">Valor Editavel</span>
                </label>
              </div>
            </div>

            {/* Secao 2: Precos, Estoque, Margem e Markup - Tudo em linha */}
            <div className="grid grid-cols-6 gap-2 p-3 border rounded-lg">
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase">Custo Compra</Label>
                <Input type="number" step="0.01" className="h-8 text-sm" value={formData.preco_custo} onChange={(e) => setFormData({ ...formData, preco_custo: e.target.value })} placeholder="0,00" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase">Preco Venda *</Label>
                <Input type="number" step="0.01" required className="h-8 text-sm border-blue-300 bg-blue-50/50" value={formData.preco_venda} onChange={(e) => setFormData({ ...formData, preco_venda: e.target.value })} placeholder="0,00" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase">Estoque Atual</Label>
                <Input type="number" step="0.001" className="h-8 text-sm" value={formData.estoque_atual} onChange={(e) => setFormData({ ...formData, estoque_atual: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-muted-foreground uppercase">Estoque Min.</Label>
                <Input type="number" step="0.001" className="h-8 text-sm" value={formData.estoque_minimo} onChange={(e) => setFormData({ ...formData, estoque_minimo: e.target.value })} placeholder="0" />
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-emerald-600 uppercase font-medium">Margem %</Label>
                <div className="h-8 px-2 flex items-center bg-emerald-50 border border-emerald-200 rounded-md">
                  <span className="text-sm font-semibold text-emerald-700">
                    {(() => {
                      const custoFinal = parseFloat(formData.custo_final) || 0
                      const precoVenda = parseFloat(formData.preco_venda) || 0
                      if (precoVenda === 0) return "0,00"
                      const margem = ((precoVenda - custoFinal) / precoVenda) * 100
                      return margem.toFixed(2).replace('.', ',')
                    })()}%
                  </span>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-[10px] text-amber-600 uppercase font-medium">Markup %</Label>
                <div className="h-8 px-2 flex items-center bg-amber-50 border border-amber-200 rounded-md">
                  <span className="text-sm font-semibold text-amber-700">
                    {(() => {
                      const custoFinal = parseFloat(formData.custo_final) || 0
                      const precoVenda = parseFloat(formData.preco_venda) || 0
                      if (custoFinal === 0) return "0,00"
                      const markup = ((precoVenda - custoFinal) / custoFinal) * 100
                      return markup.toFixed(2).replace('.', ',')
                    })()}%
                  </span>
                </div>
              </div>
            </div>

            {/* Secao 3: Formacao de Custo - Compacto */}
            <div className="p-3 border rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-gray-700">Formacao de Custo</span>
                <span className="text-[10px] text-muted-foreground px-2 py-0.5 bg-slate-100 rounded">
                  {empresaRegime === "simples_nacional" ? "Simples Nacional" : empresaRegime === "lucro_real" ? "Lucro Real" : empresaRegime === "lucro_presumido" ? "Lucro Presumido" : "Regime nao definido"}
                </span>
              </div>
              <div className="grid grid-cols-10 gap-1.5">
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">IPI</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_ipi} onChange={(e) => setFormData({ ...formData, custo_ipi: e.target.value })} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">PIS</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_pis} onChange={(e) => setFormData({ ...formData, custo_pis: e.target.value })} disabled={empresaRegime === "simples_nacional"} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">COFINS</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_cofins} onChange={(e) => setFormData({ ...formData, custo_cofins: e.target.value })} disabled={empresaRegime === "simples_nacional"} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">ICMS ST</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_icms_st} onChange={(e) => setFormData({ ...formData, custo_icms_st: e.target.value })} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">DIFAL</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_difal} onChange={(e) => setFormData({ ...formData, custo_difal: e.target.value })} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">Frete</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_frete} onChange={(e) => setFormData({ ...formData, custo_frete: e.target.value })} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">Outros</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5" value={formData.custo_outros} onChange={(e) => setFormData({ ...formData, custo_outros: e.target.value })} placeholder="0" />
                </div>
                <div className="space-y-0.5">
                  <Label className="text-[9px] text-muted-foreground uppercase">Oper.</Label>
                  <Input type="number" step="0.01" className="h-7 text-xs px-1.5 bg-muted" value={formData.custo_operacional} readOnly disabled />
                </div>
                <div className="col-span-2 space-y-0.5">
                  <Label className="text-[9px] font-bold text-blue-700 uppercase">Custo Final</Label>
                  <Input type="number" step="0.01" className="h-7 text-sm px-1.5 font-bold bg-blue-50 border-blue-300 text-blue-800" value={formData.custo_final} readOnly disabled />
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Aba de Entradas de Notas - apenas para produtos existentes */}
        {produto && (
          <TabsContent value="entradas">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Historico de Entradas de Notas
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Filtro por fornecedor */}
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Filtrar por fornecedor..."
                      value={filtroFornecedor}
                      onChange={(e) => setFiltroFornecedor(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm"
                    onClick={() => { setFiltroFornecedor(""); carregarEntradasNotas() }}
                  >
                    Limpar
                  </Button>
                </div>

                {loadingEntradas ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : entradasNotas.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Nenhuma entrada de nota encontrada para este produto.</p>
                  </div>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="px-3 py-2 text-left font-medium">Fornecedor</th>
                          <th className="px-3 py-2 text-center font-medium">NF</th>
                          <th className="px-3 py-2 text-center font-medium">Qtde</th>
                          <th className="px-3 py-2 text-right font-medium">Preco Custo</th>
                          <th className="px-3 py-2 text-center font-medium">Data Entrada</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entradasNotas.map((entrada: any) => (
                          <tr key={entrada.id} className="border-t hover:bg-muted/50">
                            <td className="px-3 py-2">
                              <div>
                                <p className="font-medium truncate max-w-[200px]" title={entrada.nfe_entrada?.fornecedor_nome}>
                                  {entrada.nfe_entrada?.fornecedor_nome || "N/A"}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {entrada.nfe_entrada?.fornecedor_cnpj}
                                </p>
                              </div>
                            </td>
                            <td className="px-3 py-2 text-center">
                              {entrada.nfe_entrada?.numero_nfe || "-"}
                            </td>
                            <td className="px-3 py-2 text-center font-mono">
                              {Number(entrada.quantidade || 0).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 })}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {Number(entrada.valor_unitario || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                            </td>
                            <td className="px-3 py-2 text-center">
                              {entrada.nfe_entrada?.data_entrada 
                                ? format(new Date(entrada.nfe_entrada.data_entrada), "dd/MM/yyyy")
                                : "-"
                              }
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Aba de Entradas de Produção - apenas para produtos existentes e com usa_producao ativo */}
        {produto && usaProducao && (
          <TabsContent value="producao">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Historico de Entradas de Producao
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {loadingProducao ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : entradasProducao.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Nenhuma entrada de producao encontrada para este produto.</p>
                  </div>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="px-3 py-2 text-center font-medium">Ordem</th>
                          <th className="px-3 py-2 text-center font-medium">Data Conclusao</th>
                          <th className="px-3 py-2 text-center font-medium">Quantidade</th>
                          <th className="px-3 py-2 text-right font-medium">Custo Total</th>
                          <th className="px-3 py-2 text-right font-medium">Custo Unitario</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entradasProducao.map((producao: any) => {
                          const qtd = Number(producao.quantidade_produzida || producao.quantidade_solicitada || 0)
                          const custoTotal = Number(producao.custo_total || producao.custo_insumos || 0)
                          const custoUnit = qtd > 0 ? custoTotal / qtd : 0
                          
                          return (
                            <tr key={producao.id} className="border-t hover:bg-muted/50">
                              <td className="px-3 py-2 text-center font-mono">
                                #{producao.numero}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {producao.data_fim 
                                  ? format(new Date(producao.data_fim), "dd/MM/yyyy HH:mm")
                                  : format(new Date(producao.created_at), "dd/MM/yyyy")
                                }
                              </td>
                              <td className="px-3 py-2 text-center font-mono">
                                {qtd.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 3 })}
                              </td>
                              <td className="px-3 py-2 text-right font-mono">
                                {custoTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                              </td>
                              <td className="px-3 py-2 text-right font-mono">
                                {custoUnit.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-600">
          <p>{error}</p>
        </div>
      )}

      {/* Rodapé com botões */}
      <div className={showFixedFooter 
        ? "fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg p-4 flex justify-end gap-3 z-50" 
        : "mt-6 flex justify-end gap-3"
      }>
        <Button type="button" variant="outline" onClick={() => router.back()} disabled={loading}>
          Cancelar
        </Button>
        {!produto && onSalvarENovo && (
          <Button 
            type="button" 
            variant="secondary"
            onClick={(e) => handleSubmit(e, true)} 
            disabled={loading}
          >
            {salvandoENovo ? "Salvando..." : "Salvar e Novo"}
          </Button>
        )}
        <Button type="submit" disabled={loading}>
          {loading && !salvandoENovo ? "Salvando..." : produto ? "Atualizar" : "Salvar"}
        </Button>
      </div>
      {/* Espaçador quando usa rodapé fixo */}
      {showFixedFooter && <div className="h-20" />}
    </form>
  )
}
