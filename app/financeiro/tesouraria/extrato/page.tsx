"use client"

import { useState, useEffect, useRef } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Printer, FileText, RefreshCw, TrendingUp, TrendingDown, Wallet } from "lucide-react"
import Link from "next/link"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"

interface Movimento {
  id: string
  tipo: string
  categoria: string
  valor: number
  origem: string
  destino: string
  descricao: string
  data_movimento: string
  hora_movimento: string
  local_cobranca_id?: string
}

interface LocalCobranca {
  id: string
  codigo: string
  nome: string
  saldo_inicial?: number
  saldo_atual?: number
  data_saldo_inicial?: string | null
  filial_id?: string
  compartilhado?: boolean
  ativo?: boolean
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

export default function ExtratoTesourariaPage({
  searchParams
  }: {
  searchParams: { local?: string; data?: string }
  }) {
  useBlockBrowserKeys()
  const [movimentos, setMovimentos] = useState<Movimento[]>([])
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("todas")
  const [locaisCobranca, setLocaisCobranca] = useState<LocalCobranca[]>([])
  const [locaisCobrancaFiltrados, setLocaisCobrancaFiltrados] = useState<LocalCobranca[]>([])
  const [localSelecionado, setLocalSelecionado] = useState<string>(searchParams.local || "")
  const [loading, setLoading] = useState(true)
  const dataParamInicio = searchParams.data || format(new Date(new Date().setDate(1)), "yyyy-MM-dd")
  const dataParamFim = searchParams.data || format(new Date(), "yyyy-MM-dd")
  const [dataInicio, setDataInicio] = useState(dataParamInicio)
  const [dataFim, setDataFim] = useState(dataParamFim)
  const [empresaNome, setEmpresaNome] = useState("")
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [saldoFilialExtrato, setSaldoFilialExtrato] = useState<{ saldo_inicial: number; saldo_atual: number; data_saldo_inicial: string | null } | null>(null)
  const [saldosPorFilial, setSaldosPorFilial] = useState<any[]>([])
  const printRef = useRef<HTMLDivElement>(null)


  const carregarDados = () => {
    // Function to handle data loading
    carregarMovimentos();
  }

  // Filtrar locais de cobrança quando filial muda
  useEffect(() => {
    const filtrados = locaisCobranca.filter((l) => {
      if (l.ativo === false) return false
      if (!filialSelecionada || filialSelecionada === "todas") return true
      if (l.compartilhado === true || l.compartilhado === null || l.compartilhado === undefined) return true
      if (!l.filial_id) return true
      if (l.filial_id === filialSelecionada) return true
      return false
    })
    setLocaisCobrancaFiltrados(filtrados)
    if (filtrados.length > 0) {
      if (localSelecionado && !filtrados.find(l => l.id === localSelecionado)) {
        setLocalSelecionado(filtrados[0]?.id || "")
      }
    } else {
      setLocaisCobrancaFiltrados(locaisCobranca)
    }
  }, [filialSelecionada, locaisCobranca])

  // Carregar dados iniciais
  useEffect(() => {
    carregarDadosIniciais()
  }, [])
  
  // Carregar movimentos quando filtros mudam
  useEffect(() => {
    if (empresaId && localSelecionado) {
      carregarMovimentos()
    }
  }, [dataInicio, dataFim, localSelecionado, empresaId, filialSelecionada])

  const carregarDadosIniciais = async () => {
    const supabase = createBrowserClient()
    
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      // Buscar empresa do usuário
      const { data: usuario } = await supabase
        .from("company_users")
        .select("empresa_id, empresas(razao_social)")
        .eq("user_id", user.id)
        .single()
      
      if (usuario) {
        setEmpresaId(usuario.empresa_id)
        setEmpresaNome((usuario.empresas as any)?.razao_social || "")
        
        // Buscar filiais da empresa
        const { data: filiaisData } = await supabase
          .from("filiais")
          .select("id, nome, codigo")
          .eq("empresa_id", usuario.empresa_id)
          .eq("ativa", true)
          .order("codigo")
        
        setFiliais(filiaisData || [])
        
        // Buscar locais de cobrança da empresa
        const { data: locais, error: locaisError } = await supabase
          .from("locais_cobranca")
          .select("id, codigo, nome, saldo_inicial, saldo_atual, data_saldo_inicial, filial_id, compartilhado, ativo")
          .eq("empresa_id", usuario.empresa_id)
          .eq("ativo", true)
          .order("codigo")
        
        if (locaisError) {
          console.error("Erro locais extrato:", locaisError.message)
        }
        
        setLocaisCobranca(locais || [])
        setLocaisCobrancaFiltrados(locais || [])
        
        // Buscar todos os saldos por filial (saldos_local_cobranca)
        if (locais && locais.length > 0) {
          const localIds = locais.map((l: any) => l.id)
          const { data: saldosData } = await supabase
            .from("saldos_local_cobranca")
            .select("local_cobranca_id, filial_id, saldo_inicial, saldo_atual, data_saldo_inicial")
            .in("local_cobranca_id", localIds)
          setSaldosPorFilial(saldosData || [])
        }
        
        // Selecionar filial automaticamente (primeira filial se houver)
        let filialInicial = "todas"
        if (filiaisData && filiaisData.length > 0) {
          filialInicial = filiaisData[0].id
          setFilialSelecionada(filialInicial)
        }
        
        // Filtrar locais pela filial selecionada
        const locaisFiltrados = (locais || []).filter((l: any) => {
          if (l.ativo === false) return false
          if (filialInicial === "todas") return true
          if (l.compartilhado === true || !l.filial_id) return true
          return l.filial_id === filialInicial
        })
        setLocaisCobrancaFiltrados(locaisFiltrados.length > 0 ? locaisFiltrados : locais || [])
        
        // Selecionar local do param ou primeiro local automaticamente
        let localInicial = ""
        if (searchParams.local && locais?.find(l => l.id === searchParams.local)) {
          localInicial = searchParams.local
        } else if (locaisFiltrados.length > 0) {
          localInicial = locaisFiltrados[0].id
        } else if (locais && locais.length > 0) {
          localInicial = locais[0].id
        }
        setLocalSelecionado(localInicial)
      }
    }
  }

