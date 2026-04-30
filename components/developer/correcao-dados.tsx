"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { 
  Search, 
  Trash2, 
  RefreshCw, 
  AlertTriangle,
  CheckCircle2,
  Database,
  Calendar,
  Building2,
  Filter,
  Loader2
} from "lucide-react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"

interface Empresa {
  id: string
  nome_fantasia: string
  razao_social: string
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface RegistroTabela {
  id: string
  [key: string]: any
  _selecionado?: boolean
}

// Tabelas que podem ser corrigidas e suas configurações
const TABELAS_CORRECAO = {
  "nfe_entrada": {
    nome: "Notas de Entrada",
    colunas: ["numero_nfe", "serie", "fornecedor_nome", "data_entrada", "valor_total"],
    colunaData: "data_entrada",
    colunaEmpresa: "empresa_id",
    colunaFilial: "filial_id",
    afetaEstoque: true,
    descricao: "Notas fiscais de entrada de mercadorias"
  },
  "nfe_entrada_itens": {
    nome: "Itens de Notas de Entrada",
    colunas: ["nfe_entrada_id", "codigo_produto_nfe", "descricao_nfe", "quantidade", "valor_unitario", "valor_total"],
    colunaData: "created_at",
    colunaEmpresa: null,
    colunaFilial: null,
    afetaEstoque: true,
    tabelaPai: "nfe_entrada",
    descricao: "Itens das notas de entrada"
  },
  "movimentacoes_estoque": {
    nome: "Movimentos de Estoque",
    colunas: ["origem", "destino", "status", "data_movimentacao", "total_itens"],
    colunaData: "data_movimentacao",
    colunaEmpresa: "empresa_id",
    colunaFilial: "filial_id",
    afetaEstoque: true,
    descricao: "Todos os movimentos de entrada e saída"
  },
  "vendas": {
    nome: "Vendas (PDV)",
    colunas: ["numero_cupom", "data_venda", "valor_total", "status"],
    colunaData: "data_venda",
    colunaEmpresa: "empresa_id",
    colunaFilial: "filial_id",
    afetaEstoque: true,
    descricao: "Vendas realizadas no PDV"
  },
  "movimentos_cobranca": {
    nome: "Movimentos de Cobrança",
    colunas: ["local_cobranca_id", "tipo", "valor", "descricao", "data_movimento"],
    colunaData: "data_movimento",
    colunaEmpresa: "empresa_id",
    colunaFilial: "filial_id",
    afetaEstoque: false,
    descricao: "Movimentos financeiros de tesouraria"
  },
  "contas_pagar": {
    nome: "Contas a Pagar",
    colunas: ["fornecedor_nome", "documento", "valor_documento", "data_vencimento", "situacao"],
    colunaData: "data_vencimento",
    colunaEmpresa: null,
    colunaFilial: "filial_id",
    afetaEstoque: false,
    descricao: "Títulos a pagar"
  },
  "contas_receber": {
    nome: "Contas a Receber",
    colunas: ["cliente_nome", "titulo", "valor_documento", "data_vencimento", "situacao"],
    colunaData: "data_vencimento",
    colunaEmpresa: "empresa_id",
    colunaFilial: "filial_id",
    afetaEstoque: false,
    descricao: "Títulos a receber"
  }
}

export function CorrecaoDados() {
  const [empresas, setEmpresas] = useState<Empresa[]>([])
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [empresaSelecionada, setEmpresaSelecionada] = useState<string>("")
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [tabelaSelecionada, setTabelaSelecionada] = useState<string>("")
  const [dataInicio, setDataInicio] = useState<string>("")
  const [dataFim, setDataFim] = useState<string>("")
  const [dataBalanco, setDataBalanco] = useState<string>("")
  const [registros, setRegistros] = useState<RegistroTabela[]>([])
  const [registrosSelecionados, setRegistrosSelecionados] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [atualizando, setAtualizando] = useState(false)
  const [showConfirmDelete, setShowConfirmDelete] = useState(false)
  const [showConfirmUpdate, setShowConfirmUpdate] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro" | "info"; texto: string } | null>(null)
  const [produtosAfetados, setProdutosAfetados] = useState<string[]>([])

  const supabase = createBrowserClient()

  useEffect(() => {
    carregarEmpresas()
  }, [])

  useEffect(() => {
    if (empresaSelecionada) {
      carregarFiliais()
    } else {
      setFiliais([])
      setFilialSelecionada("")
    }
  }, [empresaSelecionada])

  async function carregarEmpresas() {
    const { data } = await supabase
      .from("empresas")
      .select("id, nome_fantasia, razao_social")
      .eq("ativo", true)
      .order("nome_fantasia")

    if (data) setEmpresas(data)
  }

  async function carregarFiliais() {
    const { data } = await supabase
      .from("filiais")
      .select("id, nome, codigo")
      .eq("empresa_id", empresaSelecionada)
      .eq("ativa", true)
      .order("codigo")

    if (data) setFiliais(data)
  }

  async function buscarRegistros() {
    if (!empresaSelecionada || !tabelaSelecionada || !dataInicio || !dataFim) {
      setMensagem({ tipo: "erro", texto: "Preencha todos os campos obrigatórios" })
      return
    }

    setBuscando(true)
    setMensagem(null)
    setRegistros([])
    setRegistrosSelecionados(new Set())

    try {
      const config = TABELAS_CORRECAO[tabelaSelecionada as keyof typeof TABELAS_CORRECAO] as any
      
      let data: any[] = []
      let error: any = null
      
      // Para tabelas que não tem empresa_id diretamente (como nfe_entrada_itens),
      // precisamos buscar primeiro os IDs da tabela pai
      if (config.tabelaPai) {
        // Buscar IDs da tabela pai filtrados pela empresa
        const tabelaPaiConfig = TABELAS_CORRECAO[config.tabelaPai as keyof typeof TABELAS_CORRECAO] as any
        
        let queryPai = supabase
          .from(config.tabelaPai)
          .select("id")
          .gte(tabelaPaiConfig.colunaData, `${dataInicio}T00:00:00`)
          .lte(tabelaPaiConfig.colunaData, `${dataFim}T23:59:59`)
        
        if (tabelaPaiConfig.colunaEmpresa) {
          queryPai = queryPai.eq(tabelaPaiConfig.colunaEmpresa, empresaSelecionada)
        }
        if (filialSelecionada && tabelaPaiConfig.colunaFilial) {
          queryPai = queryPai.eq(tabelaPaiConfig.colunaFilial, filialSelecionada)
        }
        
        const { data: paiIds, error: paiError } = await queryPai
        
        if (paiError) {
          setMensagem({ tipo: "erro", texto: `Erro ao buscar registros pai: ${paiError.message}` })
          return
        }
        
        if (!paiIds || paiIds.length === 0) {
          setMensagem({ tipo: "info", texto: "Nenhum registro encontrado no período selecionado" })
          setRegistros([])
          return
        }
        
        // Buscar itens filtrando pelos IDs da tabela pai
        const idsArray = paiIds.map(p => p.id)
        const chaveEstrangeira = `${config.tabelaPai}_id` // ex: nfe_entrada_id
        
        const { data: itensData, error: itensError } = await supabase
          .from(tabelaSelecionada)
          .select("*")
          .in(chaveEstrangeira, idsArray)
          .order(config.colunaData, { ascending: false })
          .limit(500)
        
        data = itensData || []
        error = itensError
        
      } else {
        // Busca normal para tabelas com empresa_id
        let query = supabase
          .from(tabelaSelecionada)
          .select("*")
        
        // Filtrar por empresa se a tabela tiver coluna empresa_id
        if (config.colunaEmpresa) {
          query = query.eq(config.colunaEmpresa, empresaSelecionada)
        }
        
        // Filtrar por data
        query = query
          .gte(config.colunaData, `${dataInicio}T00:00:00`)
          .lte(config.colunaData, `${dataFim}T23:59:59`)
          .order(config.colunaData, { ascending: false })
          .limit(500)

        // Filtrar por filial se selecionada
        if (filialSelecionada && config.colunaFilial) {
          query = query.eq(config.colunaFilial, filialSelecionada)
        }

        const result = await query
        data = result.data || []
        error = result.error
      }

      if (error) {
        setMensagem({ tipo: "erro", texto: `Erro ao buscar registros: ${error.message}` })
        return
      }

      setRegistros(data || [])
      
      if (data && data.length === 0) {
        setMensagem({ tipo: "info", texto: "Nenhum registro encontrado no período selecionado" })
      } else {
        setMensagem({ tipo: "sucesso", texto: `${data?.length || 0} registro(s) encontrado(s)` })
      }

    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro: ${error.message}` })
    } finally {
      setBuscando(false)
    }
  }

  function toggleRegistro(id: string) {
    const novos = new Set(registrosSelecionados)
    if (novos.has(id)) {
      novos.delete(id)
    } else {
      novos.add(id)
    }
    setRegistrosSelecionados(novos)
  }

  function toggleTodos() {
    if (registrosSelecionados.size === registros.length) {
      setRegistrosSelecionados(new Set())
    } else {
      setRegistrosSelecionados(new Set(registros.map(r => r.id)))
    }
  }

  async function excluirSelecionados() {
    if (registrosSelecionados.size === 0) {
      setMensagem({ tipo: "erro", texto: "Selecione ao menos um registro para excluir" })
      return
    }

    setExcluindo(true)
    setMensagem(null)

    try {
      const config = TABELAS_CORRECAO[tabelaSelecionada as keyof typeof TABELAS_CORRECAO]
      const ids = Array.from(registrosSelecionados)

      // Se afeta estoque, coletar produtos afetados
      if (config.afetaEstoque) {
        const registrosAExcluir = registros.filter(r => ids.includes(r.id))
        const produtos = new Set<string>()
        
        registrosAExcluir.forEach(r => {
          if (r.produto_id) produtos.add(r.produto_id)
        })
        
        setProdutosAfetados(Array.from(produtos))
      }

      // Registrar no log antes de excluir
      await supabase.from("logs_erros_duplicidade").insert({
        tabela: tabelaSelecionada,
        chave_unica: `EXCLUSAO_MANUAL_${ids.length}_REGISTROS`,
        dados_tentativa: { ids_excluidos: ids, data_exclusao: new Date().toISOString() },
        empresa_id: empresaSelecionada,
        mensagem: `Exclusão manual de ${ids.length} registro(s) da tabela ${tabelaSelecionada}`
      })

      // Excluir os registros
      const { error } = await supabase
        .from(tabelaSelecionada)
        .delete()
        .in("id", ids)

      if (error) {
        setMensagem({ tipo: "erro", texto: `Erro ao excluir: ${error.message}` })
        return
      }

      // Remover da lista local
      setRegistros(registros.filter(r => !ids.includes(r.id)))
      setRegistrosSelecionados(new Set())
      
      setMensagem({ 
        tipo: "sucesso", 
        texto: `${ids.length} registro(s) excluído(s) com sucesso!${config.afetaEstoque ? " Clique em ATUALIZAR para recalcular o estoque." : ""}` 
      })

    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro: ${error.message}` })
    } finally {
      setExcluindo(false)
      setShowConfirmDelete(false)
    }
  }

  async function atualizarEstoque() {
    if (!dataBalanco) {
      setMensagem({ tipo: "erro", texto: "Informe a data do balanço para recalcular o estoque" })
      return
    }

    if (produtosAfetados.length === 0) {
      setMensagem({ tipo: "info", texto: "Nenhum produto foi afetado pelas exclusões" })
      return
    }

    setAtualizando(true)
    setMensagem(null)

    try {
      let produtosAtualizados = 0

      for (const produtoId of produtosAfetados) {
        // Buscar quantidade do balanço
        const { data: balanco } = await supabase
          .from("estoque_balanco")
          .select("quantidade")
          .eq("produto_id", produtoId)
          .eq("empresa_id", empresaSelecionada)
          .gte("data_balanco", dataBalanco)
          .order("data_balanco", { ascending: false })
          .limit(1)
          .maybeSingle()

        const qtdBalanco = balanco?.quantidade || 0

        // Calcular todas as ENTRADAS após o balanço
        const { data: entradas } = await supabase
          .from("movimentos_estoque")
          .select("quantidade")
          .eq("produto_id", produtoId)
          .eq("empresa_id", empresaSelecionada)
          .eq("tipo_movimento", "ENTRADA")
          .gte("data_movimento", `${dataBalanco}T00:00:00`)

        const totalEntradas = (entradas || []).reduce((sum, e) => sum + (e.quantidade || 0), 0)

        // Calcular todas as SAÍDAS após o balanço (PDV, requisições, etc.)
        const { data: saidas } = await supabase
          .from("movimentos_estoque")
          .select("quantidade")
          .eq("produto_id", produtoId)
          .eq("empresa_id", empresaSelecionada)
          .eq("tipo_movimento", "SAIDA")
          .gte("data_movimento", `${dataBalanco}T00:00:00`)

        const totalSaidas = (saidas || []).reduce((sum, s) => sum + (s.quantidade || 0), 0)

        // Calcular estoque atual: Balanço + Entradas - Saídas
        const estoqueAtual = qtdBalanco + totalEntradas - totalSaidas

        // Atualizar na tabela produtos
        await supabase
          .from("produtos")
          .update({ 
            estoque_atual: estoqueAtual,
            updated_at: new Date().toISOString()
          })
          .eq("id", produtoId)
          .eq("empresa_id", empresaSelecionada)

        // Atualizar na tabela estoque (se existir)
        await supabase
          .from("estoque")
          .update({ 
            quantidade: estoqueAtual,
            updated_at: new Date().toISOString()
          })
          .eq("produto_id", produtoId)
          .eq("empresa_id", empresaSelecionada)

        // Atualizar em estoque_filial (se tiver filial selecionada)
        if (filialSelecionada) {
          await supabase
            .from("estoque_filial")
            .update({ 
              quantidade: estoqueAtual,
              updated_at: new Date().toISOString()
            })
            .eq("produto_id", produtoId)
            .eq("filial_id", filialSelecionada)
        }

        produtosAtualizados++
      }

      setMensagem({ 
        tipo: "sucesso", 
        texto: `Estoque atualizado! ${produtosAtualizados} produto(s) recalculado(s) com base no balanço de ${format(new Date(dataBalanco), "dd/MM/yyyy", { locale: ptBR })}.` 
      })

      setProdutosAfetados([])

    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro ao atualizar estoque: ${error.message}` })
    } finally {
      setAtualizando(false)
      setShowConfirmUpdate(false)
    }
  }

  function formatarValor(valor: any): string {
    if (valor === null || valor === undefined) return "-"
    if (typeof valor === "boolean") return valor ? "Sim" : "Não"
    if (typeof valor === "number") return valor.toLocaleString("pt-BR")
    if (typeof valor === "string" && valor.includes("T")) {
      try {
        return format(new Date(valor), "dd/MM/yyyy HH:mm", { locale: ptBR })
      } catch {
        return valor
      }
    }
    return String(valor).substring(0, 50)
  }

  const config = tabelaSelecionada ? TABELAS_CORRECAO[tabelaSelecionada as keyof typeof TABELAS_CORRECAO] : null

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-amber-600" />
            Correção de Dados
          </CardTitle>
          <CardDescription>
            Selecione a empresa, período e tabela para visualizar e corrigir registros duplicados
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Empresa */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Empresa/Cliente *
              </Label>
              <Select value={empresaSelecionada} onValueChange={setEmpresaSelecionada}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a empresa" />
                </SelectTrigger>
                <SelectContent>
                  {empresas.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.nome_fantasia}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Filial */}
            {filiais.length > 0 && (
              <div className="space-y-2">
                <Label>Filial</Label>
                <Select value={filialSelecionada || "todas"} onValueChange={(val) => setFilialSelecionada(val === "todas" ? "" : val)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Todas as filiais" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as filiais</SelectItem>
                    {filiais.map((fil) => (
                      <SelectItem key={fil.id} value={fil.id}>
                        {fil.codigo} - {fil.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Data Início */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Data Início *
              </Label>
              <Input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
              />
            </div>

            {/* Data Fim */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Data Fim *
              </Label>
              <Input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Tabela */}
            <div className="space-y-2 lg:col-span-2">
              <Label className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Tabela *
              </Label>
              <Select value={tabelaSelecionada} onValueChange={setTabelaSelecionada}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a tabela" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TABELAS_CORRECAO).map(([key, config]) => (
                    <SelectItem key={key} value={key}>
                      <div className="flex flex-col">
                        <span>{config.nome}</span>
                        <span className="text-xs text-muted-foreground">{config.descricao}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Data do Balanço */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Data do Balanço
              </Label>
              <Input
                type="date"
                value={dataBalanco}
                onChange={(e) => setDataBalanco(e.target.value)}
                placeholder="Para recálculo de estoque"
              />
            </div>

            {/* Botão Buscar */}
            <div className="space-y-2 flex items-end">
              <Button 
                onClick={buscarRegistros} 
                disabled={buscando}
                className="w-full"
              >
                {buscando ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Search className="h-4 w-4 mr-2" />
                )}
                Buscar Registros
              </Button>
            </div>
          </div>

          {config && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={config.afetaEstoque ? "destructive" : "secondary"}>
                {config.afetaEstoque ? "Afeta Estoque" : "Não afeta estoque"}
              </Badge>
              <span>{config.descricao}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Mensagens */}
      {mensagem && (
        <div className={`p-4 rounded-lg flex items-center gap-2 ${
          mensagem.tipo === "sucesso" ? "bg-green-50 text-green-800 border border-green-200" :
          mensagem.tipo === "erro" ? "bg-red-50 text-red-800 border border-red-200" :
          "bg-blue-50 text-blue-800 border border-blue-200"
        }`}>
          {mensagem.tipo === "sucesso" ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : mensagem.tipo === "erro" ? (
            <AlertTriangle className="h-5 w-5" />
          ) : (
            <AlertTriangle className="h-5 w-5" />
          )}
          {mensagem.texto}
        </div>
      )}

      {/* Tabela de Registros */}
      {registros.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Registros Encontrados</CardTitle>
              <CardDescription>
                {registrosSelecionados.size} de {registros.length} registro(s) selecionado(s)
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleTodos}
              >
                {registrosSelecionados.size === registros.length ? "Desmarcar Todos" : "Marcar Todos"}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowConfirmDelete(true)}
                disabled={registrosSelecionados.size === 0 || excluindo}
              >
                {excluindo ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4 mr-2" />
                )}
                Excluir Selecionados ({registrosSelecionados.size})
              </Button>
              {config?.afetaEstoque && produtosAfetados.length > 0 && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => setShowConfirmUpdate(true)}
                  disabled={atualizando || !dataBalanco}
                >
                  {atualizando ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Atualizar Estoque ({produtosAfetados.length})
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="border rounded-lg overflow-auto max-h-[500px]">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead className="w-[50px]">
                      <Checkbox
                        checked={registrosSelecionados.size === registros.length && registros.length > 0}
                        onCheckedChange={toggleTodos}
                      />
                    </TableHead>
                    <TableHead>ID</TableHead>
                    {config?.colunas.map((col) => (
                      <TableHead key={col}>{col.replace(/_/g, " ").toUpperCase()}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registros.map((registro) => (
                    <TableRow 
                      key={registro.id}
                      className={registrosSelecionados.has(registro.id) ? "bg-red-50" : ""}
                    >
                      <TableCell>
                        <Checkbox
                          checked={registrosSelecionados.has(registro.id)}
                          onCheckedChange={() => toggleRegistro(registro.id)}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {String(registro.id).substring(0, 8)}...
                      </TableCell>
                      {config?.colunas.map((col) => (
                        <TableCell key={col}>
                          {formatarValor(registro[col])}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dialog Confirmar Exclusão */}
      <AlertDialog open={showConfirmDelete} onOpenChange={setShowConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Confirmar Exclusão
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>Você está prestes a excluir <strong>{registrosSelecionados.size} registro(s)</strong> da tabela <strong>{config?.nome}</strong>.</p>
              
              {config?.afetaEstoque && (
                <p className="text-amber-600 font-medium">
                  Esta tabela afeta o estoque. Após a exclusão, clique em "Atualizar Estoque" para recalcular as quantidades.
                </p>
              )}
              
              <p className="text-red-600 font-medium">Esta ação não pode ser desfeita!</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={excluirSelecionados}
              className="bg-red-600 hover:bg-red-700"
            >
              {excluindo ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Sim, Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Confirmar Atualização de Estoque */}
      <AlertDialog open={showConfirmUpdate} onOpenChange={setShowConfirmUpdate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-amber-600">
              <RefreshCw className="h-5 w-5" />
              Confirmar Atualização de Estoque
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <p>Você está prestes a recalcular o estoque de <strong>{produtosAfetados.length} produto(s)</strong>.</p>
              
              <p>A fórmula utilizada será:</p>
              <div className="bg-slate-100 p-3 rounded-lg font-mono text-sm">
                Estoque Atual = Qtd Balanço + Entradas - Saídas
              </div>
              
              <p>Data base do balanço: <strong>{dataBalanco ? format(new Date(dataBalanco), "dd/MM/yyyy", { locale: ptBR }) : "Não informada"}</strong></p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={atualizarEstoque}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {atualizando ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Sim, Atualizar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
