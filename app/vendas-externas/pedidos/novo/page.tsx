"use client"

import { useState, Suspense } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { ArrowLeft, Save, Plus, Trash2, Search, User, Package, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "sonner"
import Link from "next/link"

interface ItemPedido {
  id: string
  produto_id: string
  codigo: string
  descricao: string
  quantidade: number
  valor_unitario: number
  valor_total: number
}

function NovoPedidoContent() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [cliente, setCliente] = useState<any>(null)
  const [buscaCliente, setBuscaCliente] = useState("")
  const [buscaProduto, setBuscaProduto] = useState("")
  const [itens, setItens] = useState<ItemPedido[]>([])
  const [observacoes, setObservacoes] = useState("")
  const [condicaoPagamento, setCondicaoPagamento] = useState("")

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  const totalPedido = itens.reduce((acc, item) => acc + item.valor_total, 0)

  const handleBuscarCliente = async () => {
    if (!buscaCliente.trim()) return
    const { data } = await supabase
      .from("clientes")
      .select("*")
      .or(`codigo.ilike.%${buscaCliente}%,razao_social.ilike.%${buscaCliente}%,cpf_cnpj.ilike.%${buscaCliente}%`)
      .limit(1)
      .single()
    if (data) {
      setCliente(data)
      toast.success("Cliente encontrado!")
    } else {
      toast.error("Cliente não encontrado")
    }
  }

  const handleAdicionarProduto = async () => {
    if (!buscaProduto.trim()) return
    const { data } = await supabase
      .from("produtos")
      .select("*")
      .or(`codigo.ilike.%${buscaProduto}%,descricao.ilike.%${buscaProduto}%,codigo_barras.ilike.%${buscaProduto}%`)
      .limit(1)
      .single()
    if (data) {
      const novoItem: ItemPedido = {
        id: crypto.randomUUID(),
        produto_id: data.id,
        codigo: data.codigo,
        descricao: data.descricao,
        quantidade: 1,
        valor_unitario: Number(data.preco_venda) || 0,
        valor_total: Number(data.preco_venda) || 0,
      }
      setItens([...itens, novoItem])
      setBuscaProduto("")
      toast.success("Produto adicionado!")
    } else {
      toast.error("Produto não encontrado")
    }
  }

  const handleRemoverItem = (id: string) => {
    setItens(itens.filter((item) => item.id !== id))
  }

  const handleAlterarQuantidade = (id: string, quantidade: number) => {
    setItens(
      itens.map((item) => {
        if (item.id === id) {
          return { ...item, quantidade, valor_total: quantidade * item.valor_unitario }
        }
        return item
      }),
    )
  }

  const handleSalvar = async () => {
    if (!cliente) {
      toast.error("Selecione um cliente")
      return
    }
    if (itens.length === 0) {
      toast.error("Adicione pelo menos um produto")
      return
    }
    setIsLoading(true)
    try {
      const { data: pedido, error: pedidoError } = await supabase
        .from("pedidos_venda")
        .insert({
          cliente_id: cliente.id,
          data_pedido: new Date().toISOString(),
          valor_total: totalPedido,
          status: "PENDENTE",
          observacoes,
          condicao_pagamento: condicaoPagamento,
        })
        .select()
        .single()
      if (pedidoError) throw pedidoError
      const itensParaInserir = itens.map((item) => ({
        pedido_id: pedido.id,
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        valor_unitario: item.valor_unitario,
        valor_total: item.valor_total,
      }))
      const { error: itensError } = await supabase.from("pedidos_venda_itens").insert(itensParaInserir)
      if (itensError) throw itensError
      toast.success("Pedido criado com sucesso!")
      router.push("/dashboard?module=2&level=submenus&submenu=1")
    } catch (error: any) {
      toast.error("Erro ao criar pedido: " + error.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <Link href="/dashboard?module=2&level=submenus&submenu=1">
              <Button variant="ghost" size="icon" className="text-slate-400 hover:text-white">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Novo Pedido de Venda Externa</h1>
              <p className="text-slate-400">Crie um novo pedido para cliente externo</p>
            </div>
          </div>
          <Button onClick={handleSalvar} disabled={isLoading} className="bg-blue-600 hover:bg-blue-700">
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
            Salvar Pedido
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-5 w-5 text-blue-500" />
                Cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Buscar cliente..."
                  value={buscaCliente}
                  onChange={(e) => setBuscaCliente(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleBuscarCliente()}
                  className="bg-slate-800 border-slate-700"
                />
                <Button onClick={handleBuscarCliente} size="icon" variant="secondary">
                  <Search className="h-4 w-4" />
                </Button>
              </div>
              {cliente && (
                <div className="p-3 bg-slate-800 rounded-lg">
                  <p className="font-medium">{cliente.razao_social}</p>
                  <p className="text-sm text-slate-400">{cliente.cpf_cnpj}</p>
                  <p className="text-sm text-slate-400">
                    {cliente.cidade} - {cliente.uf}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg">Condições</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Condição de Pagamento</Label>
                <Select value={condicaoPagamento} onValueChange={setCondicaoPagamento}>
                  <SelectTrigger className="bg-slate-800 border-slate-700">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="avista">À Vista</SelectItem>
                    <SelectItem value="30dias">30 Dias</SelectItem>
                    <SelectItem value="30-60">30/60 Dias</SelectItem>
                    <SelectItem value="30-60-90">30/60/90 Dias</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Observações</Label>
                <Textarea
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  className="bg-slate-800 border-slate-700"
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg">Resumo</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center">
                <p className="text-sm text-slate-400">Total do Pedido</p>
                <p className="text-3xl font-bold text-green-500">
                  {totalPedido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </p>
                <p className="text-sm text-slate-400 mt-2">{itens.length} item(ns)</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6 bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Package className="h-5 w-5 text-green-500" />
              Produtos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2 mb-4">
              <Input
                placeholder="Buscar produto por código, descrição ou código de barras..."
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAdicionarProduto()}
                className="bg-slate-800 border-slate-700"
              />
              <Button onClick={handleAdicionarProduto} className="bg-green-600 hover:bg-green-700">
                <Plus className="h-4 w-4 mr-2" />
                Adicionar
              </Button>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="border-slate-800">
                  <TableHead>Código</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Qtd</TableHead>
                  <TableHead className="text-right">Valor Unit.</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {itens.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-slate-400 py-8">
                      Nenhum produto adicionado
                    </TableCell>
                  </TableRow>
                ) : (
                  itens.map((item) => (
                    <TableRow key={item.id} className="border-slate-800">
                      <TableCell>{item.codigo}</TableCell>
                      <TableCell>{item.descricao}</TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="1"
                          value={item.quantidade}
                          onChange={(e) => handleAlterarQuantidade(item.id, Number(e.target.value))}
                          className="w-20 bg-slate-800 border-slate-700 text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        {item.valor_unitario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {item.valor_total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoverItem(item.id)}
                          className="text-red-500 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function NovoPedidoVendasExternasPage() {
  return (
    <Suspense fallback={null}>
      <NovoPedidoContent />
    </Suspense>
  )
}
