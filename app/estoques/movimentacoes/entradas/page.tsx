"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { ArrowLeft, Check, X, FileText, Search, Trash2, Pencil } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BuscaProdutoDialog } from "@/components/estoque/busca-produto-dialog"
import { gerarNumeroLote } from "@/lib/gerar-lote"
import { getQuantidadeStep } from "@/lib/utils/quantidade"

interface ItemMov {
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
}

export default function MovimentacoesEntradasPage() {
  const router = useRouter()
  const supabase = createClient()
  const empresaIdRef = useRef<string | null>(null)
  const codigoInputRef = useRef<HTMLInputElement>(null)
  const quantidadeInputRef = useRef<HTMLInputElement>(null)
  const confirmaButtonRef = useRef<HTMLButtonElement>(null)

  const [filiais, setFiliais] = useState<any[]>([])
  const [tiposMovimentacao, setTiposMovimentacao] = useState<any[]>([])
  const [locaisDeposito, setLocaisDeposito] = useState<any[]>([])

  // Cabecalho
  const [filialId, setFilialId] = useState("")
  const [numeroLote, setNumeroLote] = useState("")
  const [tipoMovimentacaoId, setTipoMovimentacaoId] = useState("")
  const [dataMovimentacao, setDataMovimentacao] = useState(new Date().toISOString().split("T")[0])
  const [identificacaoLote, setIdentificacaoLote] = useState("")
  const [localDepositoId, setLocalDepositoId] = useState("")

  // Item atual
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
  const [editandoIndex, setEditandoIndex] = useState<number | null>(null)

  // Dialog
  const [dialogBuscaAberto, setDialogBuscaAberto] = useState(false)

  // Saving
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    async function load() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) return

      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", session.user.id)
        .maybeSingle()

      const empId = operador?.empresa_id
      if (empId) empresaIdRef.current = empId

      // Carregar filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("codigo")
      setFiliais(filiaisData || [])

      // Carregar tipos movimentacao - somente ENTRADA com operacao que SOMA
      const { data: tiposData } = await supabase
        .from("tipos_movimentacao")
        .select("*")
        .eq("tipo", "ENTRADA")
        .in("operacao", ["SOMAR", "INCLUIR"])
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
    }
    load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Buscar produto por codigo de barras (Enter no campo)
  const buscarProdutoPorCodigo = useCallback(async () => {
    if (!codigoProduto.trim() || !empresaIdRef.current) return

    const termo = codigoProduto.trim()

    // Primeiro: busca exata por codigo_barras (leitor de barras)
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

    // Segundo: busca parcial por descricao - se achar 1 so, preenche; senao abre dialog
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
      // Multiplos resultados - abre o dialog de busca com o termo ja preenchido
      setDialogBuscaAberto(true)
    } else {
      alert("Produto nao encontrado! Use F2 para buscar.")
    }
  }, [codigoProduto]) // eslint-disable-line react-hooks-deps

  const preencherProduto = (produto: any, qtdInformada?: number) => {
    setCodigoProduto(produto.codigo_barras || produto.codigo || "")
    setDescricaoProduto(produto.descricao || "")
    setProdutoAtualId(produto.id)
    setUnidade(produto.unidade_medida || "UN")
    setQtdeAnterior(Number(produto.estoque_atual || 0))
    if (qtdInformada && qtdInformada > 0) {
      setQuantidade(qtdInformada)
      // Se veio com quantidade do dialog, foca no botão confirma
      setTimeout(() => confirmaButtonRef.current?.focus(), 100)
    } else {
      setQuantidade(1)
      // Se veio sem quantidade, foca no campo quantidade
      setTimeout(() => {
        quantidadeInputRef.current?.focus()
        quantidadeInputRef.current?.select()
      }, 100)
    }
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
    setEditandoIndex(null)
    codigoInputRef.current?.focus()
  }

  const confirmarItem = () => {
    if (!codigoProduto || !descricaoProduto) {
      alert("Selecione um produto primeiro!")
      return
    }
    if (quantidade <= 0) {
      alert("Informe a quantidade!")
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

    if (editandoIndex !== null) {
      // Editar item existente
      setItens((prev) => prev.map((item, i) => i === editandoIndex ? novoItem : item))
      setEditandoIndex(null)
    } else {
      // Adicionar novo item
      setItens((prev) => [...prev, novoItem])
    }
    limparCamposItem()
  }

  const editarItem = (index: number) => {
    const item = itens[index]
    setCodigoProduto(item.produto_codigo)
    setDescricaoProduto(item.produto_descricao)
    setProdutoAtualId(item.produto_id || null)
    setBoxPrateleira(item.box_prateleira_deposito)
    setQuantidade(item.quantidade)
    setUnidade(item.unidade)
    setQtdeEmbalagem(item.quantidade_embalagem)
    setLoteFabricante(item.lote_fabricante)
    setLoteNf(item.lote_nf)
    setDataValidade(item.data_validade)
    setQtdeAnterior(item.quantidade_anterior)
    setEditandoIndex(index)
  }

  const excluirItem = (index: number) => {
    setItens((prev) => prev.filter((_, i) => i !== index))
    if (editandoIndex === index) {
      setEditandoIndex(null)
      limparCamposItem()
    }
  }

  const salvarMovimentacao = async () => {
    if (!filialId) { alert("Selecione a filial!"); return }
    if (!tipoMovimentacaoId) { alert("Selecione o tipo de movimentacao!"); return }
    if (itens.length === 0) { alert("Adicione pelo menos um item!"); return }

    setSalvando(true)
    try {
      // Gerar numero de lote automatico se nao informado
      const loteGerado = numeroLote?.trim() || gerarNumeroLote("ENT")

      // Inserir cabecalho
      const { data: mov, error: errMov } = await supabase
        .from("movimentacoes_estoque")
        .insert({
          empresa_id: empresaIdRef.current,
          filial_id: filialId,
          numero_lote: loteGerado,
          tipo_movimentacao_id: Number(tipoMovimentacaoId),
          data_movimentacao: dataMovimentacao,
          identificacao_lote: identificacaoLote || null,
          local_deposito_id: localDepositoId ? Number(localDepositoId) : null,
          status: "CONFIRMADO",
          total_itens: itens.length,
          origem: "ENTRADA_MANUAL",
        })
        .select()
        .single()

      if (errMov || !mov) {
        alert("Erro ao salvar movimentacao: " + (errMov?.message || ""))
        return
      }

      // Inserir itens
      const itensInsert = itens.map((item) => ({
        movimentacao_id: mov.id,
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
        quantidade_nova: item.quantidade_anterior + item.quantidade,
      }))

      const { error: errItens } = await supabase
        .from("movimentacoes_estoque_itens")
        .insert(itensInsert)

      if (errItens) {
        alert("Erro ao salvar itens: " + errItens.message)
        return
      }

      // Atualizar estoque e registrar historico via API server-side
      const itensHistorico = itens.map(item => {
        const prodId = item.produto_id
        const saldoAnterior = item.quantidade_anterior
        const novaQtd = saldoAnterior + item.quantidade
        return {
          produto_id: prodId,
          quantidade: item.quantidade,
          saldo_anterior: saldoAnterior,
          saldo_posterior: novaQtd,
          observacao: `Entrada manual - ${item.produto_descricao}`,
        }
      }).filter(i => i.produto_id)

      const respHist = await fetch("/api/estoque/registrar-historico", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: itensHistorico,
          filial_id: filialId,
          empresa_id: empresaIdRef.current,
          tipo: "ENTRADA",
          origem: "ENTRADA_MANUAL",
          numero_lote: loteGerado,
        }),
      })

      const resultHist = await respHist.json()
      if (!resultHist.success) {
        console.log("[v0] Resultado historico:", resultHist)
        alert("Aviso: Movimentacao salva mas houve erro no historico: " + JSON.stringify(resultHist.resultados))
      }

      alert("Movimentacao salva com sucesso!")
      router.push("/estoques/movimentacoes")
    } catch (err: any) {
      alert("Erro: " + err.message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* Header compacto */}
      <div className="flex items-center gap-3 px-4 py-2 border-b bg-card flex-shrink-0">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-lg font-semibold text-foreground">Movimentacoes do Estoque - Entradas</h1>
          <p className="text-xs text-muted-foreground">Registrar entradas de mercadorias no estoque | <span className="font-semibold text-blue-600">F2 para consulta de produtos</span></p>
        </div>
      </div>

      {/* Conteudo principal */}
      <div className="flex-1 flex flex-col overflow-hidden p-3 gap-3">
        {/* Cabecalho + Itens em um card compacto */}
        <div className="bg-card rounded-lg border p-3 flex-shrink-0">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Filial *</label>
              <select value={filialId} onChange={(e) => setFilialId(e.target.value)} required className="w-full h-8 px-2 text-sm border rounded-md">
                <option value="">Selecione...</option>
                {filiais.map((f) => (
                  <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Lote</label>
              <input type="text" value={numeroLote} onChange={(e) => setNumeroLote(e.target.value)} className="w-full h-8 px-2 text-sm border rounded-md" placeholder="Ex: LOTE-001" />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Tipo Movimentacao *</label>
              <select value={tipoMovimentacaoId} onChange={(e) => setTipoMovimentacaoId(e.target.value)} required className="w-full h-8 px-2 text-sm border rounded-md">
                <option value="">Selecione...</option>
                {tiposMovimentacao.map((t) => (
                  <option key={t.id} value={t.id}>{t.descricao}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Data</label>
              <input type="date" value={dataMovimentacao} onChange={(e) => setDataMovimentacao(e.target.value)} className="w-full h-8 px-2 text-sm border rounded-md" />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Identificacao</label>
              <input type="text" value={identificacaoLote} onChange={(e) => setIdentificacaoLote(e.target.value)} className="w-full h-8 px-2 text-sm border rounded-md" />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Local/Deposito</label>
              <select value={localDepositoId} onChange={(e) => setLocalDepositoId(e.target.value)} className="w-full h-8 px-2 text-sm border rounded-md">
                <option value="">Selecione...</option>
                {locaisDeposito.map((l) => (
                  <option key={l.id} value={l.id}>{l.nome}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Adicionar Item */}
        <div className="bg-card rounded-lg border p-3 flex-shrink-0">
          <div className="grid grid-cols-2 md:grid-cols-8 gap-2 items-end">
            <div>
              <label className="block text-xs font-medium mb-1">Cod. Barras</label>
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
                  className="flex-1 h-8 px-2 text-sm border rounded-md"
                  placeholder="Codigo..."
                />
                <Button type="button" variant="outline" size="sm" className="h-8 px-2 text-xs" onClick={() => setDialogBuscaAberto(true)} title="F2">
                  F2
                </Button>
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Descricao</label>
              <input type="text" value={descricaoProduto} className="w-full h-8 px-2 text-sm border rounded-md bg-muted" disabled />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Quantidade *</label>
              <input
                ref={quantidadeInputRef}
                type="number"
                step={getQuantidadeStep(unidade)}
                value={quantidade || ""}
                onChange={(e) => setQuantidade(Number(e.target.value))} 
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    confirmaButtonRef.current?.focus()
                  }
                }}
                className="w-full h-8 px-2 text-sm border rounded-md" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Unidade</label>
              <select value={unidade} onChange={(e) => setUnidade(e.target.value)} className="w-full h-8 px-2 text-sm border rounded-md">
                <option value="">UN</option>
                <option value="UN">UN</option>
                <option value="CX">CX</option>
                <option value="KG">KG</option>
                <option value="PC">PC</option>
                <option value="FD">FD</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Lote Fab.</label>
              <input type="text" value={loteFabricante} onChange={(e) => setLoteFabricante(e.target.value)} className="w-full h-8 px-2 text-sm border rounded-md" />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Qtde Ant.</label>
              <input type="number" step="0.001" value={qtdeAnterior} className="w-full h-8 px-2 text-sm border rounded-md bg-muted" disabled />
            </div>

            <div className="flex gap-1">
              <Button 
                ref={confirmaButtonRef}
                type="button" 
                onClick={confirmarItem} 
                size="sm" 
                className={`h-8 text-white ${editandoIndex !== null ? "bg-blue-600 hover:bg-blue-700" : "bg-green-600 hover:bg-green-700"}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    confirmarItem()
                  }
                }}
              >
                <Check className="w-3 h-3 mr-1" />
                {editandoIndex !== null ? "Atualizar" : "Confirma"}
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={limparCamposItem} className="h-8" title={editandoIndex !== null ? "Cancelar edicao" : "Limpar"}>
                <X className="w-3 h-3" />
              </Button>
            </div>
          </div>
        </div>

        {/* Grid de itens com scroll interno */}
        <div className="bg-card rounded-lg border flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            <table className="w-full">
              <thead className="bg-muted/50 border-b sticky top-0 z-10">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium">Codigo</th>
                  <th className="px-3 py-2 text-left text-xs font-medium">Produto</th>
                  <th className="px-3 py-2 text-center text-xs font-medium w-20">Qtde</th>
                  <th className="px-3 py-2 text-center text-xs font-medium w-16">Un</th>
                  <th className="px-3 py-2 text-left text-xs font-medium">Lote Fab.</th>
                  <th className="px-3 py-2 text-center text-xs font-medium w-12">Acao</th>
                </tr>
              </thead>
              <tbody>
                {itens.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-sm text-muted-foreground">
                      Nenhum item adicionado
                    </td>
                  </tr>
                ) : (
                  itens.map((item, index) => (
                    <tr key={index} className={`border-b hover:bg-muted/30 ${editandoIndex === index ? "bg-blue-50 border-l-4 border-l-blue-600" : ""}`}>
                      <td className="px-3 py-1 text-xs">{item.produto_codigo}</td>
                      <td className="px-3 py-1 text-xs">{item.produto_descricao}</td>
                      <td className="px-3 py-1 text-xs text-center">{item.quantidade}</td>
                      <td className="px-3 py-1 text-xs text-center">{item.unidade}</td>
                      <td className="px-3 py-1 text-xs">{item.lote_fabricante}</td>
                      <td className="px-3 py-1 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-blue-600 hover:text-blue-800" onClick={() => editarItem(index)} title="Editar">
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6 text-red-600 hover:text-red-800" onClick={() => excluirItem(index)} title="Excluir">
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {/* Rodape fixo dentro do card */}
          <div className="flex items-center justify-between px-3 py-2 border-t bg-muted/30 flex-shrink-0">
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              className="gap-1 h-8"
              disabled={itens.length === 0}
              onClick={() => {
                // Montar query string com produtos e quantidades
                const produtosParam = itens.map(item => `${item.produto_id}:${item.quantidade}`).join(',')
                router.push(`/estoque/etiquetas?produtos=${encodeURIComponent(produtosParam)}`)
              }}
            >
              <FileText className="w-3 h-3" />
              Gerar Etiquetas
            </Button>

            <div className="flex items-center gap-4">
              <span className="text-sm font-medium">Total: {itens.length} itens</span>
              <div className="flex gap-2">
                <Button onClick={salvarMovimentacao} disabled={salvando} size="sm" className="h-8 bg-blue-600 hover:bg-blue-700">
                  {salvando ? "Salvando..." : "Salvar Movimentacao"}
                </Button>
                <Button variant="outline" size="sm" onClick={() => router.back()} className="h-8">
                  Cancelar
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dialog de busca F2 */}
      {empresaIdRef.current && (
        <BuscaProdutoDialog
          open={dialogBuscaAberto}
          onClose={() => setDialogBuscaAberto(false)}
          empresaId={empresaIdRef.current}
          mostrarQuantidade={true}
          onSelecionarProduto={(produto, qtd) => {
            preencherProduto(produto, qtd)
          }}
        />
      )}
    </div>
  )
}
