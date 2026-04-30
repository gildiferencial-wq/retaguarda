"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Barcode, Check, ClipboardCheck, Package, Plus, ScanLine, Trash2, FileDown, AlertTriangle, QrCode } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface TipoMovimentacao {
  id: string
  descricao: string
}

interface ItemConferido {
  id?: string
  produto_id: string
  codigo: string
  codigo_barras: string
  descricao: string
  quantidade_sistema: number
  quantidade_contada: number
  diferenca: number
  custo_unitario: number
}

export default function ConferenciaEstoquePage() {
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string>("")
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [tiposMovimentacao, setTiposMovimentacao] = useState<TipoMovimentacao[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [tipoMovSelecionado, setTipoMovSelecionado] = useState<string>("")
  const [conferencia, setConferencia] = useState<any>(null)
  const [itens, setItens] = useState<ItemConferido[]>([])
  const [codigoBarras, setCodigoBarras] = useState("")
  const [quantidadeInput, setQuantidadeInput] = useState("1")
  const [produtoEncontrado, setProdutoEncontrado] = useState<any>(null)
  const [etapa, setEtapa] = useState<"config" | "leitura" | "resultado">("config")
  const [salvando, setSalvando] = useState(false)
  const [gerandoRequisicao, setGerandoRequisicao] = useState(false)
  const inputBarrasRef = useRef<HTMLInputElement>(null)
  const inputQtdRef = useRef<HTMLInputElement>(null)

  const supabase = createClient()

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

    // Carregar filiais e tipos em paralelo
    const [filiaisRes, tiposRes] = await Promise.all([
      supabase.from("filiais").select("id, nome, codigo").eq("empresa_id", companyUser.empresa_id).eq("ativa", true).order("codigo"),
      supabase.from("tipos_movimentacao").select("id, descricao").eq("ativo", true).order("descricao")
    ])

    if (filiaisRes.data) setFiliais(filiaisRes.data)
    if (tiposRes.data) setTiposMovimentacao(tiposRes.data)
    setLoading(false)
  }

  async function iniciarConferencia() {
    if (!filialSelecionada || !tipoMovSelecionado) {
      toast.error("Selecione a filial e o tipo de movimentacao")
      return
    }

    setSalvando(true)
    const filial = filiais.find(f => f.id === filialSelecionada)
    
    const { data, error } = await supabase
      .from("conferencias_estoque")
      .insert({
        empresa_id: empresaId,
        filial_id: filialSelecionada,
        tipo_movimentacao_id: parseInt(tipoMovSelecionado),
        nome_conferencia: `Conferencia ${filial?.nome} - ${new Date().toLocaleDateString("pt-BR")}`,
        status: "EM_ANDAMENTO"
      })
      .select()
      .single()

    if (error) {
      toast.error("Erro ao criar conferencia: " + error.message)
      setSalvando(false)
      return
    }

    setConferencia(data)
    setEtapa("leitura")
    setSalvando(false)
    
    // Foco no campo de codigo de barras
    setTimeout(() => inputBarrasRef.current?.focus(), 200)
  }

  const buscarProduto = useCallback(async () => {
    if (!codigoBarras.trim()) return

    const codigo = codigoBarras.trim()

    // Buscar por codigo_barras ou codigo
    let query = supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, preco_custo, estoque_atual")
      .eq("empresa_id", empresaId)

    // Tenta como codigo_barras primeiro, depois como codigo
    const { data: porBarras } = await query.eq("codigo_barras", codigo).maybeSingle()
    
    let produto = porBarras
    if (!produto) {
      const { data: porCodigo } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_custo, estoque_atual")
        .eq("empresa_id", empresaId)
        .eq("codigo", codigo)
        .maybeSingle()
      produto = porCodigo
    }

    if (!produto) {
      toast.error(`Produto nao encontrado: ${codigo}`)
      setCodigoBarras("")
      inputBarrasRef.current?.focus()
      return
    }

    // Buscar estoque da filial
    const { data: estoqueFilial } = await supabase
      .from("estoque_filiais")
      .select("quantidade")
      .eq("filial_id", filialSelecionada)
      .eq("produto_id", produto.id)
      .maybeSingle()

    const qtdSistema = Number(estoqueFilial?.quantidade) || 0

    setProdutoEncontrado({
      ...produto,
      quantidade_sistema: qtdSistema
    })
    setQuantidadeInput("1")
    
    // Foco no campo quantidade
    setTimeout(() => {
      inputQtdRef.current?.focus()
      inputQtdRef.current?.select()
    }, 100)
  }, [codigoBarras, empresaId, filialSelecionada])

  async function confirmarItem() {
    if (!produtoEncontrado) return

    const qtd = Number(quantidadeInput) || 0
    if (qtd <= 0) {
      toast.error("Quantidade deve ser maior que zero")
      return
    }

    // Verificar se ja existe na lista
    const existente = itens.findIndex(i => i.produto_id === produtoEncontrado.id)
    
    if (existente >= 0) {
      // Atualizar quantidade
      const novosItens = [...itens]
      novosItens[existente].quantidade_contada += qtd
      novosItens[existente].diferenca = novosItens[existente].quantidade_contada - novosItens[existente].quantidade_sistema
      setItens(novosItens)

      // Atualizar no banco
      if (novosItens[existente].id) {
        await supabase
          .from("conferencias_estoque_itens")
          .update({ 
            quantidade_contada: novosItens[existente].quantidade_contada,
            diferenca: novosItens[existente].diferenca
          })
          .eq("id", novosItens[existente].id)
      }
      
      toast.success(`${produtoEncontrado.descricao} - Qtd atualizada: ${novosItens[existente].quantidade_contada}`)
    } else {
      // Novo item
      const diferenca = qtd - produtoEncontrado.quantidade_sistema
      
      const { data: itemSalvo, error } = await supabase
        .from("conferencias_estoque_itens")
        .insert({
          conferencia_id: conferencia.id,
          produto_id: produtoEncontrado.id,
          quantidade_sistema: produtoEncontrado.quantidade_sistema,
          quantidade_contada: qtd,
          diferenca: diferenca,
          custo_unitario: Number(produtoEncontrado.preco_custo) || 0
        })
        .select()
        .single()

      if (error) {
        toast.error("Erro ao salvar item: " + error.message)
        return
      }

      const novoItem: ItemConferido = {
        id: itemSalvo.id,
        produto_id: produtoEncontrado.id,
        codigo: produtoEncontrado.codigo,
        codigo_barras: produtoEncontrado.codigo_barras || "",
        descricao: produtoEncontrado.descricao,
        quantidade_sistema: produtoEncontrado.quantidade_sistema,
        quantidade_contada: qtd,
        diferenca: diferenca,
        custo_unitario: Number(produtoEncontrado.preco_custo) || 0
      }

      setItens(prev => [novoItem, ...prev])
      toast.success(`${produtoEncontrado.descricao} - Qtd: ${qtd}`)
    }

    // Limpar e voltar ao codigo de barras
    setProdutoEncontrado(null)
    setCodigoBarras("")
    setQuantidadeInput("1")
    setTimeout(() => inputBarrasRef.current?.focus(), 100)
  }

  async function removerItem(index: number) {
    const item = itens[index]
    if (item.id) {
      await supabase.from("conferencias_estoque_itens").delete().eq("id", item.id)
    }
    setItens(prev => prev.filter((_, i) => i !== index))
    toast.info("Item removido")
  }

  async function finalizarConferencia() {
    setEtapa("resultado")
    
    // Atualizar status
    await supabase
      .from("conferencias_estoque")
      .update({ status: "FINALIZADA", finalizada_em: new Date().toISOString() })
      .eq("id", conferencia.id)
  }

  async function gerarRequisicaoDebito() {
    setGerandoRequisicao(true)
    
    const divergencias = itens.filter(i => i.diferenca !== 0)
    if (divergencias.length === 0) {
      toast.info("Nao ha divergencias para gerar requisicao")
      setGerandoRequisicao(false)
      return
    }

    const filial = filiais.find(f => f.id === filialSelecionada)
    const valorTotal = divergencias.reduce((acc, i) => acc + (i.diferenca * i.custo_unitario), 0)

    // Gerar numero sequencial
    const { data: ultimaReq } = await supabase
      .from("requisicoes_debito")
      .select("numero")
      .eq("filial_id", filialSelecionada)
      .order("numero", { ascending: false })
      .limit(1)
      .maybeSingle()

    const novoNumero = (ultimaReq?.numero || 0) + 1

    const { data: requisicao, error } = await supabase
      .from("requisicoes_debito")
      .insert({
        empresa_id: empresaId,
        filial_id: filialSelecionada,
        conferencia_id: conferencia.id,
        numero: novoNumero,
        valor_total: Math.abs(valorTotal),
        total_itens_divergentes: divergencias.length,
        status: "PENDENTE",
        observacao: `Conferencia: ${conferencia.nome}`
      })
      .select()
      .single()

    if (error) {
      toast.error("Erro ao gerar requisicao: " + error.message)
      setGerandoRequisicao(false)
      return
    }

    // Inserir itens da requisicao
    const itensReq = divergencias.map(d => ({
      requisicao_id: requisicao.id,
      produto_id: d.produto_id,
      quantidade_sistema: d.quantidade_sistema,
      quantidade_contada: d.quantidade_contada,
      diferenca: d.diferenca,
      custo_unitario: d.custo_unitario,
      valor_debito: Math.abs(d.diferenca * d.custo_unitario)
    }))

    await supabase.from("requisicoes_debito_itens").insert(itensReq)

    // Atualizar conferencia com referencia
    await supabase
      .from("conferencias_estoque")
      .update({ requisicao_debito_id: requisicao.id })
      .eq("id", conferencia.id)

    toast.success(`Requisicao de Debito #${novoNumero} gerada com sucesso!`)
    setGerandoRequisicao(false)
  }

  const divergencias = itens.filter(i => i.diferenca !== 0)
  const totalDebito = divergencias.reduce((acc, i) => acc + Math.abs(i.diferenca * i.custo_unitario), 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Link href="/inventario">
            <Button variant="outline" size="icon" className="shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5" />
              Conferencia de Estoque
            </h1>
            {conferencia && (
              <p className="text-xs text-muted-foreground truncate">{conferencia.nome_conferencia}</p>
            )}
          </div>
          {etapa === "leitura" && (
            <Badge variant="secondary" className="shrink-0">
              {itens.length} {itens.length === 1 ? "item" : "itens"}
            </Badge>
          )}
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* ETAPA 1: Configuracao */}
        {etapa === "config" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Configurar Conferencia</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Filial *</label>
                <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a filial" />
                  </SelectTrigger>
                  <SelectContent>
                    {filiais.map(f => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.codigo} - {f.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Tipo de Movimentacao *</label>
                <Select value={tipoMovSelecionado} onValueChange={setTipoMovSelecionado}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    {tiposMovimentacao.map(t => (
                      <SelectItem key={String(t.id)} value={String(t.id)}>
                        {t.descricao}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button 
                className="w-full" 
                onClick={iniciarConferencia}
                disabled={!filialSelecionada || !tipoMovSelecionado || salvando}
              >
                {salvando ? "Criando..." : "Iniciar Conferencia"}
              </Button>

              <div className="pt-2 border-t">
                <Button 
                  variant="outline"
                  className="w-full"
                  onClick={() => window.open("/inventario/conferencia/qrcode", "_blank")}
                >
                  <QrCode className="h-4 w-4 mr-2" />
                  Acessar pelo Celular (QR Code)
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ETAPA 2: Leitura de produtos */}
        {etapa === "leitura" && (
          <>
            {/* Campo codigo de barras */}
            <Card className="border-primary/30">
              <CardContent className="pt-4 space-y-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium flex items-center gap-2">
                    <ScanLine className="h-4 w-4" />
                    Codigo de Barras / Codigo do Produto
                  </label>
                  <div className="flex gap-2">
                    <Input
                      ref={inputBarrasRef}
                      value={codigoBarras}
                      onChange={e => setCodigoBarras(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          buscarProduto()
                        }
                      }}
                      placeholder="Escanear ou digitar..."
                      className="text-lg font-mono"
                      autoFocus
                    />
                    <Button onClick={buscarProduto} size="icon" className="shrink-0">
                      <Barcode className="h-5 w-5" />
                    </Button>
                  </div>
                </div>

                {/* Produto encontrado */}
                {produtoEncontrado && (
                  <div className="p-3 bg-blue-50 rounded-lg border border-blue-200 space-y-3">
                    <div>
                      <p className="font-bold text-sm">{produtoEncontrado.codigo} - {produtoEncontrado.descricao}</p>
                      <p className="text-xs text-muted-foreground">
                        Estoque sistema: <span className="font-semibold">{produtoEncontrado.quantidade_sistema}</span>
                      </p>
                    </div>
                    <div className="flex gap-2 items-end">
                      <div className="flex-1">
                        <label className="text-xs font-medium">Quantidade Contada</label>
                        <Input
                          ref={inputQtdRef}
                          type="number"
                          value={quantidadeInput}
                          onChange={e => setQuantidadeInput(e.target.value)}
                          onKeyDown={e => {
                            if (e.key === "Enter") {
                              e.preventDefault()
                              confirmarItem()
                            }
                          }}
                          className="text-lg font-bold text-center"
                          min="0"
                          step="1"
                        />
                      </div>
                      <Button onClick={confirmarItem} className="gap-2">
                        <Check className="h-4 w-4" />
                        Confirmar
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Lista de itens conferidos */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Itens Conferidos ({itens.length})</h3>
                {divergencias.length > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {divergencias.length} divergencia(s)
                  </Badge>
                )}
              </div>

              {itens.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    <Package className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Nenhum item conferido ainda</p>
                    <p className="text-xs">Escaneie o codigo de barras para comecar</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-1 max-h-[40vh] overflow-y-auto">
                  {itens.map((item, idx) => (
                    <div 
                      key={item.produto_id + idx} 
                      className={`flex items-center gap-2 p-2 rounded-lg border text-sm ${
                        item.diferenca !== 0 ? "bg-red-50 border-red-200" : "bg-green-50 border-green-200"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate text-xs">{item.codigo} - {item.descricao}</p>
                        <div className="flex gap-3 text-xs text-muted-foreground">
                          <span>Sist: {item.quantidade_sistema}</span>
                          <span className="font-bold text-foreground">Cont: {item.quantidade_contada}</span>
                          {item.diferenca !== 0 && (
                            <span className={item.diferenca > 0 ? "text-blue-600 font-bold" : "text-red-600 font-bold"}>
                              {item.diferenca > 0 ? "+" : ""}{item.diferenca}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="shrink-0 h-8 w-8" 
                        onClick={() => removerItem(idx)}
                      >
                        <Trash2 className="h-3 w-3 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Botao Finalizar */}
            {itens.length > 0 && (
              <Button 
                className="w-full" 
                variant="default"
                onClick={finalizarConferencia}
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                Finalizar Conferencia ({itens.length} itens)
              </Button>
            )}
          </>
        )}

        {/* ETAPA 3: Resultado */}
        {etapa === "resultado" && (
          <>
            <Card className="border-green-200 bg-green-50">
              <CardContent className="pt-4 text-center">
                <Check className="h-10 w-10 mx-auto text-green-600 mb-2" />
                <h3 className="font-bold text-lg">Conferencia Finalizada!</h3>
                <p className="text-sm text-muted-foreground">
                  {itens.length} itens conferidos | {divergencias.length} divergencia(s)
                </p>
              </CardContent>
            </Card>

            {/* Resumo de divergencias */}
            {divergencias.length > 0 && (
              <Card className="border-amber-200">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    Divergencias Encontradas
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="max-h-[30vh] overflow-y-auto space-y-1">
                    {divergencias.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center p-2 bg-amber-50 rounded border border-amber-100 text-sm">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate text-xs">{item.codigo} - {item.descricao}</p>
                          <p className="text-xs text-muted-foreground">
                            Sist: {item.quantidade_sistema} | Cont: {item.quantidade_contada}
                          </p>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <p className={`font-bold text-sm ${item.diferenca > 0 ? "text-blue-600" : "text-red-600"}`}>
                            {item.diferenca > 0 ? "+" : ""}{item.diferenca}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            R$ {Math.abs(item.diferenca * item.custo_unitario).toFixed(2)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg border border-red-200 font-bold">
                    <span>Total Debito:</span>
                    <span className="text-red-600">R$ {totalDebito.toFixed(2)}</span>
                  </div>

                  <Button 
                    className="w-full" 
                    variant="destructive"
                    onClick={gerarRequisicaoDebito}
                    disabled={gerandoRequisicao}
                  >
                    <FileDown className="h-4 w-4 mr-2" />
                    {gerandoRequisicao ? "Gerando..." : "Gerar Requisicao de Debito"}
                  </Button>
                </CardContent>
              </Card>
            )}

            {divergencias.length === 0 && (
              <Card className="border-green-200 bg-green-50">
                <CardContent className="py-6 text-center">
                  <Check className="h-8 w-8 mx-auto text-green-600 mb-2" />
                  <p className="font-medium text-green-800">Estoque conferido sem divergencias!</p>
                </CardContent>
              </Card>
            )}

            <div className="flex gap-2">
              <Link href="/inventario" className="flex-1">
                <Button variant="outline" className="w-full">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Voltar
                </Button>
              </Link>
              <Link href="/inventario/requisicoes" className="flex-1">
                <Button variant="outline" className="w-full">
                  Requisicoes
                </Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
