import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { FechamentoCaixaInterface } from "@/components/caixa/fechamento-caixa-interface"
import { Calendar, Filter, ArrowLeft, Clock, AlertTriangle } from "lucide-react"

export default async function FechamentoCaixaPage({
  searchParams,
}: {
  searchParams: Promise<{ 
    caixa_id?: string
    modo?: string // "pdv" = vem do F10, vai direto | sem modo = painel com filtros
    data_inicio?: string
    data_fim?: string
  }>
}) {
  const params = await searchParams
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  // Buscar empresa do usuario
  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .maybeSingle()

  const empresaId = companyUser?.empresa_id

  // MODO PDV (F10): Vai direto para o caixa aberto, sem filtros
  if (params.modo === "pdv") {
    // Buscar caixa pelo ID se fornecido
    if (params.caixa_id) {
      const { data: caixa } = await supabase
        .from("caixas")
        .select("*")
        .eq("id", params.caixa_id)
        .eq("status", "ABERTO")
        .single()
      
      if (caixa) {
        return await renderFechamento(supabase, caixa, empresaId, true)
      }
    }
    
    // Se nao tem caixa_id, buscar caixa ABERTO mais recente
    const { data: caixaAberto } = await supabase
      .from("caixas")
      .select("*")
      .eq("empresa_id", empresaId)
      .eq("status", "ABERTO")
      .order("data_abertura", { ascending: false })
      .limit(1)
      .maybeSingle()
    
    if (caixaAberto) {
      return await renderFechamento(supabase, caixaAberto, empresaId, true)
    }
    
    // Nenhum caixa aberto - voltar ao PDV
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Nenhum Caixa Aberto</CardTitle>
            <CardDescription>Nao ha caixa aberto para fechamento</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/pdv">Voltar ao PDV</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // MODO PAINEL: Com filtros de periodo e selecao de caixa
  
  // Definir periodo padrao (hoje)
  const hoje = new Date().toISOString().split("T")[0]
  
  // Buscar caixas pendentes de dias anteriores (ABERTOS antes de hoje)
  let caixasPendentes: any[] = []
  if (empresaId) {
  const { data: pendentes } = await supabase
    .from("caixas")
    .select("id, numero, data_abertura, valor_abertura, operador_atual_id, operadores!caixas_operador_atual_id_fkey(nome)")
    .eq("empresa_id", empresaId)
    .eq("status", "ABERTO")
      .lt("data_abertura", `${hoje}T00:00:00`)
      .order("data_abertura", { ascending: true })
    
    caixasPendentes = pendentes || []
  }
  const dataInicio = params.data_inicio || hoje
  const dataFim = params.data_fim || hoje

  // Buscar caixas da empresa que tiveram movimentacao no periodo
  // Usa movimento_caixa para encontrar caixas com atividade, nao apenas data_abertura
  let caixas: any[] = []
  
  if (empresaId) {
    const adminSb = createAdminClient()
    
    // 1. Buscar caixas pela data_abertura (metodo original)
    // Usamos operadores!operador_atual_id para especificar a FK correta (caixas abertos)
    // Para caixas fechados, buscamos o operador do fechamento depois
    let query = supabase
      .from("caixas")
      .select("id, numero, status, data_abertura, valor_abertura, operador_atual_id, filial_id, operadores!caixas_operador_atual_id_fkey(nome), filiais(nome), caixas_fechamentos(operador_id, operadores:operador_id(nome))")
      .eq("empresa_id", empresaId)
      .order("data_abertura", { ascending: false })
      .limit(100)
    
    if (dataInicio) {
      query = query.gte("data_abertura", `${dataInicio}T00:00:00`)
    }
    if (dataFim) {
      query = query.lte("data_abertura", `${dataFim}T23:59:59`)
    }

    const { data, error } = await query
    if (error) console.error("[v0] Erro ao buscar caixas:", error)
    caixas = data || []
    
    // 2. Tambem buscar caixas que tiveram movimentos no periodo (podem ter sido abertos em outro dia)
    const { data: movimentos } = await adminSb
      .from("movimentos_caixa")
      .select("caixa_id")
      .gte("data_movimento", `${dataInicio}T00:00:00`)
      .lte("data_movimento", `${dataFim}T23:59:59`)
    
    if (movimentos && movimentos.length > 0) {
      const caixaIdsExistentes = new Set(caixas.map(c => c.id))
      const caixaIdsFaltantes = [...new Set(movimentos.map(m => m.caixa_id))].filter(id => !caixaIdsExistentes.has(id))
      
      if (caixaIdsFaltantes.length > 0) {
        const { data: caixasAdicionais } = await supabase
          .from("caixas")
          .select("id, numero, status, data_abertura, valor_abertura, operador_atual_id, filial_id, operadores!caixas_operador_atual_id_fkey(nome), filiais(nome), caixas_fechamentos(operador_id, operadores:operador_id(nome))")
          .eq("empresa_id", empresaId)
          .in("id", caixaIdsFaltantes)
        
        if (caixasAdicionais) {
          caixas = [...caixas, ...caixasAdicionais]
        }
      }
    }
  }

  // Se tem caixa_id selecionado, carregar os dados
  if (params.caixa_id) {
    const { data: caixaSelecionado } = await supabase
      .from("caixas")
      .select("*")
      .eq("id", params.caixa_id)
      .single()
    
    if (caixaSelecionado) {
      return await renderFechamento(supabase, caixaSelecionado, empresaId, false, caixas || [], dataInicio, dataFim)
    }
  }

  // Tela de selecao de caixa com filtros
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="container mx-auto max-w-4xl">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Filter className="h-5 w-5" />
                  Fechamento / Consulta de Caixa
                </CardTitle>
                <CardDescription>
                  Selecione o periodo e o caixa para consultar ou fechar
                </CardDescription>
              </div>
              <Button variant="outline" asChild>
                <Link href="/dashboard?module=1&level=submenus&submenu=1">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Voltar
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Alerta de Caixas Pendentes de Dias Anteriores */}
            {caixasPendentes.length > 0 && (
              <Card className="mb-6 border-amber-300 bg-amber-50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2 text-amber-800">
                    <AlertTriangle className="h-5 w-5" />
                    Caixas Pendentes de Fechamento
                  </CardTitle>
                  <CardDescription className="text-amber-700">
                    Os seguintes caixas ficaram abertos em dias anteriores e precisam ser fechados
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-2">
                    {caixasPendentes.map((cx: any) => (
                      <Link
                        key={cx.id}
                        href={`/caixa/fechamento?caixa_id=${cx.id}`}
                        className="flex items-center justify-between bg-white border border-amber-200 rounded-lg p-3 hover:bg-amber-100 transition-colors"
                      >
                        <div>
                          <span className="font-medium text-amber-900">Caixa {cx.numero}</span>
                          <span className="text-sm text-amber-700 ml-2">
                            - Aberto em {new Date(cx.data_abertura).toLocaleDateString("pt-BR")}
                          </span>
                          {cx.operadores?.nome && (
                            <span className="text-xs text-amber-600 ml-2">
                              ({cx.operadores.nome})
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-medium text-amber-800">
                            R$ {Number(cx.valor_abertura || 0).toFixed(2).replace(".", ",")}
                          </span>
                          <Badge variant="outline" className="ml-2 border-amber-400 text-amber-700">
                            Fechar Agora
                          </Badge>
                        </div>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* Filtros de Periodo */}
            <form className="mb-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                <div>
                  <Label htmlFor="data_inicio" className="flex items-center gap-1 mb-2">
                    <Calendar className="h-4 w-4" />
                    Data Inicio
                  </Label>
                  <Input
                    id="data_inicio"
                    name="data_inicio"
                    type="date"
                    defaultValue={dataInicio}
                  />
                </div>
                <div>
                  <Label htmlFor="data_fim" className="flex items-center gap-1 mb-2">
                    <Calendar className="h-4 w-4" />
                    Data Fim
                  </Label>
                  <Input
                    id="data_fim"
                    name="data_fim"
                    type="date"
                    defaultValue={dataFim}
                  />
                </div>
                <Button type="submit">
                  <Filter className="h-4 w-4 mr-2" />
                  Filtrar
                </Button>
              </div>
            </form>

            {/* Lista de Caixas */}
            <div className="border rounded-lg">
              <div className="bg-gray-100 px-4 py-2 border-b font-medium text-sm grid grid-cols-6">
                <span>Caixa</span>
                <span>Filial</span>
                <span>Operador</span>
                <span>Data/Hora</span>
                <span>Valor Abertura</span>
                <span>Status</span>
              </div>
              
              {caixas && caixas.length > 0 ? (
                <div className="divide-y">
                  {caixas.map((c: any) => (
                    <Link 
                      key={c.id} 
                      href={`/caixa/fechamento?caixa_id=${c.id}&data_inicio=${dataInicio}&data_fim=${dataFim}`}
                      className="grid grid-cols-6 px-4 py-3 hover:bg-blue-50 items-center transition-colors"
                    >
                      <span className="font-medium">Caixa {c.numero}</span>
                      <span className="text-blue-600 text-sm">{c.filiais?.nome || "-"}</span>
                      <span className="text-gray-600">{
                        // Para caixas FECHADOS, buscar operador do fechamento
                        c.status === "FECHADO" && c.caixas_fechamentos?.[0]?.operadores?.nome
                          ? c.caixas_fechamentos[0].operadores.nome
                          : c.operadores?.nome || "-"
                      }</span>
                      <span className="text-sm text-gray-500 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {c.data_abertura ? new Date(c.data_abertura).toLocaleString("pt-BR", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        }) : "-"}
                      </span>
                      <span className="text-green-700 font-medium">
                        R$ {Number(c.valor_abertura || 0).toFixed(2).replace(".", ",")}
                      </span>
                      <span>
                        <Badge variant={c.status === "ABERTO" ? "default" : "secondary"}>
                          {c.status}
                        </Badge>
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <p>Nenhum caixa encontrado no periodo selecionado</p>
                </div>
              )}
            </div>
            
            {caixas && (
              <p className="text-sm text-gray-500 mt-2">
                {caixas.length} caixa(s) encontrado(s)
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// Funcao auxiliar para renderizar a tela de fechamento
async function renderFechamento(
  supabase: any, 
  caixa: any, 
  empresaId: string | undefined,
  modoPdv: boolean,
  caixasLista?: any[],
  dataInicio?: string,
  dataFim?: string
) {
  // Buscar operador
  let operador: any = null
  if (caixa.operador_atual_id) {
    const { data: op } = await supabase
      .from("operadores")
      .select("*, empresas(*), filiais(*)")
      .eq("id", caixa.operador_atual_id)
      .single()
    operador = op
  }
  
  if (!operador) {
    operador = {
      id: "consulta",
      nome: "Consulta",
      codigo: "000",
      empresas: null,
      filiais: null,
    }
  }

  // Buscar movimento de abertura
  const { data: movimentoAbertura } = await supabase
    .from("movimentos_caixa")
    .select("*")
    .eq("caixa_id", caixa.id)
    .eq("tipo", "ABERTURA")
    .order("data_movimento", { ascending: false })
    .limit(1)
    .maybeSingle()

  // Buscar TODAS as vendas do caixa usando admin client (bypassar RLS)
  // Inclui FINALIZADO e C (cancelado) para mostrar cupons cancelados na lista
  // NAO filtra por data - busca todas as vendas do caixa que estao abertas ou finalizadas
  const adminClient = createAdminClient()
  const { data: vendas } = await adminClient
    .from("vendas")
    .select("id, numero_cupom, valor_total, data_venda, status, vendas_pagamentos(*, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(*))")
    .eq("caixa_id", caixa.id)
    .in("status", ["FINALIZADO", "C"])
    .order("data_venda", { ascending: true })

  // Buscar TODAS as sangrias do caixa (sem filtro de data)
  const { data: sangrias } = await supabase
    .from("sangrias")
    .select("*")
    .eq("caixa_id", caixa.id)

  // Buscar formas de pagamento
  const { data: formasPagamento } = await supabase
    .from("formas_pagamento")
    .select("id, descricao, tipo, destino_banco_id, ativo")
    .eq("empresa_id", empresaId || caixa.empresa_id)
    .eq("ativo", true)
    .order("descricao")

  // Buscar tesouraria
  const { data: tesouraria } = await supabase
    .from("tesouraria")
    .select("*")
    .eq("empresa_id", empresaId || caixa.empresa_id)
    .maybeSingle()

  return (
    <FechamentoCaixaInterface
      caixa={caixa}
      operador={operador}
      movimentoAbertura={movimentoAbertura}
      vendas={vendas || []}
      sangrias={sangrias || []}
      formasPagamento={formasPagamento || []}
      tesouraria={tesouraria}
      bancos={[]}
      modoPdv={modoPdv}
      voltarUrl={modoPdv ? "/pdv" : `/caixa/fechamento?data_inicio=${dataInicio}&data_fim=${dataFim}`}
    />
  )
}
