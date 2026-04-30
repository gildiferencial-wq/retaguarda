"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { ArrowLeft, FileText, Clock, CheckCircle2, Package, Factory, ChevronDown, ChevronRight, Printer } from "lucide-react"
import Link from "next/link"

const formatCurrency = (v: number) =>
  v?.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) || "R$ 0,00"

const formatDuration = (minutos: number | null) => {
  if (!minutos) return "-"
  const horas = Math.floor(minutos / 60)
  const mins = minutos % 60
  if (horas > 0) return `${horas}h ${mins}m`
  return `${mins}m`
}

interface OrdemEtapa {
  id: string
  etapa_id: string
  etapa_nome: string
  ordem_etapa: number
  tempo_real_minutos: number | null
  status: string
  inicio: string | null
  fim: string | null
}

interface Ordem {
  id: string
  numero: number
  sufixo: string | null
  descricao: string
  status: string
  quantidade_solicitada: number
  quantidade_produzida: number
  custo_total: number
  created_at: string
  data_fim: string | null
  ordem_mae_id: string | null
  tipo_ordem: string
  ordens_producao_etapas?: OrdemEtapa[]
}

interface EtapaResumo {
  nome: string
  total_processado: number
  tempo_total_minutos: number
  qtde_ordens: number
}

export default function RelatoriosProducaoPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [ordens, setOrdens] = useState<Ordem[]>([])
  const [etapasResumo, setEtapasResumo] = useState<EtapaResumo[]>([])
  const [ordensExpandidas, setOrdensExpandidas] = useState<Set<string>>(new Set())
  const [tipoRelatorio, setTipoRelatorio] = useState<"analitico" | "sintetico">("analitico")
  const [filtros, setFiltros] = useState({
    dataInicio: new Date(new Date().setDate(1)).toISOString().split("T")[0],
    dataFim: new Date().toISOString().split("T")[0],
    numeroOrdem: ""
  })

  // Carregar dados do relatório - Desktop não precisa de verificação de permissão
  // A verificação de nível Supervisor é feita apenas no App Móvel
  useEffect(() => {
    carregarDados()
  }, [filtros])

  async function carregarDados() {
    setLoading(true)
    try {
      // Carregar ordens com etapas
      let query = supabase
        .from("ordens_producao")
        .select(`
          *,
          ordens_producao_etapas (
            id, etapa_id, etapa_nome, ordem_etapa, tempo_real_minutos, status, inicio, fim
          )
        `)
        .gte("created_at", filtros.dataInicio + "T00:00:00")
        .lte("created_at", filtros.dataFim + "T23:59:59")
        .order("numero", { ascending: false })

      if (filtros.numeroOrdem) {
        query = query.eq("numero", parseInt(filtros.numeroOrdem))
      }

      const { data: ordensData, error } = await query

      if (error) throw error

      setOrdens(ordensData || [])

      // Calcular resumo por etapas para o relatório sintético
      const resumoEtapas: Record<string, EtapaResumo> = {}
      
      ordensData?.forEach(ordem => {
        ordem.ordens_producao_etapas?.forEach((etapa: OrdemEtapa) => {
          if (!resumoEtapas[etapa.etapa_nome]) {
            resumoEtapas[etapa.etapa_nome] = {
              nome: etapa.etapa_nome,
              total_processado: 0,
              tempo_total_minutos: 0,
              qtde_ordens: 0
            }
          }
          if (etapa.status === "CONCLUIDA" || etapa.status === "concluida") {
            resumoEtapas[etapa.etapa_nome].total_processado += ordem.quantidade_produzida || 0
            resumoEtapas[etapa.etapa_nome].tempo_total_minutos += etapa.tempo_real_minutos || 0
            resumoEtapas[etapa.etapa_nome].qtde_ordens += 1
          }
        })
      })

      setEtapasResumo(Object.values(resumoEtapas))

    } catch (err) {
      console.error("Erro ao carregar dados:", err)
      toast.error("Erro ao carregar relatório")
    }
    setLoading(false)
  }

  const toggleOrdemExpandida = (ordemId: string) => {
    const novas = new Set(ordensExpandidas)
    if (novas.has(ordemId)) {
      novas.delete(ordemId)
    } else {
      novas.add(ordemId)
    }
    setOrdensExpandidas(novas)
  }

  // Organizar ordens em hierarquia (principais e secundárias)
  const ordensOrganizadas = () => {
    const principais = ordens.filter(o => !o.ordem_mae_id)
    const secundarias = ordens.filter(o => o.ordem_mae_id)
    
    return principais.map(principal => ({
      ...principal,
      subOrdens: secundarias.filter(s => s.ordem_mae_id === principal.id)
    }))
  }

  // Totais para resumo
  const totais = {
    concluidas: ordens.filter(o => o.status === "CONCLUIDA").length,
    emAndamento: ordens.filter(o => o.status === "EM_ANDAMENTO").length,
    pendentes: ordens.filter(o => o.status === "PENDENTE").length,
    pecasFabricadas: ordens.filter(o => o.status === "CONCLUIDA").reduce((acc, o) => acc + (o.quantidade_produzida || 0), 0),
    custoTotal: ordens.reduce((acc, o) => acc + (o.custo_total || 0), 0)
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Link href="/producao/ordens">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
          </Link>
          <div className="flex items-center gap-2">
            <FileText className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Relatorios de Producao</h1>
              <p className="text-sm text-muted-foreground">Analise detalhada das ordens de producao</p>
            </div>
          </div>
        </div>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-2" /> Imprimir
        </Button>
      </div>

      {/* Filtros */}
      <Card className="print:hidden">
        <CardContent className="pt-4">
          <div className="grid grid-cols-4 gap-4">
            <div>
              <Label>Data Inicio</Label>
              <Input
                type="date"
                value={filtros.dataInicio}
                onChange={(e) => setFiltros({ ...filtros, dataInicio: e.target.value })}
              />
            </div>
            <div>
              <Label>Data Fim</Label>
              <Input
                type="date"
                value={filtros.dataFim}
                onChange={(e) => setFiltros({ ...filtros, dataFim: e.target.value })}
              />
            </div>
            <div>
              <Label>Numero da Ordem</Label>
              <Input
                type="text"
                placeholder="Filtrar por numero"
                value={filtros.numeroOrdem}
                onChange={(e) => setFiltros({ ...filtros, numeroOrdem: e.target.value })}
              />
            </div>
            <div className="flex items-end">
              <Button onClick={carregarDados} className="w-full">
                Buscar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs Analítico/Sintético */}
      <Tabs value={tipoRelatorio} onValueChange={(v) => setTipoRelatorio(v as "analitico" | "sintetico")}>
        <TabsList className="print:hidden">
          <TabsTrigger value="analitico">Relatorio Analitico</TabsTrigger>
          <TabsTrigger value="sintetico">Relatorio Sintetico</TabsTrigger>
        </TabsList>

        {/* Relatório Analítico */}
        <TabsContent value="analitico" className="space-y-4">
          <div className="text-center py-2 print:block hidden">
            <h2 className="text-xl font-bold">Relatorio Analitico de Producao</h2>
            <p className="text-sm text-muted-foreground">Periodo: {filtros.dataInicio} a {filtros.dataFim}</p>
          </div>

          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Carregando...</div>
          ) : (
            <div className="space-y-4">
              {ordensOrganizadas().map((ordem) => (
                <Card key={ordem.id} className="overflow-hidden">
                  <CardHeader 
                    className="cursor-pointer hover:bg-muted/50 transition-colors py-3"
                    onClick={() => toggleOrdemExpandida(ordem.id)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {ordensExpandidas.has(ordem.id) ? (
                          <ChevronDown className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-5 w-5 text-muted-foreground" />
                        )}
                        <div>
                          <CardTitle className="text-base flex items-center gap-2">
                            <span className="font-mono">Ordem #{ordem.numero}{ordem.sufixo || ""}</span>
                            {ordem.tipo_ordem === "PRINCIPAL" && (
                              <Badge variant="outline" className="text-xs">Principal</Badge>
                            )}
                          </CardTitle>
                          <p className="text-sm text-muted-foreground">{ordem.descricao}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-sm font-medium">{ordem.quantidade_produzida || 0} / {ordem.quantidade_solicitada}</p>
                          <p className="text-xs text-muted-foreground">Qtd Produzida</p>
                        </div>
                        <Badge variant={
                          ordem.status === "CONCLUIDA" ? "default" : 
                          ordem.status === "EM_ANDAMENTO" ? "secondary" : "outline"
                        }>
                          {ordem.status === "CONCLUIDA" ? "Concluida" : 
                           ordem.status === "EM_ANDAMENTO" ? "Em Andamento" : "Pendente"}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  
                  {ordensExpandidas.has(ordem.id) && (
                    <CardContent className="border-t pt-4">
                      {/* Etapas da ordem */}
                      <div className="mb-4">
                        <h4 className="font-medium mb-2 flex items-center gap-2">
                          <Clock className="h-4 w-4" /> Etapas
                        </h4>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-12">#</TableHead>
                              <TableHead>Etapa</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Inicio</TableHead>
                              <TableHead>Fim</TableHead>
                              <TableHead className="text-right">Tempo</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {ordem.ordens_producao_etapas?.sort((a, b) => a.ordem_etapa - b.ordem_etapa).map((etapa) => (
                              <TableRow key={etapa.id}>
                                <TableCell className="font-mono">{etapa.ordem_etapa}</TableCell>
                                <TableCell>{etapa.etapa_nome}</TableCell>
                                <TableCell>
                                  <Badge variant={
                                    etapa.status === "CONCLUIDA" || etapa.status === "concluida" ? "default" : 
                                    etapa.status === "EM_ANDAMENTO" || etapa.status === "em_andamento" ? "secondary" : "outline"
                                  } className="text-xs">
                                    {etapa.status === "CONCLUIDA" || etapa.status === "concluida" ? (
                                      <><CheckCircle2 className="h-3 w-3 mr-1" /> Concluida</>
                                    ) : etapa.status === "EM_ANDAMENTO" || etapa.status === "em_andamento" ? (
                                      <><Clock className="h-3 w-3 mr-1" /> Em Andamento</>
                                    ) : "Pendente"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-sm">
                                  {etapa.inicio ? new Date(etapa.inicio).toLocaleString("pt-BR") : "-"}
                                </TableCell>
                                <TableCell className="text-sm">
                                  {etapa.fim ? new Date(etapa.fim).toLocaleString("pt-BR") : "-"}
                                </TableCell>
                                <TableCell className="text-right font-mono">
                                  {formatDuration(etapa.tempo_real_minutos)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>

                      {/* Sub-ordens (ordens secundárias) */}
                      {ordem.subOrdens && ordem.subOrdens.length > 0 && (
                        <div className="mt-4 pl-4 border-l-2 border-blue-200">
                          <h4 className="font-medium mb-2 flex items-center gap-2 text-blue-700">
                            <Package className="h-4 w-4" /> Ordens Secundarias ({ordem.subOrdens.length})
                          </h4>
                          <div className="space-y-2">
                            {ordem.subOrdens.map(sub => (
                              <div key={sub.id} className="bg-blue-50 rounded-lg p-3">
                                <div className="flex items-center justify-between mb-2">
                                  <div>
                                    <span className="font-mono font-medium">#{sub.numero}{sub.sufixo || ""}</span>
                                    <span className="text-sm text-muted-foreground ml-2">{sub.descricao}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className="text-sm">{sub.quantidade_produzida || 0} / {sub.quantidade_solicitada}</span>
                                    <Badge variant={sub.status === "CONCLUIDA" ? "default" : "secondary"} className="text-xs">
                                      {sub.status}
                                    </Badge>
                                  </div>
                                </div>
                                {/* Etapas da sub-ordem */}
                                <div className="text-sm">
                                  {sub.ordens_producao_etapas?.sort((a, b) => a.ordem_etapa - b.ordem_etapa).map((etapa, idx) => (
                                    <span key={etapa.id} className="inline-flex items-center mr-3">
                                      {etapa.status === "CONCLUIDA" || etapa.status === "concluida" ? (
                                        <CheckCircle2 className="h-3 w-3 text-green-500 mr-1" />
                                      ) : etapa.status === "EM_ANDAMENTO" || etapa.status === "em_andamento" ? (
                                        <Clock className="h-3 w-3 text-amber-500 mr-1" />
                                      ) : (
                                        <span className="h-3 w-3 border rounded-full mr-1" />
                                      )}
                                      <span className={etapa.status === "CONCLUIDA" || etapa.status === "concluida" ? "text-green-700" : ""}>
                                        {etapa.etapa_nome}
                                      </span>
                                      {etapa.tempo_real_minutos && (
                                        <span className="text-xs text-muted-foreground ml-1">({formatDuration(etapa.tempo_real_minutos)})</span>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                            {/* Soma das quantidades */}
                            <div className="text-sm text-right pt-2 border-t">
                              <span className="text-muted-foreground">Total Ordens Secundarias: </span>
                              <span className="font-medium">
                                {ordem.subOrdens.reduce((acc, s) => acc + (s.quantidade_produzida || 0), 0)} pecas
                              </span>
                              <span className="text-muted-foreground mx-2">|</span>
                              <span className="text-muted-foreground">Ordem Principal: </span>
                              <span className="font-medium">{ordem.quantidade_solicitada} pecas</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  )}
                </Card>
              ))}

              {ordens.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  Nenhuma ordem encontrada no periodo selecionado
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* Relatório Sintético */}
        <TabsContent value="sintetico" className="space-y-4">
          <div className="text-center py-2 print:block hidden">
            <h2 className="text-xl font-bold">Relatorio Sintetico de Producao</h2>
            <p className="text-sm text-muted-foreground">Periodo: {filtros.dataInicio} a {filtros.dataFim}</p>
          </div>

          {/* Cards de resumo */}
          <div className="grid grid-cols-5 gap-4">
            <Card>
              <CardContent className="pt-4 text-center">
                <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto mb-2" />
                <p className="text-3xl font-bold text-green-600">{totais.concluidas}</p>
                <p className="text-sm text-muted-foreground">Ordens Concluidas</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <Clock className="h-8 w-8 text-amber-500 mx-auto mb-2" />
                <p className="text-3xl font-bold text-amber-600">{totais.emAndamento}</p>
                <p className="text-sm text-muted-foreground">Em Andamento</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <Factory className="h-8 w-8 text-slate-500 mx-auto mb-2" />
                <p className="text-3xl font-bold text-slate-600">{totais.pendentes}</p>
                <p className="text-sm text-muted-foreground">Pendentes</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <Package className="h-8 w-8 text-blue-500 mx-auto mb-2" />
                <p className="text-3xl font-bold text-blue-600">{totais.pecasFabricadas}</p>
                <p className="text-sm text-muted-foreground">Pecas Fabricadas</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 text-center">
                <FileText className="h-8 w-8 text-purple-500 mx-auto mb-2" />
                <p className="text-2xl font-bold text-purple-600">{formatCurrency(totais.custoTotal)}</p>
                <p className="text-sm text-muted-foreground">Custo Total</p>
              </CardContent>
            </Card>
          </div>

          {/* Produção por etapa */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" /> Producao por Etapa
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Etapa</TableHead>
                    <TableHead className="text-center">Qtd Ordens Processadas</TableHead>
                    <TableHead className="text-center">Total Pecas</TableHead>
                    <TableHead className="text-right">Tempo Total</TableHead>
                    <TableHead className="text-right">Tempo Medio/Ordem</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {etapasResumo.map((etapa) => (
                    <TableRow key={etapa.nome}>
                      <TableCell className="font-medium">{etapa.nome}</TableCell>
                      <TableCell className="text-center">{etapa.qtde_ordens}</TableCell>
                      <TableCell className="text-center">{etapa.total_processado}</TableCell>
                      <TableCell className="text-right font-mono">{formatDuration(etapa.tempo_total_minutos)}</TableCell>
                      <TableCell className="text-right font-mono">
                        {formatDuration(etapa.qtde_ordens > 0 ? Math.round(etapa.tempo_total_minutos / etapa.qtde_ordens) : 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {etapasResumo.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        Nenhuma etapa processada no periodo
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Lista resumida de ordens */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Factory className="h-5 w-5" /> Ordens do Periodo
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Ordem</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead className="text-center">Qtd Solicitada</TableHead>
                    <TableHead className="text-center">Qtd Produzida</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Custo</TableHead>
                    <TableHead>Data Conclusao</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ordens.map((ordem) => (
                    <TableRow key={ordem.id}>
                      <TableCell className="font-mono">#{ordem.numero}{ordem.sufixo || ""}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{ordem.descricao}</TableCell>
                      <TableCell className="text-center">{ordem.quantidade_solicitada}</TableCell>
                      <TableCell className="text-center">{ordem.quantidade_produzida || 0}</TableCell>
                      <TableCell>
                        <Badge variant={
                          ordem.status === "CONCLUIDA" ? "default" : 
                          ordem.status === "EM_ANDAMENTO" ? "secondary" : "outline"
                        }>
                          {ordem.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">{formatCurrency(ordem.custo_total || 0)}</TableCell>
                      <TableCell className="text-sm">
                        {ordem.data_fim ? new Date(ordem.data_fim).toLocaleDateString("pt-BR") : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Estilos de impressão */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:block {
            display: block !important;
          }
          main, main * {
            visibility: visible;
          }
          main {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
        }
      `}</style>
    </div>
  )
}
