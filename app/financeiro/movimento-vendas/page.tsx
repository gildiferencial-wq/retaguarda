"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ArrowLeft, Receipt, ShoppingCart, TrendingUp, Package, Eye, X, FileText, Search, Printer } from "lucide-react"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import Link from "next/link"
import { format, startOfMonth, endOfMonth } from "date-fns"

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface Caixa {
  id: string
  numero: number
  filial_id: string
}

interface VendaPorFormaPagamento {
  forma_pagamento: string
  total: number
  quantidade: number
}

interface ResumoVendas {
  filial_id: string
  filial_nome: string
  filial_codigo: string
  total_vendas: number
  total_tickets: number
  media_ticket: number
  total_itens: number
  media_item: number
  formas_pagamento: VendaPorFormaPagamento[]
}

interface ItemVendido {
  produto_id: string
  produto_nome: string
  quantidade: number
  valor_total: number
}

interface CupomVenda {
  id: string
  numero_venda: number
  data_venda: string
  valor_total: number
  operador_nome: string
  caixa_numero: number
  filial_nome: string
  forma_pagamento: string
}

export default function MovimentoVendasPage() {
  useBlockBrowserKeys()
  const [loading, setLoading] = useState(true)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [caixas, setCaixas] = useState<Caixa[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("todas")
  const [pdvSelecionado, setPdvSelecionado] = useState<string>("todos")
  const [dataInicio, setDataInicio] = useState(format(startOfMonth(new Date()), "yyyy-MM-dd"))
  const [dataFim, setDataFim] = useState(format(endOfMonth(new Date()), "yyyy-MM-dd"))
  const [resumos, setResumos] = useState<ResumoVendas[]>([])
  const [itensVendidos, setItensVendidos] = useState<ItemVendido[]>([])
  const [cupons, setCupons] = useState<CupomVenda[]>([])
  const [showItensDialog, setShowItensDialog] = useState(false)
  const [showCuponsDialog, setShowCuponsDialog] = useState(false)
  const [empresa, setEmpresa] = useState<{ nome: string; logo_url?: string } | null>(null)

  useEffect(() => {
    carregarDados()
  }, [dataInicio, dataFim, filialSelecionada, pdvSelecionado])

  // Filtrar caixas pela filial selecionada
  const caixasFiltrados = filialSelecionada === "todas" 
    ? caixas 
    : caixas.filter(c => c.filial_id === filialSelecionada)

  const carregarDados = async () => {
    setLoading(true)
    
    try {
      const params = new URLSearchParams({
        dataInicio,
        dataFim,
        filialId: filialSelecionada,
        pdvId: pdvSelecionado
      })
      
      const response = await fetch(`/api/relatorios/movimento-vendas?${params}`)
      
      if (!response.ok) {
        setLoading(false)
        return
      }
      
      const data = await response.json()
      
      setFiliais(data.filiais || [])
      setCaixas(data.caixas || [])
      
      // Buscar dados da empresa para o logo
      if (data.empresaId && !empresa) {
        const empresaRes = await fetch(`/api/empresas/${data.empresaId}`)
        if (empresaRes.ok) {
          const empresaData = await empresaRes.json()
          setEmpresa(empresaData)
        }
      }
      setResumos(data.resumos || [])
    } catch (error) {
      console.error("[v0] Erro ao carregar dados:", error)
    }
    
    setLoading(false)
  }

  const carregarItensVendidos = async () => {
    try {
      const response = await fetch("/api/relatorios/movimento-vendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataInicio,
          dataFim,
          filialId: filialSelecionada,
          pdvId: pdvSelecionado,
          tipo: "itens"
        })
      })
      
      if (!response.ok) {
        setShowItensDialog(true)
        return
      }
      
      const data = await response.json()
      setItensVendidos(data.itens || [])
    } catch (error) {
      console.error("[v0] Erro ao carregar itens:", error)
    }

    setShowItensDialog(true)
  }

  const carregarCupons = async () => {
    try {
      const response = await fetch("/api/relatorios/movimento-vendas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dataInicio,
          dataFim,
          filialId: filialSelecionada,
          pdvId: pdvSelecionado,
          tipo: "cupons"
        })
      })
      
      if (!response.ok) {
        setShowCuponsDialog(true)
        return
      }
      
      const data = await response.json()
      setCupons(data.cupons || [])
    } catch (error) {
      console.error("[v0] Erro ao carregar cupons:", error)
    }

    setShowCuponsDialog(true)
  }

  const formatCurrency = (value: number) => {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleString("pt-BR", { 
      day: "2-digit", 
      month: "2-digit", 
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    })
  }

  // Totais gerais - Math.round para evitar erro de ponto flutuante
  const totalGeral = resumos.reduce((acc, r) => acc + r.total_vendas, 0)
  const totalTickets = resumos.reduce((acc, r) => acc + r.total_tickets, 0)
  const totalItens = Math.round(resumos.reduce((acc, r) => acc + r.total_itens, 0))
  const mediaTicketGeral = totalTickets > 0 ? totalGeral / totalTickets : 0
  const mediaItemGeral = totalItens > 0 ? totalGeral / totalItens : 0

  // Função de impressão do relatório
  const imprimirRelatorio = () => {
    const dataInicioFormatada = new Date(dataInicio).toLocaleDateString("pt-BR")
    const dataFimFormatada = new Date(dataFim).toLocaleDateString("pt-BR")
    
    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Movimento de Vendas - ${dataInicioFormatada} a ${dataFimFormatada}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; font-size: 12px; }
          .header { display: flex; align-items: center; gap: 20px; margin-bottom: 20px; border-bottom: 2px solid #333; padding-bottom: 15px; }
          .logo { width: 80px; height: 80px; object-fit: contain; }
          .title { flex: 1; }
          .title h1 { margin: 0; font-size: 20px; color: #333; }
          .title p { margin: 5px 0 0; color: #666; font-size: 14px; }
          .periodo { text-align: right; font-size: 12px; color: #666; }
          .resumo-geral { display: grid; grid-template-columns: repeat(5, 1fr); gap: 15px; margin-bottom: 25px; }
          .resumo-box { border: 1px solid #ddd; padding: 12px; text-align: center; border-radius: 5px; }
          .resumo-box .label { font-size: 10px; color: #666; margin-bottom: 5px; }
          .resumo-box .value { font-size: 16px; font-weight: bold; color: #333; }
          .filial-section { margin-bottom: 25px; page-break-inside: avoid; }
          .filial-header { background: #f5f5f5; padding: 10px 15px; display: flex; justify-content: space-between; font-weight: bold; border-radius: 5px 5px 0 0; }
          .filial-content { border: 1px solid #ddd; border-top: none; padding: 15px; }
          .metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 15px; }
          .metric { background: #f9f9f9; padding: 10px; text-align: center; border-radius: 3px; }
          .metric .label { font-size: 10px; color: #666; }
          .metric .value { font-size: 14px; font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background: #f5f5f5; font-weight: bold; }
          .text-right { text-align: right; }
          .text-center { text-align: center; }
          .total-geral { font-size: 18px; font-weight: bold; color: #22c55e; }
          @media print {
            body { margin: 0; padding: 15px; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          ${empresa?.logo_url ? `<img src="${empresa.logo_url}" class="logo" alt="Logo" />` : ""}
          <div class="title">
            <h1>${empresa?.nome || "Empresa"}</h1>
            <p>Relatório de Movimento de Vendas${pdvSelecionado === "por_pdv" ? " - Por PDV" : ""}</p>
          </div>
          <div class="periodo">
            <strong>Período:</strong><br/>
            ${dataInicioFormatada} a ${dataFimFormatada}
          </div>
        </div>

        <div class="resumo-geral">
          <div class="resumo-box">
            <div class="label">TOTAL VENDAS</div>
            <div class="value total-geral">${formatCurrency(totalGeral)}</div>
          </div>
          <div class="resumo-box">
            <div class="label">TOTAL TICKETS</div>
            <div class="value">${totalTickets}</div>
          </div>
          <div class="resumo-box">
            <div class="label">MÉDIA/TICKET</div>
            <div class="value">${formatCurrency(mediaTicketGeral)}</div>
          </div>
          <div class="resumo-box">
            <div class="label">ITENS VENDIDOS</div>
            <div class="value">${totalItens}</div>
          </div>
          <div class="resumo-box">
            <div class="label">MÉDIA/ITEM</div>
            <div class="value">${formatCurrency(mediaItemGeral)}</div>
          </div>
        </div>

        ${resumos.map(resumo => `
          <div class="filial-section">
            <div class="filial-header">
              <span>${resumo.filial_codigo} - ${resumo.filial_nome}</span>
              <span style="color: #22c55e;">${formatCurrency(resumo.total_vendas)}</span>
            </div>
            <div class="filial-content">
              <div class="metrics">
                <div class="metric">
                  <div class="label">Tickets</div>
                  <div class="value">${resumo.total_tickets}</div>
                </div>
                <div class="metric">
                  <div class="label">Média/Ticket</div>
                  <div class="value">${formatCurrency(resumo.media_ticket)}</div>
                </div>
                <div class="metric">
                  <div class="label">Itens</div>
                  <div class="value">${Math.round(resumo.total_itens)}</div>
                </div>
                <div class="metric">
                  <div class="label">Média/Item</div>
                  <div class="value">${formatCurrency(resumo.media_item)}</div>
                </div>
              </div>
              
              <h4 style="margin: 15px 0 10px;">Formas de Pagamento</h4>
              <table>
                <thead>
                  <tr>
                    <th>Forma de Pagamento</th>
                    <th class="text-center">Quantidade</th>
                    <th class="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  ${resumo.formas_pagamento.map(fp => `
                    <tr>
                      <td>${fp.forma_pagamento}</td>
                      <td class="text-center">${fp.quantidade}</td>
                      <td class="text-right"><strong>${formatCurrency(fp.total)}</strong></td>
                    </tr>
                  `).join("")}
                </tbody>
              </table>
            </div>
          </div>
        `).join("")}

        <div style="margin-top: 30px; padding-top: 15px; border-top: 1px solid #ddd; text-align: center; font-size: 10px; color: #999;">
          Relatório gerado em ${new Date().toLocaleString("pt-BR")}
        </div>
      </body>
      </html>
    `

    printWindow.document.write(html)
    printWindow.document.close()
    printWindow.onload = () => {
      printWindow.print()
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-4">
              <Link href="/financeiro">
                <Button variant="ghost" size="icon">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Movimento de Vendas</h1>
                <p className="text-sm text-gray-500">Relatório de vendas por filial, PDV e finalizadora</p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={filialSelecionada} onValueChange={(v) => { setFilialSelecionada(v); setPdvSelecionado("todos") }}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Filial" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas Filiais</SelectItem>
                  {filiais.map((filial) => (
                    <SelectItem key={filial.id} value={filial.id}>
                      {filial.codigo} - {filial.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={pdvSelecionado} onValueChange={setPdvSelecionado}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="PDV" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos PDV</SelectItem>
                  <SelectItem value="por_pdv">Por PDV</SelectItem>
                </SelectContent>
              </Select>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="border rounded-md px-3 py-2 w-36"
              />
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="border rounded-md px-3 py-2 w-36"
              />
              <Button 
                onClick={() => carregarDados()} 
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Search className="h-4 w-4 mr-2" />
                Filtrar
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {/* Cards de Resumo Geral */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <Card className="bg-green-50 border-green-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-green-700 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Total Vendas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-green-700">{formatCurrency(totalGeral)}</span>
            </CardContent>
          </Card>

          <Card className="bg-blue-50 border-blue-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-blue-700 flex items-center gap-2">
                <Receipt className="h-4 w-4" />
                Total Tickets
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-blue-700">{totalTickets}</span>
            </CardContent>
          </Card>

          <Card className="bg-purple-50 border-purple-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-purple-700 flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                Média por Ticket
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-purple-700">{formatCurrency(mediaTicketGeral)}</span>
            </CardContent>
          </Card>

          <Card className="bg-orange-50 border-orange-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-orange-700 flex items-center gap-2">
                <Package className="h-4 w-4" />
                Itens Vendidos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-orange-700">{totalItens}</span>
            </CardContent>
          </Card>

          <Card className="bg-teal-50 border-teal-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-teal-700 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Média por Item
              </CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold text-teal-700">{formatCurrency(mediaItemGeral)}</span>
            </CardContent>
          </Card>
        </div>

        {/* Botões Ver Itens e Ver Cupons */}
        <div className="mb-6 flex gap-3">
          <Button onClick={carregarItensVendidos} variant="outline" className="bg-transparent">
            <Eye className="h-4 w-4 mr-2" />
            Ver Itens Vendidos
          </Button>
          <Button onClick={carregarCupons} variant="outline" className="bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100">
            <FileText className="h-4 w-4 mr-2" />
            Ver Cupons
          </Button>
          <Button 
            onClick={imprimirRelatorio} 
            variant="outline" 
            className="bg-gray-50 border-gray-300 text-gray-700 hover:bg-gray-100"
            disabled={resumos.length === 0}
          >
            <Printer className="h-4 w-4 mr-2" />
            Imprimir Relatório
          </Button>
        </div>

        {/* Resumo por Filial */}
        {loading ? (
          <Card>
            <CardContent className="py-10 text-center text-gray-500">
              Carregando dados...
            </CardContent>
          </Card>
        ) : resumos.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-gray-500">
              Nenhuma venda encontrada no período selecionado.
            </CardContent>
          </Card>
        ) : (
          resumos.map((resumo) => (
            <Card key={resumo.filial_id} className="mb-6">
              <CardHeader className="bg-gray-100">
                <CardTitle className="flex items-center justify-between">
                  <span>{resumo.filial_codigo} - {resumo.filial_nome}</span>
                  <span className="text-green-600 font-bold">{formatCurrency(resumo.total_vendas)}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="grid grid-cols-4 gap-4 mb-4 text-center">
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-sm text-gray-500">Tickets</p>
                    <p className="text-xl font-bold">{resumo.total_tickets}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-sm text-gray-500">Média/Ticket</p>
                    <p className="text-xl font-bold">{formatCurrency(resumo.media_ticket)}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-sm text-gray-500">Itens</p>
                    <p className="text-xl font-bold">{Math.round(resumo.total_itens)}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded">
                    <p className="text-sm text-gray-500">Média/Item</p>
                    <p className="text-xl font-bold">{formatCurrency(resumo.media_item)}</p>
                  </div>
                </div>

                <h4 className="font-semibold mb-2">Formas de Pagamento</h4>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Forma de Pagamento</TableHead>
                      <TableHead className="text-center">Quantidade</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {resumo.formas_pagamento.map((fp, idx) => (
                      <TableRow key={idx}>
                        <TableCell>{fp.forma_pagamento}</TableCell>
                        <TableCell className="text-center">{fp.quantidade}</TableCell>
                        <TableCell className="text-right font-semibold">{formatCurrency(fp.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))
        )}
      </main>

      {/* Modal Customizado de Itens Vendidos - Full Width */}
      {showItensDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-2xl w-[95vw] max-w-6xl max-h-[85vh] overflow-hidden flex flex-col">
            <div className="bg-blue-600 text-white px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold">Itens Vendidos no Período (Curva ABC)</h2>
              <button 
                onClick={() => setShowItensDialog(false)}
                className="text-white hover:bg-blue-700 rounded-full p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-4">
              <table className="w-full border-collapse">
                <thead className="bg-gray-100 sticky top-0">
                  <tr>
                    <th className="p-3 text-left font-semibold border-b w-[50%]">Produto</th>
                    <th className="p-3 text-center font-semibold border-b w-[25%]">Quantidade</th>
                    <th className="p-3 text-right font-semibold border-b w-[25%]">Valor Total</th>
                  </tr>
                </thead>
                <tbody>
                  {itensVendidos.map((item, index) => (
                    <tr key={item.produto_id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="p-3 font-medium border-b">{item.produto_nome}</td>
                      <td className="p-3 text-center font-bold text-blue-600 border-b">{item.quantidade}</td>
                      <td className="p-3 text-right font-bold text-green-600 border-b">{formatCurrency(item.valor_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="bg-gray-100 px-6 py-3 flex justify-between items-center border-t">
              <span className="text-sm text-gray-600">{itensVendidos.length} produto(s) encontrado(s)</span>
              <Button onClick={() => setShowItensDialog(false)}>Fechar</Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Cupons - Relatório Analítico */}
      {showCuponsDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="bg-white rounded-lg shadow-2xl w-[95vw] max-w-6xl max-h-[85vh] overflow-hidden flex flex-col">
            <div className="bg-green-600 text-white px-6 py-4 flex justify-between items-center">
              <h2 className="text-xl font-bold">Cupons do Período (Relatório Analítico)</h2>
              <button 
                onClick={() => setShowCuponsDialog(false)}
                className="text-white hover:bg-green-700 rounded-full p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-4">
              <table className="w-full border-collapse">
                <thead className="bg-gray-100 sticky top-0">
                  <tr>
                    <th className="p-3 text-left font-semibold border-b">Cupom</th>
                    <th className="p-3 text-left font-semibold border-b">Data/Hora</th>
                    <th className="p-3 text-left font-semibold border-b">Filial</th>
                    <th className="p-3 text-center font-semibold border-b">PDV</th>
                    <th className="p-3 text-left font-semibold border-b">Operador</th>
                    <th className="p-3 text-left font-semibold border-b">Finalizadora</th>
                    <th className="p-3 text-right font-semibold border-b">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {cupons.map((cupom, index) => (
                    <tr key={cupom.id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="p-3 font-medium border-b text-blue-600">#{cupom.numero_venda}</td>
                      <td className="p-3 border-b text-sm">{formatDateTime(cupom.data_venda)}</td>
                      <td className="p-3 border-b text-sm">{cupom.filial_nome}</td>
                      <td className="p-3 text-center border-b font-medium">{cupom.caixa_numero}</td>
                      <td className="p-3 border-b text-sm">{cupom.operador_nome}</td>
                      <td className="p-3 border-b">
                        <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">
                          {cupom.forma_pagamento}
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold text-green-600 border-b">{formatCurrency(cupom.valor_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="bg-gray-100 px-6 py-3 flex justify-between items-center border-t">
              <span className="text-sm text-gray-600">{cupons.length} cupom(s) encontrado(s)</span>
              <div className="flex items-center gap-4">
                <span className="font-bold text-green-600">
                  Total: {formatCurrency(cupons.reduce((acc, c) => acc + c.valor_total, 0))}
                </span>
                <Button onClick={() => setShowCuponsDialog(false)}>Fechar</Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
