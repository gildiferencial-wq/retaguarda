"use client"

import React from "react"

import { useState, useEffect, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { ArrowLeft, Upload, FileSpreadsheet, AlertCircle, CheckCircle, Download, Trash2, Save, Printer } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"
import * as XLSX from "xlsx"

interface ItemInventario {
  id: string
  codigoProd: string
  codigoBar: string
  descProd: string
  qtdContada: number
  estoqueAtual: number
  diferenca: number
  marcadoErro: boolean
  observacao: string
  produto_id?: string
}

interface Filial {
  id: string
  nome: string
  numero: number
}

interface TipoMovimento {
  id: string
  codigo: string
  descricao: string
  tipo: string
  operacao: string
  usar_como_estoque_inicial: boolean
}

export default function ImportarInventarioPage() {
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [itens, setItens] = useState<ItemInventario[]>([])
  const [arquivos, setArquivos] = useState<File[]>([])
  const [loading, setLoading] = useState(false)
  const [importando, setImportando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const [statusMsg, setStatusMsg] = useState("")
  const [erro, setErro] = useState<string | null>(null)
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [modoImportacao, setModoImportacao] = useState<"zerar" | "adicionar">("zerar")
  const [busca, setBusca] = useState("")
  const [somenteErros, setSomenteErros] = useState(false)
  const [somenteDivergencias, setSomenteDivergencias] = useState(false)
  
  // Novos campos
  const [tiposMovimento, setTiposMovimento] = useState<TipoMovimento[]>([])
  const [tipoMovimentoSelecionado, setTipoMovimentoSelecionado] = useState<string>("")
  const [nomeBalanco, setNomeBalanco] = useState<string>("")
  const [dataEstoqueInicial, setDataEstoqueInicial] = useState<string>("")
  
  const supabase = createClient()

  useEffect(() => {
    carregarFiliais()
    carregarTiposMovimento()
  }, [])

  const carregarFiliais = async () => {
    const { data } = await supabase
      .from("filiais")
      .select("id, nome, numero")
      .eq("ativa", true)
      .order("numero")
    
    if (data) setFiliais(data)
  }

  const carregarTiposMovimento = async () => {
    // Buscar tipos da tabela correta
    const { data } = await supabase
      .from("tipos_movimentacao")
      .select("id, codigo, descricao, tipo, operacao, usar_como_estoque_inicial")
      .eq("ativo", true)
      .order("codigo")
    
    if (data) {
      setTiposMovimento(data)
      // Selecionar automaticamente o tipo INVENTARIO como padrão
      const inventario = data.find(t => t.codigo === "INVENTARIO")
      if (inventario) setTipoMovimentoSelecionado(inventario.id)
    }
  }

  const baixarTemplate = () => {
    // Criar template de exemplo
    const template = [
      { codigoProd: "001", codigoBar: "7891234567890", DescProd: "PRODUTO EXEMPLO 1", qtdContada: 10 },
      { codigoProd: "002", codigoBar: "7891234567891", DescProd: "PRODUTO EXEMPLO 2", qtdContada: 25 },
      { codigoProd: "003", codigoBar: "", DescProd: "PRODUTO EXEMPLO 3 (SEM CODIGO BARRAS)", qtdContada: 5 },
    ]

    const ws = XLSX.utils.json_to_sheet(template)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Inventario")

    // Ajustar largura das colunas
    ws["!cols"] = [
      { wch: 12 },
      { wch: 18 },
      { wch: 40 },
      { wch: 12 }
    ]

    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" })
    const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "template_inventario.xlsx"
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const processarArquivo = async (file: File) => {
    if (!filialSelecionada) {
      toast.error("Selecione a filial antes de carregar o arquivo")
      return
    }

    setLoading(true)
    setErro(null)
    setStatusMsg("Lendo arquivo...")

    try {
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data, { type: "array" })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet)

      console.log("[v0] Total de linhas na planilha:", jsonData.length)
      if (jsonData.length > 0) {
        console.log("[v0] Primeira linha da planilha:", jsonData[0])
        console.log("[v0] Colunas disponiveis:", Object.keys(jsonData[0] as any))
      }

      setStatusMsg("Processando itens...")
      
      // Agrupar produtos duplicados na planilha (mesmo codigo soma as quantidades)
      const produtosAgrupados: Record<string, { codigoProd: string; codigoBar: string; descProd: string; qtdContada: number }> = {}
      let linhasIgnoradas = 0
      let linhasDuplicadas = 0

      for (const row of jsonData as any[]) {
        const codigoProd = String(row.codigoProd || row["Código do produto"] || row.codigo || "").trim()
        const codigoBar = String(row.codigoBar || row["Código de Barras"] || row.codigo_barras || "").trim()
        const descProd = String(row.DescProd || row["Descrição do produto"] || row.descricao || "").trim()
        const qtdContada = Number(row.qtdContada || row["Quantidade contada"] || row.quantidade || 0)

        if (!codigoProd && !codigoBar) {
          linhasIgnoradas++
          continue
        }

        const chave = codigoProd || codigoBar

        if (produtosAgrupados[chave]) {
          // Produto duplicado - SOMA a quantidade
          produtosAgrupados[chave].qtdContada += qtdContada
          linhasDuplicadas++
        } else {
          produtosAgrupados[chave] = { codigoProd, codigoBar, descProd, qtdContada }
        }
      }

      console.log("[v0] Linhas ignoradas (sem codigo):", linhasIgnoradas)
      console.log("[v0] Linhas duplicadas (somadas):", linhasDuplicadas)
      console.log("[v0] Produtos unicos apos agrupamento:", Object.keys(produtosAgrupados).length)

      const itensProcessados: ItemInventario[] = []
      const chaves = Object.keys(produtosAgrupados)
      let produtosNaoEncontrados = 0

      for (let i = 0; i < chaves.length; i++) {
        const item = produtosAgrupados[chaves[i]]

        // Buscar produto no banco
        let query = supabase.from("produtos").select("id, codigo, descricao, estoque_atual")
        
        if (item.codigoProd) {
          query = query.eq("codigo", item.codigoProd)
        } else if (item.codigoBar) {
          query = query.eq("codigo_barras", item.codigoBar)
        }

        const { data: produto } = await query.maybeSingle()

        if (!produto) {
          produtosNaoEncontrados++
        }

        // Buscar estoque da FILIAL selecionada (nao o global)
        let estoqueAtual = 0
        if (produto && filialSelecionada) {
          const { data: estoqueFilial } = await supabase
            .from("estoque_filiais")
            .select("quantidade")
            .eq("filial_id", filialSelecionada)
            .eq("produto_id", produto.id)
            .maybeSingle()
          
          estoqueAtual = Number(estoqueFilial?.quantidade) || 0
        }

        itensProcessados.push({
          id: `item-${i}`,
          codigoProd: item.codigoProd || produto?.codigo || "",
          codigoBar: item.codigoBar,
          descProd: item.descProd || produto?.descricao || "PRODUTO NAO ENCONTRADO",
          qtdContada: item.qtdContada,
          estoqueAtual,
          diferenca: item.qtdContada - estoqueAtual,
          marcadoErro: !produto,
          observacao: !produto ? "Produto nao encontrado no cadastro" : "",
          produto_id: produto?.id
        })

        if (i % 50 === 0) {
          setStatusMsg(`Processando item ${i + 1} de ${chaves.length}...`)
        }
      }

      console.log("[v0] Produtos nao encontrados no cadastro:", produtosNaoEncontrados)
      console.log("[v0] Total de itens processados:", itensProcessados.length)
      console.log("[v0] Itens validos (com produto_id):", itensProcessados.filter(i => i.produto_id).length)

      setItens(itensProcessados)
      setArquivos([file])
      toast.success(`${itensProcessados.length} itens carregados (${produtosNaoEncontrados} nao encontrados)`)
    } catch (err: any) {
      setErro("Erro ao processar arquivo: " + err.message)
      toast.error("Erro ao processar arquivo")
    } finally {
      setLoading(false)
      setStatusMsg("")
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    
    // Validar campos obrigatórios
    if (!filialSelecionada || !tipoMovimentoSelecionado || !nomeBalanco || !dataEstoqueInicial) {
      toast.error("Preencha todos os campos obrigatórios antes de carregar os arquivos")
      return
    }
    
    setArquivos(Array.from(files))
    
    // Processar todos os arquivos
    for (const file of Array.from(files)) {
      await processarArquivo(file)
    }
  }

  const toggleErroItem = (itemId: string) => {
    setItens(prev => prev.map(item => 
      item.id === itemId ? { ...item, marcadoErro: !item.marcadoErro } : item
    ))
  }

  const atualizarQuantidade = (itemId: string, novaQtd: number) => {
    setItens(prev => prev.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          qtdContada: novaQtd,
          diferenca: novaQtd - item.estoqueAtual
        }
      }
      return item
    }))
  }

  const atualizarObservacao = (itemId: string, obs: string) => {
    setItens(prev => prev.map(item => 
      item.id === itemId ? { ...item, observacao: obs } : item
    ))
  }

  const removerItem = (itemId: string) => {
    setItens(prev => prev.filter(item => item.id !== itemId))
  }

  const itensValidos = itens.filter(i => !i.marcadoErro && i.produto_id)
  const itensComErro = itens.filter(i => i.marcadoErro || !i.produto_id)

  const itensFiltrados = itens.filter(item => {
    if (somenteErros && !item.marcadoErro) return false
    if (somenteDivergencias && item.diferenca === 0) return false
    if (busca) {
      const termoBusca = busca.toLowerCase()
      return item.codigoProd.toLowerCase().includes(termoBusca) ||
             item.codigoBar.toLowerCase().includes(termoBusca) ||
             item.descProd.toLowerCase().includes(termoBusca)
    }
    return true
  })

  const iniciarImportacao = () => {
    if (itensValidos.length === 0) {
      toast.error("Nenhum item valido para importar")
      return
    }
    setShowConfirmDialog(true)
  }

  const confirmarImportacao = async () => {
    setShowConfirmDialog(false)
    setImportando(true)
    setProgresso(0)

    console.log("[v0] === INICIANDO IMPORTACAO ===")
    console.log("[v0] Modo de importacao:", modoImportacao)
    console.log("[v0] Filial selecionada:", filialSelecionada)
    console.log("[v0] Total de itens validos para importar:", itensValidos.length)

    try {
      // Se modo ZERAR: primeiro zera TODOS os produtos da empresa/filial
      if (modoImportacao === "zerar") {
        console.log("[v0] Modo ZERAR selecionado - iniciando zeramento...")
        
        // Buscar empresa_id da filial
        const { data: filial, error: filialError } = await supabase
          .from("filiais")
          .select("empresa_id")
          .eq("id", filialSelecionada)
          .single()

        console.log("[v0] Filial encontrada:", filial, "Erro:", filialError)

        if (filial?.empresa_id) {
          console.log("[v0] Empresa ID:", filial.empresa_id)
          
          // Buscar TODOS os produtos da empresa (com paginacao)
          let todosProdutos: any[] = []
          let pagina = 0
          const tamanhoPagina = 1000
          let temMais = true

          while (temMais) {
            const { data: produtos, error: prodError } = await supabase
              .from("produtos")
              .select("id, estoque_atual")
              .eq("empresa_id", filial.empresa_id)
              .neq("estoque_atual", 0) // Busca todos que NAO sao zero (positivos E negativos)
              .range(pagina * tamanhoPagina, (pagina + 1) * tamanhoPagina - 1)

            console.log("[v0] Pagina", pagina, "- Produtos encontrados:", produtos?.length, "Erro:", prodError)

            if (produtos && produtos.length > 0) {
              todosProdutos = [...todosProdutos, ...produtos]
              pagina++
              temMais = produtos.length === tamanhoPagina
            } else {
              temMais = false
            }
          }

          console.log("[v0] TOTAL de produtos para zerar:", todosProdutos.length)

          if (todosProdutos.length > 0) {
            // Zerar estoque_filiais da filial selecionada
            let zerados = 0
            
            // Buscar todos os registros de estoque_filiais da filial
            let estoqueFilialItems: any[] = []
            let efOffset = 0
            while (true) {
              const { data: efData } = await supabase
                .from("estoque_filiais")
                .select("id, produto_id, quantidade")
                .eq("filial_id", filialSelecionada)
                .neq("quantidade", 0)
                .range(efOffset, efOffset + 999)
              if (!efData || efData.length === 0) break
              estoqueFilialItems.push(...efData)
              if (efData.length < 1000) break
              efOffset += 1000
            }

            // Zerar estoque_filiais da filial
            for (const ef of estoqueFilialItems) {
              await supabase
                .from("estoque_filiais")
                .update({ quantidade: 0 })
                .eq("id", ef.id)

              // Registrar no historico o zeramento
              await supabase
                .from("estoque_historico")
                .insert({
                  produto_id: ef.produto_id,
                  filial_id: filialSelecionada,
                  empresa_id: filial.empresa_id,
                  tipo: "SAIDA",
                  tipo_movimento_id: tipoMovimentoSelecionado,
                  quantidade: -Number(ef.quantidade),
                  saldo_anterior: Number(ef.quantidade),
                  saldo_posterior: 0,
                  origem: "ZERAMENTO_INVENTARIO",
                  nome_balanco: nomeBalanco,
                  observacao: "Zeramento geral para inventario",
                  created_at: dataEstoqueInicial
                })
              zerados++
            }

            console.log("[v0] Produtos zerados com sucesso:", zerados)
            toast.info(`${zerados} produtos zerados na filial`)
          } else {
            console.log("[v0] Nenhum produto para zerar (todos ja estao com estoque 0)")
          }
        } else {
          console.log("[v0] ERRO: Nao encontrou empresa_id da filial!")
        }
      } else {
        console.log("[v0] Modo ADICIONAR selecionado - nao vai zerar estoque")
      }

      const total = itensValidos.length
      let itensImportados = 0
      let itensSemProdutoId = 0

      // Agora atualiza os produtos do inventario com as quantidades contadas
      for (let i = 0; i < itensValidos.length; i++) {
        const item = itensValidos[i]
        
        if (!item.produto_id) {
          itensSemProdutoId++
          continue
        }

        // Buscar estoque atual da FILIAL (sera 0 se zerou)
        const { data: efAtual } = await supabase
          .from("estoque_filiais")
          .select("quantidade")
          .eq("filial_id", filialSelecionada)
          .eq("produto_id", item.produto_id)
          .maybeSingle()

        const estoqueAnterior = Number(efAtual?.quantidade) || 0
        let novoEstoque = item.qtdContada

        if (modoImportacao === "adicionar") {
          novoEstoque = estoqueAnterior + item.qtdContada
        }

        // Atualizar estoque_filiais da filial
        await supabase
          .from("estoque_filiais")
          .upsert({
            filial_id: filialSelecionada,
            produto_id: item.produto_id,
            quantidade: novoEstoque,
            custo_medio: 0
          }, { onConflict: "filial_id,produto_id" })

        // Buscar tipo de movimento selecionado para obter empresa_id
        const tipoMov = tiposMovimento.find(t => t.id === tipoMovimentoSelecionado)
        
        // Buscar empresa_id
        const { data: filialData } = await supabase
          .from("filiais")
          .select("empresa_id")
          .eq("id", filialSelecionada)
          .single()

        // Registrar no historico
        await supabase
          .from("estoque_historico")
          .insert({
            produto_id: item.produto_id,
            filial_id: filialSelecionada,
            empresa_id: filialData?.empresa_id,
            tipo: tipoMov?.tipo || "ENTRADA",
            tipo_movimento_id: tipoMovimentoSelecionado,
            quantidade: novoEstoque - estoqueAnterior,
            saldo_anterior: estoqueAnterior,
            saldo_posterior: novoEstoque,
            origem: "ENTRADA_INVENTARIO",
            nome_balanco: nomeBalanco,
            observacao: `Inventario importado - Quantidade contada: ${item.qtdContada}`,
            created_at: dataEstoqueInicial
          })

        itensImportados++
        setProgresso(Math.round(((i + 1) / total) * 100))
      }

      console.log("[v0] === IMPORTACAO FINALIZADA ===")
      console.log("[v0] Itens importados com sucesso:", itensImportados)
      console.log("[v0] Itens ignorados (sem produto_id):", itensSemProdutoId)

      toast.success(`Inventario importado! ${itensImportados} produtos atualizados.`)
      setItens([])
      setArquivos([])
    } catch (err: any) {
      toast.error("Erro ao importar: " + err.message)
    } finally {
      setImportando(false)
      setProgresso(0)
    }
  }

  const imprimirRelatorioErros = () => {
    const win = window.open("", "_blank")
    if (!win) return

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Relatorio de Erros - Inventario</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { font-size: 18px; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
          th { background: #f0f0f0; }
          .erro { color: red; }
        </style>
      </head>
      <body>
        <h1>Relatorio de Produtos com Erros na Contagem</h1>
        <p>Total de itens com erro: ${itensComErro.length}</p>
        <table>
          <tr>
            <th>Codigo</th>
            <th>Cod. Barras</th>
            <th>Descricao</th>
            <th>Qtd Contada</th>
            <th>Observacao</th>
          </tr>
          ${itensComErro.map(item => `
            <tr>
              <td>${item.codigoProd}</td>
              <td>${item.codigoBar}</td>
              <td>${item.descProd}</td>
              <td>${item.qtdContada}</td>
              <td class="erro">${item.observacao}</td>
            </tr>
          `).join("")}
        </table>
        <script>window.print()</script>
      </body>
      </html>
    `
    win.document.write(html)
    win.document.close()
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/inventario">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Importar Inventario</h1>
          <p className="text-muted-foreground">Carregue o arquivo de inventario para atualizar o estoque</p>
        </div>
      </div>

      {/* Card de Template e Estrutura */}
      <Card className="border-blue-200 bg-blue-50">
        <CardHeader>
          <CardTitle className="text-blue-900 flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Template e Estrutura do Arquivo
          </CardTitle>
          <CardDescription>Baixe o modelo e veja a estrutura esperada do arquivo Excel</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h4 className="font-semibold mb-2">Colunas do arquivo:</h4>
              <ul className="text-sm space-y-1 text-muted-foreground">
                <li><strong>codigoProd</strong> - Codigo interno do produto *</li>
                <li><strong>codigoBar</strong> - Codigo de barras (EAN)</li>
                <li><strong>DescProd</strong> - Descricao do produto</li>
                <li><strong>qtdContada</strong> - Quantidade contada no inventario *</li>
              </ul>
              <p className="text-xs mt-2 text-muted-foreground">* Campos obrigatorios</p>
            </div>
            <div className="flex items-center justify-center">
              <Button onClick={baixarTemplate} variant="outline" className="gap-2 bg-transparent">
                <Download className="h-4 w-4" />
                Baixar Template Excel
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Selecao de Filial e Upload */}
      <Card>
        <CardHeader>
          <CardTitle>Configurar Importacao</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Filial de Destino *</Label>
              <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a filial" />
                </SelectTrigger>
                <SelectContent>
                  {filiais.map(f => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.numero} - {f.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Tipo de Movimento *</Label>
              <Select value={tipoMovimentoSelecionado} onValueChange={setTipoMovimentoSelecionado}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {tiposMovimento.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.descricao} {t.usar_como_estoque_inicial && "(Estoque Inicial)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Data do Estoque Inicial *</Label>
              <Input 
                type="date" 
                value={dataEstoqueInicial}
                onChange={e => setDataEstoqueInicial(e.target.value)}
              />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Nome do Balanco/Inventario *</Label>
              <Input 
                placeholder="Ex: Balanco Anual 2026, Contagem Filial 001..."
                value={nomeBalanco}
                onChange={e => setNomeBalanco(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Identificacao de qual balanco foi feito a contagem</p>
            </div>
            
            <div className="space-y-2">
              <Label>Arquivos Excel (.xls ou .xlsx) - Multiplos</Label>
              <Input 
                type="file" 
                accept=".xls,.xlsx"
                multiple
                onChange={handleFileChange}
                disabled={loading || !filialSelecionada || !tipoMovimentoSelecionado || !nomeBalanco || !dataEstoqueInicial}
              />
              {arquivos.length > 0 && (
                <p className="text-xs text-muted-foreground">{arquivos.length} arquivo(s) selecionado(s)</p>
              )}
            </div>
          </div>

          {loading && (
            <div className="space-y-2">
              <Progress value={50} className="h-2" />
              <p className="text-sm text-muted-foreground">{statusMsg}</p>
            </div>
          )}

          {erro && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Tabela de Manutencao */}
      {itens.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Itens Carregados</CardTitle>
                <CardDescription>
                  {itensValidos.length} validos | {itensComErro.length} com erro | {itens.length} total
                </CardDescription>
              </div>
              <div className="flex gap-2">
                {itensComErro.length > 0 && (
                  <Button variant="outline" onClick={imprimirRelatorioErros} className="gap-2 bg-transparent">
                    <Printer className="h-4 w-4" />
                    Imprimir Erros
                  </Button>
                )}
                <Button onClick={iniciarImportacao} disabled={itensValidos.length === 0} className="gap-2">
                  <Save className="h-4 w-4" />
                  Importar ({itensValidos.length})
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Filtros */}
            <div className="flex flex-wrap gap-4 items-center">
              <Input 
                placeholder="Buscar por codigo ou descricao..."
                value={busca}
                onChange={e => setBusca(e.target.value)}
                className="max-w-xs"
              />
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="somenteErros" 
                  checked={somenteErros}
                  onCheckedChange={(c) => setSomenteErros(c === true)}
                />
                <Label htmlFor="somenteErros">Somente erros</Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="somenteDivergencias" 
                  checked={somenteDivergencias}
                  onCheckedChange={(c) => setSomenteDivergencias(c === true)}
                />
                <Label htmlFor="somenteDivergencias">Somente divergencias</Label>
              </div>
            </div>

            {/* Tabela */}
            <div className="border rounded-lg max-h-[500px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 bg-background">
                  <TableRow>
                    <TableHead className="w-10">Erro</TableHead>
                    <TableHead className="w-24">Codigo</TableHead>
                    <TableHead className="w-36">Cod. Barras</TableHead>
                    <TableHead>Descricao</TableHead>
                    <TableHead className="w-24 text-right">Est. Atual</TableHead>
                    <TableHead className="w-28 text-right">Qtd Contada</TableHead>
                    <TableHead className="w-24 text-right">Diferenca</TableHead>
                    <TableHead className="w-40">Observacao</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itensFiltrados.map(item => (
                    <TableRow 
                      key={item.id} 
                      className={item.marcadoErro ? "bg-red-50" : item.diferenca !== 0 ? "bg-yellow-50" : ""}
                    >
                      <TableCell>
                        <Checkbox 
                          checked={item.marcadoErro}
                          onCheckedChange={() => toggleErroItem(item.id)}
                        />
                      </TableCell>
                      <TableCell className="font-mono">{item.codigoProd}</TableCell>
                      <TableCell className="font-mono text-xs">{item.codigoBar}</TableCell>
                      <TableCell className="max-w-[200px] truncate" title={item.descProd}>
                        {item.descProd}
                      </TableCell>
                      <TableCell className="text-right">{item.estoqueAtual}</TableCell>
                      <TableCell className="text-right">
                        <Input 
                          type="number"
                          value={item.qtdContada}
                          onChange={e => atualizarQuantidade(item.id, Number(e.target.value))}
                          className="w-20 h-8 text-right"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={item.diferenca > 0 ? "default" : item.diferenca < 0 ? "destructive" : "secondary"}>
                          {item.diferenca > 0 ? "+" : ""}{item.diferenca}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Input 
                          value={item.observacao}
                          onChange={e => atualizarObservacao(item.id, e.target.value)}
                          placeholder="Obs..."
                          className="h-8 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => removerItem(item.id)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dialog de Confirmacao */}
      <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Importacao do Inventario</DialogTitle>
            <DialogDescription>
              Escolha como deseja atualizar o estoque dos {itensValidos.length} produtos validos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Modo de Importacao:</Label>
              <Select value={modoImportacao} onValueChange={(v: "zerar" | "adicionar") => setModoImportacao(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="zerar">Zerar estoque e definir quantidade contada</SelectItem>
                  <SelectItem value="adicionar">Adicionar quantidade contada ao estoque atual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {modoImportacao === "zerar" 
                  ? "O estoque atual sera substituido pela quantidade contada no inventario."
                  : "A quantidade contada sera adicionada ao estoque atual de cada produto."}
              </AlertDescription>
            </Alert>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfirmDialog(false)}>Cancelar</Button>
            <Button onClick={confirmarImportacao}>Confirmar Importacao</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Progresso */}
      <Dialog open={importando}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Importando Inventario</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Progress value={progresso} className="h-3" />
            <p className="text-center text-sm text-muted-foreground">
              {progresso}% concluido
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
