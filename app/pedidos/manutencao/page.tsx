import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { createClient } from "@/lib/supabase/server"
import { Eraser, ArrowLeft, Filter, Download, Printer, Search, DollarSign, Pencil } from "lucide-react"
import Link from "next/link"
import { PedidosList } from "./components/pedidos-list"
import { AcoesPedido } from "./components/acoes-pedido"
import { BotaoImprimir } from "./components/botao-imprimir"

export const dynamic = "force-dynamic"

async function fetchPedidos(filters: any, empresaId: string) {
  console.log("[v0] fetchPedidos iniciado com filtros:", filters, "empresaId:", empresaId)
  const supabase = await createClient()

  // Se não tiver empresa_id, retorna vazio
  if (!empresaId) {
    console.error("[v0] empresa_id não fornecido para fetchPedidos")
    return []
  }

  // Buscar pedidos da tabela pedidos_representantes - FILTRADO POR EMPRESA
  let queryAprovados = supabase
    .from("pedidos_representantes")
    .select(
      `
      *,
      clientes:cliente_id (codigo, nome_razao_social),
      representantes:representante_id (codigo, nome)
    `,
    )
    .eq("empresa_id", empresaId)
    .order("data_pedido", { ascending: false })

  // Filtro por status - se não especificado, mostra APROVADO por padrão
  if (filters.status && filters.status !== "TODOS") {
    queryAprovados = queryAprovados.eq("status", filters.status)
  } else if (!filters.status) {
    queryAprovados = queryAprovados.eq("status", "APROVADO")
  }

  if (filters.representanteId && filters.representanteId !== "0") {
    queryAprovados = queryAprovados.eq("representante_id", filters.representanteId)
  }
  if (filters.clienteId && filters.clienteId !== "0") {
    queryAprovados = queryAprovados.eq("cliente_id", filters.clienteId)
  }
  if (filters.dataInicio) {
    queryAprovados = queryAprovados.gte("data_pedido", filters.dataInicio)
  }
  if (filters.dataFim) {
    queryAprovados = queryAprovados.lte("data_pedido", filters.dataFim)
  }

  const { data, error } = await queryAprovados

  console.log("[v0] Resultado da busca de pedidos:", { data: data?.length, error })

  if (error) {
    console.error("[v0] Erro ao buscar pedidos:", error)
    return []
  }

  const pedidosMapeados = (data || []).map(p => ({
    ...p,
    numero_pedido: p.codigo,
    origem: 'representante',
    situacao: p.status || p.status_liberacao || 'APROVADO'
  }))
  
  console.log("[v0] Pedidos mapeados:", pedidosMapeados.length)
  return pedidosMapeados
}

async function fetchPedidoItens(pedidoId: string) {
  console.log("[v0] fetchPedidoItens iniciado com pedidoId:", pedidoId)
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("pedidos_representantes_itens")
    .select(`
      *,
      produtos:produto_id (codigo, descricao)
    `)
    .eq("pedido_id", pedidoId)
    .order("id", { ascending: true })

  console.log("[v0] Resultado busca itens:", { data: data?.length, error })

  if (error) {
    console.error("[v0] Erro ao buscar itens:", error)
    return []
  }

  return (data || []).map(item => ({
    id: item.id,
    codigo_produto: item.produtos?.codigo || '-',
    descricao: item.produtos?.descricao || '-',
    quantidade_pedido: item.quantidade,
    quantidade_entregue: item.quantidade_entregue || 0,
    preco_unitario: item.preco_unitario,
    desconto_percentual: item.desconto_percentual || 0,
    valor_total: item.valor_total,
    valor_faturado: 0,
  }))
}

async function fetchDadosAuxiliares(empresaId: string) {
  const supabase = await createClient()

  // Se não tiver empresa_id, retorna arrays vazios
  if (!empresaId) {
    return { clientes: [], representantes: [] }
  }

  const [clientes, representantes] = await Promise.all([
    supabase.from("clientes").select("id, codigo, nome_razao_social").eq("empresa_id", empresaId).eq("ativo", true).order("nome_razao_social"),
    supabase.from("representantes").select("id, codigo, nome").eq("empresa_id", empresaId).eq("ativo", true).order("nome"),
  ])

  return {
    clientes: clientes.data || [],
    representantes: representantes.data || [],
  }
}

