"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import Link from "next/link"
import { ArrowLeft, Download, FileText, Loader2, Calendar, Package, FolderArchive } from "lucide-react"

interface NFCe {
  id: string
  numero_cupom: string
  data_venda: string
  valor_total: number
  nfce_numero: number
  nfce_chave_acesso: string
  nfce_xml: string
  nfce_status: string
}

export default function ExportarXMLPage() {
  const [loading, setLoading] = useState(false)
  const [nfces, setNfces] = useState<NFCe[]>([])
  const [selecionados, setSelecionados] = useState<Record<string, boolean>>({})
  const [dataInicio, setDataInicio] = useState("")
  const [dataFim, setDataFim] = useState("")
  const [exportando, setExportando] = useState(false)
  const [mesSelecionado, setMesSelecionado] = useState("")
  const [anoSelecionado, setAnoSelecionado] = useState("")

  // Gerar lista de meses e anos disponíveis
  const meses = [
    { value: "01", label: "Janeiro" },
    { value: "02", label: "Fevereiro" },
    { value: "03", label: "Marco" },
    { value: "04", label: "Abril" },
    { value: "05", label: "Maio" },
    { value: "06", label: "Junho" },
    { value: "07", label: "Julho" },
    { value: "08", label: "Agosto" },
    { value: "09", label: "Setembro" },
    { value: "10", label: "Outubro" },
    { value: "11", label: "Novembro" },
    { value: "12", label: "Dezembro" },
  ]

  const anoAtual = new Date().getFullYear()
  const anos = [anoAtual - 1, anoAtual, anoAtual + 1].map(ano => ({ value: String(ano), label: String(ano) }))

  // Definir datas padrao (mes anterior - para contabilidade)
  useEffect(() => {
    const hoje = new Date()
    // Por padrão, selecionar o mês anterior (para envio à contabilidade)
    const mesAnterior = hoje.getMonth() === 0 ? 11 : hoje.getMonth() - 1
    const anoMesAnterior = hoje.getMonth() === 0 ? hoje.getFullYear() - 1 : hoje.getFullYear()
    
    const mes = String(mesAnterior + 1).padStart(2, "0")
    const ano = String(anoMesAnterior)
    
    setMesSelecionado(mes)
    setAnoSelecionado(ano)
    
    const inicioMes = new Date(anoMesAnterior, mesAnterior, 1)
    const fimMes = new Date(anoMesAnterior, mesAnterior + 1, 0)
    
    setDataInicio(inicioMes.toISOString().split("T")[0])
    setDataFim(fimMes.toISOString().split("T")[0])
  }, [])

  // Atualizar datas quando mês/ano mudar
  const atualizarPeriodo = (mes: string, ano: string) => {
    if (!mes || !ano) return
    
    const mesNum = parseInt(mes) - 1
    const anoNum = parseInt(ano)
    
    const inicioMes = new Date(anoNum, mesNum, 1)
    const fimMes = new Date(anoNum, mesNum + 1, 0)
    
    setDataInicio(inicioMes.toISOString().split("T")[0])
    setDataFim(fimMes.toISOString().split("T")[0])
  }

  const buscarNFCes = async () => {
    setLoading(true)
    
    try {
      const supabase = createClient()
      
      const { data: usuario } = await supabase.auth.getUser()
      if (!usuario.user) return

      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", usuario.user.id)
        .single()

      if (!operador) return

      const { data, error } = await supabase
        .from("vendas")
        .select(`
          id,
          numero_cupom,
          data_venda,
          valor_total,
          nfce_numero,
          nfce_chave_acesso,
          nfce_xml,
          nfce_status
        `)
        .eq("empresa_id", operador.empresa_id)
        .eq("nfce_status", "AUTORIZADA")
        .gte("data_venda", dataInicio)
        .lte("data_venda", dataFim + "T23:59:59")
        .order("data_venda", { ascending: false })

      if (error) throw error

      setNfces(data || [])
      
      // Selecionar todos por padrao
      const novosSelecionados: Record<string, boolean> = {}
      data?.forEach(nfce => {
        novosSelecionados[nfce.id] = true
      })
      setSelecionados(novosSelecionados)
    } catch (error) {
      console.error("[v0] Erro ao buscar NFCes:", error)
      alert("Erro ao buscar NFCes")
    } finally {
      setLoading(false)
    }
  }

  const toggleSelecao = (id: string) => {
    setSelecionados(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleTodos = () => {
    const todosSelecionados = Object.values(selecionados).every(v => v)
    const novosSelecionados: Record<string, boolean> = {}
    nfces.forEach(nfce => {
      novosSelecionados[nfce.id] = !todosSelecionados
    })
    setSelecionados(novosSelecionados)
  }

  const exportarXMLs = async () => {
    setExportando(true)
    
    try {
      const nfcesSelecionadas = nfces.filter(nfce => selecionados[nfce.id])
      
      if (nfcesSelecionadas.length === 0) {
        alert("Selecione pelo menos uma NFCe para exportar")
        setExportando(false)
        return
      }

      // Importar JSZip dinamicamente
      const JSZip = (await import("jszip")).default
      
      // Criar arquivo ZIP com os XMLs individuais
      const zip = new JSZip()
      
      // Nome da pasta: MêsAno (ex: 032026)
      const nomePasta = `${mesSelecionado}${anoSelecionado}`
      const pasta = zip.folder(nomePasta)
      
      if (!pasta) {
        throw new Error("Erro ao criar pasta no ZIP")
      }
      
      let totalArquivos = 0
      
      for (const nfce of nfcesSelecionadas) {
        if (nfce.nfce_xml) {
          // Nome do arquivo: ChaveAcesso.xml ou Numero_Data.xml
          const chave = nfce.nfce_chave_acesso || `NFCe_${nfce.nfce_numero}`
          const nomeArquivo = `${chave}.xml`
          
          // Adicionar XML à pasta
          pasta.file(nomeArquivo, nfce.nfce_xml)
          totalArquivos++
        }
      }
      
      if (totalArquivos === 0) {
        alert("Nenhum XML encontrado nas NFCes selecionadas")
        setExportando(false)
        return
      }
      
      // Gerar o arquivo ZIP
      const zipBlob = await zip.generateAsync({ type: "blob" })
      
      // Download do arquivo ZIP
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement("a")
      a.href = url
      a.download = `NFCe_${nomePasta}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      alert(`${totalArquivos} arquivo(s) XML exportado(s) com sucesso!\n\nArquivo: NFCe_${nomePasta}.zip\nPasta interna: ${nomePasta}/\n\nEnvie este arquivo para sua contabilidade.`)
    } catch (error) {
      console.error("[v0] Erro ao exportar XMLs:", error)
      alert("Erro ao exportar XMLs: " + (error as Error).message)
    } finally {
      setExportando(false)
    }
  }

  const qtdSelecionados = Object.values(selecionados).filter(v => v).length
  const valorTotalSelecionado = nfces
    .filter(nfce => selecionados[nfce.id])
    .reduce((sum, nfce) => sum + Number(nfce.valor_total), 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Exportar XMLs para Contabilidade</h1>
            <p className="text-sm text-gray-600">Gerar arquivos XML das NFCe para envio mensal</p>
          </div>
          <Button asChild variant="outline" className="bg-transparent">
            <Link href="/fiscal">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        {/* Filtros */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Periodo para Exportacao
            </CardTitle>
            <CardDescription>
              Selecione o mes/ano para exportar os arquivos XML para a contabilidade.
              Por padrao, o mes anterior ja vem selecionado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-4 items-end">
              <div className="space-y-2">
                <Label>Mes</Label>
                <Select 
                  value={mesSelecionado} 
                  onValueChange={(v) => {
                    setMesSelecionado(v)
                    atualizarPeriodo(v, anoSelecionado)
                  }}
                >
                  <SelectTrigger className="w-40">
                    <SelectValue placeholder="Mes" />
                  </SelectTrigger>
                  <SelectContent>
                    {meses.map(mes => (
                      <SelectItem key={mes.value} value={mes.value}>{mes.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Ano</Label>
                <Select 
                  value={anoSelecionado} 
                  onValueChange={(v) => {
                    setAnoSelecionado(v)
                    atualizarPeriodo(mesSelecionado, v)
                  }}
                >
                  <SelectTrigger className="w-28">
                    <SelectValue placeholder="Ano" />
                  </SelectTrigger>
                  <SelectContent>
                    {anos.map(ano => (
                      <SelectItem key={ano.value} value={ano.value}>{ano.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground text-xs">Periodo</Label>
                <div className="text-sm font-medium px-3 py-2 bg-muted rounded-md">
                  {dataInicio && dataFim ? (
                    `${new Date(dataInicio + "T12:00:00").toLocaleDateString("pt-BR")} a ${new Date(dataFim + "T12:00:00").toLocaleDateString("pt-BR")}`
                  ) : "-"}
                </div>
              </div>
              <Button onClick={buscarNFCes} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Buscando...
                  </>
                ) : (
                  <>
                    <FileText className="mr-2 h-4 w-4" />
                    Buscar NFCe
                  </>
                )}
              </Button>
            </div>
            
            <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-start gap-3">
                <FolderArchive className="h-5 w-5 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p className="font-semibold">Arquivo ZIP para Contabilidade</p>
                  <p className="mt-1">
                    O arquivo sera exportado como <strong>NFCe_{mesSelecionado}{anoSelecionado}.zip</strong> contendo 
                    uma pasta <strong>{mesSelecionado}{anoSelecionado}/</strong> com todos os XMLs individuais.
                  </p>
                  <p className="mt-1 text-blue-600">
                    Envie este arquivo para o escritorio de contabilidade todo primeiro dia util do mes.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Resumo */}
        {nfces.length > 0 && (
          <div className="mb-6 grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-gray-600">NFCe no Periodo</CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-2xl font-bold">{nfces.length}</span>
              </CardContent>
            </Card>

            <Card className="border-blue-200 bg-blue-50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-blue-800">Selecionadas</CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-2xl font-bold text-blue-700">{qtdSelecionados}</span>
              </CardContent>
            </Card>

            <Card className="border-green-200 bg-green-50">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium text-green-800">Valor Total</CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-2xl font-bold text-green-700">
                  R$ {valorTotalSelecionado.toFixed(2).replace(".", ",")}
                </span>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Lista */}
        {nfces.length > 0 && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Package className="h-5 w-5" />
                  NFCe Emitidas
                </CardTitle>
                <Button onClick={exportarXMLs} disabled={exportando || qtdSelecionados === 0}>
                  {exportando ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Exportando...
                    </>
                  ) : (
                    <>
                      <Download className="mr-2 h-4 w-4" />
                      Exportar Selecionados ({qtdSelecionados})
                    </>
                  )}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={Object.values(selecionados).every(v => v)}
                        onCheckedChange={toggleTodos}
                      />
                    </TableHead>
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>Numero NFCe</TableHead>
                    <TableHead>Chave de Acesso</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {nfces.map(nfce => (
                    <TableRow key={nfce.id}>
                      <TableCell>
                        <Checkbox
                          checked={selecionados[nfce.id] || false}
                          onCheckedChange={() => toggleSelecao(nfce.id)}
                        />
                      </TableCell>
                      <TableCell className="text-sm">
                        {new Date(nfce.data_venda).toLocaleString("pt-BR")}
                      </TableCell>
                      <TableCell className="font-mono font-bold">
                        {nfce.nfce_numero}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {nfce.nfce_chave_acesso?.substring(0, 22)}...
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        R$ {Number(nfce.valor_total).toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-green-600">
                          {nfce.nfce_status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Mensagem vazia */}
        {!loading && nfces.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <FileText className="mx-auto mb-4 h-16 w-16 text-gray-400" />
              <p className="text-lg font-semibold text-gray-900">Nenhuma NFCe encontrada</p>
              <p className="text-gray-600">Selecione um periodo e clique em Buscar NFCe</p>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