  const carregarMovimentos = async () => {
    setLoading(true)
    const supabase = createBrowserClient()
    
    // Query movimentos filtrando por filial quando selecionada
    let query = supabase
      .from("movimentos_cobranca")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("local_cobranca_id", localSelecionado)
      .gte("data_movimento", `${dataInicio}T00:00:00`)
      .lte("data_movimento", `${dataFim}T23:59:59`)
    
    // Filtrar por filial para nao misturar movimentos entre filiais
    if (filialSelecionada && filialSelecionada !== "todas") {
      query = query.eq("filial_id", filialSelecionada)
    }
    
    const { data: movs } = await query.order("data_movimento", { ascending: true })
    
    // Buscar saldo da filial para o local selecionado
    if (filialSelecionada && filialSelecionada !== "todas" && localSelecionado) {
      const { data: saldoData } = await supabase
        .from("saldos_local_cobranca")
        .select("saldo_inicial, saldo_atual, data_saldo_inicial")
        .eq("local_cobranca_id", localSelecionado)
        .eq("filial_id", filialSelecionada)
        .maybeSingle()
      setSaldoFilialExtrato(saldoData || null)
    } else {
      setSaldoFilialExtrato(null)
    }
    
    // Mapear para o formato esperado (igual ao Movto das Contas)
    const movimentosMapeados = (movs || []).map((m: any) => ({
      id: m.id,
      tipo: m.tipo === "CREDITO" ? "entrada" : "saida",
      categoria: m.origem || "manual",
      valor: m.valor,
      origem: "",
      destino: "",
      descricao: m.descricao || "",
      data_movimento: m.data_movimento?.split("T")[0],
      hora_movimento: m.data_movimento ? format(new Date(m.data_movimento), "HH:mm:ss", { locale: ptBR }) : "",
      local_cobranca_id: m.local_cobranca_id
    }))
    
    setMovimentos(movimentosMapeados)
    setLoading(false)
  }

  const localAtualExtrato = locaisCobrancaFiltrados.find(l => l.id === localSelecionado)
  // Priorizar saldo da filial (saldos_local_cobranca) sobre saldo global
  const saldoInicialExtrato = saldoFilialExtrato?.saldo_inicial ?? localAtualExtrato?.saldo_inicial ?? 0

  const calcularSaldoAcumulado = () => {
    let saldo = saldoInicialExtrato
    return movimentos.map(mov => {
      if (mov.tipo === "entrada") {
        saldo += Number(mov.valor)
      } else {
        saldo -= Number(mov.valor)
      }
      return { ...mov, saldoAcumulado: saldo }
    })
  }

  const movimentosComSaldo = calcularSaldoAcumulado()
  
  const totais = {
    entradas: movimentos.filter(m => m.tipo === "entrada").reduce((acc, m) => acc + Number(m.valor), 0),
    saidas: movimentos.filter(m => m.tipo === "saida").reduce((acc, m) => acc + Number(m.valor), 0),
    saldoInicial: saldoInicialExtrato,
    saldoFinal: saldoInicialExtrato + movimentos.filter(m => m.tipo === "entrada").reduce((acc, m) => acc + Number(m.valor), 0) - movimentos.filter(m => m.tipo === "saida").reduce((acc, m) => acc + Number(m.valor), 0)
  }

