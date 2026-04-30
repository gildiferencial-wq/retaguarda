"use client"

import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Plus, Trash2, Save, Search, Loader2 } from "lucide-react"
import { useRouter, useParams } from "next/navigation"
import { BuscaProdutoDialog } from "@/components/estoque/busca-produto-dialog"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface Produto {
  id: string
  codigo: string
  codigo_barras: string
  descricao: string
  unidade_medida: string
  preco_custo: number
  estoque_atual: number
}

interface ItemTransf {
  id?: number
  produto_id: string // ID do produto (uuid)
  item_uuid: string // ID único para identificar o item na lista (pode ser id do item ou gerado)
  codigo: string
  codigo_barras: string
  descricao: string
  quantidade: number
  unidade: string
  preco_custo: number
  valor_total: number
}

export default function EditarTransferenciaPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string
  const supabase = createClient()

  const empresaIdRef = useRef<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialOrigem, setFilialOrigem] = useState("")
  const [filialDestino, setFilialDestino] = useState("")
  const [observacoes, setObservacoes] = useState("")
  const [itens, setItens] = useState<ItemTransf[]>([])
  const [saving, setSaving] = useState(false)
  const [numeroRequisicao, setNumeroRequisicao] = useState<number>(0)

  const [dialogBuscaAberto, setDialogBuscaAberto] = useState(false)

  // Busca de produto
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosEncontrados, setProdutosEncontrados] = useState<Produto[]>([])
  const [buscandoProduto, setBuscandoProduto] = useState(false)
  const [quantidade, setQuantidade] = useState(1)

  useEffect(() => {
    async function load() {
      setLoading(true)
      
      // Obter empresa_id via operadores
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", session.user.id)
        .maybeSingle()

      const empId = operador?.empresa_id
      if (empId) empresaIdRef.current = empId

      // Carregar filiais da empresa
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("codigo")

      setFiliais(filiaisData || [])

      // Carregar dados da transferencia
      const res = await fetch(`/api/transferencias/${id}`)
      const transf = await res.json()
      
      if (transf.error) {
        alert("Transferencia nao encontrada")
        router.push("/estoques/transferencias")
        return
      }

      // Verificar se pode editar (somente INCLUIDO)
      if (transf.status !== "INCLUIDO") {
        alert("Esta transferencia nao pode ser editada. Status: " + transf.status)
        router.push(`/estoques/transferencias/${id}`)
        return
      }

      setNumeroRequisicao(transf.numero_requisicao)
      setFilialOrigem(transf.filial_origem?.id || "")
      setFilialDestino(transf.filial_destino?.id || "")
      setObservacoes(transf.observacoes || "")

      // Carregar itens - recalcular valor_total para garantir que esteja correto
      // item_uuid é usado para identificar unicamente cada linha na lista
      const itensCarregados: ItemTransf[] = transf.itens.map((item: any, index: number) => {
        const qtd = item.quantidade || 0
        const custo = item.preco_custo || 0
        return {
          id: item.id,
          produto_id: item.produto_id?.toString() || "", // ID do produto
          item_uuid: `item_${item.id || index}_${Date.now()}`, // Identificador único da linha
          codigo: item.produto_codigo,
          codigo_barras: item.produto_codigo_barras || "",
          descricao: item.produto_descricao,
          quantidade: qtd,
          unidade: item.produto_unidade || "UN",
          preco_custo: custo,
          valor_total: qtd * custo, // Recalcular sempre
        }
      })

      setItens(itensCarregados)
      setLoading(false)
    }
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Atalhos de teclado: F2 para busca, F5 para salvar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault()
        setDialogBuscaAberto(true)
      } else if (e.key === "F5") {
        e.preventDefault()
        if (itens.length > 0) {
          salvar()
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [itens])

  const buscarProduto = async () => {
    const empId = empresaIdRef.current
    if (!buscaProduto.trim() || !empId) return
    setBuscandoProduto(true)
    const termo = buscaProduto.trim()

    // Primeiro tentar match exato por codigo de barras
    const { data: exato } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, unidade_medida, preco_custo, estoque_atual")
      .eq("empresa_id", empId)
      .eq("ativo", true)
      .eq("codigo_barras", termo)
      .limit(1)

    if (exato && exato.length === 1) {
      adicionarProduto(exato[0])
      setBuscandoProduto(false)
      return
    }

    // Buscar por codigo_barras parcial ou descricao
    const { data } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, unidade_medida, preco_custo, estoque_atual")
      .eq("empresa_id", empId)
      .eq("ativo", true)
      .or(`codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%,descricao.ilike.%${termo}%`)
      .order("descricao")
      .limit(200)

    setProdutosEncontrados(data || [])
    setBuscandoProduto(false)
  }

  // Quando produto e selecionado via F2
  const handleProdutoF2 = (produto: any, qtd?: number) => {
    const quantidade = qtd || 1
    adicionarProdutoComQtd({
      id: produto.id,
      codigo: produto.codigo,
      codigo_barras: produto.codigo_barras || "",
      descricao: produto.descricao,
      unidade_medida: produto.unidade_medida || "UN",
      preco_custo: produto.preco_custo || 0,
      estoque_atual: produto.estoque_atual || 0,
    }, quantidade)
  }

  const adicionarProdutoComQtd = (p: Produto, qtd: number) => {
    const existe = itens.find(i => i.produto_id === p.id)
    if (existe) {
      setItens(itens.map(i =>
        i.produto_id === p.id
          ? { ...i, quantidade: i.quantidade + qtd, valor_total: (i.quantidade + qtd) * i.preco_custo }
          : i
      ))
    } else {
      setItens([...itens, {
        produto_id: p.id,
        item_uuid: `new_${Date.now()}_${p.id}`,
        codigo: p.codigo,
        codigo_barras: p.codigo_barras,
        descricao: p.descricao,
        quantidade: qtd,
        unidade: p.unidade_medida || "UN",
        preco_custo: p.preco_custo || 0,
        valor_total: qtd * (p.preco_custo || 0),
      }])
    }
  }

  const adicionarProduto = (p: Produto) => {
    const existe = itens.find(i => i.produto_id === p.id)
    if (existe) {
      setItens(itens.map(i =>
        i.produto_id === p.id
          ? { ...i, quantidade: i.quantidade + quantidade, valor_total: (i.quantidade + quantidade) * i.preco_custo }
          : i
      ))
    } else {
      setItens([...itens, {
        produto_id: p.id,
        item_uuid: `new_${Date.now()}_${p.id}`,
        codigo: p.codigo,
        codigo_barras: p.codigo_barras,
        descricao: p.descricao,
        quantidade,
        unidade: p.unidade_medida || "UN",
        preco_custo: p.preco_custo || 0,
        valor_total: quantidade * (p.preco_custo || 0),
      }])
    }
    setBuscaProduto("")
    setProdutosEncontrados([])
    setQuantidade(1)
  }

  const removerItem = (itemUuid: string) => {
    setItens(itens.filter(i => i.item_uuid !== itemUuid))
  }

  const alterarQuantidade = (itemUuid: string, novaQtd: number) => {
    setItens(itens.map(i =>
      i.item_uuid === itemUuid
        ? { ...i, quantidade: novaQtd, valor_total: novaQtd * i.preco_custo }
        : i
    ))
  }

  const totalItens = itens.reduce((acc, i) => acc + i.quantidade, 0)
  const valorTotal = itens.reduce((acc, i) => acc + i.valor_total, 0)

  const salvar = async () => {
    if (!filialOrigem || !filialDestino) {
      alert("Selecione a filial de origem e destino")
      return
    }
    if (filialOrigem === filialDestino) {
      alert("Filial de origem e destino nao podem ser iguais")
      return
    }
    if (itens.length === 0) {
      alert("Adicione pelo menos um item")
      return
    }

    setSaving(true)
    try {
      const res = await fetch(`/api/transferencias/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filial_origem_id: filialOrigem,
          filial_destino_id: filialDestino,
          observacoes,
          itens: itens.map(i => ({
            produto_uuid: i.produto_id,
            produto_id: i.produto_id,
            produto_codigo: i.codigo,
            produto_descricao: i.descricao,
            quantidade: i.quantidade,
            unidade: i.unidade,
            preco_custo: i.preco_custo,
          })),
        }),
      })
      const data = await res.json()
      if (data.error) {
        alert("Erro: " + data.error)
      } else {
        router.push(`/estoques/transferencias/${id}`)
      }
    } catch {
      alert("Erro ao salvar transferencia")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="h-screen bg-slate-50 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b px-4 py-2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push(`/estoques/transferencias/${id}`)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold">Editar Transferencia #{numeroRequisicao}</h1>
            <p className="text-xs text-muted-foreground">Adicionar ou remover produtos da requisicao</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => router.push(`/estoques/transferencias/${id}`)}>Cancelar</Button>
          <Button 
            size="sm" 
            onClick={salvar} 
            disabled={saving || itens.length === 0}
            className="bg-green-600 hover:bg-green-700"
          >
            <Save className="h-4 w-4 mr-1" />
            {saving ? "Salvando..." : "Salvar (F5)"}
          </Button>
        </div>
      </header>

      <div className="p-3 flex flex-col flex-1 overflow-hidden gap-3">
        {/* Cabecalho da requisicao + Adicionar Produto */}
        <Card className="flex-shrink-0">
          <CardContent className="p-3">
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium mb-1">Filial Origem *</label>
                <select
                  value={filialOrigem}
                  onChange={(e) => setFilialOrigem(e.target.value)}
                  className="w-full h-8 px-2 border rounded-md text-sm"
                >
                  <option value="">Selecione</option>
                  {filiais.map(f => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Filial Destino *</label>
                <select
                  value={filialDestino}
                  onChange={(e) => setFilialDestino(e.target.value)}
                  className="w-full h-8 px-2 border rounded-md text-sm"
                >
                  <option value="">Selecione</option>
                  {filiais.map(f => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1">Observacao</label>
                <input
                  type="text"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  className="w-full h-8 px-2 border rounded-md text-sm"
                  placeholder="Opcional"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1">Buscar Produto</label>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={buscaProduto}
                    onChange={(e) => setBuscaProduto(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && buscarProduto()}
                    className="flex-1 h-8 px-2 border rounded-md text-sm"
                    placeholder="Codigo ou descricao..."
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => setDialogBuscaAberto(true)} title="F2" className="h-8 px-2 text-xs">
                    F2
                  </Button>
                  <input
                    type="number"
                    value={quantidade}
                    onChange={(e) => setQuantidade(Number(e.target.value) || 1)}
                    min={1}
                    className="w-14 h-8 px-1 border rounded-md text-sm text-center"
                    title="Quantidade"
                  />
                  <Button size="sm" onClick={buscarProduto} disabled={buscandoProduto} className="h-8 px-2">
                    <Search className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Resultados da busca */}
            {produtosEncontrados.length > 0 && (
              <div className="border rounded-md max-h-32 overflow-y-auto mt-2">
                <table className="w-full">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="px-2 py-1 text-left text-xs font-medium">Codigo</th>
                      <th className="px-2 py-1 text-left text-xs font-medium">Descricao</th>
                      <th className="px-2 py-1 text-right text-xs font-medium">Estoque</th>
                      <th className="px-2 py-1 text-right text-xs font-medium">P. Custo</th>
                      <th className="px-2 py-1 text-center text-xs font-medium">Acao</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {produtosEncontrados.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => adicionarProduto(p)}>
                        <td className="px-2 py-1 text-xs">{p.codigo}</td>
                        <td className="px-2 py-1 text-xs">{p.descricao}</td>
                        <td className="px-2 py-1 text-xs text-right">{(p.estoque_atual || 0).toFixed(3)}</td>
                        <td className="px-2 py-1 text-xs text-right">R$ {(p.preco_custo || 0).toFixed(2)}</td>
                        <td className="px-2 py-1 text-center">
                          <Button variant="ghost" size="icon" className="h-5 w-5">
                            <Plus className="h-3 w-3" />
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

{/* Itens da transferencia */}
        <Card className="flex-1 flex flex-col overflow-hidden">
          <CardHeader className="py-2 flex flex-row items-center justify-between flex-shrink-0 border-b">
            <CardTitle className="text-sm">Itens da Transferencia ({itens.length})</CardTitle>
            <div className="flex items-center gap-4 text-sm">
              <span className="text-muted-foreground">{itens.length} produto(s) | Qtd: {totalItens}</span>
              <span className="font-bold">Total: {valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-hidden">
            <div className="h-full overflow-y-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2 text-left text-xs font-medium">Codigo</th>
                    <th className="px-3 py-2 text-left text-xs font-medium">Descricao</th>
                    <th className="px-3 py-2 text-center text-xs font-medium w-24">Qtd</th>
                    <th className="px-3 py-2 text-center text-xs font-medium w-16">Un</th>
                    <th className="px-3 py-2 text-right text-xs font-medium w-24">P. Custo</th>
                    <th className="px-3 py-2 text-right text-xs font-medium w-24">Total</th>
                    <th className="px-3 py-2 text-center text-xs font-medium w-16">Acao</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {itens.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-4 text-center text-sm text-muted-foreground">
                        Nenhum item na transferencia. Busque produtos acima.
                      </td>
                    </tr>
                  ) : (
                    itens.map(item => (
                      <tr key={item.item_uuid} className="hover:bg-slate-50">
                        <td className="px-3 py-1 text-xs">{item.codigo}</td>
                        <td className="px-3 py-1 text-xs">{item.descricao}</td>
                        <td className="px-3 py-1 text-center">
                          <input
                            type="number"
                            value={item.quantidade}
                            onChange={(e) => alterarQuantidade(item.item_uuid, Number(e.target.value) || 0)}
                            min={0.001}
                            step={1}
                            className="w-16 h-6 px-1 border rounded text-xs text-center"
                          />
                        </td>
                        <td className="px-3 py-1 text-xs text-center">{item.unidade}</td>
                        <td className="px-3 py-1 text-xs text-right">R$ {item.preco_custo.toFixed(2)}</td>
                        <td className="px-3 py-1 text-xs text-right font-medium">R$ {item.valor_total.toFixed(2)}</td>
                        <td className="px-3 py-1 text-center">
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-red-600" onClick={() => removerItem(item.item_uuid)}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialog de busca de produto */}
      {empresaIdRef.current && (
        <BuscaProdutoDialog
          open={dialogBuscaAberto}
          onClose={() => setDialogBuscaAberto(false)}
          empresaId={empresaIdRef.current}
          onSelectProduto={handleProdutoF2}
          mostrarQuantidade={true}
        />
      )}
    </div>
  )
}
