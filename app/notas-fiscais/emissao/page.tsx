"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  FileText,
  Loader2,
  Search,
  Building2,
  User,
  Package,
  Truck,
  CreditCard,
  Calculator,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import Link from "next/link"
import { useRouter } from "next/navigation"

interface Produto {
  id: number
  codigo: string
  descricao: string
  preco_venda: number
  unidade: string
  ncm: string
  cfop_saida: string
  cst_icms: string
  aliquota_icms: number
  aliquota_ipi: number
}

interface Cliente {
  id: number
  nome_razao_social: string
  fantasia: string
  cpf_cnpj: string
  ie_rg: string
  endereco: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
  cep: string
  telefone: string
  email: string
}

interface Transportadora {
  id: number
  razao_social: string
  cpf_cnpj: string
  ie: string
  endereco: string
  cidade: string
  uf: string
}

interface ItemNota {
  id: string
  produto_id: number | null
  codigo: string
  descricao: string
  ncm: string
  cfop: string
  cst: string
  unidade: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  aliquota_icms: number
  valor_icms: number
  aliquota_ipi: number
  valor_ipi: number
}

interface Filial {
  id: string
  codigo: string
  nome: string
  cnpj: string
  ie: string
  ultimo_numero_nfe: number
  serie_nfe: string
}

