"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  ArrowLeft, Package, Truck, ArrowUpDown, Calendar, TrendingDown, 
  DollarSign, ClipboardList, Printer, FileSpreadsheet, Search, Filter,
  AlertTriangle, Trash2, History, CheckCircle, XCircle, RefreshCw
} from "lucide-react"
import Link from "next/link"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface Produto {
  id: string
  codigo: string
  descricao: string
  estoque_atual: number
  estoque_minimo: number
  preco_custo: number
  preco_venda: number
  unidade: string
  fornecedor_id?: string
  fornecedor_nome?: string
}

interface Movimentacao {
  id: string
  data: string
  tipo: string
  quantidade: number
  origem: string
  saldo_anterior: number
  saldo_posterior: number
  produto_codigo: string
  produto_descricao: string
}

interface EstoqueFilial {
  id: string
  produto_id: string
  quantidade: number
  custo_medio: number
  data_validade?: string
  lote?: string
  produto?: Produto
}

export default function PosicaoEstoquePage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("todas")
  const [empresaId, setEmpresaId] = useState<string>("")
  const [busca, setBusca] = useState("")
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date()
    d.setDate(1)
    return d.toISOString().split("T")[0]
  })
  const [dataFim, setDataFim] = useState(() => new Date().toISOString().split("T")[0])
  
  // Dados dos relatórios
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [estoqueFiliais, setEstoqueFiliais] = useState<EstoqueFilial[]>([])
  const [fornecedores, setFornecedores] = useState<{ id: string; razao_social: string }[]>([])
  const [fornecedorSelecionado, setFornecedorSelecionado] = useState<string>("todos")

  // Estados para modal de zerar estoque
  const [modalZerarAberto, setModalZerarAberto] = useState(false)
  const [zerarLoading, setZerarLoading] = useState(false)
  const [nomeConferencia, setNomeConferencia] = useState("")
  const [filialZerar, setFilialZerar] = useState<string>("todas")
  const [confirmarZerar, setConfirmarZerar] = useState(false)
  const [conferencias, setConferencias] = useState<any[]>([])
  const [tiposMovimentacao, setTiposMovimentacao] = useState<{id: string; descricao: string}[]>([])
  const [tipoMovSelecionado, setTipoMovSelecionado] = useState<string>("")
  const produtosSelecionados: Produto[] = []

  useEffect(() => {
    carregarDadosIniciais()
  }, [])

  async function carregarDadosIniciais() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()

    if (!companyUser) return
    setEmpresaId(companyUser.empresa_id)

    // Carregar filiais
    const { data: filiaisData } = await supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", companyUser.empresa_id)
      .eq("ativa", true)
      .order("codigo")

    if (filiaisData) setFiliais(filiaisData)

    // Carregar fornecedores
    const { data: fornecedoresData } = await supabase
      .from("fornecedores")
      .select("id, razao_social")
      .eq("empresa_id", companyUser.empresa_id)
      .order("razao_social")

    if (fornecedoresData) setFornecedores(fornecedoresData)

    // Carregar tipos de movimentação para inventário
    const { data: tiposData } = await supabase
      .from("tipos_movimentacao")
      .select("id, descricao")
      .eq("ativo", true)
      .or("tipo.eq.inventario,descricao.ilike.%invent%,descricao.ilike.%balan%,descricao.ilike.%ajuste%")
      .order("descricao")

    if (tiposData) setTiposMovimentacao(tiposData)

    // Carregar conferências existentes
    carregarConferencias(companyUser.empresa_id)
  }

  async function carregarConferencias(empId?: string) {
    const empresaIdUsar = empId || empresaId
    if (!empresaIdUsar) return

    const { data } = await supabase
      .from("conferencias_estoque")
      .select(`
        *,
        filiais(nome, codigo)
      `)
      .eq("empresa_id", empresaIdUsar)
      .order("created_at", { ascending: false })
      .limit(20)

    if (data) setConferencias(data)
  }

  async function executarZeramento() {
    if (!confirmarZerar) {
      toast.error("Você deve marcar a caixa de confirmação")
      return
    }

    if (!nomeConferencia.trim()) {
      toast.error("Informe o nome da conferência")
      return
    }

    setZerarLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      const response = await fetch("/api/estoque/zerar-inventario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaId,
          filial_id: filialZerar === "todas" ? null : filialZerar,
          nome_conferencia: nomeConferencia,
          operador_nome: user?.email || "Sistema",
          tipo_movimentacao_id: tipoMovSelecionado || null
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Erro ao zerar estoque")
      }

      toast.success(result.message)
      setModalZerarAberto(false)
      setNomeConferencia("")
      setConfirmarZerar(false)
      setFilialZerar("todas")
      carregarConferencias()
    } catch (error: any) {
      toast.error(error.message || "Erro ao executar zeramento")
    } finally {
      setZerarLoading(false)
    }
  }

  async function carregarRelatorioProdutos() {
    setLoading(true)
    let query = supabase
      .from("produtos")
      .select(`
        id, codigo, descricao, estoque_atual, estoque_minimo, 
        preco_custo, preco_venda, unidade, fornecedor_id
      `)
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("descricao")

    if (busca) {
      query = query.or(`codigo.ilike.%${busca}%,descricao.ilike.%${busca}%`)
    }

    const { data } = await query
    if (data) setProdutos(data)
    setLoading(false)
  }

  async function carregarRelatorioMovimentacao() {
    setLoading(true)
    
    // Buscar movimentações com seus itens
    let query = supabase
      .from("movimentacoes_estoque")
      .select(`
        id, created_at, origem, numero_lote, observacoes,
        tipos_movimentacao_estoque(nome),
        movimentacoes_estoque_itens(
          produto_id, produto_codigo, produto_descricao, quantidade, 
          quantidade_anterior, quantidade_nova
        )
      `)
      .eq("empresa_id", empresaId)
      .gte("created_at", dataInicio)
      .lte("created_at", dataFim + "T23:59:59")
      .order("created_at", { ascending: false })

    if (filialSelecionada !== "todas") {
      query = query.eq("filial_id", filialSelecionada)
    }

    // Filtrar por produtos selecionados se houver
    if (produtosSelecionados.length > 0) {
      const produtoIds = produtosSelecionados.map(p => p.id)
      // Buscar movimentações que contenham algum dos produtos selecionados
      const { data: movItens } = await supabase
        .from("movimentacoes_estoque_itens")
        .select("movimentacao_id")
        .in("produto_id", produtoIds)
      
      if (movItens && movItens.length > 0) {
        const movIds = [...new Set(movItens.map(mi => mi.movimentacao_id))]
        query = query.in("id", movIds)
      } else {
        setMovimentacoes([])
        setLoading(false)
        return
      }
    }

    const { data } = await query
    
    if (data) {
      // Transformar os dados para o formato esperado pela UI
      const movs: any[] = []
      data.forEach((m: any) => {
        const itens = m.movimentacoes_estoque_itens || []
        const tipoNome = m.tipos_movimentacao_estoque?.nome || m.origem || "-"
        
        // Se há produtos selecionados, filtrar apenas os itens desses produtos
        const itensFiltrados = produtosSelecionados.length > 0
          ? itens.filter((item: any) => produtosSelecionados.some(p => p.id === item.produto_id))
          : itens
        
        itensFiltrados.forEach((item: any) => {
          movs.push({
            id: m.id,
            data: m.created_at,
            tipo: tipoNome,
            quantidade: item.quantidade,
            origem: m.observacoes || m.numero_lote || "-",
            saldo_anterior: item.quantidade_anterior || 0,
            saldo_posterior: item.quantidade_nova || 0,
            produto_codigo: item.produto_codigo || "",
            produto_descricao: item.produto_descricao || ""
          })
        })
      })
      setMovimentacoes(movs)
    }
    setLoading(false)
  }

  async function carregarEstoqueMinimo() {
    setLoading(true)
    let query = supabase
      .from("produtos")
      .select(`
        id, codigo, descricao, estoque_atual, estoque_minimo, 
        preco_custo, preco_venda, unidade, fornecedor_id,
        fornecedores(razao_social)
      `)
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("descricao")

    const { data } = await query
    if (data) {
      // Filtrar produtos abaixo ou igual ao estoque mínimo
      const produtosAbaixo = data.filter((p: any) => 
        p.estoque_minimo && p.estoque_atual <= p.estoque_minimo
      ).map((p: any) => ({
        ...p,
        fornecedor_nome: p.fornecedores?.razao_social || "Sem fornecedor"
      }))
      setProdutos(produtosAbaixo)
    }
    setLoading(false)
  }

  async function carregarEstoqueValorizado() {
    setLoading(true)
    let query = supabase
      .from("produtos")
      .select(`
        id, codigo, descricao, estoque_atual, estoque_minimo, 
        preco_custo, preco_venda, unidade, fornecedor_id,
        fornecedores(razao_social)
      `)
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .gt("estoque_atual", 0)

    if (fornecedorSelecionado !== "todos") {
      query = query.eq("fornecedor_id", fornecedorSelecionado)
    }

    const { data } = await query.order("fornecedor_id")
    if (data) {
      setProdutos(data.map((p: any) => ({
        ...p,
        fornecedor_nome: p.fornecedores?.razao_social || "Sem fornecedor"
      })))
    }
    setLoading(false)
  }

  async function carregarVencimentos() {
    setLoading(true)
    const { data } = await supabase
      .from("estoque_filiais")
      .select(`
        id, quantidade, custo_medio, data_validade, lote,
        produtos(id, codigo, descricao, unidade),
        filiais(codigo, nome)
      `)
      .eq("empresa_id", empresaId)
      .not("data_validade", "is", null)
      .order("data_validade")

    if (data) {
      setEstoqueFiliais(data.map((e: any) => ({
        ...e,
        produto: e.produtos
      })))
    }
    setLoading(false)
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0)
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleDateString("pt-BR")
  }

  function calcularMargem(custo: number, venda: number) {
    if (!custo || custo === 0) return 0
    return ((venda - custo) / custo) * 100
  }

  // Totais para relatório valorizado
  const totalCusto = produtos.reduce((acc, p) => acc + (p.estoque_atual * p.preco_custo), 0)
  const totalVenda = produtos.reduce((acc, p) => acc + (p.estoque_atual * p.preco_venda), 0)

  function imprimirRelatorio(titulo: string) {
    window.print()
  }

  function gerarFormularioInventario() {
    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Formulário de Contagem de Inventário</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          h1 { text-align: center; margin-bottom: 20px; }
          .info { margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #333; padding: 12px 8px; }
          th { background: #f0f0f0; font-weight: bold; }
          .codigo { width: 150px; }
          .quantidade { width: 100px; }
          .observacao { width: 200px; }
          @media print { body { margin: 0; padding: 15px; } }
        </style>
      </head>
      <body>
        <h1>Formulário de Contagem de Inventário</h1>
        <div class="info">
          <p><strong>Data:</strong> ____/____/________</p>
          <p><strong>Filial:</strong> _________________________________</p>
          <p><strong>Responsável:</strong> _________________________________</p>
        </div>
        <table>
          <thead>
            <tr>
              <th class="codigo">Código Produto</th>
              <th class="quantidade">Quantidade</th>
              <th>Lote</th>
              <th>Validade</th>
              <th class="observacao">Observação</th>
            </tr>
          </thead>
          <tbody>
            ${Array(30).fill(0).map(() => `
              <tr>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
                <td>&nbsp;</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
        <div style="margin-top: 30px;">
          <p><strong>Assinatura do Responsável:</strong> _________________________________</p>
        </div>
      </body>
      </html>
    `

    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.onload = () => printWindow.print()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/estoques">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Posição de Estoque</h1>
              <p className="text-sm text-gray-500">Relatórios e análises de estoque por filial</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-6">
        <Tabs defaultValue="produto" className="space-y-6">
          <TabsList className="grid grid-cols-4 lg:grid-cols-8 gap-2 h-auto p-2 bg-white border">
            <TabsTrigger value="produto" className="flex items-center gap-2 text-xs">
              <Package className="h-4 w-4" />
              Por Produto
            </TabsTrigger>
            <TabsTrigger value="fornecedor" className="flex items-center gap-2 text-xs">
              <Truck className="h-4 w-4" />
              Por Fornecedor
            </TabsTrigger>
            <TabsTrigger value="movimento" className="flex items-center gap-2 text-xs">
              <ArrowUpDown className="h-4 w-4" />
              Entrada/Saída
            </TabsTrigger>
            <TabsTrigger value="validade" className="flex items-center gap-2 text-xs">
              <Calendar className="h-4 w-4" />
              Validade
            </TabsTrigger>
            <TabsTrigger value="movfilial" className="flex items-center gap-2 text-xs">
              <ArrowUpDown className="h-4 w-4" />
              Mov. Filial
            </TabsTrigger>
            <TabsTrigger value="minimo" className="flex items-center gap-2 text-xs">
              <TrendingDown className="h-4 w-4" />
              Est. Mínimo
            </TabsTrigger>
            <TabsTrigger value="valorizado" className="flex items-center gap-2 text-xs">
              <DollarSign className="h-4 w-4" />
              Valorizado
            </TabsTrigger>
            <TabsTrigger value="inventario" className="flex items-center gap-2 text-xs">
              <ClipboardList className="h-4 w-4" />
              Inventário
            </TabsTrigger>
          </TabsList>

          {/* 1. Relatório por Produto */}
          <TabsContent value="produto">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Estoque por Produto</span>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Estoque por Produto")}>
                      <Printer className="h-4 w-4 mr-2" />
                      Imprimir
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="flex-1">
                    <Label>Buscar Produto</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input 
                        placeholder="Código ou descrição..." 
                        value={busca} 
                        onChange={(e) => setBusca(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <div className="w-48">
                    <Label>Filial</Label>
                    <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                      <SelectTrigger><SelectValue placeholder="Todas" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas as Filiais</SelectItem>
                        {filiais.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarRelatorioProdutos} disabled={loading}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Código</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead className="text-right">Estoque</TableHead>
                        <TableHead className="text-right">Custo</TableHead>
                        <TableHead className="text-right">Venda</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {produtos.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                            Clique em Filtrar para carregar os produtos
                          </TableCell>
                        </TableRow>
                      ) : (
                        produtos.map(p => (
                          <TableRow key={p.id}>
                            <TableCell className="font-mono">{p.codigo}</TableCell>
                            <TableCell>{p.descricao}</TableCell>
                            <TableCell className="text-right font-medium">{p.estoque_atual} {p.unidade}</TableCell>
                            <TableCell className="text-right">{formatCurrency(p.preco_custo)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(p.preco_venda)}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 2. Relatório por Fornecedor */}
          <TabsContent value="fornecedor">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Estoque por Fornecedor</span>
                  <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Estoque por Fornecedor")}>
                    <Printer className="h-4 w-4 mr-2" />
                    Imprimir
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="w-64">
                    <Label>Fornecedor</Label>
                    <Select value={fornecedorSelecionado} onValueChange={setFornecedorSelecionado}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos os Fornecedores</SelectItem>
                        {fornecedores.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.razao_social}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-48">
                    <Label>Filial</Label>
                    <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas as Filiais</SelectItem>
                        {filiais.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarEstoqueValorizado} disabled={loading}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Fornecedor</TableHead>
                        <TableHead>Código</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead className="text-right">Estoque</TableHead>
                        <TableHead className="text-right">Custo</TableHead>
                        <TableHead className="text-right">Venda</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {produtos.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                            Clique em Filtrar para carregar os produtos
                          </TableCell>
                        </TableRow>
                      ) : (
                        produtos.map(p => (
                          <TableRow key={p.id}>
                            <TableCell className="text-sm text-gray-600">{p.fornecedor_nome}</TableCell>
                            <TableCell className="font-mono">{p.codigo}</TableCell>
                            <TableCell>{p.descricao}</TableCell>
                            <TableCell className="text-right font-medium">{p.estoque_atual} {p.unidade}</TableCell>
                            <TableCell className="text-right">{formatCurrency(p.preco_custo)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(p.preco_venda)}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 3. Entrada/Saída e Saldo */}
          <TabsContent value="movimento">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Movimentações de Estoque (Entrada/Saída/Saldo)</span>
                  <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Movimentações")}>
                    <Printer className="h-4 w-4 mr-2" />
                    Imprimir
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="w-40">
                    <Label>Data Início</Label>
                    <Input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
                  </div>
                  <div className="w-40">
                    <Label>Data Fim</Label>
                    <Input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
                  </div>
                  <div className="w-48">
                    <Label>Filial</Label>
                    <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas as Filiais</SelectItem>
                        {filiais.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarRelatorioMovimentacao} disabled={loading}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Data</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">Qtd</TableHead>
                        <TableHead className="text-right">Saldo Ant.</TableHead>
                        <TableHead className="text-right">Saldo Atual</TableHead>
                        <TableHead>Origem</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {movimentacoes.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                            Clique em Filtrar para carregar as movimentações
                          </TableCell>
                        </TableRow>
                      ) : (
                        movimentacoes.map(m => (
                          <TableRow key={m.id}>
                            <TableCell>{formatDate(m.data)}</TableCell>
                            <TableCell>
                              <span className="font-mono text-xs">{m.produto_codigo}</span> - {m.produto_descricao}
                            </TableCell>
                            <TableCell>
                              <span className={`px-2 py-1 rounded text-xs font-medium ${
                                m.tipo === "ENTRADA" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                              }`}>
                                {m.tipo}
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-medium">{m.quantidade}</TableCell>
                            <TableCell className="text-right text-gray-500">{m.saldo_anterior}</TableCell>
                            <TableCell className="text-right font-medium">{m.saldo_posterior}</TableCell>
                            <TableCell className="text-sm text-gray-600">{m.origem}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 4. Prazo de Validade */}
          <TabsContent value="validade">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Controle de Validade</span>
                  <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Validade")}>
                    <Printer className="h-4 w-4 mr-2" />
                    Imprimir
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="w-48">
                    <Label>Filial</Label>
                    <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas as Filiais</SelectItem>
                        {filiais.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarVencimentos} disabled={loading}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Validade</TableHead>
                        <TableHead>Código</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead>Lote</TableHead>
                        <TableHead className="text-right">Quantidade</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {estoqueFiliais.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                            Clique em Filtrar para carregar os produtos com validade
                          </TableCell>
                        </TableRow>
                      ) : (
                        estoqueFiliais.map(e => {
                          const hoje = new Date()
                          const validade = e.data_validade ? new Date(e.data_validade) : null
                          const diasRestantes = validade ? Math.ceil((validade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)) : null
                          
                          let statusClass = "bg-green-100 text-green-700"
                          let statusText = "OK"
                          
                          if (diasRestantes !== null) {
                            if (diasRestantes < 0) {
                              statusClass = "bg-red-100 text-red-700"
                              statusText = "VENCIDO"
                            } else if (diasRestantes <= 30) {
                              statusClass = "bg-yellow-100 text-yellow-700"
                              statusText = `${diasRestantes} dias`
                            } else if (diasRestantes <= 60) {
                              statusClass = "bg-orange-100 text-orange-700"
                              statusText = `${diasRestantes} dias`
                            }
                          }
                          
                          return (
                            <TableRow key={e.id}>
                              <TableCell className="font-medium">
                                {e.data_validade ? formatDate(e.data_validade) : "-"}
                              </TableCell>
                              <TableCell className="font-mono">{e.produto?.codigo}</TableCell>
                              <TableCell>{e.produto?.descricao}</TableCell>
                              <TableCell>{e.lote || "-"}</TableCell>
                              <TableCell className="text-right font-medium">{e.quantidade}</TableCell>
                              <TableCell>
                                <span className={`px-2 py-1 rounded text-xs font-medium ${statusClass}`}>
                                  {statusText}
                                </span>
                              </TableCell>
                            </TableRow>
                          )
                        })
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 5. Movimento de Estoque por Filial */}
          <TabsContent value="movfilial">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Movimento de Estoque por Filial</span>
                  <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Movimento Filial")}>
                    <Printer className="h-4 w-4 mr-2" />
                    Imprimir
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="w-40">
                    <Label>Data Início</Label>
                    <Input type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} />
                  </div>
                  <div className="w-40">
                    <Label>Data Fim</Label>
                    <Input type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} />
                  </div>
                  <div className="w-48">
                    <Label>Filial *</Label>
                    <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {filiais.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarRelatorioMovimentacao} disabled={loading || filialSelecionada === "todas"}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Data</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead>Tipo</TableHead>
                        <TableHead className="text-right">Qtd</TableHead>
                        <TableHead className="text-right">Custo Unit.</TableHead>
                        <TableHead className="text-right">Saldo Final</TableHead>
                        <TableHead className="text-right">Valor Estoque</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {movimentacoes.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                            Selecione uma filial e clique em Filtrar
                          </TableCell>
                        </TableRow>
                      ) : (
                        movimentacoes.map(m => (
                          <TableRow key={m.id}>
                            <TableCell>{formatDate(m.data)}</TableCell>
                            <TableCell>
                              <span className="font-mono text-xs">{m.produto_codigo}</span> - {m.produto_descricao}
                            </TableCell>
                            <TableCell>
                              <span className={`px-2 py-1 rounded text-xs font-medium ${
                                m.tipo === "ENTRADA" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                              }`}>
                                {m.tipo}
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-medium">{m.quantidade}</TableCell>
                            <TableCell className="text-right">-</TableCell>
                            <TableCell className="text-right font-medium">{m.saldo_posterior}</TableCell>
                            <TableCell className="text-right">-</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 6. Estoque Mínimo */}
          <TabsContent value="minimo">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Produtos Abaixo do Estoque Mínimo</span>
                  <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Estoque Mínimo")}>
                    <Printer className="h-4 w-4 mr-2" />
                    Imprimir
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="w-64">
                    <Label>Fornecedor</Label>
                    <Select value={fornecedorSelecionado} onValueChange={setFornecedorSelecionado}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos os Fornecedores</SelectItem>
                        {fornecedores.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.razao_social}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarEstoqueMinimo} disabled={loading}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Fornecedor</TableHead>
                        <TableHead>Código</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead className="text-right">Est. Atual</TableHead>
                        <TableHead className="text-right">Est. Mínimo</TableHead>
                        <TableHead className="text-right">Falta</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {produtos.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                            Clique em Filtrar para carregar os produtos
                          </TableCell>
                        </TableRow>
                      ) : (
                        produtos.map(p => (
                          <TableRow key={p.id} className="bg-red-50">
                            <TableCell className="text-sm">{p.fornecedor_nome}</TableCell>
                            <TableCell className="font-mono">{p.codigo}</TableCell>
                            <TableCell>{p.descricao}</TableCell>
                            <TableCell className="text-right font-medium text-red-600">{p.estoque_atual}</TableCell>
                            <TableCell className="text-right">{p.estoque_minimo}</TableCell>
                            <TableCell className="text-right font-bold text-red-700">
                              {Math.max(0, p.estoque_minimo - p.estoque_atual)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 7. Estoque Valorizado */}
          <TabsContent value="valorizado">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Estoque Valorizado por Fornecedor</span>
                  <Button variant="outline" size="sm" onClick={() => imprimirRelatorio("Estoque Valorizado")}>
                    <Printer className="h-4 w-4 mr-2" />
                    Imprimir
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 mb-4">
                  <div className="w-64">
                    <Label>Fornecedor</Label>
                    <Select value={fornecedorSelecionado} onValueChange={setFornecedorSelecionado}>
                      <SelectTrigger><SelectValue placeholder="Todos" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos os Fornecedores</SelectItem>
                        {fornecedores.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.razao_social}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-48">
                    <Label>Filial</Label>
                    <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas as Filiais</SelectItem>
                        {filiais.map(f => (
                          <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={carregarEstoqueValorizado} disabled={loading}>
                      <Filter className="h-4 w-4 mr-2" />
                      Filtrar
                    </Button>
                  </div>
                </div>

                {/* Totais */}
                {produtos.length > 0 && (
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <Card className="bg-blue-50 border-blue-200">
                      <CardContent className="p-4">
                        <p className="text-sm text-blue-600">Total Custo</p>
                        <p className="text-xl font-bold text-blue-700">{formatCurrency(totalCusto)}</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-green-50 border-green-200">
                      <CardContent className="p-4">
                        <p className="text-sm text-green-600">Total Venda</p>
                        <p className="text-xl font-bold text-green-700">{formatCurrency(totalVenda)}</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-purple-50 border-purple-200">
                      <CardContent className="p-4">
                        <p className="text-sm text-purple-600">Margem Média</p>
                        <p className="text-xl font-bold text-purple-700">
                          {totalCusto > 0 ? ((totalVenda - totalCusto) / totalCusto * 100).toFixed(2) : 0}%
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-gray-100">
                        <TableHead>Fornecedor</TableHead>
                        <TableHead>Código</TableHead>
                        <TableHead>Produto</TableHead>
                        <TableHead className="text-right">Estoque</TableHead>
                        <TableHead className="text-right">Custo</TableHead>
                        <TableHead className="text-right">Venda</TableHead>
                        <TableHead className="text-right">Margem %</TableHead>
                        <TableHead className="text-right">Total Custo</TableHead>
                        <TableHead className="text-right">Total Venda</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {produtos.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                            Clique em Filtrar para carregar os produtos
                          </TableCell>
                        </TableRow>
                      ) : (
                        produtos.map(p => (
                          <TableRow key={p.id}>
                            <TableCell className="text-sm text-gray-600">{p.fornecedor_nome}</TableCell>
                            <TableCell className="font-mono">{p.codigo}</TableCell>
                            <TableCell>{p.descricao}</TableCell>
                            <TableCell className="text-right font-medium">{p.estoque_atual}</TableCell>
                            <TableCell className="text-right">{formatCurrency(p.preco_custo)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(p.preco_venda)}</TableCell>
                            <TableCell className="text-right">
                              <span className={calcularMargem(p.preco_custo, p.preco_venda) < 20 ? "text-red-600" : "text-green-600"}>
                                {calcularMargem(p.preco_custo, p.preco_venda).toFixed(2)}%
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-medium">{formatCurrency(p.estoque_atual * p.preco_custo)}</TableCell>
                            <TableCell className="text-right font-medium">{formatCurrency(p.estoque_atual * p.preco_venda)}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 8. Inventário */}
          <TabsContent value="inventario">
            <div className="space-y-6">
              {/* Alerta de Risco */}
              <Alert variant="destructive" className="border-red-300 bg-red-50">
                <AlertTriangle className="h-5 w-5" />
                <AlertTitle className="text-red-800 font-bold">Atenção - Operação Crítica</AlertTitle>
                <AlertDescription className="text-red-700">
                  <p className="mb-2">
                    O <strong>zeramento de estoque para inventário</strong> é uma operação irreversível que afeta diretamente os saldos do sistema.
                  </p>
                  <ul className="list-disc list-inside text-sm space-y-1">
                    <li>Todos os produtos terão seu estoque zerado (quantidade atual salva para conferência posterior)</li>
                    <li>Use apenas quando for realizar contagem física completa</li>
                    <li>Após o zeramento, lance as quantidades reais encontradas na contagem</li>
                    <li>O sistema gerará relatório de discrepância (estoque anterior vs contagem)</li>
                  </ul>
                </AlertDescription>
              </Alert>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Card de Ações */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ClipboardList className="h-5 w-5" />
                      Ações de Inventário
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex flex-col gap-3">
                      <Button onClick={gerarFormularioInventario} variant="outline" className="justify-start">
                        <FileSpreadsheet className="h-4 w-4 mr-2" />
                        Gerar Formulário de Contagem em Branco
                      </Button>
                      
                      <Button 
                        onClick={() => setModalZerarAberto(true)} 
                        variant="destructive"
                        className="justify-start"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Zerar Estoque para Conferência
                      </Button>

                      <Link href="/inventario" className="w-full">
                        <Button variant="outline" className="w-full justify-start">
                          <History className="h-4 w-4 mr-2" />
                          Acessar Módulo de Inventário Completo
                        </Button>
                      </Link>
                    </div>

                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mt-4">
                      <h4 className="font-medium text-blue-800 mb-2">Como funciona o zeramento:</h4>
                      <ol className="list-decimal list-inside text-sm text-blue-700 space-y-1">
                        <li>Escolha a filial (ou todas)</li>
                        <li>O sistema salva o estoque atual de cada produto</li>
                        <li>Todo estoque é zerado para iniciar contagem</li>
                        <li>Faça a contagem física e lance no sistema</li>
                        <li>Compare: estoque anterior vs quantidade contada</li>
                      </ol>
                    </div>
                  </CardContent>
                </Card>

                {/* Card de Conferências Recentes */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <History className="h-5 w-5" />
                        Conferências Recentes
                      </span>
                      <Button size="sm" variant="ghost" onClick={() => carregarConferencias()}>
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {conferencias.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <ClipboardList className="h-10 w-10 mx-auto mb-2 opacity-50" />
                        <p>Nenhuma conferência realizada ainda</p>
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[400px] overflow-y-auto">
                        {conferencias.map((conf) => (
                          <div key={conf.id} className="p-3 border rounded-lg bg-gray-50 hover:bg-gray-100">
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium">{conf.nome_conferencia}</p>
                                <p className="text-sm text-gray-500">
                                  {conf.filiais?.nome || "Todas as filiais"}
                                </p>
                                <p className="text-xs text-gray-400">
                                  {new Date(conf.created_at).toLocaleString("pt-BR")}
                                </p>
                              </div>
                              <Badge 
                                variant={
                                  conf.status === "finalizada" ? "default" :
                                  conf.status === "em_andamento" ? "secondary" : "outline"
                                }
                              >
                                {conf.status === "em_andamento" ? "Em Andamento" :
                                 conf.status === "finalizada" ? "Finalizada" : conf.status}
                              </Badge>
                            </div>
                            {conf.total_divergencias > 0 && (
                              <p className="text-xs text-orange-600 mt-1">
                                {conf.total_divergencias} divergências encontradas
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Modal de Zerar Estoque */}
      <Dialog open={modalZerarAberto} onOpenChange={setModalZerarAberto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Zerar Estoque para Inventário
            </DialogTitle>
            <DialogDescription>
              Esta operação irá zerar o estoque de todos os produtos da filial selecionada.
              Os valores atuais serão salvos para comparação posterior.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="nomeConf">Nome da Conferência *</Label>
              <Input
                id="nomeConf"
                placeholder="Ex: Inventário Abril 2026"
                value={nomeConferencia}
                onChange={(e) => setNomeConferencia(e.target.value)}
              />
            </div>

            <div>
              <Label>Filial</Label>
              <Select value={filialZerar} onValueChange={setFilialZerar}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a filial" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">
                    <span className="text-red-600 font-medium">Todas as Filiais (CUIDADO!)</span>
                  </SelectItem>
                  {filiais.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.codigo} - {f.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {tiposMovimentacao.length > 0 && (
              <div>
                <Label>Tipo de Movimentação (opcional)</Label>
                <Select value={tipoMovSelecionado} onValueChange={setTipoMovSelecionado}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Nenhum</SelectItem>
                    {tiposMovimentacao.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.descricao}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                <div className="text-sm text-yellow-800">
                  <p className="font-medium mb-1">Antes de continuar, confirme:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Não há vendas em andamento</li>
                    <li>Todos os caixas estão fechados</li>
                    <li>Você tem autorização para esta operação</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex items-start space-x-3 bg-red-50 p-3 rounded-lg border border-red-200">
              <Checkbox
                id="confirmar"
                checked={confirmarZerar}
                onCheckedChange={(checked) => setConfirmarZerar(checked as boolean)}
              />
              <label htmlFor="confirmar" className="text-sm text-red-800 cursor-pointer">
                <strong>Eu entendo que esta operação irá ZERAR todo o estoque</strong> da filial selecionada 
                e que os valores atuais serão salvos para conferência de discrepância.
              </label>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setModalZerarAberto(false)}>
              Cancelar
            </Button>
            <Button 
              variant="destructive" 
              onClick={executarZeramento}
              disabled={zerarLoading || !confirmarZerar || !nomeConferencia.trim()}
            >
              {zerarLoading ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Processando...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Zerar Estoque
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
