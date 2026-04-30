"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useRouter, useParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { ArrowLeft, Search, Link2, Check, ChevronLeft, ChevronRight, Plus, CheckCircle, AlertCircle, Package, Loader2, ExternalLink } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface NFeItem {
  id: number
  numero_item: number
  codigo_produto_nfe: string
  ean: string | null
  descricao_nfe: string
  ncm: string
  cfop: string
  cst_icms: string
  origem: string
  unidade_nfe: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  vinculado: boolean
  produto_id: string | null
  produto_descricao?: string
  unidade_interna: string | null
  fator_conversao: number | null
}

interface Produto {
  id: string
  codigo: string
  descricao: string
  unidade: string
  codigo_barras: string | null
}

interface Parcela {
  id: number
  numero_parcela: number
  data_vencimento: string
  valor: number
}

export default function VincularProdutosPage() {
  const router = useRouter()
  const params = useParams()
  const notaId = Number(params.id)
  const supabase = createBrowserClient()

  const [nota, setNota] = useState<any>(null)
  const [itens, setItens] = useState<NFeItem[]>([])
  const [itemAtualIdx, setItemAtualIdx] = useState(0)
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)

  // Busca produto
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])
  const [buscando, setBuscando] = useState(false)

  // Novo Cadastro
  const [showNovoProduto, setShowNovoProduto] = useState(false)
  const [novoProduto, setNovoProduto] = useState({
    codigo: "",
    descricao: "",
    codigo_barras: "",
    unidade: "UN",
    ncm: "",
    preco_custo: 0,
    referencia: "",
  })
  const [salvandoProduto, setSalvandoProduto] = useState(false)

  // Financeiro
  const [showFinanceiro, setShowFinanceiro] = useState(false)
  const [parcelas, setParcelas] = useState<Parcela[]>([])
  const [tiposDespesa, setTiposDespesa] = useState<any[]>([])
  const [formasPagamento, setFormasPagamento] = useState<any[]>([])
  const [locaisPagamento, setLocaisPagamento] = useState<any[]>([])
  const [financeiroData, setFinanceiroData] = useState({
    tipo_despesa_id: "",
    forma_pagamento_id: "",
    local_pagamento_id: "",
  })
  const [salvandoFinanceiro, setSalvandoFinanceiro] = useState(false)

  // Filial para estoque
  const [filiaisDisponiveis, setFiliaisDisponiveis] = useState<any[]>([])
  const [filialSelecionadaEstoque, setFilialSelecionadaEstoque] = useState<string>("")

  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null)

  useEffect(() => {
    carregarDados()
  }, [notaId])

  async function carregarDados() {
    setLoading(true)

    let empId: string | null = null
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: companyUser } = await supabase.from("company_users").select("empresa_id").eq("user_id", user.id).maybeSingle()
      if (companyUser?.empresa_id) {
        empId = companyUser.empresa_id
        setEmpresaId(companyUser.empresa_id)
      } else {
        const { data: operador } = await supabase.from("operadores").select("empresa_id").eq("id", user.id).maybeSingle()
        if (operador?.empresa_id) {
          empId = operador.empresa_id
          setEmpresaId(operador.empresa_id)
        }
      }
    }

    // Nota
    const { data: notaData } = await supabase.from("nfe_entrada").select("*").eq("id", notaId).single()
    if (notaData) setNota(notaData)

    // Itens
    const { data: itensData } = await supabase
      .from("nfe_entrada_itens")
      .select("*")
      .eq("nfe_entrada_id", notaId)
      .order("numero_item")

    if (itensData) {
      const itensComNomes = await Promise.all(
        itensData.map(async (item) => {
          if (item.produto_id) {
            const { data: prod } = await supabase.from("produtos").select("descricao").eq("id", item.produto_id).single()
            return { ...item, produto_descricao: prod?.descricao || "" }
          }
          return item
        })
      )
      setItens(itensComNomes)
      const primeiroNaoVinculado = itensComNomes.findIndex((i) => !i.vinculado)
      if (primeiroNaoVinculado >= 0) setItemAtualIdx(primeiroNaoVinculado)
    }

    // Parcelas
    const { data: parcelasData } = await supabase
      .from("nfe_entrada_parcelas")
      .select("*")
      .eq("nfe_entrada_id", notaId)
      .order("numero_parcela")
    if (parcelasData) setParcelas(parcelasData)

    // Combos financeiro e filiais - FILTRAR POR EMPRESA_ID
    const [td, fp, lp, fl] = await Promise.all([
      empId ? supabase.from("tipos_despesa").select("id, nome").eq("empresa_id", empId).eq("ativo", true).order("nome") : Promise.resolve({ data: [] }),
      empId ? supabase.from("formas_pagamento").select("id, descricao").eq("empresa_id", empId).eq("ativo", true).order("descricao") : Promise.resolve({ data: [] }),
      empId ? supabase.from("locais_cobranca").select("id, nome").eq("empresa_id", empId).eq("ativo", true).order("nome") : Promise.resolve({ data: [] }),
      empId ? supabase.from("filiais").select("id, nome, codigo, cnpj").eq("empresa_id", empId).eq("ativa", true).order("codigo") : Promise.resolve({ data: [] }),
    ])
    if (td.data) setTiposDespesa(td.data.map(t => ({ id: t.id, descricao: t.nome })))
    if (fp.data) setFormasPagamento(fp.data)
    if (lp.data) setLocaisPagamento(lp.data.map(l => ({ id: l.id, descricao: l.nome })))
    if (fl.data && fl.data.length > 0) {
      setFiliaisDisponiveis(fl.data)
      // Tentar identificar filial pelo CNPJ do destinatario
      const cnpjNota = (notaData as any)?.destinatario_cnpj || ""
      const filialIdentificada = fl.data.find((f: any) => {
        const cnpjFilial = (f.cnpj || "").replace(/\D/g, "")
        const cnpjDest = cnpjNota.replace(/\D/g, "")
        return cnpjFilial && cnpjDest && cnpjFilial === cnpjDest
      })
      setFilialSelecionadaEstoque(filialIdentificada?.id || fl.data[0]?.id || "")
    }

    setLoading(false)
  }

  const itemAtual = itens[itemAtualIdx] || null
  const todosVinculados = itens.length > 0 && itens.every((i) => i.vinculado)
  const totalVinculados = itens.filter((i) => i.vinculado).length

  // Buscar produtos
  async function buscarProdutos(termo: string) {
    setBuscaProduto(termo)
    if (termo.length < 2) {
      setProdutosFiltrados([])
      return
    }
    setBuscando(true)
    const { data } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, unidade, codigo_barras")
      .or(`descricao.ilike.%${termo}%,codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`)
      .limit(15)
    if (data) setProdutosFiltrados(data)
    setBuscando(false)
  }

  // Vincular produto existente
  async function vincularProduto(produto: Produto) {
    if (!itemAtual) return

    await supabase
      .from("nfe_entrada_itens")
      .update({
        produto_id: produto.id,
        vinculado: true,
        unidade_interna: produto.unidade,
        fator_conversao: 1,
        quantidade_entrada: itemAtual.quantidade,
      })
      .eq("id", itemAtual.id)

    // Salvar vinculacao para futuro
    await supabase.from("nfe_vinculacao_produtos").upsert(
      {
        codigo_produto_nfe: itemAtual.codigo_produto_nfe,
        fornecedor_id: null,
        produto_id: produto.id,
        unidade_nfe: itemAtual.unidade_nfe,
        unidade_interna: produto.unidade,
        fator_conversao: 1,
      },
      { onConflict: "codigo_produto_nfe,fornecedor_id" }
    )

    // Atualizar lista local
    const novosItens = [...itens]
    novosItens[itemAtualIdx] = {
      ...novosItens[itemAtualIdx],
      vinculado: true,
      produto_id: produto.id,
      produto_descricao: produto.descricao,
      unidade_interna: produto.unidade,
    }
    setItens(novosItens)
    setBuscaProduto("")
    setProdutosFiltrados([])

    // Verificar se todos vinculados
    const todosAgora = novosItens.every((i) => i.vinculado)
    if (todosAgora) {
      // Atualizar status da nota
      await supabase.from("nfe_entrada").update({ status_vinculacao: "COMPLETA", status: "VINCULADA" }).eq("id", notaId)
      // Verificar totais e abrir financeiro
      const somaItens = novosItens.reduce((s, i) => s + (i.valor_total || 0), 0)
      const diffTotal = Math.abs(somaItens - (nota?.valor_total || 0))
      if (diffTotal < 0.05) {
        if (nota?.status !== "FINALIZADA") setShowFinanceiro(true)
      } else {
        setMensagem({ tipo: "sucesso", texto: `Todos os itens vinculados! Soma itens: R$ ${somaItens.toFixed(2)} | Total nota: R$ ${nota?.valor_total?.toFixed(2)}` })
        if (nota?.status !== "FINALIZADA") setShowFinanceiro(true)
      }
    } else {
      // Ir para proximo nao vinculado
      const proximo = novosItens.findIndex((i, idx) => idx > itemAtualIdx && !i.vinculado)
      if (proximo >= 0) setItemAtualIdx(proximo)
      else {
        const primeiro = novosItens.findIndex((i) => !i.vinculado)
        if (primeiro >= 0) setItemAtualIdx(primeiro)
      }
    }
  }

  // Abrir novo cadastro pre-preenchido com codigo e EAN-8 automatico
  async function abrirNovoCadastro() {
    if (!itemAtual) return
    
    // Buscar proximo codigo e EAN-8 via API
    let novoCodigo = ""
    let novoEAN8 = ""
    try {
      const res = await fetch(`/api/produtos/proximo-codigo?empresa_id=${empresaId}`)
      const dados = await res.json()
      novoCodigo = dados.codigo || "1"
      novoEAN8 = dados.codigo_barras || ""
    } catch {
      novoCodigo = "1"
      novoEAN8 = ""
    }

    setNovoProduto({
      codigo: novoCodigo,
      descricao: itemAtual.descricao_nfe || "",
      codigo_barras: novoEAN8,
      unidade: itemAtual.unidade_nfe || "UN",
      ncm: itemAtual.ncm || "",
      preco_custo: itemAtual.valor_unitario || 0,
      referencia: novoEAN8,
    })
    setShowNovoProduto(true)
  }

  // Salvar novo produto e vincular
  async function salvarNovoProduto() {
    setSalvandoProduto(true)
    try {
      const { data: prod, error } = await supabase
        .from("produtos")
        .insert({
          empresa_id: empresaId,
          codigo: novoProduto.codigo,
          descricao: novoProduto.descricao,
          codigo_barras: novoProduto.codigo_barras || null,
          unidade: novoProduto.unidade,
          ncm: novoProduto.ncm,
          preco_custo: novoProduto.preco_custo,
          preco_venda: 0,
          estoque_atual: 0,
          ativo: true,
          referencia: novoProduto.referencia || novoProduto.codigo_barras || null,
          disponivel_pdv: true,
        })
        .select("id, codigo, descricao, unidade, codigo_barras")
        .single()

      if (error) throw error

      setShowNovoProduto(false)
      // Vincular automaticamente
      await vincularProduto(prod)
    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro ao criar produto: ${error.message}` })
    }
    setSalvandoProduto(false)
  }

  // Atualizar parcela
  function atualizarParcela(idx: number, campo: string, valor: any) {
    const novas = [...parcelas]
    novas[idx] = { ...novas[idx], [campo]: valor }
    setParcelas(novas)
  }

  // Salvar financeiro
  async function salvarFinanceiro() {
    if (salvandoFinanceiro) return
    setSalvandoFinanceiro(true)
    try {
      // Verificar se ja existem contas a pagar para esta nota (evitar duplicacao)
      const { data: existentes } = await supabase
        .from("contas_pagar")
        .select("id")
        .eq("nfe_entrada_id", notaId)
        .limit(1)

      if (existentes && existentes.length > 0) {
        setMensagem({ tipo: "erro", texto: "Contas a pagar ja foram geradas para esta nota. Nao e possivel gerar novamente." })
        setSalvandoFinanceiro(false)
        setShowFinanceiro(false)
        return
      }

      // Verificar se a filial foi selecionada para movimentar estoque
      if (!filialSelecionadaEstoque) {
        setMensagem({ tipo: "erro", texto: "Selecione a filial para atualizar o estoque." })
        setSalvandoFinanceiro(false)
        return
      }

      // Movimentar estoque - dar entrada na filial selecionada
      // Verificar se ja houve movimentacao para esta nota (evitar duplicacao)
      const { data: movExistente } = await supabase
        .from("estoque_historico")
        .select("id")
        .eq("origem", "ENTRADA_NOTA")
        .eq("origem_id", notaId)
        .limit(1)

      const jaMovimentouEstoque = movExistente && movExistente.length > 0

      const itensParaMovimentar = itens
        .filter(item => item.produto_id && item.vinculado)
        .map(item => ({ produto_id: item.produto_id, quantidade: item.quantidade * (item.fator_conversao || 1) }))

      if (itensParaMovimentar.length > 0 && !jaMovimentouEstoque) {
        const res = await fetch("/api/estoque/movimentar", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itens: itensParaMovimentar,
            filial_id: filialSelecionadaEstoque,
            tipo: "ENTRADA_NOTA",
            origem_id: notaId,
            observacao: `Entrada NFe ${nota?.numero_nfe || ""} - ${nota?.fornecedor_nome || ""}`,
          }),
        })
        const resultado = await res.json()
        if (!res.ok || resultado.error) {
          throw new Error(resultado.error || "Erro ao movimentar estoque")
        }
      }

      // Atualizar parcelas no banco
      for (const p of parcelas) {
        await supabase
          .from("nfe_entrada_parcelas")
          .update({ data_vencimento: p.data_vencimento, valor: p.valor })
          .eq("id", p.id)
      }

      // Gerar contas a pagar
      for (const p of parcelas) {
        await supabase.from("contas_pagar").insert({
          empresa_id: empresaId,
          nfe_entrada_id: notaId,
          fornecedor_id: nota?.fornecedor_id || null,
          descricao: `NFe ${nota?.numero_nfe} - Parcela ${p.numero_parcela}`,
          valor: p.valor,
          data_vencimento: p.data_vencimento,
          data_emissao: nota?.data_emissao || new Date().toISOString(),
          tipo_despesa_id: financeiroData.tipo_despesa_id || null,
          forma_pagamento_id: financeiroData.forma_pagamento_id || null,
          local_pagamento_id: financeiroData.local_pagamento_id || null,
          status: "ABERTO",
        })
      }

      // Se nao tem parcelas, criar uma unica com o total
      if (parcelas.length === 0 && nota) {
        await supabase.from("contas_pagar").insert({
          empresa_id: empresaId,
          nfe_entrada_id: notaId,
          fornecedor_id: nota.fornecedor_id || null,
          descricao: `NFe ${nota.numero_nfe}`,
          valor: nota.valor_total,
          data_vencimento: nota.data_emissao || new Date().toISOString(),
          data_emissao: nota.data_emissao || new Date().toISOString(),
          tipo_despesa_id: financeiroData.tipo_despesa_id || null,
          forma_pagamento_id: financeiroData.forma_pagamento_id || null,
          local_pagamento_id: financeiroData.local_pagamento_id || null,
          status: "ABERTO",
        })
      }

      // Atualizar nota como finalizada com filial
      await supabase
        .from("nfe_entrada")
        .update({
          status: "FINALIZADA",
          filial_id: filialSelecionadaEstoque,
          tipo_despesa_id: financeiroData.tipo_despesa_id || null,
          forma_pagamento_id: financeiroData.forma_pagamento_id || null,
          local_pagamento_id: financeiroData.local_pagamento_id || null,
        })
        .eq("id", notaId)

      setShowFinanceiro(false)
      setMensagem({ tipo: "sucesso", texto: "Nota finalizada! Estoque atualizado e contas a pagar geradas com sucesso!" })

      // Redirecionar para conferencia
      setTimeout(() => {
        router.push(`/compras/notas/${notaId}/conferencia`)
      }, 2000)
    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro ao finalizar: ${error.message}` })
    }
    setSalvandoFinanceiro(false)
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="bg-card border-b px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/compras/baixa-nfe")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold">Vincular Produtos - NFe {nota?.numero_nfe}</h1>
            <p className="text-xs text-muted-foreground">{nota?.fornecedor_nome} | R$ {nota?.valor_total?.toFixed(2)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="outline" className="text-sm">
            {totalVinculados}/{itens.length} vinculados
          </Badge>
          {todosVinculados && nota?.status !== "FINALIZADA" && (
            <Button onClick={() => setShowFinanceiro(true)} disabled={showFinanceiro} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              <CheckCircle className="h-4 w-4 mr-2" /> Finalizar Nota
            </Button>
          )}
          {nota?.status === "FINALIZADA" && (
            <Badge className="bg-emerald-500 text-white">Nota Finalizada</Badge>
          )}
        </div>
      </div>

      {/* Mensagem */}
      {mensagem && (
        <div className="px-6 py-2 border-b">
          <Alert variant={mensagem.tipo === "erro" ? "destructive" : "default"} className={mensagem.tipo === "sucesso" ? "bg-emerald-50 border-emerald-200" : ""}>
            {mensagem.tipo === "sucesso" ? <CheckCircle className="h-4 w-4 text-emerald-600" /> : <AlertCircle className="h-4 w-4" />}
            <AlertDescription className={mensagem.tipo === "sucesso" ? "text-emerald-800" : ""}>{mensagem.texto}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Barra de progresso */}
      <div className="bg-card border-b px-6 py-2">
        <div className="flex gap-1">
          {itens.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => setItemAtualIdx(idx)}
              className={`flex-1 h-2 rounded-full transition-all ${
                item.vinculado ? "bg-emerald-500" : idx === itemAtualIdx ? "bg-blue-500" : "bg-muted"
              }`}
              title={`Item ${item.numero_item}: ${item.descricao_nfe}`}
            />
          ))}
        </div>
      </div>

      {/* Conteudo Principal */}
      <div className="flex-1 overflow-auto p-6">
        {itemAtual && (
          <div className="max-w-4xl mx-auto space-y-4">
            {/* Navegacao */}
            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={() => setItemAtualIdx(Math.max(0, itemAtualIdx - 1))} disabled={itemAtualIdx === 0}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Anterior
              </Button>
              <span className="text-sm text-muted-foreground font-medium">
                Item {itemAtualIdx + 1} de {itens.length}
              </span>
              <Button variant="outline" size="sm" onClick={() => setItemAtualIdx(Math.min(itens.length - 1, itemAtualIdx + 1))} disabled={itemAtualIdx === itens.length - 1}>
                Proximo <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>

            {/* Card do item da nota */}
            <Card className={itemAtual.vinculado ? "border-emerald-300 bg-emerald-50/50" : "border-blue-300"}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <Badge variant="outline" className="mb-2">Item {itemAtual.numero_item}</Badge>
                    <h2 className="text-xl font-bold">{itemAtual.descricao_nfe}</h2>
                  </div>
                  {itemAtual.vinculado && <Badge className="bg-emerald-500 text-white"><Check className="h-3 w-3 mr-1" />Vinculado</Badge>}
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Codigo NFe</span>
                    <p className="font-medium">{itemAtual.codigo_produto_nfe}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">EAN</span>
                    <p className="font-medium">{itemAtual.ean || "-"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">NCM</span>
                    <p className="font-medium">{itemAtual.ncm || "-"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">CFOP</span>
                    <p className="font-medium">{itemAtual.cfop || "-"}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Quantidade</span>
                    <p className="font-medium">{itemAtual.quantidade} {itemAtual.unidade_nfe}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Valor Unitario</span>
                    <p className="font-medium">R$ {itemAtual.valor_unitario?.toFixed(4)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Valor Total</span>
                    <p className="font-bold text-emerald-600">R$ {itemAtual.valor_total?.toFixed(2)}</p>
                  </div>
                  {itemAtual.vinculado && itemAtual.produto_descricao && (
                    <div>
                      <span className="text-muted-foreground">Vinculado a</span>
                      <p className="font-medium text-emerald-700">{itemAtual.produto_descricao}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Busca para vincular (se nao vinculado) */}
            {!itemAtual.vinculado && (
              <Card>
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold flex items-center gap-2">
                      <Search className="h-4 w-4" /> Buscar Produto no Cadastro
                    </h3>
                    <Button variant="outline" size="sm" onClick={abrirNovoCadastro}>
                      <Plus className="h-4 w-4 mr-1" /> Criar Novo Produto
                    </Button>
                  </div>

                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Digite codigo, descricao ou codigo de barras..."
                      value={buscaProduto}
                      onChange={(e) => buscarProdutos(e.target.value)}
                      className="pl-10"
                      autoFocus
                    />
                  </div>

                  {buscando && <p className="text-sm text-muted-foreground text-center">Buscando...</p>}

                  {produtosFiltrados.length > 0 && (
                    <div className="border rounded-lg overflow-hidden max-h-64 overflow-auto">
                      {produtosFiltrados.map((produto) => (
                        <div
                          key={produto.id}
                          onClick={() => vincularProduto(produto)}
                          className="p-3 border-b cursor-pointer hover:bg-accent flex items-center justify-between"
                        >
                          <div>
                            <p className="font-medium">{produto.descricao}</p>
                            <p className="text-xs text-muted-foreground">
                              Cod: {produto.codigo} | EAN: {produto.codigo_barras || "-"} | Und: {produto.unidade}
                            </p>
                          </div>
                          <Button size="sm" variant="ghost">
                            <Link2 className="h-4 w-4 mr-1" /> Vincular
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {buscaProduto.length >= 2 && produtosFiltrados.length === 0 && !buscando && (
                    <div className="text-center py-4">
                      <Package className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm text-muted-foreground">Nenhum produto encontrado.</p>
                      <Button variant="link" onClick={abrirNovoCadastro} className="mt-1">
                        <Plus className="h-4 w-4 mr-1" /> Criar novo produto com dados da nota
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Resumo de todos os itens */}
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold text-sm mb-3">Todos os Itens</h3>
                <div className="space-y-1 max-h-48 overflow-auto">
                  {itens.map((item, idx) => (
                    <div
                      key={item.id}
                      onClick={() => setItemAtualIdx(idx)}
                      className={`flex items-center justify-between p-2 rounded cursor-pointer text-sm ${
                        idx === itemAtualIdx ? "bg-blue-50 border border-blue-200" : "hover:bg-accent"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {item.vinculado ? <Check className="h-3 w-3 text-emerald-500" /> : <span className="h-3 w-3 rounded-full border border-muted-foreground inline-block" />}
                        <span className={item.vinculado ? "text-muted-foreground" : ""}>{item.descricao_nfe}</span>
                      </div>
                      <span className="text-muted-foreground text-xs">R$ {item.valor_total?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Modal Novo Produto */}
      <Dialog open={showNovoProduto} onOpenChange={setShowNovoProduto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Criar Novo Produto</DialogTitle>
            <DialogDescription>Dados pre-preenchidos a partir do XML da nota fiscal.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Codigo</Label>
                <Input value={novoProduto.codigo} onChange={(e) => setNovoProduto({ ...novoProduto, codigo: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Codigo de Barras (EAN)</Label>
                <Input value={novoProduto.codigo_barras} onChange={(e) => setNovoProduto({ ...novoProduto, codigo_barras: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descricao *</Label>
              <Input value={novoProduto.descricao} onChange={(e) => setNovoProduto({ ...novoProduto, descricao: e.target.value })} />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Unidade</Label>
                <Input value={novoProduto.unidade} onChange={(e) => setNovoProduto({ ...novoProduto, unidade: e.target.value.toUpperCase() })} />
              </div>
              <div className="space-y-2">
                <Label>NCM</Label>
                <Input value={novoProduto.ncm} onChange={(e) => setNovoProduto({ ...novoProduto, ncm: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Preco Custo</Label>
                <Input type="number" step="0.01" value={novoProduto.preco_custo} onChange={(e) => setNovoProduto({ ...novoProduto, preco_custo: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNovoProduto(false)}>Cancelar</Button>
            <Button onClick={salvarNovoProduto} disabled={salvandoProduto || !novoProduto.descricao}>
              {salvandoProduto ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
              Salvar e Vincular
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Financeiro */}
      <Dialog open={showFinanceiro} onOpenChange={setShowFinanceiro}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Financeiro - Vencimentos e Pagamento</DialogTitle>
            <DialogDescription>Confirme as parcelas e dados de pagamento para gerar o contas a pagar.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Selecionar filial para estoque */}
            <div className="space-y-2">
              <Label className="font-semibold">Filial para Entrada no Estoque *</Label>
              <Select value={filialSelecionadaEstoque} onValueChange={setFilialSelecionadaEstoque}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a filial..." />
                </SelectTrigger>
                <SelectContent>
                  {filiaisDisponiveis.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">O estoque dos produtos sera atualizado nesta filial.</p>
            </div>

            {/* Parcelas */}
            {parcelas.length > 0 ? (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="p-2 text-left">Parcela</th>
                      <th className="p-2 text-left">Vencimento</th>
                      <th className="p-2 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parcelas.map((p, idx) => (
                      <tr key={p.id} className="border-t">
                        <td className="p-2">{p.numero_parcela}</td>
                        <td className="p-2">
                          <Input
                            type="date"
                            value={p.data_vencimento?.split("T")[0] || ""}
                            onChange={(e) => atualizarParcela(idx, "data_vencimento", e.target.value)}
                            className="h-8 w-40"
                          />
                        </td>
                        <td className="p-2 text-right font-medium">R$ {p.valor?.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-muted">
                    <tr>
                      <td colSpan={2} className="p-2 font-semibold text-right">Total:</td>
                      <td className="p-2 text-right font-bold">R$ {parcelas.reduce((s, p) => s + (p.valor || 0), 0).toFixed(2)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="bg-muted p-4 rounded-lg text-center text-sm">
                <p>Nenhuma parcela encontrada no XML.</p>
                <p className="text-muted-foreground">Sera gerada uma parcela unica no valor total da nota: R$ {nota?.valor_total?.toFixed(2)}</p>
              </div>
            )}

            {/* Dados de pagamento */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Tipo de Despesa</Label>
                <Select value={financeiroData.tipo_despesa_id} onValueChange={(v) => setFinanceiroData({ ...financeiroData, tipo_despesa_id: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {tiposDespesa.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.descricao}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Forma de Pagamento</Label>
                <Select value={financeiroData.forma_pagamento_id} onValueChange={(v) => setFinanceiroData({ ...financeiroData, forma_pagamento_id: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {formasPagamento.map((f) => (
                      <SelectItem key={f.id} value={f.id}>{f.descricao}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Local de Pagamento</Label>
                <Select value={financeiroData.local_pagamento_id} onValueChange={(v) => setFinanceiroData({ ...financeiroData, local_pagamento_id: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {locaisPagamento.map((l) => (
                      <SelectItem key={l.id} value={l.id}>{l.descricao}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFinanceiro(false)}>Cancelar</Button>
            <Button onClick={salvarFinanceiro} disabled={salvandoFinanceiro} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {salvandoFinanceiro ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
              Confirmar e Gerar Contas a Pagar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
