"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ArrowLeft, FileWarning, Printer, Eye, AlertTriangle } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

interface Requisicao {
  id: string
  numero: number
  filial_id: string
  filiais: { nome: string; codigo: string }
  valor_total: number
  total_itens_divergentes: number
  status: string
  responsavel_nome: string | null
  observacao: string | null
  created_at: string
}

interface ItemRequisicao {
  id: string
  produto_id: string
  produtos: { codigo: string; descricao: string }
  quantidade_sistema: number
  quantidade_contada: number
  diferenca: number
  custo_unitario: number
  valor_debito: number
}

export default function RequisicoesDebitoPage() {
  const [loading, setLoading] = useState(true)
  const [requisicoes, setRequisicoes] = useState<Requisicao[]>([])
  const [empresaId, setEmpresaId] = useState("")
  const [empresaNome, setEmpresaNome] = useState("")
  const [filiais, setFiliais] = useState<{ id: string; nome: string; codigo: string }[]>([])
  const [filtroFilial, setFiltroFilial] = useState("TODAS")
  const [filtroStatus, setFiltroStatus] = useState("TODOS")
  const [detalheAberto, setDetalheAberto] = useState(false)
  const [requisicaoSelecionada, setRequisicaoSelecionada] = useState<Requisicao | null>(null)
  const [itensDetalhe, setItensDetalhe] = useState<ItemRequisicao[]>([])
  const [loadingItens, setLoadingItens] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    carregarDados()
  }, [])

  useEffect(() => {
    if (empresaId) carregarRequisicoes()
  }, [empresaId, filtroFilial, filtroStatus])

  async function carregarDados() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()

    if (!companyUser) return
    setEmpresaId(companyUser.empresa_id)

    const [filiaisRes, empresaRes] = await Promise.all([
      supabase.from("filiais").select("id, nome, codigo").eq("empresa_id", companyUser.empresa_id).eq("ativa", true).order("codigo"),
      supabase.from("empresas").select("razao_social, nome_fantasia").eq("id", companyUser.empresa_id).single()
    ])

    if (filiaisRes.data) setFiliais(filiaisRes.data)
    if (empresaRes.data) setEmpresaNome(empresaRes.data.nome_fantasia || empresaRes.data.razao_social || "")
    setLoading(false)
  }

  async function carregarRequisicoes() {
    let query = supabase
      .from("requisicoes_debito")
      .select(`*, filiais(nome, codigo)`)
      .eq("empresa_id", empresaId)
      .order("created_at", { ascending: false })

    if (filtroFilial !== "TODAS") query = query.eq("filial_id", filtroFilial)
    if (filtroStatus !== "TODOS") query = query.eq("status", filtroStatus)

    const { data } = await query.limit(100)
    setRequisicoes((data as any) || [])
  }

  async function abrirDetalhe(req: Requisicao) {
    setRequisicaoSelecionada(req)
    setDetalheAberto(true)
    setLoadingItens(true)

    const { data } = await supabase
      .from("requisicoes_debito_itens")
      .select(`*, produtos(codigo, descricao)`)
      .eq("requisicao_id", req.id)
      .order("created_at")

    setItensDetalhe((data as any) || [])
    setLoadingItens(false)
  }

  function imprimirRequisicao() {
    if (!requisicaoSelecionada) return

    const filial = requisicaoSelecionada.filiais
    const printWindow = window.open("", "", "width=800,height=600")
    if (!printWindow) return

    printWindow.document.write(`
      <html>
        <head>
          <title>Requisicao de Debito #${requisicaoSelecionada.numero}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 20px; font-size: 12px; }
            .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 15px; }
            .header h1 { font-size: 16px; margin: 0; }
            .header h2 { font-size: 14px; margin: 4px 0; color: #555; }
            .info { display: flex; justify-content: space-between; margin-bottom: 15px; }
            .info div { flex: 1; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
            th { background-color: #f5f5f5; font-weight: bold; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .total { font-weight: bold; font-size: 14px; margin-top: 15px; text-align: right; }
            .negativo { color: #dc2626; }
            .positivo { color: #2563eb; }
            .assinatura { margin-top: 60px; display: flex; justify-content: space-between; }
            .assinatura div { text-align: center; border-top: 1px solid #333; padding-top: 5px; width: 200px; }
            .aviso { margin-top: 20px; padding: 10px; border: 1px solid #dc2626; background: #fef2f2; text-align: center; font-size: 11px; color: #dc2626; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${empresaNome}</h1>
            <h2>REQUISICAO DE DEBITO #${requisicaoSelecionada.numero}</h2>
          </div>
          <div class="info">
            <div><strong>Filial:</strong> ${filial.codigo} - ${filial.nome}</div>
            <div><strong>Data:</strong> ${new Date(requisicaoSelecionada.created_at).toLocaleDateString("pt-BR")} ${new Date(requisicaoSelecionada.created_at).toLocaleTimeString("pt-BR")}</div>
          </div>
          ${requisicaoSelecionada.observacao ? `<div><strong>Obs:</strong> ${requisicaoSelecionada.observacao}</div>` : ""}
          <table>
            <thead>
              <tr>
                <th>Codigo</th>
                <th>Descricao</th>
                <th class="text-center">Sist.</th>
                <th class="text-center">Cont.</th>
                <th class="text-center">Dif.</th>
                <th class="text-right">Custo Un.</th>
                <th class="text-right">Valor Deb.</th>
              </tr>
            </thead>
            <tbody>
              ${itensDetalhe.map(item => `
                <tr>
                  <td>${item.produtos?.codigo || ""}</td>
                  <td>${item.produtos?.descricao || ""}</td>
                  <td class="text-center">${item.quantidade_sistema}</td>
                  <td class="text-center">${item.quantidade_contada}</td>
                  <td class="text-center ${item.diferenca < 0 ? "negativo" : "positivo"}">${item.diferenca > 0 ? "+" : ""}${item.diferenca}</td>
                  <td class="text-right">R$ ${Number(item.custo_unitario).toFixed(2)}</td>
                  <td class="text-right negativo">R$ ${Number(item.valor_debito).toFixed(2)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          <div class="total">
            Total do Debito: R$ ${Number(requisicaoSelecionada.valor_total).toFixed(2)}
          </div>
          <div class="aviso">
            DOCUMENTO PARA CONTROLE INTERNO - RESPONSABILIZACAO POR DIVERGENCIAS DE ESTOQUE
          </div>
          <div class="assinatura">
            <div>Conferente / Responsavel</div>
            <div>Gerente / Supervisor</div>
          </div>
        </body>
      </html>
    `)
    printWindow.document.close()
    printWindow.print()
  }

  const formatCurrency = (v: number) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 px-4">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/inventario">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileWarning className="h-6 w-6" />
            Requisicoes de Debito
          </h1>
          <p className="text-muted-foreground text-sm">Documentos de divergencias de estoque para responsabilizacao</p>
        </div>
      </div>

      {/* Filtros */}
      <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium whitespace-nowrap">Filial:</label>
              <Select value={filtroFilial} onValueChange={setFiltroFilial}>
                <SelectTrigger className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Todas as Filiais</SelectItem>
                  {filiais.map(f => (
                    <SelectItem key={f.id} value={f.id}>{f.codigo} - {f.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium whitespace-nowrap">Status:</label>
              <Select value={filtroStatus} onValueChange={setFiltroStatus}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todos</SelectItem>
                  <SelectItem value="PENDENTE">Pendentes</SelectItem>
                  <SelectItem value="RESOLVIDA">Resolvidas</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <span className="text-sm text-muted-foreground">{requisicoes.length} requisicao(oes)</span>
          </div>
        </CardContent>
      </Card>

      {/* Lista */}
      {requisicoes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <FileWarning className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>Nenhuma requisicao de debito encontrada</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">#</TableHead>
                <TableHead>Filial</TableHead>
                <TableHead className="text-center">Itens</TableHead>
                <TableHead className="text-right">Valor Debito</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead>Data</TableHead>
                <TableHead className="w-20"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requisicoes.map(req => (
                <TableRow key={req.id} className="cursor-pointer hover:bg-muted/50" onClick={() => abrirDetalhe(req)}>
                  <TableCell className="font-bold">{req.numero}</TableCell>
                  <TableCell>{req.filiais?.codigo} - {req.filiais?.nome}</TableCell>
                  <TableCell className="text-center">{req.total_itens_divergentes}</TableCell>
                  <TableCell className="text-right font-bold text-red-600">{formatCurrency(req.valor_total)}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={req.status === "PENDENTE" ? "destructive" : "secondary"}>
                      {req.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">{new Date(req.created_at).toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); abrirDetalhe(req) }}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Dialog Detalhe */}
      <Dialog open={detalheAberto} onOpenChange={setDetalheAberto}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Requisicao de Debito #{requisicaoSelecionada?.numero}
              </span>
              <Button size="sm" onClick={imprimirRequisicao} className="gap-2">
                <Printer className="h-4 w-4" />
                Imprimir
              </Button>
            </DialogTitle>
          </DialogHeader>

          {requisicaoSelecionada && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Filial:</span>
                  <p className="font-medium">{requisicaoSelecionada.filiais?.codigo} - {requisicaoSelecionada.filiais?.nome}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Data:</span>
                  <p className="font-medium">{new Date(requisicaoSelecionada.created_at).toLocaleDateString("pt-BR")}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Status:</span>
                  <p><Badge variant={requisicaoSelecionada.status === "PENDENTE" ? "destructive" : "secondary"}>{requisicaoSelecionada.status}</Badge></p>
                </div>
                <div>
                  <span className="text-muted-foreground">Valor Total:</span>
                  <p className="font-bold text-red-600 text-lg">{formatCurrency(requisicaoSelecionada.valor_total)}</p>
                </div>
              </div>

              {requisicaoSelecionada.observacao && (
                <div className="p-3 bg-muted rounded-lg text-sm">
                  <strong>Observacao:</strong> {requisicaoSelecionada.observacao}
                </div>
              )}

              {loadingItens ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Codigo</TableHead>
                      <TableHead>Descricao</TableHead>
                      <TableHead className="text-center">Sist.</TableHead>
                      <TableHead className="text-center">Cont.</TableHead>
                      <TableHead className="text-center">Diferenca</TableHead>
                      <TableHead className="text-right">Custo Un.</TableHead>
                      <TableHead className="text-right">Valor Debito</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {itensDetalhe.map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-sm">{item.produtos?.codigo}</TableCell>
                        <TableCell>{item.produtos?.descricao}</TableCell>
                        <TableCell className="text-center">{item.quantidade_sistema}</TableCell>
                        <TableCell className="text-center">{item.quantidade_contada}</TableCell>
                        <TableCell className={`text-center font-bold ${item.diferenca < 0 ? "text-red-600" : "text-blue-600"}`}>
                          {item.diferenca > 0 ? "+" : ""}{item.diferenca}
                        </TableCell>
                        <TableCell className="text-right">{formatCurrency(item.custo_unitario)}</TableCell>
                        <TableCell className="text-right font-bold text-red-600">{formatCurrency(item.valor_debito)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-center text-sm text-red-700 font-medium">
                DOCUMENTO PARA CONTROLE INTERNO - RESPONSABILIZACAO POR DIVERGENCIAS DE ESTOQUE
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
