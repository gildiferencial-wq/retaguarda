"use client"

import type React from "react"
import { ArrowLeft, Upload, AlertTriangle, CheckCircle2, XCircle, FileSpreadsheet } from "lucide-react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { createBrowserClient } from "@/lib/supabase"
import * as XLSX from "xlsx"

interface ImportResult {
  success: boolean
  total: number
  imported: number
  rejected: number
  errors: Array<{ linha: number; erro: string; dados: Record<string, unknown> }>
}

export default function ImportarProdutosPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<"add" | "replace">("replace") // Sempre limpa a tabela antes de importar
  const [gerarCodigoBarras, setGerarCodigoBarras] = useState(false) // Gerar codigo de barras automaticamente
  const [importing, setImporting] = useState(false)
  const [deleting, setDeleting] = useState(false) // Estado para fase de deleção
  const [deleteCount, setDeleteCount] = useState(0) // Quantidade de produtos deletados
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState<string>("")
  const [loading, setLoading] = useState(true)
  
  // Funcao para gerar codigo de barras interno baseado no codigo do produto
  // Formato: 789 (prefixo Brasil) + codigo do produto (ate 9 digitos) + digito verificador
  const gerarCodigoBarrasInterno = (codigo: string): string => {
    // Usar apenas numeros do codigo
    const numeros = codigo.replace(/\D/g, "")
    
    // Formato: prefixo 789 + codigo (sem zeros a esquerda)
    const codigoBase = "789" + numeros
    
    // Preencher ate 12 digitos para calcular o digito verificador EAN-13
    const codigo12 = codigoBase.slice(0, 12).padEnd(12, "0")
    
    // Calcular digito verificador EAN-13
    let soma = 0
    for (let i = 0; i < 12; i++) {
      const digito = parseInt(codigo12[i], 10)
      soma += i % 2 === 0 ? digito : digito * 3
    }
    const digitoVerificador = (10 - (soma % 10)) % 10
    
    return codigo12 + digitoVerificador
  }

  useEffect(() => {
    const loadEmpresa = async () => {
      const supabase = createBrowserClient()
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        console.log("[v0] Importacao Produtos - Usuario logado:", user.email, user.id)
        
        // CORRECAO: Buscar via company_users (tabela correta de vinculo usuario-empresa)
        const { data: companyUser, error: cuError } = await supabase
          .from("company_users")
          .select("empresa_id, empresas:empresa_id(nome_fantasia)")
          .eq("user_id", user.id)
          .maybeSingle()
        
        console.log("[v0] CompanyUser encontrado:", companyUser, "Erro:", cuError)
        
        if (companyUser?.empresa_id) {
          setEmpresaId(companyUser.empresa_id)
          setEmpresaNome((companyUser.empresas as { nome_fantasia: string })?.nome_fantasia || "")
          console.log("[v0] Empresa definida para importacao:", companyUser.empresa_id)
        } else {
          // Fallback para operadores (PDV)
          const { data: operador } = await supabase
            .from("operadores")
            .select("empresa_id, empresas:empresa_id(nome_fantasia)")
            .eq("id", user.id)
            .maybeSingle()
          
          console.log("[v0] Operador fallback:", operador)
          
          if (operador?.empresa_id) {
            setEmpresaId(operador.empresa_id)
            setEmpresaNome((operador.empresas as { nome_fantasia: string })?.nome_fantasia || "")
          } else {
            console.log("[v0] ERRO: Usuario sem empresa vinculada!")
          }
        }
      }
      setLoading(false)
    }
    loadEmpresa()
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setResult(null)
    }
  }

  const parseBoolean = (value: string | undefined | null): boolean => {
    if (!value) return true
    const v = String(value).toUpperCase().trim()
    return v === "S" || v === "SIM" || v === "TRUE" || v === "1"
  }

  const handleImport = async () => {
    if (!file || !empresaId) return

    setImporting(true)
    setDeleting(false)
    setDeleteCount(0)
    setProgress(0)
    
    const supabase = createBrowserClient()
    const errors: ImportResult["errors"] = []
    let imported = 0

    try {
      // Ler arquivo Excel
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data)
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet) as Record<string, unknown>[]

      if (jsonData.length === 0) {
        setResult({
          success: false,
          total: 0,
          imported: 0,
          rejected: 0,
          errors: [{ linha: 0, erro: "Arquivo vazio ou formato inválido", dados: {} }]
        })
        setImporting(false)
        return
      }

      // PASSO 1: Se modo REPLACE, deletar TODOS os produtos da empresa via API
      if (mode === "replace") {
        setDeleting(true)
        setProgress(5)
        
        // Contar quantos produtos existem
        const { count: totalProdutos } = await supabase
          .from("produtos")
          .select("*", { count: "exact", head: true })
          .eq("empresa_id", empresaId)
        
        if (totalProdutos && totalProdutos > 0) {
          setDeleteCount(totalProdutos)
          setProgress(10)
          
          // Chamar API para limpar produtos (executa no servidor, sem timeout do client)
          const response = await fetch("/api/produtos/limpar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ empresaId })
          })
          
          const result = await response.json()
          
          if (!response.ok || !result.success) {
            setResult({
              success: false,
              total: 0,
              imported: 0,
              rejected: 1,
              errors: [{ linha: 0, erro: `Erro ao limpar produtos: ${result.error || result.erros?.join(", ") || "Erro desconhecido"}`, dados: {} }]
            })
            setImporting(false)
            setDeleting(false)
            return
          }
        }
        
        setDeleting(false)
        setProgress(50)
      }
      
      // PASSO 2: Buscar produtos restantes para fazer upsert (update ou insert)
      const { data: produtosExistentes } = await supabase
        .from("produtos")
        .select("id, codigo")
        .eq("empresa_id", empresaId)
      
      const mapaProdutos: Record<string, string> = {}
      for (const p of produtosExistentes || []) {
        mapaProdutos[String(p.codigo)] = p.id
      }

      const total = jsonData.length
      const startProgress = mode === "replace" ? 50 : 0

      // Processar cada linha
      for (let i = 0; i < jsonData.length; i++) {
        const row = jsonData[i]
        // Progress de 40% a 100% (ou 0% a 100% se não deletou)
        setProgress(startProgress + Math.round(((i + 1) / total) * (100 - startProgress)))

        // Validar campos obrigatórios
        if (!row.codigo || !row.descricao || !row.unidade || !row.preco_venda) {
          errors.push({
            linha: i + 2,
            erro: "Campos obrigatórios faltando (codigo, descricao, unidade, preco_venda)",
            dados: row
          })
          continue
        }

        // Preparar dados do produto com empresa_id do usuário logado
        const produto = {
          empresa_id: empresaId, // IMPORTANTE: Sempre usa o empresa_id do usuário logado
          codigo: String(row.codigo),
          codigo_barras: row.codigo_barras 
            ? String(row.codigo_barras) 
            : (gerarCodigoBarras ? gerarCodigoBarrasInterno(String(row.codigo)) : null),
          descricao: String(row.descricao),
          descricao_resumida: row.descricao_resumida ? String(row.descricao_resumida) : null,
          unidade: String(row.unidade).toUpperCase(),
          preco_custo: row.preco_custo ? Number(row.preco_custo) : 0,
          preco_venda: Number(row.preco_venda),
          preco_atacado: row.preco_atacado ? Number(row.preco_atacado) : 0,
          preco_oferta: row.preco_oferta ? Number(row.preco_oferta) : 0,
          margem_lucro: row.margem_lucro ? Number(row.margem_lucro) : null,
          estoque_atual: row.estoque_atual ? Number(row.estoque_atual) : 0,
          estoque_minimo: row.estoque_minimo ? Number(row.estoque_minimo) : 0,
          cest: row.cest ? String(row.cest) : null,
          origem_mercadoria: row.origem_mercadoria ? String(row.origem_mercadoria) : "0",
          aliquota_icms: row.aliquota_icms ? Number(row.aliquota_icms) : 0,
          aliquota_pis: row.aliquota_pis ? Number(row.aliquota_pis) : 0,
          aliquota_cofins: row.aliquota_cofins ? Number(row.aliquota_cofins) : 0,
          aliquota_ipi: row.aliquota_ipi ? Number(row.aliquota_ipi) : 0,
          // Sempre preencher como true (S) automaticamente
          disponivel_pdv: true,
          disponivel_balcao: true,
          disponivel_app_vendas: true,
          ativo: parseBoolean(row.ativo as string),
        }

        // Verificar se produto já existe usando o mapa (pelo codigo)
        const produtoExistenteId = mapaProdutos[String(produto.codigo)]
        
        if (produtoExistenteId) {
          // ATUALIZAR produto existente
          const { error } = await supabase
            .from("produtos")
            .update(produto)
            .eq("id", produtoExistenteId)
            .eq("empresa_id", empresaId) // Seguranca extra

          if (error) {
            errors.push({ linha: i + 2, erro: `Erro ao atualizar: ${error.message}`, dados: row })
          } else {
            imported++
          }
        } else {
          // INSERIR novo produto
          const { error } = await supabase.from("produtos").insert(produto)

          if (error) {
            errors.push({ linha: i + 2, erro: `Erro ao inserir: ${error.message}`, dados: row })
          } else {
            imported++
          }
        }
      }

      setResult({
        success: errors.length === 0,
        total,
        imported,
        rejected: errors.length,
        errors
      })
    } catch (error) {
      setResult({
        success: false,
        total: 0,
        imported: 0,
        rejected: 1,
        errors: [{ linha: 0, erro: String(error), dados: {} }]
      })
    }

    setImporting(false)
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6 flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  if (!empresaId) {
    return (
      <div className="container mx-auto p-6 space-y-6 max-w-4xl">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Você precisa estar logado e vinculado a uma empresa para importar produtos.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href="/configuracoes/importacao">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Importar Produtos</h1>
          <p className="text-muted-foreground mt-1">Faça upload da planilha Excel com os dados dos produtos</p>
        </div>
      </div>

      <Alert className="bg-emerald-50 border-emerald-200">
        <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
        <AlertDescription className="text-emerald-800">
          Os produtos serão importados para a empresa: <strong>{empresaNome}</strong>
        </AlertDescription>
      </Alert>

      {result ? (
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center justify-center py-4 text-center">
              {result.success ? (
                <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
              ) : (
                <XCircle className="h-16 w-16 text-amber-500 mb-4" />
              )}
              <h3 className="text-xl font-semibold mb-2">
                {result.success ? "Importação Concluída!" : "Importação Concluída com Alertas"}
              </h3>
              <div className="grid grid-cols-3 gap-4 my-4 w-full max-w-md">
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-2xl font-bold">{result.total}</p>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-2xl font-bold text-green-600">{result.imported}</p>
                  <p className="text-xs text-green-600">Importados</p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg">
                  <p className="text-2xl font-bold text-red-600">{result.rejected}</p>
                  <p className="text-xs text-red-600">Rejeitados</p>
                </div>
              </div>
              
              {result.errors.length > 0 && (
                <div className="w-full mt-4 text-left">
                  <h4 className="font-semibold mb-2">Erros encontrados:</h4>
                  <div className="max-h-60 overflow-y-auto border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-20">Linha</TableHead>
                          <TableHead>Erro</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.errors.slice(0, 50).map((err, idx) => (
                          <TableRow key={idx}>
                            <TableCell>{err.linha}</TableCell>
                            <TableCell className="text-sm text-red-600">{err.erro}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {result.errors.length > 50 && (
                      <p className="p-2 text-sm text-muted-foreground">
                        ... e mais {result.errors.length - 50} erros
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <Link href="/cadastros/produtos">
                  <Button>Ver Produtos</Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => {
                    setResult(null)
                    setFile(null)
                    setProgress(0)
                  }}
                >
                  Nova Importação
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Modo de Importação</CardTitle>
              <CardDescription>Escolha como os dados serão importados</CardDescription>
            </CardHeader>
            <CardContent>
              <RadioGroup value={mode} onValueChange={(value) => setMode(value as "add" | "replace")}>
                <div className="flex items-start space-x-3 space-y-0 rounded-md border p-4">
                  <RadioGroupItem value="add" id="add" />
                  <div className="space-y-1 leading-none flex-1">
                    <Label htmlFor="add" className="font-semibold text-base cursor-pointer">
                      Adicionar / Atualizar
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      Novos produtos serão adicionados. Produtos com mesmo código serão atualizados.
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 space-y-0 rounded-md border p-4">
                  <RadioGroupItem value="replace" id="replace" />
                  <div className="space-y-1 leading-none flex-1">
                    <Label htmlFor="replace" className="font-semibold text-base cursor-pointer">
                      Substituir Todos os Dados
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      ATENÇÃO: Todos os produtos da empresa serão removidos antes da importação
                    </p>
                  </div>
                </div>
              </RadioGroup>

              {mode === "replace" && (
                <Alert className="mt-4" variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Esta ação é irreversível! Todos os produtos atuais de {empresaNome} serão permanentemente excluídos.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Opcoes Adicionais</CardTitle>
              <CardDescription>Configure opcoes extras para a importacao</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-start space-x-3 rounded-md border p-4">
                <input
                  type="checkbox"
                  id="gerarCodigoBarras"
                  checked={gerarCodigoBarras}
                  onChange={(e) => setGerarCodigoBarras(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-gray-300"
                />
                <div className="space-y-1 leading-none flex-1">
                  <Label htmlFor="gerarCodigoBarras" className="font-semibold text-base cursor-pointer">
                    Gerar Codigo de Barras Automaticamente
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Para produtos sem codigo de barras na planilha, sera gerado um codigo EAN-13 baseado no codigo interno do produto.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upload da Planilha</CardTitle>
              <CardDescription>Selecione o arquivo Excel (.xlsx) para importar</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {importing ? (
                <div className="py-8 space-y-4">
                  {deleting ? (
                    <>
                      <p className="text-center text-red-600 font-semibold">
                        Deletando {deleteCount} produtos anteriores...
                      </p>
                      <p className="text-center text-sm text-muted-foreground">
                        Aguarde, esta operação pode demorar alguns segundos
                      </p>
                    </>
                  ) : (
                    <p className="text-center text-muted-foreground">Importando produtos...</p>
                  )}
                  <Progress value={progress} className="w-full" />
                  <p className="text-center text-sm text-muted-foreground">{progress}% concluído</p>
                </div>
              ) : (
                <>
                  <div className="border-2 border-dashed rounded-lg p-8 text-center">
                    <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <input
                      type="file"
                      accept=".xlsx,.xls"
                      onChange={handleFileChange}
                      className="hidden"
                      id="file-upload"
                    />
                    <label htmlFor="file-upload">
                      <Button variant="outline" asChild>
                        <span>Selecionar Arquivo</span>
                      </Button>
                    </label>
                    {file && (
                      <p className="mt-4 text-sm text-muted-foreground">
                        Arquivo selecionado: <span className="font-semibold">{file.name}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex gap-3">
                    <Button className="flex-1" disabled={!file} onClick={handleImport}>
                      Iniciar Importação
                    </Button>
                    <Link href="/configuracoes/importacao/produtos">
                      <Button variant="outline">Ver Template</Button>
                    </Link>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
