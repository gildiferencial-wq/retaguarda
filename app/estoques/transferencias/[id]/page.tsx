"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Printer, TruckIcon, PackageCheck, Package, AlertTriangle } from "lucide-react"
import { useRouter, useParams } from "next/navigation"

interface Filial {
  id: string
  codigo: string
  nome: string
}

interface ItemTransf {
  id: number
  produto_id: number
  produto_codigo: string
  produto_descricao: string
  produto_codigo_barras: string
  produto_unidade: string
  quantidade: number
  preco_custo: number
  valor_total: number
}

interface Transferencia {
  id: string
  numero_requisicao: number
  data_saida: string
  status: string
  observacao: string | null
  valor_total: number
  data_saida_confirmada: string | null
  data_recebimento_confirmado: string | null
  filial_origem: Filial | null
  filial_destino: Filial | null
  itens: ItemTransf[]
}

const statusConfig: Record<string, { label: string; bg: string; text: string; step: number }> = {
  INCLUIDO: { label: "Incluido", bg: "bg-amber-100", text: "text-amber-800", step: 1 },
  ESTOQUE_BAIXADO: { label: "Estoque Baixado", bg: "bg-blue-100", text: "text-blue-800", step: 2 },
  RECEBIDO: { label: "Recebido", bg: "bg-green-100", text: "text-green-800", step: 3 },
  CANCELADO: { label: "Cancelado", bg: "bg-red-100", text: "text-red-800", step: 0 },
}

