"use client"

import { useState, useEffect, useRef, useCallback, use } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase-browser"
import { ArrowLeft, Check, X, Trash2, Save, Package, ArrowDownCircle, ArrowUpCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BuscaProdutoDialog } from "@/components/estoque/busca-produto-dialog"
import { toast } from "sonner"

interface PageProps {
  params: Promise<{ id: string }>
}

interface ItemMov {
  id?: number
  produto_codigo: string
  produto_descricao: string
  produto_id?: string
  box_prateleira_deposito: string
  quantidade: number
  unidade: string
  quantidade_embalagem: number
  lote_fabricante: string
  lote_nf: string
  data_validade: string
  quantidade_anterior: number
  quantidade_original?: number // Para calcular diferenca no estorno
}

export default function EditarMovimentacaoPage({ params }: PageProps) {
  const resolvedParams = use(params)
  const id = resolvedParams.id
  const router = useRouter()
  const supabase = createBrowserClient()
  const empresaIdRef = useRef<string | null>(null)
  const codigoInputRef = useRef<HTMLInputElement>(null)

  const [loading, setLoading] = useState(true)
  const [filiais, setFiliais] = useState<any[]>([])
  const [tiposMovimentacao, setTiposMovimentacao] = useState<any[]>([])
  const [locaisDeposito, setLocaisDeposito] = useState<any[]>([])

  // Movimentacao
  const [movimentacao, setMovimentacao] = useState<any>(null)
  const [tipoOperacao, setTipoOperacao] = useState<"ENTRADA" | "SAIDA">("ENTRADA")

  // Cabecalho
  const [filialId, setFilialId] = useState("")
  const [numeroLote, setNumeroLote] = useState("")
  const [tipoMovimentacaoId, setTipoMovimentacaoId] = useState("")
  const [dataMovimentacao, setDataMovimentacao] = useState("")
  const [identificacaoLote, setIdentificacaoLote] = useState("")
  const [localDepositoId, setLocalDepositoId] = useState("")
  const [observacoes, setObservacoes] = useState("")

  // Item atual (para adicionar novos)
  const [codigoProduto, setCodigoProduto] = useState("")
  const [descricaoProduto, setDescricaoProduto] = useState("")
  const [produtoAtualId, setProdutoAtualId] = useState<string | null>(null)
  const [boxPrateleira, setBoxPrateleira] = useState("")
  const [quantidade, setQuantidade] = useState<number>(0)
  const [unidade, setUnidade] = useState("")
  const [qtdeEmbalagem, setQtdeEmbalagem] = useState<number>(0)
  const [loteFabricante, setLoteFabricante] = useState("")
  const [loteNf, setLoteNf] = useState("")
  const [dataValidade, setDataValidade] = useState("")
  const [qtdeAnterior, setQtdeAnterior] = useState<number>(0)

  // Lista de itens
  const [itens, setItens] = useState<ItemMov[]>([])
  const [itensOriginais, setItensOriginais] = useState<ItemMov[]>([])

  // Dialog
  const [dialogBuscaAberto, setDialogBuscaAberto] = useState(false)

  // Saving
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      // Obter empresa_id
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", session.user.id)
        .maybeSingle()

      let empId = companyUser?.empresa_id
      if (!empId) {
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("id", session.user.id)
          .maybeSingle()
        empId = operador?.empresa_id
      }

      if (empId) empresaIdRef.current = empId

      // Carregar filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("codigo")
      setFiliais(filiaisData || [])

      // Carregar todos tipos movimentacao (para edicao)
      const { data: tiposData } = await supabase
        .from("tipos_movimentacao")
        .select("*")
        .eq("ativo", true)
        .order("descricao")
      setTiposMovimentacao(tiposData || [])

      // Carregar locais deposito
      const { data: locaisData } = await supabase
        .from("locais_deposito")
        .select("*")
        .eq("ativo", true)
        .order("nome")
      setLocaisDeposito(locaisData || [])

      // Carregar movimentacao
      const { data: mov } = await supabase
        .from("movimentacoes_estoque")
        .select("*")
        .eq("id", id)
        .single()

      if (!mov) {
        toast.error("Movimentacao nao encontrada")
        router.push("/estoques/movimentacoes")
        return
      }

      setMovimentacao(mov)
      setFilialId(mov.filial_id || "")
      setNumeroLote(mov.numero_lote || "")
      setTipoMovimentacaoId(mov.tipo_movimentacao_id?.toString() || "")
      setDataMovimentacao(mov.data_movimentacao || "")
      setIdentificacaoLote(mov.identificacao_lote || "")
      setLocalDepositoId(mov.local_deposito_id?.toString() || "")
      setObservacoes(mov.observacoes || "")

      // Identificar tipo de operacao
      const tipo = tiposData?.find(t => t.id === mov.tipo_movimentacao_id)
      setTipoOperacao(tipo?.operacao === "ENTRADA" ? "ENTRADA" : "SAIDA")

      // Carregar itens
      const { data: itensData } = await supabase
        .from("movimentacoes_estoque_itens")
        .select("*")
        .eq("movimentacao_id", id)
        .order("id")

      const itensFormatados = (itensData || []).map(item => ({
        id: item.id,
        produto_codigo: item.produto_codigo,
        produto_descricao: item.produto_descricao,
        box_prateleira_deposito: item.box_prateleira_deposito || "",
        quantidade: item.quantidade,
        unidade: item.unidade || "UN",
        quantidade_embalagem: item.quantidade_embalagem || 0,
        lote_fabricante: item.lote_fabricante || "",
        lote_nf: item.lote_nf || "",
        data_validade: item.data_validade || "",
        quantidade_anterior: item.quantidade_anterior || 0,
        quantidade_original: item.quantidade, // Guardar quantidade original
      }))

      setItens(itensFormatados)
      setItensOriginais(JSON.parse(JSON.stringify(itensFormatados)))
      setLoading(false)
    }
    load()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Buscar produto por codigo de barras
  const buscarProdutoPorCodigo = useCallback(async () => {
    if (!codigoProduto.trim() || !empresaIdRef.current) return

    const termo = codigoProduto.trim()

    const { data: exato } = await supabase
      .from("produtos")
      .select("*")
      .eq("empresa_id", empresaIdRef.current)
      .eq("ativo", true)
      .eq("codigo_barras", termo)
      .limit(1)

    if (exato && exato.length > 0) {
      preencherProduto(exato[0])
      return
    }

    const { data: parcial } = await supabase
      .from("produtos")
      .select("*")
      .eq("empresa_id", empresaIdRef.current)
      .eq("ativo", true)
      .ilike("descricao", `%${termo}%`)
      .order("descricao")
      .limit(50)

    if (parcial && parcial.length === 1) {
      preencherProduto(parcial[0])
    } else if (parcial && parcial.length > 1) {
      setDialogBuscaAberto(true)
    } else {
      toast.error("Produto nao encontrado! Use F2 para buscar.")
    }
  }, [codigoProduto]) // eslint-disable-line react-hooks/exhaustive-deps

  const preencherProduto = (produto: any) => {
    setCodigoProduto(produto.codigo || "")
    setDescricaoProduto(produto.descricao || "")
    setProdutoAtualId(produto.id)
    setUnidade(produto.unidade_medida || "UN")
    setQtdeAnterior(Number(produto.estoque_atual || 0))
    setQuantidade(1)
  }

  // F2 - Abrir dialogo de busca
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "F2") {
      e.preventDefault()
      setDialogBuscaAberto(true)
    }
  }, [])

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  const limparCamposItem = () => {
    setCodigoProduto("")
    setDescricaoProduto("")
    setProdutoAtualId(null)
    setBoxPrateleira("")
    setQuantidade(0)
    setUnidade("")
    setQtdeEmbalagem(0)
    setLoteFabricante("")
    setLoteNf("")
    setDataValidade("")
    setQtdeAnterior(0)
    codigoInputRef.current?.focus()
  }

  const confirmarItem = () => {
    if (!codigoProduto || !descricaoProduto) {
      toast.error("Selecione um produto primeiro!")
      return
    }
    if (quantidade <= 0) {
      toast.error("Informe a quantidade!")
      return
    }

    const novoItem: ItemMov = {
      produto_codigo: codigoProduto,
      produto_descricao: descricaoProduto,
      produto_id: produtoAtualId || undefined,
      box_prateleira_deposito: boxPrateleira,
      quantidade,
      unidade: unidade || "UN",
      quantidade_embalagem: qtdeEmbalagem,
      lote_fabricante: loteFabricante,
      lote_nf: loteNf,
      data_validade: dataValidade,
      quantidade_anterior: qtdeAnterior,
    }

    setItens((prev) => [...prev, novoItem])
    limparCamposItem()
  }

  const excluirItem = (index: number) => {
    setItens((prev) => prev.filter((_, i) => i !== index))
  }

  const atualizarQuantidadeItem = (index: number, novaQtd: number) => {
    setItens(prev => {
      const novos = [...prev]
      novos[index] = { ...novos[index], quantidade: novaQtd }
      return novos
    })
  }

  const salvarAlteracoes = async () => {
    if (!filialId) { toast.error("Selecione a filial!"); return }
    if (!tipoMovimentacaoId) { toast.error("Selecione o tipo de movimentacao!"); return }
    if (itens.length === 0) { toast.error("Adicione pelo menos um item!"); return }

    setSalvando(true)
    try {
      // Atualizar cabecalho
      const { error: errMov } = await supabase
        .from("movimentacoes_estoque")
        .update({
          filial_id: filialId,
          numero_lote: numeroLote || null,
          tipo_movimentacao_id: Number(tipoMovimentacaoId),
          data_movimentacao: dataMovimentacao,
          identificacao_lote: identificacaoLote || null,
          local_deposito_id: localDepositoId ? Number(localDepositoId) : null,
          observacoes: observacoes || null,
          total_itens: itens.length,
        })
        .eq("id", id)

      if (errMov) {
        toast.error("Erro ao atualizar movimentacao: " + errMov.message)
        return
      }

      // Estornar estoque dos itens originais
      for (const itemOriginal of itensOriginais) {
        const { data: produto } = await supabase
          .from("produtos")
          .select("id")
          .eq("codigo", itemOriginal.produto_codigo)
          .eq("empresa_id", empresaIdRef.current)
          .single()

        if (!produto) continue

        const { data: estoqueFilial } = await supabase
          .from("estoque_filiais")
          .select("id, quantidade")
          .eq("filial_id", filialId)
          .eq("produto_id", produto.id)
          .maybeSingle()

        if (estoqueFilial) {
          // Estornar: se era entrada, subtrai; se era saida, adiciona
          const novaQtd = tipoOperacao === "ENTRADA"
            ? (estoqueFilial.quantidade || 0) - (itemOriginal.quantidade_original || 0)
            : (estoqueFilial.quantidade || 0) + (itemOriginal.quantidade_original || 0)

          await supabase
            .from("estoque_filiais")
            .update({ quantidade: novaQtd })
            .eq("id", estoqueFilial.id)
        }
      }

      // Excluir itens antigos
      await supabase
        .from("movimentacoes_estoque_itens")
        .delete()
        .eq("movimentacao_id", id)

      // Inserir novos itens
      const itensInsert = itens.map((item) => ({
        movimentacao_id: Number(id),
        produto_codigo: item.produto_codigo,
        produto_descricao: item.produto_descricao,
        box_prateleira_deposito: item.box_prateleira_deposito || null,
        quantidade: item.quantidade,
        unidade: item.unidade,
        quantidade_embalagem: item.quantidade_embalagem || null,
        lote_fabricante: item.lote_fabricante || null,
        lote_nf: item.lote_nf || null,
        data_validade: item.data_validade || null,
        quantidade_anterior: item.quantidade_anterior,
        quantidade_nova: tipoOperacao === "ENTRADA"
          ? item.quantidade_anterior + item.quantidade
          : item.quantidade_anterior - item.quantidade,
      }))

      await supabase
        .from("movimentacoes_estoque_itens")
        .insert(itensInsert)

      // Aplicar novo estoque para cada item
      for (const item of itens) {
        const { data: produto } = await supabase
          .from("produtos")
          .select("id")
          .eq("codigo", item.produto_codigo)
          .eq("empresa_id", empresaIdRef.current)
          .single()

        if (!produto) continue

        const { data: estoqueFilial } = await supabase
          .from("estoque_filiais")
          .select("id, quantidade")
          .eq("filial_id", filialId)
          .eq("produto_id", produto.id)
          .maybeSingle()

        if (estoqueFilial) {
          const novaQtd = tipoOperacao === "ENTRADA"
            ? (estoqueFilial.quantidade || 0) + item.quantidade
            : (estoqueFilial.quantidade || 0) - item.quantidade

          await supabase
            .from("estoque_filiais")
            .update({ quantidade: novaQtd, updated_at: new Date().toISOString() })
            .eq("id", estoqueFilial.id)
        } else if (tipoOperacao === "ENTRADA") {
          // Criar registro de estoque se nao existe (para entradas)
          await supabase
            .from("estoque_filiais")
            .insert({
              empresa_id: empresaIdRef.current,
              filial_id: filialId,
              produto_id: produto.id,
              quantidade: item.quantidade,
            })
        }

        // Recalcular estoque global
        const { data: todosEstoques } = await supabase
          .from("estoque_filiais")
          .select("quantidade")
          .eq("produto_id", produto.id)

        const novoEstoqueGlobal = (todosEstoques || []).reduce((sum, ef) => sum + Number(ef.quantidade || 0), 0)

        await supabase
          .from("produtos")
          .update({ estoque_atual: novoEstoqueGlobal })
          .eq("id", produto.id)
      }

      toast.success("Movimentacao atualizada com sucesso!")
      router.push("/estoques/movimentacoes")
    } catch (err: any) {
      toast.error("Erro: " + err.message)
    } finally {
      setSalvando(false)
    }
  }

  const tiposEntrada = tiposMovimentacao.filter(t => t.operacao === "ENTRADA")
  const tiposSaida = tiposMovimentacao.filter(t => t.operacao === "SAIDA")

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/estoques/movimentacoes")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Editar Movimentacao #{id}</h1>
              <p className="text-xs text-muted-foreground">Alterar dados da movimentacao de estoque</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${
            tipoOperacao === "ENTRADA"
              ? "bg-green-100 text-green-800"
              : "bg-red-100 text-red-800"
          }`}>
            {tipoOperacao === "ENTRADA" ? (
              <ArrowDownCircle className="h-4 w-4" />
            ) : (
              <ArrowUpCircle className="h-4 w-4" />
            )}
            {tipoOperacao === "ENTRADA" ? "Entrada" : "Saida"}
          </span>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {/* Cabecalho */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Dados da Movimentacao</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Filial *</label>
                <select value={filialId} onChange={(e) => setFilialId(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm">
                  <option value="">Selecione...</option>
                  {filiais.map((f) => (
                    <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Lote</label>
                <input type="text" value={numeroLote} onChange={(e) => setNumeroLote(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Tipo de Movimentacao *</label>
                <select value={tipoMovimentacaoId} onChange={(e) => setTipoMovimentacaoId(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm">
                  <option value="">Selecione...</option>
                  <optgroup label="Entradas">
                    {tiposEntrada.map((t) => (
                      <option key={t.id} value={t.id}>{t.descricao}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Saidas">
                    {tiposSaida.map((t) => (
                      <option key={t.id} value={t.id}>{t.descricao}</option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Data</label>
                <input type="date" value={dataMovimentacao} onChange={(e) => setDataMovimentacao(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Identificacao/Lote</label>
                <input type="text" value={identificacaoLote} onChange={(e) => setIdentificacaoLote(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Local/Deposito</label>
                <select value={localDepositoId} onChange={(e) => setLocalDepositoId(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm">
                  <option value="">Selecione...</option>
                  {locaisDeposito.map((l) => (
                    <option key={l.id} value={l.id}>{l.nome}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1">Observacoes</label>
                <input type="text" value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Adicionar novo item */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Adicionar Item</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Codigo de Barras</label>
                <div className="flex gap-1">
                  <input
                    ref={codigoInputRef}
                    type="text"
                    value={codigoProduto}
                    onChange={(e) => setCodigoProduto(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        buscarProdutoPorCodigo()
                      }
                    }}
                    className="flex-1 h-9 px-3 border rounded-md text-sm"
                    placeholder="Codigo ou descricao"
                  />
                  <Button type="button" variant="outline" size="sm" className="px-2" onClick={() => setDialogBuscaAberto(true)}>
                    F2
                  </Button>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1">Descricao</label>
                <input type="text" value={descricaoProduto} className="w-full h-9 px-3 border rounded-md text-sm bg-muted" disabled />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Box/Local</label>
                <input type="text" value={boxPrateleira} onChange={(e) => setBoxPrateleira(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Quantidade *</label>
                <input type="number" step="0.001" value={quantidade || ""} onChange={(e) => setQuantidade(Number(e.target.value))} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Unidade</label>
                <select value={unidade} onChange={(e) => setUnidade(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm">
                  <option value="">-</option>
                  <option value="UN">UN</option>
                  <option value="CX">CX</option>
                  <option value="KG">KG</option>
                  <option value="PC">PC</option>
                  <option value="FD">FD</option>
                  <option value="LT">LT</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Lote Fabricante</label>
                <input type="text" value={loteFabricante} onChange={(e) => setLoteFabricante(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Validade</label>
                <input type="date" value={dataValidade} onChange={(e) => setDataValidade(e.target.value)} className="w-full h-9 px-3 border rounded-md text-sm" />
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="button" onClick={confirmarItem} size="sm" className="bg-green-600 hover:bg-green-700">
                <Check className="w-4 h-4 mr-2" />
                Adicionar
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={limparCamposItem}>
                <X className="w-4 h-4 mr-2" />
                Limpar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Tabela de itens */}
        <Card>
          <CardHeader className="py-3">
            <CardTitle className="text-sm">Itens ({itens.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium">Codigo</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Descricao</th>
                    <th className="px-4 py-3 text-center text-xs font-medium w-28">Qtde</th>
                    <th className="px-4 py-3 text-center text-xs font-medium">Unidade</th>
                    <th className="px-4 py-3 text-left text-xs font-medium">Local</th>
                    <th className="px-4 py-3 text-center text-xs font-medium w-16">Acao</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {itens.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        Nenhum item
                      </td>
                    </tr>
                  ) : (
                    itens.map((item, index) => (
                      <tr key={index} className="hover:bg-slate-50">
                        <td className="px-4 py-2 text-sm font-medium">{item.produto_codigo}</td>
                        <td className="px-4 py-2 text-sm">{item.produto_descricao}</td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            step="0.001"
                            value={item.quantidade}
                            onChange={(e) => atualizarQuantidadeItem(index, Number(e.target.value))}
                            className="w-full h-8 px-2 border rounded text-sm text-center"
                          />
                        </td>
                        <td className="px-4 py-2 text-sm text-center">{item.unidade}</td>
                        <td className="px-4 py-2 text-sm">{item.box_prateleira_deposito || "-"}</td>
                        <td className="px-4 py-2 text-center">
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600" onClick={() => excluirItem(index)}>
                            <Trash2 className="h-4 w-4" />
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

        {/* Acoes */}
        <div className="flex gap-3 justify-end">
          <Button variant="outline" onClick={() => router.push("/estoques/movimentacoes")}>
            Cancelar
          </Button>
          <Button onClick={salvarAlteracoes} disabled={salvando} className="bg-green-600 hover:bg-green-700">
            <Save className="w-4 h-4 mr-2" />
            {salvando ? "Salvando..." : "Salvar Alteracoes"}
          </Button>
        </div>
      </div>

      {/* Dialog busca produto */}
      <BuscaProdutoDialog
        open={dialogBuscaAberto}
        onClose={() => setDialogBuscaAberto(false)}
        empresaId={empresaIdRef.current || ""}
        onSelecionarProduto={(produto) => {
          preencherProduto(produto)
          setDialogBuscaAberto(false)
        }}
      />
    </div>
  )
}
