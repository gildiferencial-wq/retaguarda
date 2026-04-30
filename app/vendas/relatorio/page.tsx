"use client"

import React, { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, BarChart3, FileText, Download, Loader2, ShoppingCart, Package, Clock, CreditCard, Layers, Printer, Calendar, Receipt } from "lucide-react"

const fmt = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const fmtPct = (v: number) => `${v.toFixed(2)}%`

type TipoRelatorio = "pdv" | "produtos" | "subgrupos" | "pagamentos" | "horario" | "dia" | "cupom"

export default function RelatorioVendasPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [empresaId, setEmpresaId] = useState("")
  const [filiais, setFiliais] = useState<any[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState("todas")
  const [dataInicio, setDataInicio] = useState(() => new Date().toISOString().split("T")[0])
  const [dataFim, setDataFim] = useState(() => new Date().toISOString().split("T")[0])
  const [tipoRelatorio, setTipoRelatorio] = useState<TipoRelatorio>("pdv")
  const [loading, setLoading] = useState(false)
  const [vendas, setVendas] = useState<any[]>([])
  const [produtos, setProdutos] = useState<Record<string, any>>({})
  const [gerado, setGerado] = useState(false)

  useEffect(() => {
    async function init() {
      const operadorStr = localStorage.getItem("operador")
      if (operadorStr) {
        const op = JSON.parse(operadorStr)
        setEmpresaId(op.empresa_id)
        const { data } = await supabase.from("filiais").select("id, nome, codigo").eq("empresa_id", op.empresa_id).eq("ativa", true).order("codigo")
        setFiliais(data || [])
      }
    }
    init()
  }, [])

  const gerarRelatorio = useCallback(async () => {
    if (!empresaId) return
    setLoading(true)
    setGerado(false)
    try {
      const params = new URLSearchParams({
        empresa_id: empresaId,
        filial_id: filialSelecionada,
        data_inicio: dataInicio,
        data_fim: dataFim,
        tipo: tipoRelatorio,
      })
      const res = await fetch(`/api/relatorios/vendas?${params}`)
      const data = await res.json()
      if (data.error) {
        alert(`Erro: ${data.error}`)
        return
      }
      setVendas(data.vendas || [])
      setProdutos(data.produtos || {})
      if (data.filiais) setFiliais(data.filiais || [])
      setGerado(true)
    } catch (err: any) {
      console.error("Erro ao gerar relatorio:", err)
      alert(`Erro ao gerar relatorio: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }, [empresaId, filialSelecionada, dataInicio, dataFim, tipoRelatorio])

  // --- CALCULO POR PDV ---
  function calcularRelatorioPDV() {
    const porPDV = new Map<string, { pdv: string, filial: string, formas: Map<string, number>, cupons: number, horas: Set<string> }>()
    for (const v of vendas) {
      const pdvKey = v.caixa_id || "sem-caixa"
      const pdvNum = v.caixas?.numero ? `PDV ${String(v.caixas.numero).padStart(2, "0")}` : "Sem PDV"
      const filialNome = v.filiais?.nome || "Sem Filial"
      if (!porPDV.has(pdvKey)) porPDV.set(pdvKey, { pdv: pdvNum, filial: filialNome, formas: new Map(), cupons: 0, horas: new Set() })
      const reg = porPDV.get(pdvKey)!
      reg.cupons++
      const h = new Date(v.data_venda).toISOString().slice(0, 13)
      reg.horas.add(h)
      for (const pg of v.vendas_pagamentos || []) {
        const forma = pg.formas_pagamento?.descricao || "Outros"
        const val = (pg.valor || 0) - (pg.troco || 0)
        reg.formas.set(forma, (reg.formas.get(forma) || 0) + val)
      }
    }
    return Array.from(porPDV.values()).map(r => {
      const total = Array.from(r.formas.values()).reduce((a, b) => a + b, 0)
      return { ...r, total, media: r.cupons > 0 ? total / r.cupons : 0, mediaHora: r.horas.size > 0 ? total / r.horas.size : 0, formasArr: Array.from(r.formas.entries()) }
    })
  }

  // --- CALCULO POR PRODUTOS ---
  function calcularRelatorioProdutos() {
    const porProd = new Map<string, { codigo: string, barras: string, descricao: string, qtd: number, custoTotal: number, vendaTotal: number }>()
    for (const v of vendas) {
      const descontoPerc = v.valor_subtotal > 0 ? (v.valor_desconto || 0) / v.valor_subtotal : 0
      for (const item of v.vendas_itens || []) {
        if (item.cancelado) continue
        const pid = item.produto_id || item.codigo_produto || "sem-id"
        const prod = produtos[item.produto_id] || {}
        if (!porProd.has(pid)) porProd.set(pid, { codigo: prod.codigo_barras || item.codigo_produto || "-", barras: prod.codigo_barras || "-", descricao: prod.descricao || item.descricao_produto || "Produto", qtd: 0, custoTotal: 0, vendaTotal: 0 })
        const r = porProd.get(pid)!
        r.qtd += item.quantidade || 0
        r.custoTotal += (item.custo_final || prod.custo_final || prod.preco_custo || 0) * (item.quantidade || 0)
        const vendaItem = item.preco_final || item.preco_total || 0
        r.vendaTotal += vendaItem - (vendaItem * descontoPerc)
      }
    }
    return Array.from(porProd.values()).map(r => ({
      ...r,
      lucro: r.vendaTotal - r.custoTotal,
      margem: r.vendaTotal > 0 ? ((r.vendaTotal - r.custoTotal) / r.vendaTotal) * 100 : 0,
    })).sort((a, b) => b.vendaTotal - a.vendaTotal)
  }

  // --- CALCULO POR SUBGRUPOS ---
  function calcularRelatorioSubgrupos() {
    const porSub = new Map<string, { subgrupo: string, itens: Map<string, { barras: string, descricao: string, qtd: number, custoTotal: number, vendaTotal: number }> }>()
    for (const v of vendas) {
      const descontoPerc = v.valor_subtotal > 0 ? (v.valor_desconto || 0) / v.valor_subtotal : 0
      for (const item of v.vendas_itens || []) {
        if (item.cancelado) continue
        const prod = produtos[item.produto_id] || {}
        const subNome = prod.subgrupos?.descricao || "Sem Subgrupo"
        const subKey = prod.subgrupo_id || "sem"
        if (!porSub.has(subKey)) porSub.set(subKey, { subgrupo: subNome, itens: new Map() })
        const sub = porSub.get(subKey)!
        const pid = item.produto_id || "sem"
        if (!sub.itens.has(pid)) sub.itens.set(pid, { barras: prod.codigo_barras || "-", descricao: prod.descricao || item.descricao_produto || "-", qtd: 0, custoTotal: 0, vendaTotal: 0 })
        const r = sub.itens.get(pid)!
        r.qtd += item.quantidade || 0
        r.custoTotal += (item.custo_final || prod.custo_final || prod.preco_custo || 0) * (item.quantidade || 0)
        const vendaItem = item.preco_final || item.preco_total || 0
        r.vendaTotal += vendaItem - (vendaItem * descontoPerc)
      }
    }
    return Array.from(porSub.values()).map(s => {
      const itensArr = Array.from(s.itens.values()).map(i => ({ ...i, lucro: i.vendaTotal - i.custoTotal, margem: i.vendaTotal > 0 ? ((i.vendaTotal - i.custoTotal) / i.vendaTotal) * 100 : 0 }))
      const totalCusto = itensArr.reduce((a, b) => a + b.custoTotal, 0)
      const totalVenda = itensArr.reduce((a, b) => a + b.vendaTotal, 0)
      return { subgrupo: s.subgrupo, itens: itensArr, totalCusto, totalVenda, lucro: totalVenda - totalCusto, margem: totalVenda > 0 ? ((totalVenda - totalCusto) / totalVenda) * 100 : 0 }
    }).sort((a, b) => b.totalVenda - a.totalVenda)
  }

  // --- CALCULO POR FORMA DE PAGAMENTO ---
  function calcularRelatorioPagamentos() {
    const porForma = new Map<string, { forma: string, valor: number, custoTotal: number, cupons: number }>()
    for (const v of vendas) {
      // Custo total deste cupom
      let custoVenda = 0
      for (const item of v.vendas_itens || []) {
        if (item.cancelado) continue
        const prod = produtos[item.produto_id] || {}
        custoVenda += (item.custo_final || prod.custo_final || prod.preco_custo || 0) * (item.quantidade || 0)
      }
      // Distribuir custo proporcionalmente pelas formas de pagamento
      const totalPag = (v.vendas_pagamentos || []).reduce((a: number, p: any) => a + (p.valor || 0) - (p.troco || 0), 0)
      for (const pg of v.vendas_pagamentos || []) {
        const forma = pg.formas_pagamento?.descricao || "Outros"
        const val = (pg.valor || 0) - (pg.troco || 0)
        const proporcao = totalPag > 0 ? val / totalPag : 0
        if (!porForma.has(forma)) porForma.set(forma, { forma, valor: 0, custoTotal: 0, cupons: 0 })
        const r = porForma.get(forma)!
        r.valor += val
        r.custoTotal += custoVenda * proporcao
        r.cupons++
      }
    }
    return Array.from(porForma.values()).map(r => ({
      ...r,
      lucro: r.valor - r.custoTotal,
      margem: r.valor > 0 ? ((r.valor - r.custoTotal) / r.valor) * 100 : 0,
    })).sort((a, b) => b.valor - a.valor)
  }

  // --- CALCULO POR HORARIO ---
  function calcularRelatorioHorario() {
    const porHora = new Map<number, { hora: number, itens: number, cupons: number, custoTotal: number, vendaTotal: number }>()
    for (let h = 0; h < 24; h++) porHora.set(h, { hora: h, itens: 0, cupons: 0, custoTotal: 0, vendaTotal: 0 })
    for (const v of vendas) {
      const hora = new Date(v.data_venda).getHours()
      const reg = porHora.get(hora)!
      reg.cupons++
      reg.vendaTotal += v.valor_total || 0
      for (const item of v.vendas_itens || []) {
        if (item.cancelado) continue
        reg.itens += item.quantidade || 0
        const prod = produtos[item.produto_id] || {}
        reg.custoTotal += (item.custo_final || prod.custo_final || prod.preco_custo || 0) * (item.quantidade || 0)
      }
    }
    return Array.from(porHora.values()).filter(r => r.cupons > 0).map(r => ({
      ...r,
      lucro: r.vendaTotal - r.custoTotal,
      margem: r.vendaTotal > 0 ? ((r.vendaTotal - r.custoTotal) / r.vendaTotal) * 100 : 0,
    }))
  }

  // --- CALCULO POR CUPOM ---
  function calcularRelatorioCupom() {
    return vendas.map(v => {
      // Calcular custo total do cupom
      let custoTotal = 0
      let qtdItens = 0
      for (const item of v.vendas_itens || []) {
        if (item.cancelado) continue
        const prod = produtos[item.produto_id] || {}
        custoTotal += (item.custo_final || prod.custo_final || prod.preco_custo || 0) * (item.quantidade || 0)
        qtdItens += item.quantidade || 0
      }
      
      // Formas de pagamento
      const formas = (v.vendas_pagamentos || []).map((pg: any) => ({
        forma: pg.formas_pagamento?.descricao || "Outros",
        valor: (pg.valor || 0) - (pg.troco || 0)
      }))
      
      const valorTotal = v.valor_total || 0
      const lucro = valorTotal - custoTotal
      
      return {
        id: v.id,
        numeroCupom: v.numero_cupom || "-",
        data: new Date(v.data_venda).toLocaleDateString("pt-BR"),
        hora: new Date(v.data_venda).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
        filial: v.filiais?.nome || "Sem Filial",
        pdv: v.caixas?.numero ? `PDV ${String(v.caixas.numero).padStart(2, "0")}` : "Sem PDV",
        operador: v.operadores?.nome || "-",
        qtdItens,
        subtotal: v.valor_subtotal || 0,
        desconto: v.valor_desconto || 0,
        acrescimo: v.valor_acrescimo || 0,
        valorTotal,
        custoTotal,
        lucro,
        margem: valorTotal > 0 ? (lucro / valorTotal) * 100 : 0,
        formas,
        status: v.status,
      }
    }).sort((a, b) => {
      // Ordenar por data/hora decrescente
      const dateA = new Date(a.data.split("/").reverse().join("-") + "T" + a.hora)
      const dateB = new Date(b.data.split("/").reverse().join("-") + "T" + b.hora)
      return dateB.getTime() - dateA.getTime()
    })
  }

  // --- CALCULO POR DIA ---
  function calcularRelatorioDia() {
    const porDia = new Map<string, { data: string, dataFormatada: string, diaSemana: string, itens: number, cupons: number, custoTotal: number, vendaTotal: number }>()
    const diasSemana = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]
    
    for (const v of vendas) {
      const dataVenda = new Date(v.data_venda)
      const dataKey = dataVenda.toISOString().split("T")[0] // YYYY-MM-DD
      const dataFormatada = dataVenda.toLocaleDateString("pt-BR") // DD/MM/YYYY
      const diaSemana = diasSemana[dataVenda.getDay()]
      
      if (!porDia.has(dataKey)) {
        porDia.set(dataKey, { data: dataKey, dataFormatada, diaSemana, itens: 0, cupons: 0, custoTotal: 0, vendaTotal: 0 })
      }
      
      const reg = porDia.get(dataKey)!
      reg.cupons++
      reg.vendaTotal += v.valor_total || 0
      
      for (const item of v.vendas_itens || []) {
        if (item.cancelado) continue
        reg.itens += item.quantidade || 0
        const prod = produtos[item.produto_id] || {}
        reg.custoTotal += (item.custo_final || prod.custo_final || prod.preco_custo || 0) * (item.quantidade || 0)
      }
    }
    
    return Array.from(porDia.values())
      .sort((a, b) => a.data.localeCompare(b.data))
      .map(r => ({
        ...r,
        lucro: r.vendaTotal - r.custoTotal,
        margem: r.vendaTotal > 0 ? ((r.vendaTotal - r.custoTotal) / r.vendaTotal) * 100 : 0,
        ticketMedio: r.cupons > 0 ? r.vendaTotal / r.cupons : 0,
      }))
  }

  const handleImprimir = () => {
    const filialNome = filialSelecionada === "todas"
      ? "Todas as Filiais"
      : filiais.find(f => f.id === filialSelecionada)?.nome || ""
    const tipoNome = tiposConfig.find(t => t.id === tipoRelatorio)?.label || ""
    const conteudo = document.getElementById("relatorio-resultado")
    if (!conteudo) return

    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    printWindow.document.write(`
      <html>
        <head>
          <title>Relatorio de Vendas - ${tipoNome}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: Arial, sans-serif; padding: 20px; font-size: 11px; color: #333; }
            .header { text-align: center; margin-bottom: 15px; border-bottom: 2px solid #333; padding-bottom: 10px; }
            .header h1 { font-size: 16px; margin-bottom: 4px; }
            .header p { font-size: 11px; color: #666; }
            .info { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 10px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 5px 8px; text-align: left; font-size: 10px; }
            th { background: #f0f0f0; font-weight: bold; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .total-row { background: #f8f8f8; font-weight: bold; }
            .text-green { color: #16a34a; }
            @media print {
              body { padding: 10px; }
              @page { margin: 10mm; size: landscape; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Relatorio de Vendas - ${tipoNome}</h1>
            <p>Filial: ${filialNome} | Periodo: ${dataInicio.split("-").reverse().join("/")} a ${dataFim.split("-").reverse().join("/")}</p>
            <p>${vendas.length} venda(s) | Impresso em: ${new Date().toLocaleString("pt-BR")}</p>
          </div>
          ${conteudo.innerHTML}
        </body>
      </html>
    `)
    printWindow.document.close()
    setTimeout(() => { printWindow.print() }, 300)
  }

  const tiposConfig = [
    { id: "pdv" as TipoRelatorio, label: "Por PDV", icon: ShoppingCart },
    { id: "produtos" as TipoRelatorio, label: "Por Produtos", icon: Package },
    { id: "subgrupos" as TipoRelatorio, label: "Por SubGrupos", icon: Layers },
    { id: "pagamentos" as TipoRelatorio, label: "Por Forma de Pagamento", icon: CreditCard },
    { id: "horario" as TipoRelatorio, label: "Por Horario", icon: Clock },
    { id: "dia" as TipoRelatorio, label: "Por Dia", icon: Calendar },
    { id: "cupom" as TipoRelatorio, label: "Por Cupom", icon: Receipt },
  ]

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard?module=2&level=submenus&submenu=5")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold">Relatorio de Vendas</h1>
              <p className="text-xs text-muted-foreground">Analise detalhada por periodo</p>
            </div>
          </div>
          <BarChart3 className="h-6 w-6 text-muted-foreground" />
        </div>
      </header>

      <main className="container mx-auto p-4 space-y-4">
        {/* FILTROS */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Filtros do Relatorio</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <Label className="text-xs">Filial</Label>
                <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as Filiais</SelectItem>
                    {filiais.map(f => (
                      <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Data Inicio</Label>
                <Input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Data Fim</Label>
                <Input type="date" value={dataFim} onChange={e => setDataFim(e.target.value)} />
              </div>
              <div className="flex items-end">
                <Button onClick={gerarRelatorio} disabled={loading} className="w-full">
                  {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Gerando...</> : <><FileText className="h-4 w-4 mr-2" />Gerar Relatorio</>}
                </Button>
              </div>
            </div>

            {/* Tipo de Relatorio - checklist unico */}
            <div>
              <Label className="text-xs mb-2 block">Tipo de Relatorio (selecione um)</Label>
              <div className="flex flex-wrap gap-2">
                {tiposConfig.map(t => {
                  const Icon = t.icon
                  return (
                    <button
                      key={t.id}
                      onClick={() => { setTipoRelatorio(t.id); setGerado(false) }}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all ${
                        tipoRelatorio === t.id
                          ? "bg-primary text-primary-foreground border-primary shadow-sm"
                          : "bg-card text-foreground border-border hover:bg-accent"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {t.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* RESULTADOS */}
        {gerado && (
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-sm">{tiposConfig.find(t => t.id === tipoRelatorio)?.label} - {vendas.length} venda(s)</CardTitle>
              <Button variant="outline" size="sm" onClick={handleImprimir}>
                <Printer className="h-4 w-4 mr-2" />
                Imprimir
              </Button>
            </CardHeader>
            <CardContent className="overflow-x-auto" id="relatorio-resultado">
              {tipoRelatorio === "pdv" && <TabelaPDV dados={calcularRelatorioPDV()} />}
              {tipoRelatorio === "produtos" && <TabelaProdutos dados={calcularRelatorioProdutos()} />}
              {tipoRelatorio === "subgrupos" && <TabelaSubgrupos dados={calcularRelatorioSubgrupos()} />}
              {tipoRelatorio === "pagamentos" && <TabelaPagamentos dados={calcularRelatorioPagamentos()} />}
              {tipoRelatorio === "horario" && <TabelaHorario dados={calcularRelatorioHorario()} />}
              {tipoRelatorio === "dia" && <TabelaDia dados={calcularRelatorioDia()} />}
              {tipoRelatorio === "cupom" && <TabelaCupom dados={calcularRelatorioCupom()} />}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}

// ===== TABELA POR PDV =====
function TabelaPDV({ dados }: { dados: any[] }) {
  const totalGeral = dados.reduce((a, d) => a + d.total, 0)
  const totalCupons = dados.reduce((a, d) => a + d.cupons, 0)
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>PDV</TableHead>
          <TableHead>Filial</TableHead>
          <TableHead className="text-right">Cupons</TableHead>
          <TableHead>Formas de Pagamento</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Media/Cupom</TableHead>
          <TableHead className="text-right">Media/Hora</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dados.map((d, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">{d.pdv}</TableCell>
            <TableCell className="text-xs">{d.filial}</TableCell>
            <TableCell className="text-right">{d.cupons}</TableCell>
            <TableCell>
              <div className="space-y-0.5">
                {d.formasArr.map(([f, v]: [string, number]) => (
                  <div key={f} className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{f}:</span>
                    <span className="font-mono">{fmt(v)}</span>
                  </div>
                ))}
              </div>
            </TableCell>
            <TableCell className="text-right font-bold">{fmt(d.total)}</TableCell>
            <TableCell className="text-right">{fmt(d.media)}</TableCell>
            <TableCell className="text-right">{fmt(d.mediaHora)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/50 font-bold">
          <TableCell colSpan={2}>TOTAL</TableCell>
          <TableCell className="text-right">{totalCupons}</TableCell>
          <TableCell />
          <TableCell className="text-right">{fmt(totalGeral)}</TableCell>
          <TableCell className="text-right">{totalCupons > 0 ? fmt(totalGeral / totalCupons) : "-"}</TableCell>
          <TableCell />
        </TableRow>
      </TableBody>
    </Table>
  )
}

// ===== TABELA POR PRODUTOS =====
function TabelaProdutos({ dados }: { dados: any[] }) {
  const totalCusto = dados.reduce((a, d) => a + d.custoTotal, 0)
  const totalVenda = dados.reduce((a, d) => a + d.vendaTotal, 0)
  const totalLucro = totalVenda - totalCusto
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Codigo</TableHead>
          <TableHead>Descricao</TableHead>
          <TableHead className="text-right">Qtd</TableHead>
          <TableHead className="text-right">Custo Total</TableHead>
          <TableHead className="text-right">Venda Total</TableHead>
          <TableHead className="text-right">Lucro</TableHead>
          <TableHead className="text-right">Margem</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dados.map((d, i) => (
          <TableRow key={i}>
            <TableCell className="font-mono text-xs">{d.codigo}</TableCell>
            <TableCell className="text-xs max-w-[200px] truncate">{d.descricao}</TableCell>
            <TableCell className="text-right">{d.qtd}</TableCell>
            <TableCell className="text-right font-mono text-xs">{fmt(d.custoTotal)}</TableCell>
            <TableCell className="text-right font-mono text-xs">{fmt(d.vendaTotal)}</TableCell>
            <TableCell className={`text-right font-mono text-xs ${d.lucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(d.lucro)}</TableCell>
            <TableCell className={`text-right text-xs ${d.margem >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(d.margem)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/50 font-bold">
          <TableCell colSpan={3}>TOTAL ({dados.length} produtos)</TableCell>
          <TableCell className="text-right">{fmt(totalCusto)}</TableCell>
          <TableCell className="text-right">{fmt(totalVenda)}</TableCell>
          <TableCell className={`text-right ${totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(totalLucro)}</TableCell>
          <TableCell className={`text-right ${totalVenda > 0 && totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{totalVenda > 0 ? fmtPct((totalLucro / totalVenda) * 100) : "-"}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}

// ===== TABELA POR SUBGRUPOS =====
function TabelaSubgrupos({ dados }: { dados: any[] }) {
  const totalCusto = dados.reduce((a, d) => a + d.totalCusto, 0)
  const totalVenda = dados.reduce((a, d) => a + d.totalVenda, 0)
  return (
    <div className="space-y-4">
      {dados.map((sub, i) => (
        <div key={i} className="border rounded-lg overflow-hidden">
          <div className="bg-muted px-3 py-2 flex items-center justify-between">
            <span className="font-bold text-sm">{sub.subgrupo}</span>
            <div className="flex gap-4 text-xs">
              <span>Custo: {fmt(sub.totalCusto)}</span>
              <span>Venda: {fmt(sub.totalVenda)}</span>
              <span className={sub.lucro >= 0 ? "text-green-600" : "text-red-600"}>Lucro: {fmt(sub.lucro)} ({fmtPct(sub.margem)})</span>
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cod. Barras</TableHead>
                <TableHead>Descricao</TableHead>
                <TableHead className="text-right">Qtd</TableHead>
                <TableHead className="text-right">Custo</TableHead>
                <TableHead className="text-right">Venda</TableHead>
                <TableHead className="text-right">Lucro</TableHead>
                <TableHead className="text-right">Margem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sub.itens.map((item: any, j: number) => (
                <TableRow key={j}>
                  <TableCell className="font-mono text-xs">{item.barras}</TableCell>
                  <TableCell className="text-xs max-w-[200px] truncate">{item.descricao}</TableCell>
                  <TableCell className="text-right">{item.qtd}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{fmt(item.custoTotal)}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{fmt(item.vendaTotal)}</TableCell>
                  <TableCell className={`text-right font-mono text-xs ${item.lucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(item.lucro)}</TableCell>
                  <TableCell className={`text-right text-xs ${item.margem >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(item.margem)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ))}
      <div className="bg-muted rounded-lg p-3 flex justify-between font-bold text-sm">
        <span>TOTAL GERAL</span>
        <div className="flex gap-6">
          <span>Custo: {fmt(totalCusto)}</span>
          <span>Venda: {fmt(totalVenda)}</span>
          <span className={totalVenda - totalCusto >= 0 ? "text-green-600" : "text-red-600"}>Lucro: {fmt(totalVenda - totalCusto)} ({totalVenda > 0 ? fmtPct(((totalVenda - totalCusto) / totalVenda) * 100) : "-"})</span>
        </div>
      </div>
    </div>
  )
}

// ===== TABELA POR FORMA DE PAGAMENTO =====
function TabelaPagamentos({ dados }: { dados: any[] }) {
  const totalValor = dados.reduce((a, d) => a + d.valor, 0)
  const totalCusto = dados.reduce((a, d) => a + d.custoTotal, 0)
  const totalLucro = totalValor - totalCusto
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Forma de Pagamento</TableHead>
          <TableHead className="text-right">Cupons</TableHead>
          <TableHead className="text-right">Custo Mercadorias</TableHead>
          <TableHead className="text-right">Valor Recebido</TableHead>
          <TableHead className="text-right">Lucro</TableHead>
          <TableHead className="text-right">Margem</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dados.map((d, i) => (
          <TableRow key={i}>
            <TableCell className="font-medium">{d.forma}</TableCell>
            <TableCell className="text-right">{d.cupons}</TableCell>
            <TableCell className="text-right font-mono text-xs">{fmt(d.custoTotal)}</TableCell>
            <TableCell className="text-right font-mono font-bold">{fmt(d.valor)}</TableCell>
            <TableCell className={`text-right font-mono ${d.lucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(d.lucro)}</TableCell>
            <TableCell className={`text-right ${d.margem >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(d.margem)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/50 font-bold">
          <TableCell>TOTAL</TableCell>
          <TableCell className="text-right">{dados.reduce((a, d) => a + d.cupons, 0)}</TableCell>
          <TableCell className="text-right">{fmt(totalCusto)}</TableCell>
          <TableCell className="text-right">{fmt(totalValor)}</TableCell>
          <TableCell className={`text-right ${totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(totalLucro)}</TableCell>
          <TableCell className={`text-right ${totalValor > 0 && totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{totalValor > 0 ? fmtPct((totalLucro / totalValor) * 100) : "-"}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}

// ===== TABELA POR HORARIO =====
function TabelaHorario({ dados }: { dados: any[] }) {
  const totalItens = dados.reduce((a, d) => a + d.itens, 0)
  const totalCupons = dados.reduce((a, d) => a + d.cupons, 0)
  const totalCusto = dados.reduce((a, d) => a + d.custoTotal, 0)
  const totalVenda = dados.reduce((a, d) => a + d.vendaTotal, 0)
  const totalLucro = totalVenda - totalCusto
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Horario</TableHead>
          <TableHead className="text-right">Itens Vendidos</TableHead>
          <TableHead className="text-right">Cupons</TableHead>
          <TableHead className="text-right">Custo Total</TableHead>
          <TableHead className="text-right">Venda Total</TableHead>
          <TableHead className="text-right">Lucro</TableHead>
          <TableHead className="text-right">Margem</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dados.map((d) => (
          <TableRow key={d.hora}>
            <TableCell className="font-medium">{String(d.hora).padStart(2, "0")}:00 - {String(d.hora).padStart(2, "0")}:59</TableCell>
            <TableCell className="text-right">{d.itens}</TableCell>
            <TableCell className="text-right">{d.cupons}</TableCell>
            <TableCell className="text-right font-mono text-xs">{fmt(d.custoTotal)}</TableCell>
            <TableCell className="text-right font-mono">{fmt(d.vendaTotal)}</TableCell>
            <TableCell className={`text-right font-mono ${d.lucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(d.lucro)}</TableCell>
            <TableCell className={`text-right ${d.margem >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(d.margem)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/50 font-bold">
          <TableCell>TOTAL</TableCell>
          <TableCell className="text-right">{totalItens}</TableCell>
          <TableCell className="text-right">{totalCupons}</TableCell>
          <TableCell className="text-right">{fmt(totalCusto)}</TableCell>
          <TableCell className="text-right">{fmt(totalVenda)}</TableCell>
          <TableCell className={`text-right ${totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(totalLucro)}</TableCell>
          <TableCell className={`text-right ${totalVenda > 0 && totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{totalVenda > 0 ? fmtPct((totalLucro / totalVenda) * 100) : "-"}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}

// ===== TABELA POR DIA =====
function TabelaDia({ dados }: { dados: any[] }) {
  const totalItens = dados.reduce((a, d) => a + d.itens, 0)
  const totalCupons = dados.reduce((a, d) => a + d.cupons, 0)
  const totalCusto = dados.reduce((a, d) => a + d.custoTotal, 0)
  const totalVenda = dados.reduce((a, d) => a + d.vendaTotal, 0)
  const totalLucro = totalVenda - totalCusto
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Data</TableHead>
          <TableHead>Dia</TableHead>
          <TableHead className="text-right">Cupons</TableHead>
          <TableHead className="text-right">Itens</TableHead>
          <TableHead className="text-right">Custo Total</TableHead>
          <TableHead className="text-right">Venda Total</TableHead>
          <TableHead className="text-right">Ticket Medio</TableHead>
          <TableHead className="text-right">Lucro</TableHead>
          <TableHead className="text-right">Margem</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {dados.map((d) => (
          <TableRow key={d.data}>
            <TableCell className="font-medium">{d.dataFormatada}</TableCell>
            <TableCell className="text-muted-foreground text-sm">{d.diaSemana}</TableCell>
            <TableCell className="text-right">{d.cupons}</TableCell>
            <TableCell className="text-right">{d.itens}</TableCell>
            <TableCell className="text-right font-mono text-xs">{fmt(d.custoTotal)}</TableCell>
            <TableCell className="text-right font-mono font-bold">{fmt(d.vendaTotal)}</TableCell>
            <TableCell className="text-right font-mono text-xs">{fmt(d.ticketMedio)}</TableCell>
            <TableCell className={`text-right font-mono ${d.lucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(d.lucro)}</TableCell>
            <TableCell className={`text-right ${d.margem >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(d.margem)}</TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/50 font-bold">
          <TableCell colSpan={2}>TOTAL ({dados.length} dias)</TableCell>
          <TableCell className="text-right">{totalCupons}</TableCell>
          <TableCell className="text-right">{totalItens}</TableCell>
          <TableCell className="text-right">{fmt(totalCusto)}</TableCell>
          <TableCell className="text-right">{fmt(totalVenda)}</TableCell>
          <TableCell className="text-right">{totalCupons > 0 ? fmt(totalVenda / totalCupons) : "-"}</TableCell>
          <TableCell className={`text-right ${totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(totalLucro)}</TableCell>
          <TableCell className={`text-right ${totalVenda > 0 && totalLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{totalVenda > 0 ? fmtPct((totalLucro / totalVenda) * 100) : "-"}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}

// ===== TABELA POR CUPOM (Agrupada por PDV) =====
function TabelaCupom({ dados }: { dados: any[] }) {
  // Agrupar dados por PDV
  const dadosPorPDV: Record<string, any[]> = {}
  for (const d of dados) {
    const pdvKey = d.pdv || "Sem PDV"
    if (!dadosPorPDV[pdvKey]) dadosPorPDV[pdvKey] = []
    dadosPorPDV[pdvKey].push(d)
  }
  
  // Ordenar PDVs (PDV 01, PDV 02, etc)
  const pdvsOrdenados = Object.keys(dadosPorPDV).sort((a, b) => {
    const numA = parseInt(a.replace(/\D/g, "")) || 0
    const numB = parseInt(b.replace(/\D/g, "")) || 0
    return numA - numB
  })
  
  // Totais gerais
  const totalGeralVenda = dados.reduce((a, d) => a + d.valorTotal, 0)
  const totalGeralCusto = dados.reduce((a, d) => a + d.custoTotal, 0)
  const totalGeralDesconto = dados.reduce((a, d) => a + d.desconto, 0)
  const totalGeralLucro = totalGeralVenda - totalGeralCusto
  const totalGeralItens = dados.reduce((a, d) => a + d.qtdItens, 0)
  
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Cupom</TableHead>
          <TableHead>Data</TableHead>
          <TableHead>Hora</TableHead>
          <TableHead>Operador</TableHead>
          <TableHead className="text-right">Itens</TableHead>
          <TableHead className="text-right">Subtotal</TableHead>
          <TableHead className="text-right">Desconto</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>Pagamento</TableHead>
          <TableHead className="text-right">Custo</TableHead>
          <TableHead className="text-right">Lucro</TableHead>
          <TableHead className="text-right">Margem</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {pdvsOrdenados.map((pdv) => {
          const cuponsPDV = dadosPorPDV[pdv]
          const subtotalPDV = cuponsPDV.reduce((a, d) => a + d.valorTotal, 0)
          const custoPDV = cuponsPDV.reduce((a, d) => a + d.custoTotal, 0)
          const descontoPDV = cuponsPDV.reduce((a, d) => a + d.desconto, 0)
          const lucroPDV = subtotalPDV - custoPDV
          const itensPDV = cuponsPDV.reduce((a, d) => a + d.qtdItens, 0)
          
          return (
            <React.Fragment key={pdv}>
              {/* Cabecalho do PDV */}
              <TableRow className="bg-blue-50 dark:bg-blue-950">
                <TableCell colSpan={12} className="font-bold text-blue-700 dark:text-blue-300">
                  {pdv} - {cuponsPDV[0]?.filial || ""}
                </TableCell>
              </TableRow>
              
              {/* Cupons do PDV */}
              {cuponsPDV.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium font-mono">{d.numeroCupom}</TableCell>
                  <TableCell>{d.data}</TableCell>
                  <TableCell className="text-muted-foreground">{d.hora}</TableCell>
                  <TableCell className="text-xs">{d.operador}</TableCell>
                  <TableCell className="text-right">{d.qtdItens}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{fmt(d.subtotal)}</TableCell>
                  <TableCell className="text-right font-mono text-xs text-red-600">{d.desconto > 0 ? `-${fmt(d.desconto)}` : "-"}</TableCell>
                  <TableCell className="text-right font-mono font-bold">{fmt(d.valorTotal)}</TableCell>
                  <TableCell className="text-xs">
                    {d.formas.map((f: any, i: number) => (
                      <div key={i}>{f.forma}: {fmt(f.valor)}</div>
                    ))}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs">{fmt(d.custoTotal)}</TableCell>
                  <TableCell className={`text-right font-mono ${d.lucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(d.lucro)}</TableCell>
                  <TableCell className={`text-right ${d.margem >= 0 ? "text-green-600" : "text-red-600"}`}>{fmtPct(d.margem)}</TableCell>
                </TableRow>
              ))}
              
              {/* Subtotal do PDV */}
              <TableRow className="bg-blue-100/50 dark:bg-blue-900/30 font-semibold border-b-2 border-blue-200">
                <TableCell colSpan={4}>Subtotal {pdv} ({cuponsPDV.length} cupons)</TableCell>
                <TableCell className="text-right">{itensPDV}</TableCell>
                <TableCell className="text-right">{fmt(subtotalPDV + descontoPDV)}</TableCell>
                <TableCell className="text-right text-red-600">{descontoPDV > 0 ? `-${fmt(descontoPDV)}` : "-"}</TableCell>
                <TableCell className="text-right">{fmt(subtotalPDV)}</TableCell>
                <TableCell></TableCell>
                <TableCell className="text-right">{fmt(custoPDV)}</TableCell>
                <TableCell className={`text-right ${lucroPDV >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(lucroPDV)}</TableCell>
                <TableCell className={`text-right ${subtotalPDV > 0 && lucroPDV >= 0 ? "text-green-600" : "text-red-600"}`}>{subtotalPDV > 0 ? fmtPct((lucroPDV / subtotalPDV) * 100) : "-"}</TableCell>
              </TableRow>
            </React.Fragment>
          )
        })}
        
        {/* TOTAL GERAL */}
        <TableRow className="bg-muted font-bold text-base">
          <TableCell colSpan={4}>TOTAL GERAL ({dados.length} cupons - {pdvsOrdenados.length} PDVs)</TableCell>
          <TableCell className="text-right">{totalGeralItens}</TableCell>
          <TableCell className="text-right">{fmt(totalGeralVenda + totalGeralDesconto)}</TableCell>
          <TableCell className="text-right text-red-600">{totalGeralDesconto > 0 ? `-${fmt(totalGeralDesconto)}` : "-"}</TableCell>
          <TableCell className="text-right">{fmt(totalGeralVenda)}</TableCell>
          <TableCell></TableCell>
          <TableCell className="text-right">{fmt(totalGeralCusto)}</TableCell>
          <TableCell className={`text-right ${totalGeralLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(totalGeralLucro)}</TableCell>
          <TableCell className={`text-right ${totalGeralVenda > 0 && totalGeralLucro >= 0 ? "text-green-600" : "text-red-600"}`}>{totalGeralVenda > 0 ? fmtPct((totalGeralLucro / totalGeralVenda) * 100) : "-"}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  )
}