export default function TransferenciaDetalhesPage() {
  const router = useRouter()
  const params = useParams()
  const id = params.id as string

  const [transf, setTransf] = useState<Transferencia | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState("")

  useEffect(() => {
    loadTransferencia()
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadTransferencia = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/transferencias/${id}`)
      const data = await res.json()
      if (data.error) {
        alert("Transferencia nao encontrada")
        router.push("/estoques/transferencias")
        return
      }
      setTransf(data)
    } catch {
      alert("Erro ao carregar")
    } finally {
      setLoading(false)
    }
  }

  const confirmarSaida = async () => {
    if (!confirm("Confirmar SAIDA? O estoque da filial de origem sera baixado. Esta acao nao pode ser desfeita.")) return
    setActionLoading("saida")
    try {
      const res = await fetch(`/api/transferencias/${id}/confirmar-saida`, { method: "POST" })
      const data = await res.json()
      if (data.error) {
        alert("Erro: " + data.error)
      } else {
        await loadTransferencia()
      }
    } catch {
      alert("Erro ao confirmar saida")
    } finally {
      setActionLoading("")
    }
  }

  const confirmarRecebimento = async () => {
    if (!confirm("Confirmar RECEBIMENTO? O estoque da filial destino sera atualizado. Esta acao nao pode ser desfeita.")) return
    setActionLoading("recebimento")
    try {
      const res = await fetch(`/api/transferencias/${id}/confirmar-recebimento`, { method: "POST" })
      const data = await res.json()
      if (data.error) {
        alert("Erro: " + data.error)
      } else {
        await loadTransferencia()
      }
    } catch {
      alert("Erro ao confirmar recebimento")
    } finally {
      setActionLoading("")
    }
  }

  const imprimirTransferencia = () => {
    if (!transf) return
    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    const itensHtml = transf.itens.map((item, idx) => `
      <tr>
        <td style="border:1px solid #ddd;padding:5px;text-align:center">${idx + 1}</td>
        <td style="border:1px solid #ddd;padding:5px">${item.produto_codigo || ""}</td>
        <td style="border:1px solid #ddd;padding:5px">${item.produto_codigo_barras || ""}</td>
        <td style="border:1px solid #ddd;padding:5px">${item.produto_descricao || ""}</td>
        <td style="border:1px solid #ddd;padding:5px;text-align:center">${item.quantidade}</td>
        <td style="border:1px solid #ddd;padding:5px;text-align:center">${item.produto_unidade || "UN"}</td>
        <td style="border:1px solid #ddd;padding:5px;text-align:right">R$ ${(item.preco_custo || 0).toFixed(2)}</td>
        <td style="border:1px solid #ddd;padding:5px;text-align:right">R$ ${(item.valor_total || 0).toFixed(2)}</td>
      </tr>
    `).join("")

    const st = statusConfig[transf.status] || { label: transf.status, step: 0 }

    printWindow.document.write(`
      <html>
      <head><title>Transferencia #${transf.numero_requisicao}</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:Arial,sans-serif; padding:20px; font-size:11px; }
        .header { text-align:center; border-bottom:2px solid #333; padding-bottom:10px; margin-bottom:15px; }
        .header h1 { font-size:16px; margin-bottom:3px; }
        .info-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:15px; }
        .info-item { font-size:11px; }
        .info-item strong { display:inline-block; min-width:100px; }
        table { width:100%; border-collapse:collapse; margin-top:10px; }
        th { background:#f0f0f0; border:1px solid #ddd; padding:5px; font-size:10px; text-align:left; }
        .total-row { font-weight:bold; background:#f8f8f8; }
        .signatures { display:grid; grid-template-columns:1fr 1fr; gap:40px; margin-top:60px; text-align:center; }
        .sig-line { border-top:1px solid #333; padding-top:5px; font-size:10px; }
        @media print { @page { margin:10mm; } }
      </style>
      </head>
      <body>
        <div class="header">
          <h1>TRANSFERENCIA ENTRE FILIAIS</h1>
          <p>Requisicao: #${transf.numero_requisicao} | Data: ${transf.data_saida?.split("-").reverse().join("/") || "-"} | Status: ${st.label}</p>
        </div>
        <div class="info-grid">
          <div class="info-item"><strong>Filial Origem:</strong> ${transf.filial_origem ? `${transf.filial_origem.codigo} - ${transf.filial_origem.nome}` : "-"}</div>
          <div class="info-item"><strong>Filial Destino:</strong> ${transf.filial_destino ? `${transf.filial_destino.codigo} - ${transf.filial_destino.nome}` : "-"}</div>
          ${transf.observacao ? `<div class="info-item"><strong>Observacao:</strong> ${transf.observacao}</div>` : ""}
          <div class="info-item"><strong>Impresso em:</strong> ${new Date().toLocaleString("pt-BR")}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align:center">#</th>
              <th>Codigo</th>
              <th>Cod.Barras</th>
              <th>Descricao</th>
              <th style="text-align:center">Qtd</th>
              <th style="text-align:center">Un</th>
              <th style="text-align:right">P.Custo</th>
              <th style="text-align:right">Total</th>
            </tr>
          </thead>
          <tbody>
            ${itensHtml}
            <tr class="total-row">
              <td colspan="4" style="border:1px solid #ddd;padding:5px;text-align:right">TOTAL</td>
              <td style="border:1px solid #ddd;padding:5px;text-align:center">${transf.itens.reduce((a, i) => a + i.quantidade, 0)}</td>
              <td style="border:1px solid #ddd;padding:5px"></td>
              <td style="border:1px solid #ddd;padding:5px"></td>
              <td style="border:1px solid #ddd;padding:5px;text-align:right">R$ ${(transf.valor_total || 0).toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
        <div class="signatures">
          <div>
            <div class="sig-line">Responsavel pela Saida (Origem)</div>
          </div>
          <div>
            <div class="sig-line">Responsavel pelo Recebimento (Destino)</div>
          </div>
        </div>
      </body>
      </html>
    `)
    printWindow.document.close()
    setTimeout(() => printWindow.print(), 300)
  }

  const imprimirRomaneio = () => {
    if (!transf) return
    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    const itensHtml = transf.itens.map((item, idx) => `
      <tr>
        <td style="border:1px solid #ddd;padding:6px;text-align:center">${idx + 1}</td>
        <td style="border:1px solid #ddd;padding:6px">${item.produto_codigo || ""}</td>
        <td style="border:1px solid #ddd;padding:6px">${item.produto_descricao || ""}</td>
        <td style="border:1px solid #ddd;padding:6px;text-align:center">${item.quantidade}</td>
        <td style="border:1px solid #ddd;padding:6px;text-align:center">${item.produto_unidade || "UN"}</td>
        <td style="border:1px solid #ddd;padding:6px;width:80px"></td>
      </tr>
    `).join("")

    printWindow.document.write(`
      <html>
      <head><title>Romaneio #${transf.numero_requisicao}</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family:Arial,sans-serif; padding:20px; font-size:12px; }
        .header { text-align:center; border-bottom:2px solid #333; padding-bottom:10px; margin-bottom:15px; }
        .header h1 { font-size:16px; }
        table { width:100%; border-collapse:collapse; margin-top:10px; }
        th { background:#f0f0f0; border:1px solid #ddd; padding:6px; font-size:11px; }
        @media print { @page { margin:10mm; } }
      </style>
      </head>
      <body>
        <div class="header">
          <h1>ROMANEIO DE SEPARACAO</h1>
          <p>Requisicao #${transf.numero_requisicao} | ${transf.filial_origem?.codigo || ""} - ${transf.filial_origem?.nome || ""} para ${transf.filial_destino?.codigo || ""} - ${transf.filial_destino?.nome || ""}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th style="text-align:center;width:30px">#</th>
              <th>Codigo</th>
              <th>Descricao</th>
              <th style="text-align:center">Qtd</th>
              <th style="text-align:center">Un</th>
              <th style="text-align:center">Conferido</th>
            </tr>
          </thead>
          <tbody>${itensHtml}</tbody>
        </table>
        <div style="margin-top:40px;text-align:center;border-top:1px solid #333;padding-top:5px;width:200px">
          Separado por
        </div>
      </body>
      </html>
    `)
    printWindow.document.close()
    setTimeout(() => printWindow.print(), 300)
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  if (!transf) return null

  const st = statusConfig[transf.status] || { label: transf.status, bg: "bg-gray-100", text: "text-gray-800", step: 0 }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => router.push("/estoques/transferencias")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Package className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Transferencia #{transf.numero_requisicao}</h1>
              <p className="text-xs text-muted-foreground">
                Criada em {transf.data_saida ? transf.data_saida.split("-").reverse().join("/") : "-"}
              </p>
            </div>
          </div>
          <span className={`ml-3 inline-flex px-3 py-1 rounded-full text-xs font-semibold ${st.bg} ${st.text}`}>
            {st.label}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground mr-2">Alt+V</span>
          <Button variant="outline" size="sm" onClick={() => router.push("/estoques/transferencias")}>Voltar</Button>
        </div>
      </header>

      <div className="p-4 space-y-4">
        {/* Progresso */}
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              {[
                { step: 1, label: "Incluido", desc: "Separacao" },
                { step: 2, label: "Estoque Baixado", desc: "Saida confirmada" },
                { step: 3, label: "Recebido", desc: "Destino confirmou" },
              ].map((s, idx) => (
                <div key={s.step} className="flex items-center flex-1">
                  <div className="flex flex-col items-center flex-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                      st.step >= s.step ? "bg-primary text-primary-foreground" : "bg-slate-200 text-slate-500"
                    }`}>
                      {s.step}
                    </div>
                    <p className={`text-xs mt-1 font-medium ${st.step >= s.step ? "text-primary" : "text-muted-foreground"}`}>{s.label}</p>
                    <p className="text-[10px] text-muted-foreground">{s.desc}</p>
                  </div>
                  {idx < 2 && (
                    <div className={`h-0.5 flex-1 mx-2 ${st.step > s.step ? "bg-primary" : "bg-slate-200"}`} />
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Filial Origem</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">
                {transf.filial_origem ? `${transf.filial_origem.codigo} - ${transf.filial_origem.nome}` : "-"}
              </p>
              {transf.data_saida_confirmada && (
                <p className="text-xs text-muted-foreground mt-1">
                  Saida confirmada em {new Date(transf.data_saida_confirmada).toLocaleString("pt-BR")}
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Filial Destino</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-medium">
                {transf.filial_destino ? `${transf.filial_destino.codigo} - ${transf.filial_destino.nome}` : "-"}
              </p>
              {transf.data_recebimento_confirmado && (
                <p className="text-xs text-muted-foreground mt-1">
                  Recebimento confirmado em {new Date(transf.data_recebimento_confirmado).toLocaleString("pt-BR")}
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {transf.observacao && (
          <Card>
            <CardContent className="py-3">
              <p className="text-sm"><span className="font-medium">Observacao:</span> {transf.observacao}</p>
            </CardContent>
          </Card>
        )}

        {/* Itens */}
        <Card>
          <CardHeader className="py-3 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Itens ({transf.itens.length})</CardTitle>
            <span className="text-sm font-bold">
              Total: {(transf.valor_total || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-100 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium">#</th>
                    <th className="px-4 py-2 text-left text-xs font-medium">Codigo</th>
                    <th className="px-4 py-2 text-left text-xs font-medium">Cod.Barras</th>
                    <th className="px-4 py-2 text-left text-xs font-medium">Descricao</th>
                    <th className="px-4 py-2 text-center text-xs font-medium">Qtd</th>
                    <th className="px-4 py-2 text-center text-xs font-medium">Un</th>
                    <th className="px-4 py-2 text-right text-xs font-medium">P.Custo</th>
                    <th className="px-4 py-2 text-right text-xs font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {transf.itens.map((item, idx) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2 text-xs">{idx + 1}</td>
                      <td className="px-4 py-2 text-xs">{item.produto_codigo}</td>
                      <td className="px-4 py-2 text-xs">{item.produto_codigo_barras}</td>
                      <td className="px-4 py-2 text-xs">{item.produto_descricao}</td>
                      <td className="px-4 py-2 text-xs text-center">{item.quantidade}</td>
                      <td className="px-4 py-2 text-xs text-center">{item.produto_unidade}</td>
                      <td className="px-4 py-2 text-xs text-right">R$ {(item.preco_custo || 0).toFixed(2)}</td>
                      <td className="px-4 py-2 text-xs text-right font-medium">R$ {(item.valor_total || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Acoes */}
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <div className="flex flex-wrap gap-2">
                {/* Romaneio - sempre disponivel */}
                <Button variant="outline" size="sm" onClick={imprimirRomaneio}>
                  <Printer className="h-4 w-4 mr-2" />
                  Romaneio Separacao
                </Button>

                {/* Imprimir transferencia */}
                <Button variant="outline" size="sm" onClick={imprimirTransferencia}>
                  <Printer className="h-4 w-4 mr-2" />
                  Imprimir Transferencia
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {/* Confirmar Saida - somente INCLUIDO */}
                {transf.status === "INCLUIDO" && (
                  <Button
                    size="sm"
                    className="bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={confirmarSaida}
                    disabled={actionLoading === "saida"}
                  >
                    <TruckIcon className="h-4 w-4 mr-2" />
                    {actionLoading === "saida" ? "Processando..." : "Confirmar Saida"}
                  </Button>
                )}

                {/* Confirmar Recebimento - somente ESTOQUE_BAIXADO */}
                {transf.status === "ESTOQUE_BAIXADO" && (
                  <Button
                    size="sm"
                    className="bg-green-600 hover:bg-green-700 text-white"
                    onClick={confirmarRecebimento}
                    disabled={actionLoading === "recebimento"}
                  >
                    <PackageCheck className="h-4 w-4 mr-2" />
                    {actionLoading === "recebimento" ? "Processando..." : "Confirmar Recebimento"}
                  </Button>
                )}

                {/* Status final */}
                {transf.status === "RECEBIDO" && (
                  <div className="flex items-center gap-2 text-green-700 text-sm font-medium">
                    <PackageCheck className="h-5 w-5" />
                    Transferencia concluida
                  </div>
                )}
              </div>
            </div>

            {transf.status === "INCLUIDO" && (
              <div className="mt-3 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-md">
                <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-800">
                  Imprima o romaneio para separacao. Apos separar os produtos, confirme a saida para baixar o estoque da origem e colocar a transferencia em transito.
                </p>
              </div>
            )}

            {transf.status === "EM_TRANSITO" && (
              <div className="mt-3 flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-md">
                <TruckIcon className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                <p className="text-xs text-blue-800">
                  Mercadoria em transito. A filial destino deve confirmar o recebimento para dar entrada no estoque.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
