"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ArrowLeft, Check, X, AlertCircle, CheckCircle, Package, DollarSign, FileText, RefreshCw } from "lucide-react"

interface NFeEntrada {
  id: number
  chave_nfe: string
  numero_nfe: string
  serie: string
  data_emissao: string
  fornecedor_nome: string
  fornecedor_cnpj: string
  valor_total: number
  status: string
  status_vinculacao: string
  natureza_operacao: string
  empresa_id?: string
  filial_id?: string
  fornecedor_id?: string
}

interface NFeItem {
  id: number
  descricao_nfe: string
  quantidade: number
  valor_total: number
  vinculado: boolean
  produto_id: string | null
  quantidade_entrada: number
}

interface NFeParcela {
  id: number
  numero_parcela: number
  valor: number
  data_vencimento: string
  forma_pagamento: string
}

export default function NotasPendentesPage() {
  useBlockBrowserKeys()
  const router = useRouter()
  const supabase = createBrowserClient()
  
  const [notas, setNotas] = useState<NFeEntrada[]>([])
  const [notaSelecionada, setNotaSelecionada] = useState<NFeEntrada | null>(null)
  const [itensNota, setItensNota] = useState<NFeItem[]>([])
  const [parcelasNota, setParcelasNota] = useState<NFeParcela[]>([])
  const [loading, setLoading] = useState(false)

  // Modal confirmação
  const [showModalConfirmacao, setShowModalConfirmacao] = useState(false)
  const [observacaoLancamento, setObservacaoLancamento] = useState("")

  useEffect(() => {
    carregarNotas()
  }, [])

  async function carregarNotas() {
    setLoading(true)
    // Incluir notas PENDENTE que estejam com vinculacao completa, alem de VINCULADA e ACEITA
    const { data } = await supabase
      .from("nfe_entrada")
      .select("*")
      .in("status", ["VINCULADA", "ACEITA", "PENDENTE"])
      .neq("status", "LANCADA")
      .order("data_emissao", { ascending: false })

    // Filtrar: mostrar VINCULADA, ACEITA, ou PENDENTE com vinculacao COMPLETA
    const notasFiltradas = (data || []).filter(nota => 
      nota.status === "VINCULADA" || 
      nota.status === "ACEITA" || 
      (nota.status === "PENDENTE" && nota.status_vinculacao === "COMPLETA")
    )
    
    if (notasFiltradas) setNotas(notasFiltradas)
    setLoading(false)
  }

  async function carregarDetalhesNota(nota: NFeEntrada) {
    setNotaSelecionada(nota)

    // Carregar itens
    const { data: itens } = await supabase
      .from("nfe_entrada_itens")
      .select("*")
      .eq("nfe_entrada_id", nota.id)
      .order("numero_item")
    if (itens) setItensNota(itens)

    // Carregar parcelas
    const { data: parcelas } = await supabase
      .from("nfe_entrada_parcelas")
      .select("*")
      .eq("nfe_entrada_id", nota.id)
      .order("numero_parcela")
    if (parcelas) setParcelasNota(parcelas)
  }

  async function aceitarNota() {
    if (!notaSelecionada) return

    // Verificar se todos os itens estão vinculados
    const itensNaoVinculados = itensNota.filter((i) => !i.vinculado)
    if (itensNaoVinculados.length > 0) {
      alert(`Existem ${itensNaoVinculados.length} item(ns) não vinculado(s). Vincule todos os produtos antes de aceitar.`)
      return
    }

    await supabase
      .from("nfe_entrada")
      .update({
        status: "ACEITA",
        data_aceite: new Date().toISOString(),
      })
      .eq("id", notaSelecionada.id)

    alert("Nota aceita com sucesso! Agora ela pode ser lançada.")
    carregarNotas()
    setNotaSelecionada(null)
  }

  async function lancarNota() {
    if (!notaSelecionada) return

    setLoading(true)
    try {
      // Verificar se ja houve movimentacao para esta nota (evitar duplicacao)
      const { data: movExistente } = await supabase
        .from("estoque_historico")
        .select("id")
        .eq("origem", "ENTRADA_NOTA")
        .eq("origem_id", notaSelecionada.id)
        .limit(1)
      
      const jaMovimentouEstoque = movExistente && movExistente.length > 0
      
      // 1. Movimentar estoque via API (atualiza produtos, estoque_filiais e estoque_historico)
      const itensParaMovimentar = itensNota
        .filter(item => item.produto_id && item.vinculado)
        .map(item => ({ produto_id: item.produto_id, quantidade: item.quantidade_entrada || item.quantidade }))

      if (itensParaMovimentar.length > 0 && !jaMovimentouEstoque) {
        const res = await fetch("/api/estoque/movimentar", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itens: itensParaMovimentar,
            filial_id: notaSelecionada.filial_id,
            tipo: "ENTRADA_NOTA",
            origem_id: notaSelecionada.id,
            observacao: `Entrada NFe ${notaSelecionada.numero_nfe || ""} - ${notaSelecionada.fornecedor_nome || ""}`,
          }),
        })
        const resultado = await res.json()
        if (!res.ok || resultado.error) {
          console.error("[v0] Erro ao movimentar estoque:", resultado)
          throw new Error(resultado.error || "Erro ao movimentar estoque")
        }
        console.log("[v0] Estoque atualizado com sucesso:", resultado)
      }

      // 2. Lançar parcelas em contas a pagar
      for (const parcela of parcelasNota) {
        const { data: contaPagar } = await supabase
          .from("contas_pagar")
          .insert({
            fornecedor_id: notaSelecionada.fornecedor_id || null,
            empresa_id: notaSelecionada.empresa_id,
            filial_id: notaSelecionada.filial_id,
            descricao: `NFe ${notaSelecionada.numero_nfe} - Parcela ${parcela.numero_parcela}`,
            valor_documento: parcela.valor,
            data_vencimento: parcela.data_vencimento,
            data_emissao: notaSelecionada.data_emissao,
            situacao: "EM_ABERTO",
            documento: notaSelecionada.numero_nfe,
            observacao: observacaoLancamento || `Importação NFe ${notaSelecionada.chave_nfe}`,
            fornecedor_nome: notaSelecionada.fornecedor_nome,
          })
          .select()
          .single()

        // Atualizar referência na parcela
        if (contaPagar) {
          await supabase
            .from("nfe_entrada_parcelas")
            .update({ conta_pagar_id: contaPagar.id })
            .eq("id", parcela.id)
        }
      }

      // 3. Atualizar status da nota
      await supabase
        .from("nfe_entrada")
        .update({
          status: "LANCADA",
          data_lancamento: new Date().toISOString(),
          observacoes: observacaoLancamento,
        })
        .eq("id", notaSelecionada.id)

      alert("Nota lançada com sucesso! Estoque atualizado e parcelas geradas em Contas a Pagar.")
      setShowModalConfirmacao(false)
      carregarNotas()
      setNotaSelecionada(null)
    } catch (error: any) {
      console.error("Erro ao lançar nota:", error)
      alert(`Erro ao lançar nota: ${error.message}`)
    }
    setLoading(false)
  }

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard?module=3&level=submenus&submenu=4")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Notas Pendentes de Lançamento</h1>
            <p className="text-sm text-slate-500">Aceitar e lançar notas no estoque e contas a pagar</p>
          </div>
        </div>
        <Button onClick={carregarNotas} variant="outline" className="bg-transparent">
          <RefreshCw className="h-4 w-4 mr-2" />
          Atualizar
        </Button>
      </div>

      {/* Conteúdo */}
      <div className="flex-1 flex overflow-hidden">
        {/* Lista de notas */}
        <div className="w-1/2 border-r overflow-auto">
          {loading ? (
            <div className="p-8 text-center text-slate-500">Carregando...</div>
          ) : notas.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="h-12 w-12 mx-auto text-slate-300 mb-4" />
              <p className="text-slate-500">Nenhuma nota pendente</p>
              <p className="text-sm text-slate-400 mt-2">As notas vinculadas aparecerão aqui para lançamento</p>
            </div>
          ) : (
            notas.map((nota) => (
              <div
                key={nota.id}
                onClick={() => carregarDetalhesNota(nota)}
                className={`p-4 border-b cursor-pointer hover:bg-slate-50 ${
                  notaSelecionada?.id === nota.id ? "bg-blue-50 border-l-4 border-l-blue-500" : ""
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">NFe {nota.numero_nfe}</span>
                      {nota.status === "VINCULADA" ? (
                        <Badge className="bg-blue-500">Aguardando Aceite</Badge>
                      ) : (
                        <Badge className="bg-emerald-500">Pronta para Lançar</Badge>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{nota.fornecedor_nome}</p>
                    <p className="text-xs text-slate-400">CNPJ: {nota.fornecedor_cnpj}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-lg text-emerald-600">
                      R$ {nota.valor_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-slate-400">
                      {nota.data_emissao ? new Date(nota.data_emissao).toLocaleDateString("pt-BR") : "-"}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Detalhes da nota */}
        <div className="w-1/2 flex flex-col overflow-hidden">
          {notaSelecionada ? (
            <>
              {/* Resumo da nota */}
              <div className="bg-white border-b p-4">
                <h2 className="font-bold text-lg mb-3">NFe {notaSelecionada.numero_nfe}</h2>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-slate-500">Fornecedor</p>
                    <p className="font-medium">{notaSelecionada.fornecedor_nome}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Valor Total</p>
                    <p className="font-bold text-emerald-600">R$ {notaSelecionada.valor_total?.toFixed(2)}</p>
                  </div>
                </div>

                {/* Botões de ação */}
                <div className="mt-4 flex gap-2">
                  {notaSelecionada.status === "VINCULADA" && (
                    <Button onClick={aceitarNota} className="bg-blue-600 hover:bg-blue-700">
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Aceitar Nota
                    </Button>
                  )}
                  {notaSelecionada.status === "ACEITA" && (
                    <Button onClick={() => setShowModalConfirmacao(true)} className="bg-emerald-600 hover:bg-emerald-700">
                      <Package className="h-4 w-4 mr-2" />
                      Lançar Estoque e Financeiro
                    </Button>
                  )}
                </div>
              </div>

              {/* Itens e Parcelas */}
              <div className="flex-1 overflow-auto p-4 space-y-4">
                {/* Itens */}
                <Card>
                  <CardContent className="p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Itens ({itensNota.length})
                    </h3>
                    <div className="space-y-2 max-h-48 overflow-auto">
                      {itensNota.map((item) => (
                        <div key={item.id} className="flex justify-between items-center text-sm p-2 bg-slate-50 rounded">
                          <div className="flex-1">
                            <p className="font-medium">{item.descricao_nfe}</p>
                            <p className="text-xs text-slate-500">
                              Qtd: {item.quantidade} | Entrada: {item.quantidade_entrada || item.quantidade}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">R$ {item.valor_total?.toFixed(2)}</span>
                            {item.vinculado ? (
                              <CheckCircle className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Parcelas */}
                <Card>
                  <CardContent className="p-4">
                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Parcelas ({parcelasNota.length})
                    </h3>
                    {parcelasNota.length === 0 ? (
                      <p className="text-sm text-slate-500">Nenhuma parcela cadastrada</p>
                    ) : (
                      <div className="space-y-2">
                        {parcelasNota.map((parcela) => (
                          <div key={parcela.id} className="flex justify-between items-center text-sm p-2 bg-slate-50 rounded">
                            <div>
                              <p className="font-medium">Parcela {parcela.numero_parcela}</p>
                              <p className="text-xs text-slate-500">
                                Venc: {parcela.data_vencimento ? new Date(parcela.data_vencimento).toLocaleDateString("pt-BR") : "-"}
                              </p>
                            </div>
                            <span className="font-semibold">R$ {parcela.valor?.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center text-slate-400">
                <FileText className="h-12 w-12 mx-auto mb-4" />
                <p>Selecione uma nota para ver os detalhes</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Confirmação de Lançamento */}
      <Dialog open={showModalConfirmacao} onOpenChange={setShowModalConfirmacao}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Lançamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Ao confirmar, os seguintes processos serão executados:
            </p>
            <ul className="text-sm space-y-2">
              <li className="flex items-center gap-2">
                <Package className="h-4 w-4 text-emerald-500" />
                <span>Entrada de {itensNota.length} produto(s) no estoque</span>
              </li>
              <li className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-blue-500" />
                <span>{parcelasNota.length} parcela(s) lançada(s) em Contas a Pagar</span>
              </li>
            </ul>
            <div>
              <Label>Observações (opcional)</Label>
              <Textarea
                value={observacaoLancamento}
                onChange={(e) => setObservacaoLancamento(e.target.value)}
                placeholder="Observações sobre o lançamento..."
                rows={3}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModalConfirmacao(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button onClick={lancarNota} disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
              {loading ? "Processando..." : "Confirmar Lançamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