export default function EmissaoNotaFiscalPage() {
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filialId, setFilialId] = useState<string | null>(null)

  // Dados da nota
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [naturezaOperacao, setNaturezaOperacao] = useState("Venda de Mercadoria")
  const [tipoOperacao, setTipoOperacao] = useState("1") // 0=Entrada, 1=Saida
  const [finalidade, setFinalidade] = useState("1") // 1=Normal, 2=Complementar, 3=Ajuste, 4=Devolucao
  const [indicadorPagamento, setIndicadorPagamento] = useState("0") // 0=A vista, 1=A prazo, 2=Outros

  // Cliente
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null)
  const [buscaCliente, setBuscaCliente] = useState("")
  const [showBuscaCliente, setShowBuscaCliente] = useState(false)

  // Produtos
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [itens, setItens] = useState<ItemNota[]>([])
  const [buscaProduto, setBuscaProduto] = useState("")
  const [showBuscaProduto, setShowBuscaProduto] = useState(false)

  // Transportadora
  const [transportadoras, setTransportadoras] = useState<Transportadora[]>([])
  const [transportadoraSelecionada, setTransportadoraSelecionada] = useState<Transportadora | null>(null)
  const [modalidadeFrete, setModalidadeFrete] = useState("9") // 9=Sem frete

  // Volumes
  const [quantidadeVolumes, setQuantidadeVolumes] = useState("0")
  const [especieVolumes, setEspecieVolumes] = useState("")
  const [pesoLiquido, setPesoLiquido] = useState("0")
  const [pesoBruto, setPesoBruto] = useState("0")

  // Pagamento
  const [formaPagamento, setFormaPagamento] = useState("01") // 01=Dinheiro
  const [valorPagamento, setValorPagamento] = useState("0")
  const [condicoesFaturamento, setCondicoesFaturamento] = useState<any[]>([])
  const [condicaoSelecionada, setCondicaoSelecionada] = useState("")

  // Informacoes adicionais
  const [informacoesComplementares, setInformacoesComplementares] = useState("")

  // Totais
  const [totais, setTotais] = useState({
    produtos: 0,
    icms: 0,
    ipi: 0,
    frete: 0,
    seguro: 0,
    desconto: 0,
    outros: 0,
    total: 0,
  })

  // Carregar empresaId do localStorage primeiro
  useEffect(() => {
    const opStr = localStorage.getItem("operador")
    console.log("[v0] operador localStorage:", opStr)
    if (opStr) {
      const op = JSON.parse(opStr)
      console.log("[v0] empresa_id:", op.empresa_id, "filial_id:", op.filial_id)
      setEmpresaId(op.empresa_id)
      setFilialId(op.filial_id || "")
    }
  }, [])

  // Carregar dados quando empresaId estiver disponivel
  useEffect(() => {
    console.log("[v0] empresaId changed:", empresaId)
    if (empresaId) loadDados()
  }, [empresaId])

  useEffect(() => {
    calcularTotais()
  }, [itens])

  async function loadDados() {
    if (!empresaId) return
    setLoading(true)
    console.log("[v0] loadDados - empresaId:", empresaId)

    // Carregar filiais
    const { data: filiaisData, error: filiaisError } = await supabase
      .from("filiais")
      .select("id, codigo, nome, cnpj, inscricao_estadual")
      .eq("empresa_id", empresaId)
      .eq("ativa", true)
      .order("codigo")

    console.log("[v0] filiais resultado:", filiaisData, "erro:", filiaisError)

    if (filiaisData && filiaisData.length > 0) {
      console.log("[v0] Setando filiais:", filiaisData.length, "itens")
      setFiliais(
        filiaisData.map((f: any) => ({
          id: f.id,
          codigo: f.codigo,
          nome: f.nome,
          cnpj: f.cnpj,
          ie: f.inscricao_estadual || "",
          ultimo_numero_nfe: 0,
          serie_nfe: "1",
        })),
      )
      const filialParaSelecionar = filialId || filiaisData[0].id
      console.log("[v0] Filial para selecionar:", filialParaSelecionar)
      setFilialSelecionada(filialParaSelecionar)
    } else {
      console.log("[v0] Nenhuma filial encontrada para empresa:", empresaId)
    }

    // Carregar produtos
    const { data: produtosData } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, unidade, ncm, cfop_saida, cst_icms, aliquota_icms, aliquota_ipi")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("descricao")
      .limit(500)

    if (produtosData) setProdutos(produtosData)

    // Carregar transportadoras
    const { data: transpData } = await supabase
      .from("transportadoras")
      .select("id, nome_razao_social, cpf_cnpj, ie_rg, endereco, cidade, uf")
      .eq("ativo", true)
      .order("nome_razao_social")
      .limit(100)

    if (transpData) setTransportadoras(transpData.map(t => ({
      id: t.id,
      razao_social: t.nome_razao_social,
      cpf_cnpj: t.cpf_cnpj,
      ie: t.ie_rg,
      endereco: t.endereco,
      cidade: t.cidade,
      uf: t.uf
    })))

    // Carregar condicoes de faturamento
    const { data: condicoesData } = await supabase
      .from("condicoes_faturamento")
      .select("id, codigo, descricao")
      .eq("ativo", true)
      .order("codigo")

    if (condicoesData) setCondicoesFaturamento(condicoesData)

    setLoading(false)
  }

  async function buscarClientes(termo: string) {
    if (!empresaId || termo.length < 2) return

    const { data } = await supabase
      .from("clientes")
      .select("id, nome_razao_social, fantasia, cpf_cnpj, ie_rg, endereco, numero, complemento, bairro, cidade, uf, cep, telefone, email")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .or(`nome_razao_social.ilike.%${termo}%,cpf_cnpj.ilike.%${termo}%,fantasia.ilike.%${termo}%`)
      .limit(20)

    if (data) setClientes(data)
  }

  function selecionarCliente(cliente: Cliente) {
    setClienteSelecionado(cliente)
    setShowBuscaCliente(false)
    setBuscaCliente("")
  }

  function adicionarItem(produto: Produto) {
    const novoItem: ItemNota = {
      id: crypto.randomUUID(),
      produto_id: produto.id,
      codigo: produto.codigo,
      descricao: produto.descricao,
      ncm: produto.ncm || "",
      cfop: produto.cfop_saida || "5102",
      cst: produto.cst_icms || "00",
      unidade: produto.unidade || "UN",
      quantidade: 1,
      valor_unitario: produto.preco_venda || 0,
      valor_total: produto.preco_venda || 0,
      aliquota_icms: produto.aliquota_icms || 0,
      valor_icms: 0,
      aliquota_ipi: produto.aliquota_ipi || 0,
      valor_ipi: 0,
    }
    setItens([...itens, novoItem])
    setShowBuscaProduto(false)
    setBuscaProduto("")
  }

  function atualizarItem(id: string, campo: string, valor: any) {
    setItens(itens.map(item => {
      if (item.id === id) {
        const updated = { ...item, [campo]: valor }
        // Recalcular totais do item
        updated.valor_total = updated.quantidade * updated.valor_unitario
        updated.valor_icms = (updated.valor_total * updated.aliquota_icms) / 100
        updated.valor_ipi = (updated.valor_total * updated.aliquota_ipi) / 100
        return updated
      }
      return item
    }))
  }

  function removerItem(id: string) {
    setItens(itens.filter(item => item.id !== id))
  }

  function calcularTotais() {
    const produtos = itens.reduce((acc, item) => acc + item.valor_total, 0)
    const icms = itens.reduce((acc, item) => acc + item.valor_icms, 0)
    const ipi = itens.reduce((acc, item) => acc + item.valor_ipi, 0)
    const total = produtos + ipi

    setTotais({
      produtos,
      icms,
      ipi,
      frete: 0,
      seguro: 0,
      desconto: 0,
      outros: 0,
      total,
    })

    setValorPagamento(total.toFixed(2))
  }

  async function salvarNota() {
    if (!clienteSelecionado) {
      toast({ title: "Erro", description: "Selecione um cliente", variant: "destructive" })
      return
    }

    if (itens.length === 0) {
      toast({ title: "Erro", description: "Adicione pelo menos um item", variant: "destructive" })
      return
    }

    setSalvando(true)

    try {
      // Criar nota fiscal
      const { data: nota, error: notaError } = await supabase
        .from("notas_fiscais")
        .insert({
          empresa_id: empresaId,
          filial_id: filialSelecionada,
          cliente_id: clienteSelecionado.id,
          transportadora_id: transportadoraSelecionada?.id,
          natureza_operacao: naturezaOperacao,
          tipo_operacao: tipoOperacao,
          finalidade_emissao: finalidade,
          indicador_pagamento: indicadorPagamento,
          modalidade_frete: modalidadeFrete,
          forma_pagamento: formaPagamento,
          condicao_faturamento_id: condicaoSelecionada || null,
          quantidade_volumes: parseInt(quantidadeVolumes) || 0,
          especie_volumes: especieVolumes,
          peso_liquido: parseFloat(pesoLiquido) || 0,
          peso_bruto: parseFloat(pesoBruto) || 0,
          informacoes_complementares: informacoesComplementares,
          valor_produtos: totais.produtos,
          valor_icms: totais.icms,
          valor_ipi: totais.ipi,
          valor_frete: totais.frete,
          valor_seguro: totais.seguro,
          valor_desconto: totais.desconto,
          valor_outros: totais.outros,
          valor_total: totais.total,
          status: "DIGITACAO",
          data_emissao: new Date().toISOString().split("T")[0],
        })
        .select()
        .single()

      if (notaError) throw notaError

      // Inserir itens
      const itensParaInserir = itens.map((item, index) => ({
        nota_fiscal_id: nota.id,
        numero_item: index + 1,
        produto_id: item.produto_id,
        codigo_produto: item.codigo,
        descricao: item.descricao,
        ncm: item.ncm,
        cfop: item.cfop,
        cst: item.cst,
        unidade: item.unidade,
        quantidade: item.quantidade,
        valor_unitario: item.valor_unitario,
        valor_total: item.valor_total,
        aliquota_icms: item.aliquota_icms,
        valor_icms: item.valor_icms,
        aliquota_ipi: item.aliquota_ipi,
        valor_ipi: item.valor_ipi,
      }))

      const { error: itensError } = await supabase
        .from("notas_fiscais_itens")
        .insert(itensParaInserir)

      if (itensError) throw itensError

      toast({ title: "Sucesso", description: "Nota fiscal salva com sucesso!" })
      router.push("/notas-fiscais/manutencao")

    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }

    setSalvando(false)
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Link href="/notas-fiscais/manutencao">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold">Emissao de Nota Fiscal</h1>
              <p className="text-sm text-muted-foreground">NF-e - Modelo 55</p>
            </div>
          </div>
          <Button onClick={salvarNota} disabled={salvando} className="gap-2">
            {salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar Nota
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-4">
        {/* Filial e Operacao */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              Dados da Operacao
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Filial Emitente</Label>
                <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {filiais.map(f => (
                      <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Natureza da Operacao</Label>
                <Input value={naturezaOperacao} onChange={(e) => setNaturezaOperacao(e.target.value)} />
              </div>
              <div>
                <Label>Tipo de Operacao</Label>
                <Select value={tipoOperacao} onValueChange={setTipoOperacao}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Entrada</SelectItem>
                    <SelectItem value="1">Saida</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Finalidade</Label>
                <Select value={finalidade} onValueChange={setFinalidade}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Normal</SelectItem>
                    <SelectItem value="2">Complementar</SelectItem>
                    <SelectItem value="3">Ajuste</SelectItem>
                    <SelectItem value="4">Devolucao</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Destinatario */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <User className="h-4 w-4" />
              Destinatario
            </CardTitle>
          </CardHeader>
          <CardContent>
            {clienteSelecionado ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{clienteSelecionado.nome_razao_social}</p>
                    <p className="text-sm text-muted-foreground">
                      CPF/CNPJ: {clienteSelecionado.cpf_cnpj} | IE: {clienteSelecionado.ie_rg || "Isento"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {clienteSelecionado.endereco}, {clienteSelecionado.numero} - {clienteSelecionado.bairro}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {clienteSelecionado.cidade}/{clienteSelecionado.uf} - CEP: {clienteSelecionado.cep}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setClienteSelecionado(null)}>
                    Alterar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  placeholder="Buscar cliente por nome ou CNPJ..."
                  value={buscaCliente}
                  onChange={(e) => {
                    setBuscaCliente(e.target.value)
                    buscarClientes(e.target.value)
                  }}
                  onFocus={() => setShowBuscaCliente(true)}
                />
                <Button variant="outline" onClick={() => setShowBuscaCliente(true)}>
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            )}

            {showBuscaCliente && clientes.length > 0 && (
              <div className="mt-2 border rounded-md max-h-48 overflow-auto">
                {clientes.map(cliente => (
                  <div
                    key={cliente.id}
                    className="p-2 hover:bg-muted cursor-pointer border-b last:border-0"
                    onClick={() => selecionarCliente(cliente)}
                  >
                    <p className="font-medium">{cliente.nome_razao_social}</p>
                    <p className="text-xs text-muted-foreground">{cliente.cpf_cnpj} - {cliente.cidade}/{cliente.uf}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Produtos */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <Package className="h-4 w-4" />
                Itens da Nota ({itens.length})
              </CardTitle>
              <Button size="sm" onClick={() => setShowBuscaProduto(true)}>
                <Plus className="h-4 w-4 mr-1" />
                Adicionar Item
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {itens.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">Nenhum item adicionado</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-2">Codigo</th>
                      <th className="text-left p-2">Descricao</th>
                      <th className="text-center p-2">Qtd</th>
                      <th className="text-right p-2">Vlr.Unit</th>
                      <th className="text-right p-2">Total</th>
                      <th className="text-center p-2">ICMS%</th>
                      <th className="text-center p-2">IPI%</th>
                      <th className="text-center p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {itens.map(item => (
                      <tr key={item.id} className="border-b">
                        <td className="p-2">{item.codigo}</td>
                        <td className="p-2">{item.descricao}</td>
                        <td className="p-2">
                          <Input
                            type="number"
                            className="w-16 text-center h-8"
                            value={item.quantidade}
                            onChange={(e) => atualizarItem(item.id, "quantidade", parseFloat(e.target.value) || 0)}
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            type="number"
                            className="w-24 text-right h-8"
                            value={item.valor_unitario}
                            onChange={(e) => atualizarItem(item.id, "valor_unitario", parseFloat(e.target.value) || 0)}
                          />
                        </td>
                        <td className="p-2 text-right">{formatCurrency(item.valor_total)}</td>
                        <td className="p-2 text-center">{item.aliquota_icms}%</td>
                        <td className="p-2 text-center">{item.aliquota_ipi}%</td>
                        <td className="p-2 text-center">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => removerItem(item.id)}>
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Transporte */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Truck className="h-4 w-4" />
              Transporte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Modalidade do Frete</Label>
                <Select value={modalidadeFrete} onValueChange={setModalidadeFrete}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">Por conta do Emitente</SelectItem>
                    <SelectItem value="1">Por conta do Destinatario</SelectItem>
                    <SelectItem value="2">Por conta de Terceiros</SelectItem>
                    <SelectItem value="9">Sem Frete</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Transportadora</Label>
                <Select
                  value={transportadoraSelecionada?.id?.toString() || ""}
                  onValueChange={(v) => setTransportadoraSelecionada(transportadoras.find(t => t.id.toString() === v) || null)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {transportadoras.map(t => (
                      <SelectItem key={t.id} value={t.id.toString()}>{t.razao_social}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Qtd. Volumes</Label>
                <Input value={quantidadeVolumes} onChange={(e) => setQuantidadeVolumes(e.target.value)} />
              </div>
              <div>
                <Label>Especie</Label>
                <Input value={especieVolumes} onChange={(e) => setEspecieVolumes(e.target.value)} placeholder="Ex: Caixa" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pagamento */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CreditCard className="h-4 w-4" />
              Pagamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Indicador de Pagamento</Label>
                <Select value={indicadorPagamento} onValueChange={setIndicadorPagamento}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">A Vista</SelectItem>
                    <SelectItem value="1">A Prazo</SelectItem>
                    <SelectItem value="2">Outros</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Forma de Pagamento</Label>
                <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="01">Dinheiro</SelectItem>
                    <SelectItem value="02">Cheque</SelectItem>
                    <SelectItem value="03">Cartao de Credito</SelectItem>
                    <SelectItem value="04">Cartao de Debito</SelectItem>
                    <SelectItem value="05">Credito Loja</SelectItem>
                    <SelectItem value="10">Vale Alimentacao</SelectItem>
                    <SelectItem value="11">Vale Refeicao</SelectItem>
                    <SelectItem value="12">Vale Presente</SelectItem>
                    <SelectItem value="13">Vale Combustivel</SelectItem>
                    <SelectItem value="14">Duplicata Mercantil</SelectItem>
                    <SelectItem value="15">Boleto Bancario</SelectItem>
                    <SelectItem value="16">Deposito Bancario</SelectItem>
                    <SelectItem value="17">PIX</SelectItem>
                    <SelectItem value="99">Outros</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Condicao de Faturamento</Label>
                <Select value={condicaoSelecionada} onValueChange={setCondicaoSelecionada}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {condicoesFaturamento.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.codigo} - {c.descricao}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valor</Label>
                <Input value={valorPagamento} onChange={(e) => setValorPagamento(e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Informacoes Adicionais */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Informacoes Adicionais
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Textarea
              value={informacoesComplementares}
              onChange={(e) => setInformacoesComplementares(e.target.value)}
              placeholder="Informacoes complementares da nota fiscal..."
              rows={3}
            />
          </CardContent>
        </Card>

        {/* Totais */}
        <Card className="bg-muted/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              Totais da Nota
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <Label className="text-muted-foreground">Produtos</Label>
                <p className="text-lg font-semibold">{formatCurrency(totais.produtos)}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">ICMS</Label>
                <p className="text-lg font-semibold">{formatCurrency(totais.icms)}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">IPI</Label>
                <p className="text-lg font-semibold">{formatCurrency(totais.ipi)}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Total da Nota</Label>
                <p className="text-xl font-bold text-green-600">{formatCurrency(totais.total)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialog Busca Produto */}
      <Dialog open={showBuscaProduto} onOpenChange={setShowBuscaProduto}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Adicionar Produto</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Buscar produto por codigo ou descricao..."
              value={buscaProduto}
              onChange={(e) => setBuscaProduto(e.target.value)}
              autoFocus
            />
            <div className="max-h-80 overflow-auto border rounded-md">
              {produtos
                .filter(p =>
                  p.codigo?.toLowerCase().includes(buscaProduto.toLowerCase()) ||
                  p.descricao?.toLowerCase().includes(buscaProduto.toLowerCase())
                )
                .slice(0, 50)
                .map(produto => (
                  <div
                    key={produto.id}
                    className="p-3 hover:bg-muted cursor-pointer border-b last:border-0"
                    onClick={() => adicionarItem(produto)}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium">{produto.codigo} - {produto.descricao}</p>
                        <p className="text-xs text-muted-foreground">NCM: {produto.ncm} | {produto.unidade}</p>
                      </div>
                      <p className="font-semibold text-green-600">{formatCurrency(produto.preco_venda || 0)}</p>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