function getSituacaoBadge(situacao: string) {
  const badges: Record<string, { variant: any; label: string; color: string }> = {
    BLOQUEADO: { variant: "destructive", label: "Bloqueado", color: "bg-red-100 text-red-700" },
    LIBERADO: { variant: "default", label: "Liberado", color: "bg-green-100 text-green-700" },
    APROVADO: { variant: "secondary", label: "Aprovado", color: "bg-blue-100 text-blue-700" },
    FINALIZADO: { variant: "default", label: "Finalizado", color: "bg-purple-100 text-purple-700" },
    CANCELADO: { variant: "destructive", label: "Cancelado", color: "bg-red-100 text-red-700" },
    AGUARDANDO_NF: { variant: "outline", label: "Aguard. NF", color: "bg-yellow-100 text-yellow-700" },
  }

  const badge = badges[situacao] || { variant: "secondary", label: situacao, color: "bg-slate-100 text-slate-700" }
  return (
    <Badge className={`text-xs ${badge.color}`}>
      {badge.label}
    </Badge>
  )
}

export default async function ManutencaoPedidosPage({
  searchParams,
}: {
  searchParams: Promise<{
    numeroPedido?: string
    clienteId?: string
    representanteId?: string
    dataInicio?: string
    dataFim?: string
    status?: string
    pedidoSelecionado?: string
  }>
}) {
  const params = await searchParams
  console.log("[v0] ManutencaoPedidosPage iniciado com params:", params)
  
  // Buscar empresa_id do usuário logado
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let empresaId = ""
  if (user) {
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .maybeSingle()
    empresaId = companyUser?.empresa_id || ""
  }
  
  const pedidos = await fetchPedidos(params, empresaId)
  console.log("[v0] Pedidos carregados:", pedidos.length)
  
  const dadosAux = await fetchDadosAuxiliares(empresaId)
  console.log("[v0] Dados auxiliares carregados")

  // Seleciona o primeiro pedido automaticamente se não houver seleção
  const pedidoSelecionadoId = params.pedidoSelecionado || (pedidos.length > 0 ? pedidos[0].id.toString() : undefined)
  console.log("[v0] pedidoSelecionadoId:", pedidoSelecionadoId)
  
  const pedidoSelecionado = pedidoSelecionadoId 
    ? pedidos.find((p) => p.id.toString() === pedidoSelecionadoId)
    : null
  console.log("[v0] pedidoSelecionado:", pedidoSelecionado?.id)

  const itensPedido = pedidoSelecionado 
    ? await fetchPedidoItens(pedidoSelecionado.id) 
    : []
  console.log("[v0] Itens do pedido carregados:", itensPedido.length)

  // Calcular totais
  const totalPedidos = pedidos.reduce((acc, p) => acc + (p.valor_total || p.valor_liquido || 0), 0)
  const quantidadePedidos = pedidos.length

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-50">
      {/* Header Fixo */}
      <div className="flex-shrink-0 border-b border-slate-200 bg-white shadow-sm">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href="/dashboard?module=pedidos">
                <Button variant="outline" size="icon" className="h-9 w-9 border-slate-300 bg-white hover:bg-slate-50">
                  <ArrowLeft className="h-4 w-4" />
                </Button>
              </Link>
              <div>
                <h1 className="text-xl font-bold text-slate-800">Manutenção de Pedidos</h1>
                <p className="text-xs text-slate-500">Gerenciamento de pedidos de vendas</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <BotaoImprimir pedido={pedidoSelecionado} itens={itensPedido} />
              
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" className="gap-2 border-slate-300 bg-white hover:bg-slate-50">
                    <Filter className="h-4 w-4" />
                    Opções de Pesquisa
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-3xl">
                  <DialogHeader>
                    <DialogTitle>Opções de Pesquisa Avançada</DialogTitle>
                  </DialogHeader>
                  <form action="/pedidos/manutencao" method="GET" className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="numeroPedido">Número Pedido</Label>
                        <Input id="numeroPedido" name="numeroPedido" placeholder="0" defaultValue={params.numeroPedido} />
                      </div>
                      <div>
                        <Label htmlFor="identifCarga">Identif. de Carga</Label>
                        <Input id="identifCarga" name="identifCarga" placeholder="0" />
                      </div>
                      <div>
                        <Label htmlFor="clienteId">Cliente</Label>
                        <Select name="clienteId" defaultValue={params.clienteId || "0"}>
                          <SelectTrigger>
                            <SelectValue placeholder="Todos" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">Todos</SelectItem>
                            {dadosAux.clientes.map((cliente) => (
                              <SelectItem key={cliente.id} value={cliente.id.toString()}>
                                {cliente.codigo} - {cliente.nome_razao_social}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-4">
                      <Link href="/pedidos/manutencao">
                        <Button type="button" variant="outline" className="gap-2">
                          <Eraser className="h-4 w-4" />
                          Limpar Filtros
                        </Button>
                      </Link>
                      <Button type="submit" className="gap-2 bg-blue-600 hover:bg-blue-700">
                        <Search className="h-4 w-4" />
                        Pesquisar
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
        
        {/* Barra de Filtros Rápidos */}
        <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2.5">
          <form action="/pedidos/manutencao" method="GET" className="flex items-end gap-3">
            {/* Status */}
            <div className="w-44">
              <Label htmlFor="status" className="mb-1 block text-xs font-medium text-slate-600">Status</Label>
              <Select name="status" defaultValue={params.status || "APROVADO"}>
                <SelectTrigger className="h-9 border-slate-300 bg-white text-sm">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="AGUARDANDO">Aguardando</SelectItem>
                  <SelectItem value="APROVADO">Aprovado</SelectItem>
                  <SelectItem value="REJEITADO">Rejeitado</SelectItem>
                  <SelectItem value="SEPARACAO">Separação</SelectItem>
                  <SelectItem value="FATURADO">Faturado</SelectItem>
                  <SelectItem value="CANCELADO">Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* Data Início */}
            <div className="w-36">
              <Label htmlFor="dataInicio" className="mb-1 block text-xs font-medium text-slate-600">Data Início</Label>
              <Input 
                id="dataInicio" 
                name="dataInicio" 
                type="date" 
                defaultValue={params.dataInicio} 
                className="h-9 border-slate-300 bg-white text-sm"
              />
            </div>
            
            {/* Data Fim */}
            <div className="w-36">
              <Label htmlFor="dataFim" className="mb-1 block text-xs font-medium text-slate-600">Data Fim</Label>
              <Input 
                id="dataFim" 
                name="dataFim" 
                type="date" 
                defaultValue={params.dataFim}
                className="h-9 border-slate-300 bg-white text-sm"
              />
            </div>
            
            {/* Representante */}
            <div className="w-56">
              <Label htmlFor="representanteId" className="mb-1 block text-xs font-medium text-slate-600">Representante</Label>
              <Select name="representanteId" defaultValue={params.representanteId || "0"}>
                <SelectTrigger className="h-9 border-slate-300 bg-white text-sm">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="0">Todos os Representantes</SelectItem>
                  {dadosAux.representantes.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id.toString()}>
                      {rep.codigo} - {rep.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Botões */}
            <Button type="submit" size="sm" className="h-9 gap-1.5 bg-blue-600 px-4 hover:bg-blue-700">
              <Search className="h-4 w-4" />
              Filtrar
            </Button>
            <Link href="/pedidos/manutencao">
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 border-slate-300 px-3">
                <Eraser className="h-4 w-4" />
                Limpar
              </Button>
            </Link>
          </form>
          {pedidoSelecionadoId && (
            <Link href={`/pedidos/editar/${pedidoSelecionadoId}`}>
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 border-amber-400 bg-amber-50 px-3 text-amber-700 hover:bg-amber-100">
                <Pencil className="h-4 w-4" />
                Editar
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Conteúdo Principal */}
      <div className="flex flex-1 flex-col gap-2 overflow-hidden p-3">
        {/* Card 2 - Lista de Pedidos com navegação por setas */}
        <PedidosList 
          pedidos={pedidos} 
          pedidoSelecionadoId={pedidoSelecionadoId} 
        />

        {/* Área Inferior - Card 3, 4, 5 */}
        <div className="flex flex-1 gap-2 overflow-hidden">
          {/* Card 3 - Itens do Pedido */}
          <Card className="flex-1 border-blue-200 shadow-md">
            <div className="h-full overflow-auto">
              <table className="w-full">
                <thead className="sticky top-0 z-10 border-b-2 border-blue-300 bg-blue-100">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-bold text-slate-900">Código</th>
                    <th className="px-3 py-2 text-left text-xs font-bold text-slate-900">Descrição</th>
                    <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Qtd Ped.</th>
                    <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Entregue</th>
                    <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Preço Unit.</th>
                    <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Desc.</th>
                    <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Vlr Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {itensPedido.map((item, index) => (
                    <tr key={item.id} className={`hover:bg-blue-50 ${index % 2 === 0 ? "bg-white" : "bg-slate-50"}`}>
                      <td className="px-3 py-1.5 text-xs font-medium text-slate-900">{item.codigo_produto}</td>
                      <td className="px-3 py-1.5 text-xs text-slate-700">{item.descricao}</td>
                      <td className="px-3 py-1.5 text-right text-xs text-slate-600">{item.quantidade_pedido?.toFixed(2)}</td>
                      <td className="px-3 py-1.5 text-right text-xs text-slate-600">{item.quantidade_entregue?.toFixed(2)}</td>
                      <td className="px-3 py-1.5 text-right text-xs text-slate-900">{item.preco_unitario?.toFixed(2)}</td>
                      <td className="px-3 py-1.5 text-right text-xs text-slate-600">{item.desconto_percentual?.toFixed(2)}%</td>
                      <td className="px-3 py-1.5 text-right text-xs font-medium text-slate-900">{item.valor_total?.toFixed(2) || "0.00"}</td>
                    </tr>
                  ))}
                  {itensPedido.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-xs text-slate-500">
                        Selecione um pedido para ver os itens
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Painel Direito - Card 4 e 5 */}
          <div className="flex w-72 flex-shrink-0 flex-col gap-2">
            {/* Card 4 - Informações */}
            <Card className="flex-1 overflow-auto border-blue-200 bg-white/90 p-3 shadow-md">
              <h3 className="mb-2 text-xs font-bold text-slate-900">Informações</h3>
              <div className="space-y-2 text-xs">
                <div>
                  <span className="font-semibold text-slate-600">Situação:</span>
                  <div className="mt-0.5">
                    {pedidoSelecionado ? getSituacaoBadge(pedidoSelecionado.situacao || pedidoSelecionado.status_liberacao || 'APROVADO') : <span className="text-slate-400">-</span>}
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Liberação:</span>
                  <div className="mt-0.5">
                    {pedidoSelecionado?.status_liberacao ? getSituacaoBadge(pedidoSelecionado.status_liberacao) : <span className="text-slate-400">-</span>}
                  </div>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Observações:</span>
                  <Textarea
                    value={pedidoSelecionado?.observacoes || pedidoSelecionado?.observacao || ""}
                    readOnly
                    className="mt-1 h-14 resize-none text-xs"
                    placeholder="Nenhuma observação"
                  />
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Nota Fiscal:</span>
                  <p className="text-slate-900">{pedidoSelecionado?.nota_fiscal || "-"}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">Representante:</span>
                  <p className="text-slate-900">{pedidoSelecionado?.representantes?.nome || "-"}</p>
                </div>
              </div>
            </Card>

            {/* Card 5 - Ações */}
            <AcoesPedido 
              pedido={pedidoSelecionado} 
              itens={itensPedido} 
            />
          </div>
        </div>
      </div>
      
      {/* Rodapé com Totais */}
      <div className="flex-shrink-0 border-t border-slate-200 bg-white px-4 py-2.5 shadow-[0_-2px_10px_rgba(0,0,0,0.05)]">
        <div className="flex items-center justify-end gap-6">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Pedidos em tela:</span>
            <span className="font-semibold text-slate-700">{quantidadePedidos}</span>
          </div>
          <div className="h-5 w-px bg-slate-200" />
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total dos Pedidos</p>
              <p className="text-lg font-bold text-emerald-600">
                {totalPedidos.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
