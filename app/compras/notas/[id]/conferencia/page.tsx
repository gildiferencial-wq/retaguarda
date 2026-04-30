"use client"

import React, { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { ArrowLeft, CheckCircle, Loader2, Package, DollarSign, Tag, AlertTriangle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface ItemConferencia {
  id: number
  numero_item: number
  descricao_nfe: string
  codigo_produto_nfe: string
  unidade_nfe: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  produto_id: string
  produto_codigo: string
  produto_descricao: string
  produto_unidade: string
  produto_preco_custo: number
  produto_preco_venda: number
  produto_estoque_atual: number
  // Campos editaveis
  qtd_embalagem: number
  unidade_saida: string
  custo_unitario_saida: number
  preco_venda_novo: number
  oferta_id: string | null
  preco_oferta: number | null
}

interface Oferta {
  id: string
  descricao: string
  data_inicio: string
  data_fim: string
}

export default function ConferenciaNotaPage() {
  const router = useRouter()
  const params = useParams()
  const notaId = Number(params.id)
  const supabase = createBrowserClient()

  const [nota, setNota] = useState<any>(null)
  const [itens, setItens] = useState<ItemConferencia[]>([])
  const [ofertas, setOfertas] = useState<Oferta[]>([])
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)

  const [showConfirmacao, setShowConfirmacao] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null)

  useEffect(() => {
    carregarDados()
  }, [notaId])

  async function carregarDados() {
    setLoading(true)

    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      setUserId(user.id)
      const { data: companyUser } = await supabase.from("company_users").select("empresa_id").eq("user_id", user.id).maybeSingle()
      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
      } else {
        const { data: operador } = await supabase.from("operadores").select("empresa_id").eq("id", user.id).maybeSingle()
        if (operador?.empresa_id) setEmpresaId(operador.empresa_id)
      }
    }

    // Nota
    const { data: notaData } = await supabase.from("nfe_entrada").select("*").eq("id", notaId).single()
    if (notaData) setNota(notaData)

    // Itens com dados dos produtos
    const { data: itensData } = await supabase
      .from("nfe_entrada_itens")
      .select("*")
      .eq("nfe_entrada_id", notaId)
      .eq("vinculado", true)
      .order("numero_item")

    if (itensData) {
      const itensCompletos: ItemConferencia[] = await Promise.all(
        itensData.map(async (item) => {
          const { data: produto } = await supabase
            .from("produtos")
            .select("id, codigo, descricao, unidade, preco_custo, preco_venda, estoque_atual")
            .eq("id", item.produto_id)
            .single()

          const custoSaida = item.qtd_embalagem && item.qtd_embalagem > 1
            ? item.valor_unitario / item.qtd_embalagem
            : item.valor_unitario

          return {
            id: item.id,
            numero_item: item.numero_item,
            descricao_nfe: item.descricao_nfe,
            codigo_produto_nfe: item.codigo_produto_nfe,
            unidade_nfe: item.unidade_nfe,
            quantidade: item.quantidade,
            valor_unitario: item.valor_unitario,
            valor_total: item.valor_total,
            produto_id: produto?.id || item.produto_id,
            produto_codigo: produto?.codigo || "",
            produto_descricao: produto?.descricao || "",
            produto_unidade: produto?.unidade || "UN",
            produto_preco_custo: produto?.preco_custo || 0,
            produto_preco_venda: produto?.preco_venda || 0,
            produto_estoque_atual: produto?.estoque_atual || 0,
            qtd_embalagem: item.qtd_embalagem || 1,
            unidade_saida: produto?.unidade || item.unidade_nfe || "UN",
            custo_unitario_saida: item.custo_unitario_saida || custoSaida,
            preco_venda_novo: item.preco_venda_novo || produto?.preco_venda || 0,
            oferta_id: item.oferta_id ? String(item.oferta_id) : null,
            preco_oferta: item.preco_oferta || null,
          }
        })
      )
      setItens(itensCompletos)
    }

    // Ofertas ativas
    const { data: ofertasData } = await supabase
      .from("ofertas")
      .select("id, descricao, data_inicio, data_fim")
      .gte("data_fim", new Date().toISOString().split("T")[0])
      .order("data_inicio", { ascending: false })
      .limit(50)
    if (ofertasData) setOfertas(ofertasData)

    setLoading(false)
  }

  function atualizarItem(idx: number, campo: string, valor: any) {
    const novos = [...itens]
    const item = { ...novos[idx], [campo]: valor }

    // Recalcular custo unitario saida quando muda qtd_embalagem
    if (campo === "qtd_embalagem") {
      const qtdEmb = parseFloat(valor) || 1
      item.custo_unitario_saida = item.valor_unitario / qtdEmb
    }

    novos[idx] = item
    setItens(novos)
  }

  async function confirmarConferencia() {
    setSalvando(true)
    setMensagem(null)

    try {
      // IMPORTANTE: Esta tela é apenas para ALTERAR PREÇOS
      // O estoque JÁ foi movimentado no "Aceitar Nota" - NÃO movimentar novamente aqui

      for (const item of itens) {
        // 1. Atualizar campos de conferencia no item da nota
        await supabase
          .from("nfe_entrada_itens")
          .update({
            qtd_embalagem: item.qtd_embalagem,
            custo_unitario_saida: item.custo_unitario_saida,
            preco_venda_novo: item.preco_venda_novo,
            oferta_id: item.oferta_id ? parseInt(item.oferta_id) : null,
            preco_oferta: item.preco_oferta,
          })
          .eq("id", item.id)

        // 2. Atualizar preco_custo e preco_venda do produto
        const updates: any = {
          preco_custo: item.custo_unitario_saida,
        }
        if (item.preco_venda_novo > 0 && item.preco_venda_novo !== item.produto_preco_venda) {
          updates.preco_venda = item.preco_venda_novo
        }
        await supabase.from("produtos").update(updates).eq("id", item.produto_id)

        // 3. Registrar em produtos_alterados (para etiquetas)
        const alteracoes: any[] = []

        if (item.custo_unitario_saida !== item.produto_preco_custo) {
          alteracoes.push({
            produto_id: item.produto_id,
            empresa_id: empresaId,
            tipo_alteracao: "ENTRADA_NOTA",
            nfe_entrada_id: notaId,
            preco_anterior: item.produto_preco_venda,
            preco_novo: item.preco_venda_novo || item.produto_preco_venda,
            custo_anterior: item.produto_preco_custo,
            custo_novo: item.custo_unitario_saida,
          })
        }

        if (item.preco_venda_novo > 0 && item.preco_venda_novo !== item.produto_preco_venda) {
          alteracoes.push({
            produto_id: item.produto_id,
            empresa_id: empresaId,
            tipo_alteracao: "PRECO_ALTERADO",
            nfe_entrada_id: notaId,
            preco_anterior: item.produto_preco_venda,
            preco_novo: item.preco_venda_novo,
            custo_anterior: item.produto_preco_custo,
            custo_novo: item.custo_unitario_saida,
          })
        }

        if (alteracoes.length > 0) {
          await supabase.from("produtos_alterados").insert(alteracoes)
        }

        // 5. Se tem oferta, inserir em ofertas_itens
        if (item.oferta_id && item.preco_oferta) {
          await supabase.from("ofertas_itens").upsert(
            {
              oferta_id: parseInt(item.oferta_id),
              produto_id: item.produto_id,
              preco_oferta: item.preco_oferta,
              preco_original: item.preco_venda_novo || item.produto_preco_venda,
            },
            { onConflict: "oferta_id,produto_id" }
          )
        }
      }

      // NÃO movimenta estoque aqui - o estoque já foi movimentado no "Aceitar Nota"
      // Esta tela é apenas para ALTERAR PREÇOS DE VENDA

      // 6. Marcar nota como conferida
      await supabase
        .from("nfe_entrada")
        .update({
          conferida: true,
          data_conferencia: new Date().toISOString(),
          usuario_conferencia_id: userId,
        })
        .eq("id", notaId)

      setShowConfirmacao(false)
      setNota(prev => prev ? { ...prev, conferida: true } : null)
      setMensagem({ tipo: "sucesso", texto: "Nota conferida com sucesso! Precos atualizados. Abrindo tela de financeiro..." })
      console.log("[v0] Conferencia concluida, redirecionando para financeiro...")

      // Redirecionar para Baixa NFe com parâmetro para abrir modal financeiro automaticamente
      setTimeout(() => {
        console.log("[v0] Executando redirecionamento para:", `/compras/baixa-nfe?abrirFinanceiro=${notaId}`)
        // Volta para a página anterior (baixa-nfe com os filtros preservados)
      router.back()
      }, 1500)
    } catch (error: any) {
      console.error("[v0] Erro na conferencia:", error)
      setMensagem({ tipo: "erro", texto: `Erro na conferencia: ${error.message}` })
    }
    setSalvando(false)
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const itensComPrecoAlterado = itens.filter((i) => i.preco_venda_novo > 0 && i.preco_venda_novo !== i.produto_preco_venda)
  const itensComOferta = itens.filter((i) => i.oferta_id)

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="bg-card border-b px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold">Conferencia - NFe {nota?.numero_nfe}</h1>
            <p className="text-xs text-muted-foreground">{nota?.fornecedor_nome} | R$ {nota?.valor_total?.toFixed(2)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {nota?.conferida && <Badge className="bg-emerald-500 text-white"><CheckCircle className="h-3 w-3 mr-1" />Ja Conferida</Badge>}
          <Button
            onClick={() => setShowConfirmacao(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            disabled={nota?.conferida}
          >
            <CheckCircle className="h-4 w-4 mr-2" />
            {nota?.conferida ? "Conferida" : "Conferir e Atualizar"}
          </Button>
        </div>
      </div>

      {/* Mensagem */}
      {mensagem && (
        <div className="px-6 py-2 border-b">
          <Alert variant={mensagem.tipo === "erro" ? "destructive" : "default"} className={mensagem.tipo === "sucesso" ? "bg-emerald-50 border-emerald-200" : ""}>
            {mensagem.tipo === "sucesso" ? <CheckCircle className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4" />}
            <AlertDescription className={mensagem.tipo === "sucesso" ? "text-emerald-800" : ""}>{mensagem.texto}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Tabela de conferencia */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted sticky top-0 z-10">
            <tr>
              <th className="p-2 text-left w-8">#</th>
              <th className="p-2 text-left min-w-[200px]">Produto</th>
              <th className="p-2 text-center w-20">Qtd NFe</th>
              <th className="p-2 text-center w-16">Und NFe</th>
              <th className="p-2 text-center w-24">Qtd Embalag.</th>
              <th className="p-2 text-center w-16">Und Saida</th>
              <th className="p-2 text-right w-28">Custo Forn.</th>
              <th className="p-2 text-right w-28">Custo Unit.</th>
              <th className="p-2 text-right w-28">Venda Atual</th>
              <th className="p-2 text-right w-28">Venda Novo</th>
              <th className="p-2 text-center w-20">Margem %</th>
              <th className="p-2 text-center w-40">Oferta</th>
              <th className="p-2 text-right w-28">Preco Oferta</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((item, idx) => {
              const precoAlterado = item.preco_venda_novo > 0 && item.preco_venda_novo !== item.produto_preco_venda
              return (
                <tr key={item.id} className={`border-b hover:bg-accent/30 ${precoAlterado ? "bg-amber-50" : ""}`}>
                  <td className="p-2 text-muted-foreground">{item.numero_item}</td>
                  <td className="p-2">
                    <p className="font-medium text-xs">{item.produto_codigo} - {item.produto_descricao}</p>
                    <p className="text-xs text-muted-foreground">{item.descricao_nfe}</p>
                  </td>
                  <td className="p-2 text-center">{item.quantidade}</td>
                  <td className="p-2 text-center">{item.unidade_nfe}</td>
                  <td className="p-2 text-center">
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={item.qtd_embalagem}
                      onChange={(e) => atualizarItem(idx, "qtd_embalagem", parseFloat(e.target.value) || 1)}
                      className="h-7 w-16 text-center mx-auto"
                      disabled={nota?.conferida}
                    />
                  </td>
                  <td className="p-2 text-center">
                    <Input
                      value={item.unidade_saida}
                      onChange={(e) => atualizarItem(idx, "unidade_saida", e.target.value.toUpperCase())}
                      className="h-7 w-14 text-center mx-auto"
                      disabled={nota?.conferida}
                    />
                  </td>
                  <td className="p-2 text-right font-mono">R$ {item.valor_unitario.toFixed(4)}</td>
                  <td className="p-2 text-right font-mono font-semibold">R$ {item.custo_unitario_saida.toFixed(4)}</td>
                  <td className="p-2 text-right font-mono">{item.produto_preco_venda > 0 ? `R$ ${item.produto_preco_venda.toFixed(2)}` : "-"}</td>
                  <td className="p-2 text-right">
                    <Input
                      type="number"
                      step="0.01"
                      value={item.preco_venda_novo || ""}
                      onChange={(e) => atualizarItem(idx, "preco_venda_novo", parseFloat(e.target.value) || 0)}
                      className={`h-7 w-24 text-right ml-auto ${precoAlterado ? "border-amber-400 bg-amber-50" : ""}`}
                      placeholder="0.00"
                      disabled={nota?.conferida}
                    />
                  </td>
                  <td className="p-2 text-center">
                    {(() => {
                      const precoVenda = item.preco_venda_novo > 0 ? item.preco_venda_novo : item.produto_preco_venda
                      const custoUnit = item.custo_unitario_saida
                      if (precoVenda > 0 && custoUnit > 0) {
                        const margem = ((precoVenda - custoUnit) / custoUnit) * 100
                        const corMargem = margem < 0 ? "text-red-600" : margem < 20 ? "text-amber-600" : "text-emerald-600"
                        return <span className={`font-semibold ${corMargem}`}>{margem.toFixed(1)}%</span>
                      }
                      return <span className="text-muted-foreground">-</span>
                    })()}
                  </td>
                  <td className="p-2 text-center">
                    <Select
                      value={item.oferta_id || "none"}
                      onValueChange={(v) => atualizarItem(idx, "oferta_id", v === "none" ? null : v)}
                      disabled={nota?.conferida}
                    >
                      <SelectTrigger className="h-7 w-36 text-xs">
                        <SelectValue placeholder="Nenhuma" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Nenhuma</SelectItem>
                        {ofertas.map((o) => (
                          <SelectItem key={o.id} value={String(o.id)}>{o.descricao}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="p-2 text-right">
                    <Input
                      type="number"
                      step="0.01"
                      value={item.preco_oferta || ""}
                      onChange={(e) => atualizarItem(idx, "preco_oferta", parseFloat(e.target.value) || null)}
                      className="h-7 w-24 text-right ml-auto"
                      placeholder="0.00"
                      disabled={!item.oferta_id || nota?.conferida}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Resumo inferior */}
      <div className="bg-card border-t px-6 py-3 flex items-center justify-between text-sm">
        <div className="flex gap-6">
          <div className="flex items-center gap-2">
            <Package className="h-4 w-4 text-muted-foreground" />
            <span>{itens.length} itens</span>
          </div>
          <div className="flex items-center gap-2">
            <DollarSign className="h-4 w-4 text-amber-500" />
            <span>{itensComPrecoAlterado.length} preco(s) alterado(s)</span>
          </div>
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-blue-500" />
            <span>{itensComOferta.length} em oferta</span>
          </div>
        </div>
        <span className="font-semibold text-lg">Total: R$ {nota?.valor_total?.toFixed(2)}</span>
      </div>

      {/* Modal Confirmacao */}
      <Dialog open={showConfirmacao} onOpenChange={setShowConfirmacao}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Alteracao de Precos</DialogTitle>
            <DialogDescription>Os seguintes processos serao executados:</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-blue-500" />
              <span>Atualizar preco de custo de {itens.length} produto(s)</span>
            </div>
            {itensComPrecoAlterado.length > 0 && (
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span>Alterar preco de venda de {itensComPrecoAlterado.length} produto(s)</span>
              </div>
            )}
            {itensComOferta.length > 0 && (
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-purple-500" />
                <span>Adicionar {itensComOferta.length} produto(s) a oferta(s)</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-emerald-500" />
              <span>Registrar alteracoes para impressao de etiquetas</span>
            </div>
            <div className="mt-2 p-2 bg-blue-50 rounded text-xs text-blue-700">
              O estoque ja foi atualizado quando a nota foi lancada. Esta tela atualiza apenas os precos.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmacao(false)}>Cancelar</Button>
            <Button onClick={confirmarConferencia} disabled={salvando} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {salvando ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
              Atualizar Precos
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
