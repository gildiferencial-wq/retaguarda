"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"
import { ArrowLeft, RefreshCw, Printer, Search, FileText, Package } from "lucide-react"

interface TrocaRegistro {
  id: string
  data_troca: string
  numero_cupom: number | null
  venda_id: string
  filial_nome: string
  filial_codigo: string
  operador: string
  valor_total: number
  produtos: {
    descricao: string
    codigo: string
    quantidade: number
    preco_unitario: number
    preco_total: number
  }[]
  origem: "vales_troca" | "vendas_itens" | "vendas_marcadas"
}

export default function RelatorioTrocasPage() {
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filiais, setFiliais] = useState<any[]>([])
  const [filialFiltro, setFilialFiltro] = useState("todas")
  const [dataInicio, setDataInicio] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split("T")[0]
  })
  const [dataFim, setDataFim] = useState(() => new Date().toISOString().split("T")[0])
  const [trocas, setTrocas] = useState<TrocaRegistro[]>([])
  const [loading, setLoading] = useState(false)
  const [buscou, setBuscou] = useState(false)
  const [expandido, setExpandido] = useState<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: cu } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .single()

      if (cu) {
        setEmpresaId(cu.empresa_id)

        // Buscar filiais diretamente da tabela filiais
        const { data: filiaisData } = await supabase
          .from("filiais")
          .select("id, nome, codigo")
          .eq("empresa_id", cu.empresa_id)
          .eq("ativa", true)
          .order("codigo")

        setFiliais(filiaisData || [])
      }
    }
    init()
  }, [])

  async function buscarTrocas() {
    if (!empresaId) return
    setLoading(true)
    setBuscou(true)
    try {
      const inicioDia = `${dataInicio}T00:00:00.000Z`
      const fimDia = `${dataFim}T23:59:59.999Z`
      const resultado: TrocaRegistro[] = []

      // 1. Buscar da tabela vales_troca (registros novos)
      try {
        let queryVales = supabase
          .from("vales_troca")
          .select("*, filiais(nome, codigo)")
          .eq("empresa_id", empresaId)
          .gte("created_at", inicioDia)
          .lte("created_at", fimDia)
          .order("created_at", { ascending: false })

        if (filialFiltro !== "todas") {
          queryVales = queryVales.eq("filial_id", filialFiltro)
        }

        const { data: valesTroca, error: errVales } = await queryVales

        if (errVales) { /* tabela pode nao existir ainda */ }

        if (valesTroca) {
          for (const v of valesTroca) {
            const fil = v.filiais as any
            resultado.push({
              id: v.id,
              data_troca: v.created_at,
              numero_cupom: v.numero_cupom,
              venda_id: v.venda_id,
              filial_nome: fil?.nome || "-",
              filial_codigo: fil?.codigo || "-",
              operador: v.operador || "-",
              valor_total: Number(v.valor_total || 0),
              produtos: Array.isArray(v.produtos) ? v.produtos : [],
              origem: "vales_troca",
            })
          }
        }
      } catch (_e) {
        // tabela pode nao existir ainda
        void _e
      }

      // 2. Buscar de vendas_itens com descricao contendo "TROCA:" (registros legacy e atuais)
      const valesTrocaVendaIds = new Set(resultado.map(r => r.venda_id).filter(Boolean))

      // Buscar vendas do periodo que pertencem a essa empresa
      let queryVendas = supabase
        .from("vendas")
        .select("id, data_venda, numero_cupom, filial_id, operador_id, filiais(nome, codigo), operadores(nome)")
        .eq("empresa_id", empresaId)
        .gte("data_venda", inicioDia)
        .lte("data_venda", fimDia)

      if (filialFiltro !== "todas") {
        queryVendas = queryVendas.eq("filial_id", filialFiltro)
      }

      const { data: vendas, error: errVendas } = await queryVendas

      if (errVendas) { /* erro ao buscar vendas */ }

      if (vendas && vendas.length > 0) {
        const vendaIds = vendas.map(v => v.id)

        // Buscar itens de troca dessas vendas em batches
        const itensTroca: any[] = []
        for (let i = 0; i < vendaIds.length; i += 100) {
          const batch = vendaIds.slice(i, i + 100)
          const { data: itens } = await supabase
            .from("vendas_itens")
            .select("id, venda_id, descricao_produto, quantidade, preco_unitario, preco_total, codigo_produto")
            .in("venda_id", batch)
            .like("descricao_produto", "TROCA:%")

          if (itens) itensTroca.push(...itens)
        }

        if (itensTroca.length > 0) {
          // Criar mapa de vendas para lookup rapido
          const vendasMap = new Map(vendas.map(v => [v.id, v]))

          // Agrupar itens por venda
          const porVenda = new Map<string, any[]>()
          for (const item of itensTroca) {
            if (valesTrocaVendaIds.has(item.venda_id)) continue
            if (!porVenda.has(item.venda_id)) porVenda.set(item.venda_id, [])
            porVenda.get(item.venda_id)!.push(item)
          }

          for (const [vendaId, items] of porVenda) {
            const venda = vendasMap.get(vendaId) as any
            if (!venda) continue
            const fil = venda.filiais as any
            const op = venda.operadores as any
            resultado.push({
              id: `legacy-${vendaId}`,
              data_troca: venda.data_venda,
              numero_cupom: venda.numero_cupom,
              venda_id: vendaId,
              filial_nome: fil?.nome || "-",
              filial_codigo: fil?.codigo || "-",
              operador: op?.nome || "-",
              valor_total: items.reduce((acc: number, i: any) => acc + Math.abs(Number(i.preco_total || 0)), 0),
              produtos: items.map((i: any) => ({
                descricao: (i.descricao_produto || "").replace("TROCA: ", ""),
                codigo: i.codigo_produto || "",
                quantidade: Math.abs(Number(i.quantidade || 0)),
                preco_unitario: Math.abs(Number(i.preco_unitario || 0)),
                preco_total: Math.abs(Number(i.preco_total || 0)),
              })),
              origem: "vendas_itens",
            })
          }
        }
      }

      // 3. Buscar vendas marcadas com tem_troca = true (registros futuros com marcacao correta)
      const vendasJaIncluidas = new Set(resultado.map(r => r.venda_id).filter(Boolean))

      try {
        let queryTrocaMarcada = supabase
          .from("vendas")
          .select("id, data_venda, numero_cupom, filial_id, valor_troca, filiais(nome, codigo), operadores(nome)")
          .eq("empresa_id", empresaId)
          .eq("tem_troca", true)
          .gte("data_venda", inicioDia)
          .lte("data_venda", fimDia)

        if (filialFiltro !== "todas") {
          queryTrocaMarcada = queryTrocaMarcada.eq("filial_id", filialFiltro)
        }

        const { data: vendasTroca } = await queryTrocaMarcada

        if (vendasTroca) {
          for (const v of vendasTroca) {
            if (vendasJaIncluidas.has(v.id)) continue
            const fil = v.filiais as any
            const op = v.operadores as any
            resultado.push({
              id: `marcada-${v.id}`,
              data_troca: v.data_venda,
              numero_cupom: v.numero_cupom,
              venda_id: v.id,
              filial_nome: fil?.nome || "-",
              filial_codigo: fil?.codigo || "-",
              operador: op?.nome || "-",
              valor_total: Number(v.valor_troca || 0),
              produtos: [],
              origem: "vendas_marcadas",
            })
          }
        }
      } catch (_e) {
        // coluna pode nao existir em ambientes antigos
        void _e
      }

      // Ordenar por data descrescente
      resultado.sort((a, b) => new Date(b.data_troca).getTime() - new Date(a.data_troca).getTime())
      setTrocas(resultado)
    } catch (err) {
      // erro ao buscar trocas
    } finally {
      setLoading(false)
    }
  }

  const totalGeral = trocas.reduce((acc, t) => acc + t.valor_total, 0)
  const totalItens = trocas.reduce((acc, t) => acc + t.produtos.reduce((a, p) => a + p.quantidade, 0), 0)

  function imprimirRelatorio() {
    const dataInicioFmt = new Date(dataInicio + "T12:00:00").toLocaleDateString("pt-BR")
    const dataFimFmt = new Date(dataFim + "T12:00:00").toLocaleDateString("pt-BR")
    const filialLabel = filialFiltro === "todas" ? "Todas" : (filiais.find(f => f.id === filialFiltro)?.nome || filialFiltro)

    const linhas = trocas.map((t, i) => {
      const dataFmt = new Date(t.data_troca).toLocaleDateString("pt-BR")
      const horaFmt = new Date(t.data_troca).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      const cupom = t.numero_cupom ? String(t.numero_cupom).padStart(6, "0") : "-"
      const produtosDesc = t.produtos.map(p => `${p.quantidade}x ${p.descricao}`).join(", ")

      return `
        <tr style="border-bottom:1px solid #eee;">
          <td style="padding:5px 8px;font-size:11px;text-align:center;">${i + 1}</td>
          <td style="padding:5px 8px;font-size:11px;">${dataFmt}</td>
          <td style="padding:5px 8px;font-size:11px;">${horaFmt}</td>
          <td style="padding:5px 8px;font-size:11px;text-align:center;">${cupom}</td>
          <td style="padding:5px 8px;font-size:11px;">${t.filial_codigo} - ${t.filial_nome}</td>
          <td style="padding:5px 8px;font-size:11px;">${t.operador}</td>
          <td style="padding:5px 8px;font-size:10px;max-width:250px;">${produtosDesc}</td>
          <td style="padding:5px 8px;font-size:11px;text-align:right;font-weight:bold;">R$ ${t.valor_total.toFixed(2).replace(".", ",")}</td>
        </tr>
      `
    }).join("")

    const html = `
      <html><head><title>Relatorio de Trocas</title></head>
      <body style="font-family:Arial,sans-serif;padding:20px;">
        <h2 style="text-align:center;margin-bottom:2px;">Relatorio de Trocas e Devolucoes</h2>
        <p style="text-align:center;color:#666;font-size:12px;margin-top:0;">
          Periodo: ${dataInicioFmt} a ${dataFimFmt} | Filial: ${filialLabel} | Total: ${trocas.length} troca(s) | Valor: R$ ${totalGeral.toFixed(2).replace(".", ",")}
        </p>
        <table style="width:100%;border-collapse:collapse;margin-top:10px;">
          <thead>
            <tr style="background:#f0f0f0;border-bottom:2px solid #333;">
              <th style="padding:6px;font-size:11px;text-align:center;width:30px;">#</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Data</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Hora</th>
              <th style="padding:6px;font-size:11px;text-align:center;">Cupom</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Filial</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Operador</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Produtos</th>
              <th style="padding:6px;font-size:11px;text-align:right;">Valor</th>
            </tr>
          </thead>
          <tbody>${linhas}</tbody>
          <tfoot>
            <tr style="border-top:2px solid #333;background:#f9f9f9;">
              <td colspan="7" style="padding:8px;font-size:12px;font-weight:bold;text-align:right;">TOTAL GERAL:</td>
              <td style="padding:8px;font-size:13px;font-weight:bold;text-align:right;color:#d00;">R$ ${totalGeral.toFixed(2).replace(".", ",")}</td>
            </tr>
          </tfoot>
        </table>
        <p style="text-align:right;font-size:10px;color:#999;margin-top:20px;">Impresso em ${new Date().toLocaleString("pt-BR")}</p>
      </body></html>
    `
    const w = window.open("", "_blank")
    if (w) {
      w.document.write(html)
      w.document.close()
      w.print()
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="icon">
              <Link href="/relatorios"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Trocas e Devoluções</h1>
              <p className="text-sm text-gray-600">Relatório de trocas de produtos no PDV</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {trocas.length > 0 && (
              <Button variant="outline" onClick={imprimirRelatorio} className="gap-2">
                <Printer className="h-4 w-4" />
                Imprimir
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto p-6 space-y-6">
        {/* Filtros */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Data Início</Label>
                <Input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="w-40 h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Data Fim</Label>
                <Input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="w-40 h-9"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Filial</Label>
                <Select value={filialFiltro} onValueChange={setFilialFiltro}>
                  <SelectTrigger className="w-52 h-9">
                    <SelectValue placeholder="Todas as Filiais" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as Filiais</SelectItem>
                    {filiais.map((f) => (
                      <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={buscarTrocas} disabled={loading} className="gap-2 h-9">
                {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                Buscar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Cards resumo */}
        {buscou && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-teal-100 flex items-center justify-center">
                    <RefreshCw className="h-5 w-5 text-teal-600" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total de Trocas</p>
                    <p className="text-2xl font-bold">{trocas.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-orange-100 flex items-center justify-center">
                    <Package className="h-5 w-5 text-orange-600" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Itens Trocados</p>
                    <p className="text-2xl font-bold">{totalItens}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-red-100 flex items-center justify-center">
                    <FileText className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Valor Total</p>
                    <p className="text-2xl font-bold text-red-600">
                      R$ {totalGeral.toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tabela de trocas */}
        {buscou && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <RefreshCw className="h-4 w-4" />
                Registros de Trocas
                <span className="text-sm font-normal text-muted-foreground">({trocas.length} registro(s))</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {trocas.length === 0 ? (
                <div className="text-center py-12">
                  <RefreshCw className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">Nenhuma troca encontrada no período selecionado</p>
                </div>
              ) : (
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">#</th>
                        <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Data</th>
                        <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Hora</th>
                        <th className="px-3 py-2.5 text-center font-medium text-muted-foreground">Cupom</th>
                        <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Filial</th>
                        <th className="px-3 py-2.5 text-left font-medium text-muted-foreground">Operador</th>
                        <th className="px-3 py-2.5 text-right font-medium text-muted-foreground">Valor</th>
                        <th className="px-3 py-2.5 text-center font-medium text-muted-foreground w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {trocas.map((troca, i) => {
                        const dataFmt = new Date(troca.data_troca).toLocaleDateString("pt-BR")
                        const horaFmt = new Date(troca.data_troca).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                        const cupomFmt = troca.numero_cupom ? String(troca.numero_cupom).padStart(6, "0") : "-"
                        const isExpanded = expandido === troca.id

                        return (
                          <tr key={troca.id} className="group">
                            <td colSpan={8} className="p-0">
                              <div
                                className="flex items-center cursor-pointer hover:bg-muted/30 transition-colors"
                                onClick={() => setExpandido(isExpanded ? null : troca.id)}
                              >
                                <span className="px-3 py-2.5 w-10 text-muted-foreground">{i + 1}</span>
                                <span className="px-3 py-2.5 w-24">{dataFmt}</span>
                                <span className="px-3 py-2.5 w-16">{horaFmt}</span>
                                <span className="px-3 py-2.5 w-24 text-center font-mono text-xs">
                                  {cupomFmt !== "-" ? (
                                    <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-medium">{cupomFmt}</span>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </span>
                                <span className="px-3 py-2.5 flex-1 truncate text-xs">{troca.filial_codigo} - {troca.filial_nome}</span>
                                <span className="px-3 py-2.5 w-32 truncate">{troca.operador}</span>
                                <span className="px-3 py-2.5 w-28 text-right font-bold text-red-600">
                                  R$ {troca.valor_total.toFixed(2).replace(".", ",")}
                                </span>
                                <span className="px-3 py-2.5 w-10 text-center">
                                  <svg
                                    className={`h-4 w-4 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`}
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                  >
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                  </svg>
                                </span>
                              </div>

                              {/* Detalhes expandidos - produtos da troca */}
                              {isExpanded && troca.produtos.length > 0 && (
                                <div className="bg-muted/20 px-6 py-3 border-t">
                                  <p className="text-xs font-semibold text-muted-foreground mb-2">Produtos da troca:</p>
                                  <table className="w-full text-xs">
                                    <thead>
                                      <tr className="text-muted-foreground">
                                        <th className="text-left py-1 px-2">Codigo</th>
                                        <th className="text-left py-1 px-2">Descricao</th>
                                        <th className="text-center py-1 px-2">Qtd</th>
                                        <th className="text-right py-1 px-2">Preco Unit.</th>
                                        <th className="text-right py-1 px-2">Total</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {troca.produtos.map((p, pi) => (
                                        <tr key={pi} className="border-t border-muted/30">
                                          <td className="py-1 px-2 font-mono">{p.codigo}</td>
                                          <td className="py-1 px-2">{p.descricao}</td>
                                          <td className="py-1 px-2 text-center">{p.quantidade}</td>
                                          <td className="py-1 px-2 text-right">R$ {Number(p.preco_unitario || 0).toFixed(2).replace(".", ",")}</td>
                                          <td className="py-1 px-2 text-right font-medium">R$ {Number(p.preco_total || 0).toFixed(2).replace(".", ",")}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                  {/* Rodape com total */}
                  <div className="bg-muted/30 border-t px-3 py-3 flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">
                      {trocas.length} troca(s) | {totalItens} item(ns) trocado(s)
                    </span>
                    <span className="text-lg font-bold text-red-600">
                      Total: R$ {totalGeral.toFixed(2).replace(".", ",")}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
