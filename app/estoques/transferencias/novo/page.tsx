"use client"

import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Plus, Trash2, Save, Search } from "lucide-react"
import { useRouter } from "next/navigation"
import { BuscaProdutoDialog } from "@/components/estoque/busca-produto-dialog"
import { gerarNumeroLote } from "@/lib/gerar-lote"

interface TipoMovimentacao {
  id: number
  codigo: number
  descricao: string
  tipo: string
  operacao: string
}

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface Produto {
  id: string // uuid do produto
  codigo: string
  codigo_barras: string
  descricao: string
  unidade_medida: string
  preco_custo: number
  estoque_atual: number
}

interface ItemTransf {
  produto_id: number
  produto_uuid: string
  codigo: string
  codigo_barras: string
  descricao: string
  quantidade: number
  unidade: string
  preco_custo: number
  valor_total: number
}

export default function NovaTransferenciaPage() {
  const router = useRouter()
  const supabase = createClient()

  const empresaIdRef = useRef<string | null>(null)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialOrigem, setFilialOrigem] = useState("")
  const [filialDestino, setFilialDestino] = useState("")
  const [observacao, setObservacao] = useState("")
  const [itens, setItens] = useState<ItemTransf[]>([])
  const [saving, setSaving] = useState(false)

  const [tiposMovimentacao, setTiposMovimentacao] = useState<TipoMovimentacao[]>([])
  const [tipoMovimentacaoId, setTipoMovimentacaoId] = useState("")
  const [dialogBuscaAberto, setDialogBuscaAberto] = useState(false)
  const [numeroLote, setNumeroLote] = useState("")

  // Busca de produto
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosEncontrados, setProdutosEncontrados] = useState<Produto[]>([])
  const [buscandoProduto, setBuscandoProduto] = useState(false)
  const [quantidade, setQuantidade] = useState(1)

  useEffect(() => {
    async function load() {
      // Obter empresa_id via operadores (mesmo padrao da pagina de etiquetas)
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

      // Carregar tipos de movimentacao de transferencia
      const { data: tiposData } = await supabase
        .from("tipos_movimentacao")
        .select("id, codigo, descricao, tipo, operacao")
        .eq("ativo", true)
        .ilike("descricao", "%TRANSFERENCIA%")
        .order("codigo")

      setTiposMovimentacao(tiposData || [])
    }
    load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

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

    // Primeiro tentar match exato por codigo de barras (para leitora)
    const { data: exato } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, unidade_medida, preco_custo, estoque_atual")
      .eq("empresa_id", empId)
      .eq("ativo", true)
      .eq("codigo_barras", termo)
      .limit(1)

    if (exato && exato.length === 1) {
      // Achou exato por codigo de barras - adicionar direto
      adicionarProduto(exato[0])
      setBuscandoProduto(false)
      return
    }

    // Buscar por codigo_barras parcial ou descricao (nome do produto)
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

  // Quando produto e selecionado via F2 (agora recebe quantidade)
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
    const existe = itens.find(i => i.produto_uuid === p.id)
    if (existe) {
      setItens(itens.map(i =>
        i.produto_uuid === p.id
          ? { ...i, quantidade: i.quantidade + qtd, valor_total: (i.quantidade + qtd) * i.preco_custo }
          : i
      ))
    } else {
      setItens([...itens, {
        produto_id: 0,
        produto_uuid: p.id,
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
    const existe = itens.find(i => i.produto_uuid === p.id)
    if (existe) {
      setItens(itens.map(i =>
        i.produto_uuid === p.id
          ? { ...i, quantidade: i.quantidade + quantidade, valor_total: (i.quantidade + quantidade) * i.preco_custo }
          : i
      ))
    } else {
      setItens([...itens, {
        produto_id: 0,
        produto_uuid: p.id,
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

  const removerItem = (uuid: string) => {
    setItens(itens.filter(i => i.produto_uuid !== uuid))
  }

  const alterarQuantidade = (uuid: string, novaQtd: number) => {
    setItens(itens.map(i =>
      i.produto_uuid === uuid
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
    if (!tipoMovimentacaoId) {
      alert("Selecione o tipo de movimentacao")
      return
    }
    if (itens.length === 0) {
      alert("Adicione pelo menos um item")
      return
    }

    setSaving(true)
    try {
      const loteGerado = gerarNumeroLote("TRF")
      const res = await fetch("/api/transferencias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filial_origem_id: filialOrigem,
          filial_destino_id: filialDestino,
          observacao,
          empresa_id: empresaIdRef.current,
          tipo_movimentacao_id: tipoMovimentacaoId,
          numero_lote: loteGerado,
          itens: itens.map(i => ({
            produto_uuid: i.produto_uuid,
            produto_id: i.produto_uuid,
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
        router.push(`/estoques/transferencias/${data.id}`)
      }
    } catch {
      alert("Erro ao salvar transferencia")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/estoques/transferencias")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Transferencia entre Filiais</h1>
            <p className="text-xs text-muted-foreground">Codigo gerado automaticamente ao salvar</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground mr-2">Alt+V</span>
          <Button variant="outline" size="sm" onClick={() => router.push("/estoques/transferencias")}>Voltar</Button>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {/* Cabecalho da requisicao */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Dados da Transferencia</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Filial Origem *</label>
                <select
                  value={filialOrigem}
                  onChange={(e) => setFilialOrigem(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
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
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="">Selecione</option>
                  {filiais.map(f => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tipo de Movimentacao *</label>
                <select
                  value={tipoMovimentacaoId}
                  onChange={(e) => setTipoMovimentacaoId(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                >
                  <option value="">Selecione...</option>
                  {tiposMovimentacao.map(t => (
                    <option key={t.id} value={t.id}>{t.descricao}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Lote</label>
                <input
                  type="text"
                  value="Gerado automaticamente"
                  disabled
                  className="w-full h-9 px-3 border rounded-md text-sm bg-muted text-muted-foreground"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Observacao</label>
                <input
                  type="text"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  className="w-full h-9 px-3 border rounded-md text-sm"
                  placeholder="Opcional"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Adicionar itens */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Adicionar Produto</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && buscarProduto()}
                className="flex-1 h-9 px-3 border rounded-md text-sm"
                placeholder="Codigo de barras ou descricao..."
              />
              <Button type="button" variant="outline" size="sm" onClick={() => setDialogBuscaAberto(true)} title="F2 - Consultar Produto" className="font-semibold">
                F2 - Consultar
              </Button>
              <div className="flex items-center gap-1">
                <label className="text-xs font-medium">Qtd:</label>
                <input
                  type="number"
                  value={quantidade}
                  onChange={(e) => setQuantidade(Number(e.target.value) || 1)}
                  min={1}
                  className="w-20 h-9 px-2 border rounded-md text-sm text-center"
                />
              </div>
              <Button size="sm" onClick={buscarProduto} disabled={buscandoProduto}>
                <Search className="h-4 w-4 mr-1" />
                Buscar
              </Button>
            </div>

            {/* Resultados da busca */}
            {produtosEncontrados.length > 0 && (
              <div className="border rounded-md max-h-48 overflow-y-auto">
                <table className="w-full">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium">Codigo</th>
                      <th className="px-3 py-2 text-left text-xs font-medium">Descricao</th>
                      <th className="px-3 py-2 text-right text-xs font-medium">Estoque</th>
                      <th className="px-3 py-2 text-right text-xs font-medium">P. Custo</th>
                      <th className="px-3 py-2 text-center text-xs font-medium">Acao</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {produtosEncontrados.map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => adicionarProduto(p)}>
                        <td className="px-3 py-2 text-xs">{p.codigo}</td>
                        <td className="px-3 py-2 text-xs">{p.descricao}</td>
                        <td className="px-3 py-2 text-xs text-right">{(p.estoque_atual || 0).toFixed(3)}</td>
                        <td className="px-3 py-2 text-xs text-right">R$ {(p.preco_custo || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-center">
                          <Button variant="ghost" size="icon" className="h-6 w-6">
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
        <Card>
          <CardHeader className="py-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Itens da Transferencia ({itens.length})</CardTitle>
            <div className="text-sm font-medium">
              Total: {valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium">Codigo</th>
                    <th className="px-4 py-2 text-left text-xs font-medium">Descricao</th>
                    <th className="px-4 py-2 text-center text-xs font-medium">Qtd</th>
                    <th className="px-4 py-2 text-center text-xs font-medium">Un</th>
                    <th className="px-4 py-2 text-right text-xs font-medium">P. Custo</th>
                    <th className="px-4 py-2 text-right text-xs font-medium">Total</th>
                    <th className="px-4 py-2 text-center text-xs font-medium">Acao</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {itens.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-sm text-muted-foreground">
                        Nenhum item adicionado. Busque produtos acima.
                      </td>
                    </tr>
                  ) : (
                    itens.map(item => (
                      <tr key={item.produto_uuid} className="hover:bg-slate-50">
                        <td className="px-4 py-2 text-xs">{item.codigo}</td>
                        <td className="px-4 py-2 text-xs">{item.descricao}</td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            value={item.quantidade}
                            onChange={(e) => alterarQuantidade(item.produto_uuid, Number(e.target.value) || 0)}
                            min={0.001}
                            step={1}
                            className="w-20 h-7 px-2 border rounded text-xs text-center"
                          />
                        </td>
                        <td className="px-4 py-2 text-xs text-center">{item.unidade}</td>
                        <td className="px-4 py-2 text-xs text-right">R$ {item.preco_custo.toFixed(2)}</td>
                        <td className="px-4 py-2 text-xs text-right font-medium">R$ {item.valor_total.toFixed(2)}</td>
                        <td className="px-4 py-2 text-center">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600" onClick={() => removerItem(item.produto_uuid)}>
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

        {/* Rodape */}
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {itens.length} produto(s) | Qtd total: {totalItens}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push("/estoques/transferencias")}>
              Cancelar
            </Button>
            <Button onClick={salvar} disabled={saving || itens.length === 0} title="F5 - Salvar Transferencia">
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Salvando..." : "F5 - Salvar Transferencia"}
            </Button>
          </div>
        </div>
      </div>

      {/* Dialog F2 - Busca de Produtos com quantidade */}
      <BuscaProdutoDialog
        open={dialogBuscaAberto}
        onClose={() => setDialogBuscaAberto(false)}
        empresaId={empresaIdRef.current || ""}
        onSelecionarProduto={handleProdutoF2}
        mostrarQuantidade={true}
        manterAbertoAposSelecao={true}
      />
    </div>
  )
}