  const handlePrint = () => {
    const printContent = printRef.current
    if (!printContent) return
    
    const printWindow = window.open("", "_blank")
    if (!printWindow) return
    
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Extrato de Tesouraria</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f5f5f5; }
            .header { text-align: center; margin-bottom: 20px; }
            .periodo { margin-bottom: 10px; color: #666; }
            .entrada { color: green; }
            .saida { color: red; }
            .totais { margin-top: 20px; background: #f9f9f9; padding: 15px; }
            .text-right { text-align: right; }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>${empresaNome}</h2>
            <h3>Extrato de Tesouraria</h3>
            <p class="periodo">Período: ${format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy")} a ${format(new Date(dataFim + "T12:00:00"), "dd/MM/yyyy")}</p>
          </div>
          
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Hora</th>
                <th>Tipo</th>
                <th>Categoria</th>
                <th>Descrição</th>
                <th class="text-right">Entrada</th>
                <th class="text-right">Saída</th>
                <th class="text-right">Saldo</th>
              </tr>
            </thead>
            <tbody>
              ${movimentosComSaldo.map(mov => `
                <tr>
                  <td>${format(new Date(mov.data_movimento + "T12:00:00"), "dd/MM/yyyy")}</td>
                  <td>${mov.hora_movimento?.slice(0, 5) || "-"}</td>
                  <td>${mov.tipo === "entrada" ? "Entrada" : "Saída"}</td>
                  <td>${mov.categoria?.replace(/_/g, " ") || "-"}</td>
                  <td>${mov.descricao || "-"}</td>
                  <td class="text-right entrada">${mov.tipo === "entrada" ? "R$ " + Number(mov.valor).toFixed(2) : ""}</td>
                  <td class="text-right saida">${mov.tipo === "saida" ? "R$ " + Number(mov.valor).toFixed(2) : ""}</td>
                  <td class="text-right">R$ ${mov.saldoAcumulado.toFixed(2)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          
          <div class="totais">
            <p><strong>Total de Entradas:</strong> <span class="entrada">R$ ${totais.entradas.toFixed(2)}</span></p>
            <p><strong>Total de Saídas:</strong> <span class="saida">R$ ${totais.saidas.toFixed(2)}</span></p>
            <p><strong>Saldo do Período:</strong> R$ ${(totais.entradas - totais.saidas).toFixed(2)}</p>
          </div>
          
          <p style="margin-top: 30px; font-size: 12px; color: #999;">
            Emitido em: ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}
          </p>
        </body>
      </html>
    `)
    
    printWindow.document.close()
    printWindow.print()
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header - Mesmo estilo do Movto das Contas */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/dashboard?module=8&level=submenus">
                <Button variant="ghost" size="icon">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="bg-emerald-500 p-2 rounded-lg">
                  <FileText className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Extrato de Tesouraria</h1>
                  <p className="text-sm text-muted-foreground">Relatório de movimentações</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {/* Filtro de Filial */}
              {filiais.length > 0 && (
                <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                  <SelectTrigger className="w-44">
                    <SelectValue placeholder="Todas Filiais" />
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
              )}
              {/* Filtro de Local de Cobrança */}
              <Select value={localSelecionado} onValueChange={setLocalSelecionado}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Selecione a conta" />
                </SelectTrigger>
                <SelectContent>
                  {locaisCobrancaFiltrados.map((local) => (
                    <SelectItem key={local.id} value={local.id}>
                      {local.codigo} - {local.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {/* Data Início */}
              <Input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-40"
              />
              {/* Data Fim */}
              <Input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="w-40"
              />
              <Button variant="outline" onClick={carregarMovimentos}>
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-2" />
                Imprimir
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">

        {/* Cards de Resumo - Igual ao Movto das Contas */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Saldo Inicial</p>
                  <p className="text-2xl font-bold">R$ {totais.saldoInicial.toFixed(2)}</p>
                </div>
                <Wallet className="h-8 w-8 text-gray-400" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-green-200 bg-green-50/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-600">Total Entradas</p>
                  <p className="text-2xl font-bold text-green-600">R$ {totais.entradas.toFixed(2)}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-red-200 bg-red-50/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-red-600">Total Saídas</p>
                  <p className="text-2xl font-bold text-red-600">R$ {totais.saidas.toFixed(2)}</p>
                </div>
                <TrendingDown className="h-8 w-8 text-red-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-blue-200 bg-blue-50/50">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-600">Saldo Final</p>
                  <p className="text-2xl font-bold text-blue-600">R$ {totais.saldoFinal.toFixed(2)}</p>
                </div>
                <Wallet className="h-8 w-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabela Extrato */}
        <Card ref={printRef}>
          <CardHeader>
            <CardTitle>
              Movimentações - {format(new Date(dataInicio + "T12:00:00"), "dd/MM/yyyy")} a {format(new Date(dataFim + "T12:00:00"), "dd/MM/yyyy")}
              {localSelecionado && locaisCobrancaFiltrados.find(l => l.id === localSelecionado) && (
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  ({locaisCobrancaFiltrados.find(l => l.id === localSelecionado)?.nome})
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Entrada</TableHead>
                  <TableHead className="text-right">Saída</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">Carregando...</TableCell>
                  </TableRow>
                ) : movimentosComSaldo.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      Nenhum movimento encontrado no período
                    </TableCell>
                  </TableRow>
                ) : (
                  movimentosComSaldo.map((mov) => (
                    <TableRow key={mov.id}>
                      <TableCell>{format(new Date(mov.data_movimento + "T12:00:00"), "dd/MM/yyyy")}</TableCell>
                      <TableCell className="font-mono text-sm">{mov.hora_movimento?.slice(0, 5)}</TableCell>
                      <TableCell>
                        <span className={mov.tipo === "entrada" ? "text-green-600" : "text-red-600"}>
                          {mov.tipo === "entrada" ? "Entrada" : "Saída"}
                        </span>
                      </TableCell>
                      <TableCell className="capitalize">{mov.categoria?.replace(/_/g, " ")}</TableCell>
                      <TableCell>{mov.descricao || "-"}</TableCell>
                      <TableCell className="text-right text-green-600 font-medium">
                        {mov.tipo === "entrada" ? `R$ ${Number(mov.valor).toFixed(2)}` : ""}
                      </TableCell>
                      <TableCell className="text-right text-red-600 font-medium">
                        {mov.tipo === "saida" ? `R$ ${Number(mov.valor).toFixed(2)}` : ""}
                      </TableCell>
                      <TableCell className="text-right font-bold">
                        R$ {mov.saldoAcumulado.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Resumo por Filial */}
        {filiais.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-lg">Resumo por Filial</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Filial</TableHead>
                    <TableHead className="text-right">Saldo Inicial</TableHead>
                    <TableHead className="text-right">Entradas</TableHead>
                    <TableHead className="text-right">Saidas</TableHead>
                    <TableHead className="text-right">Saldo Atual</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filiais.map((filial) => {
                    // Buscar saldos desta filial na tabela saldos_local_cobranca
                    const saldosFilial = saldosPorFilial.filter((s: any) => s.filial_id === filial.id)
                    const saldoInicialFilial = saldosFilial.reduce((acc: number, s: any) => acc + (s.saldo_inicial || 0), 0)
                    const saldoAtualFilial = saldosFilial.reduce((acc: number, s: any) => acc + (s.saldo_atual || 0), 0)
                    const diffFilial = saldoAtualFilial - saldoInicialFilial
                    const entradasFilial = diffFilial > 0 ? diffFilial : 0
                    const saidasFilial = diffFilial < 0 ? Math.abs(diffFilial) : 0
                    
                    return (
                      <TableRow key={filial.id}>
                        <TableCell className="font-medium">{filial.codigo} - {filial.nome}</TableCell>
                        <TableCell className="text-right">R$ {saldoInicialFilial.toFixed(2)}</TableCell>
                        <TableCell className="text-right text-green-600">R$ {entradasFilial.toFixed(2)}</TableCell>
                        <TableCell className="text-right text-red-600">R$ {saidasFilial.toFixed(2)}</TableCell>
                        <TableCell className="text-right font-bold">R$ {saldoAtualFilial.toFixed(2)}</TableCell>
                      </TableRow>
                    )
                  })}
                  {/* Total geral */}
                  <TableRow className="bg-muted/50 font-bold">
                    <TableCell>TOTAL GERAL</TableCell>
                    <TableCell className="text-right">
                      R$ {saldosPorFilial.reduce((acc: number, s: any) => acc + (s.saldo_inicial || 0), 0).toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right text-green-600">
                      R$ {(() => { const diff = saldosPorFilial.reduce((a: number, s: any) => a + (s.saldo_atual || 0), 0) - saldosPorFilial.reduce((a: number, s: any) => a + (s.saldo_inicial || 0), 0); return diff > 0 ? diff.toFixed(2) : "0.00" })()}
                    </TableCell>
                    <TableCell className="text-right text-red-600">
                      R$ {(() => { const diff = saldosPorFilial.reduce((a: number, s: any) => a + (s.saldo_inicial || 0), 0) - saldosPorFilial.reduce((a: number, s: any) => a + (s.saldo_atual || 0), 0); return diff > 0 ? diff.toFixed(2) : "0.00" })()}
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      R$ {saldosPorFilial.reduce((acc: number, s: any) => acc + (s.saldo_atual || 0), 0).toFixed(2)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
