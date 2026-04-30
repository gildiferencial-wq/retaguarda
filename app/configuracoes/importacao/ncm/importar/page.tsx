"use client"

import type React from "react"
import { ArrowLeft, Upload, AlertTriangle, CheckCircle2, XCircle, FileSpreadsheet, Info, Hash, Eye } from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { createBrowserClient } from "@/lib/supabase"
import * as XLSX from "xlsx"

interface ImportResult {
  success: boolean
  total: number
  imported: number
  rejected: number
  ncmCompletos: number
  titulos: number
  errors: Array<{ linha: number; erro: string; dados: Record<string, unknown> }>
}

interface NCMPreview {
  codigo: string
  codigoLimpo: string
  descricao: string
  nivel: "capitulo" | "posicao" | "subposicao" | "ncm"
  digitos: number
}

export default function ImportarNCMPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<"add" | "replace">("replace")
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [preview, setPreview] = useState<NCMPreview[]>([])
  const [showPreview, setShowPreview] = useState(false)

  // Funcao para limpar codigo NCM (remover pontos e espacos)
  const limparCodigo = (codigo: string): string => {
    return String(codigo).replace(/[.\s-]/g, "").trim()
  }

  // Funcao para determinar o nivel do NCM baseado nos digitos
  const getNivel = (codigoLimpo: string): NCMPreview["nivel"] => {
    const digitos = codigoLimpo.length
    if (digitos <= 2) return "capitulo"
    if (digitos <= 4) return "posicao"
    if (digitos < 8) return "subposicao"
    return "ncm"
  }

  // Funcao para obter cor do badge
  const getBadgeStyle = (nivel: NCMPreview["nivel"]) => {
    switch (nivel) {
      case "capitulo":
        return "bg-slate-200 text-slate-700 border-slate-300"
      case "posicao":
        return "bg-blue-100 text-blue-700 border-blue-300"
      case "subposicao":
        return "bg-purple-100 text-purple-700 border-purple-300"
      case "ncm":
        return "bg-emerald-500 text-white"
    }
  }

  // Funcao para obter cor da linha
  const getRowStyle = (nivel: NCMPreview["nivel"]) => {
    switch (nivel) {
      case "capitulo":
        return "bg-slate-100"
      case "posicao":
        return "bg-blue-50"
      case "subposicao":
        return "bg-purple-50"
      case "ncm":
        return "bg-emerald-50"
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      setFile(selectedFile)
      setResult(null)
      setPreview([])

      // Gerar preview dos primeiros 100 registros
      try {
        const data = await selectedFile.arrayBuffer()
        const workbook = XLSX.read(data)
        const sheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[sheetName]
        const jsonData = XLSX.utils.sheet_to_json(worksheet) as Record<string, unknown>[]

        const previewData: NCMPreview[] = jsonData.slice(0, 100).map((row) => {
          const codigo = String(row.Codigo || row.codigo || row.CODIGO || "")
          const codigoLimpo = limparCodigo(codigo)
          const descricao = String(row.Descricao || row.descricao || row.DESCRICAO || "")
          const nivel = getNivel(codigoLimpo)

          return {
            codigo,
            codigoLimpo,
            descricao,
            nivel,
            digitos: codigoLimpo.length,
          }
        })

        setPreview(previewData)
      } catch (error) {
        console.error("Erro ao gerar preview:", error)
      }
    }
  }

  const handleImport = async () => {
    if (!file) return

    setImporting(true)
    setProgress(0)

    const supabase = createBrowserClient()
    const errors: ImportResult["errors"] = []
    let imported = 0
    let ncmCompletos = 0
    let titulos = 0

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
          ncmCompletos: 0,
          titulos: 0,
          errors: [{ linha: 0, erro: "Arquivo vazio ou formato inválido", dados: {} }],
        })
        setImporting(false)
        return
      }

      // Se modo substituir, deletar todos os NCMs
      if (mode === "replace") {
        console.log("[v0] MODO SUBSTITUIR - Deletando todos os NCMs")
        const { error: deleteError } = await supabase.from("ncm").delete().neq("id", "00000000-0000-0000-0000-000000000000")

        if (deleteError) {
          console.log("[v0] ERRO ao deletar NCMs:", deleteError)
        } else {
          console.log("[v0] NCMs deletados com sucesso!")
        }
      }

      const total = jsonData.length
      const BATCH_SIZE = 100

      // Processar em lotes para melhor performance
      for (let batch = 0; batch < Math.ceil(total / BATCH_SIZE); batch++) {
        const startIdx = batch * BATCH_SIZE
        const endIdx = Math.min(startIdx + BATCH_SIZE, total)
        const batchData = jsonData.slice(startIdx, endIdx)

        const ncmsToInsert: { codigo: string; descricao: string; ativo: boolean }[] = []

        for (let i = 0; i < batchData.length; i++) {
          const row = batchData[i]
          const globalIdx = startIdx + i

          // Buscar codigo e descricao (case insensitive)
          const codigoOriginal = String(row.Codigo || row.codigo || row.CODIGO || "")
          const descricao = String(row.Descricao || row.descricao || row.DESCRICAO || "")

          if (!codigoOriginal || !descricao) {
            errors.push({
              linha: globalIdx + 2,
              erro: "Campos obrigatórios faltando (Codigo, Descricao)",
              dados: row,
            })
            continue
          }

          const codigoLimpo = limparCodigo(codigoOriginal)

          if (codigoLimpo.length === 0) {
            errors.push({
              linha: globalIdx + 2,
              erro: "Código NCM inválido após limpeza",
              dados: row,
            })
            continue
          }

          // Determinar se é NCM completo (8 dígitos) ou título/subtítulo
          const isNCMCompleto = codigoLimpo.length === 8

          if (isNCMCompleto) {
            ncmCompletos++
          } else {
            titulos++
          }

          // Preparar dados do NCM
          ncmsToInsert.push({
            codigo: codigoLimpo,
            descricao: descricao.trim(),
            ativo: isNCMCompleto, // Apenas NCMs completos ficam ativos para uso
          })
        }

        // Inserir lote
        if (ncmsToInsert.length > 0) {
          if (mode === "add") {
            // Modo adicionar: upsert por codigo
            const { error } = await supabase.from("ncm").upsert(ncmsToInsert, { onConflict: "codigo" })

            if (error) {
              // Se erro no lote, tentar um a um
              for (const ncm of ncmsToInsert) {
                const { error: singleError } = await supabase.from("ncm").upsert(ncm, { onConflict: "codigo" })

                if (singleError) {
                  errors.push({ linha: 0, erro: `${ncm.codigo}: ${singleError.message}`, dados: ncm })
                } else {
                  imported++
                }
              }
            } else {
              imported += ncmsToInsert.length
            }
          } else {
            // Modo substituir: insert direto
            const { error } = await supabase.from("ncm").insert(ncmsToInsert)

            if (error) {
              // Se erro no lote, tentar um a um
              for (const ncm of ncmsToInsert) {
                const { error: singleError } = await supabase.from("ncm").insert(ncm)

                if (singleError) {
                  errors.push({ linha: 0, erro: `${ncm.codigo}: ${singleError.message}`, dados: ncm })
                } else {
                  imported++
                }
              }
            } else {
              imported += ncmsToInsert.length
            }
          }
        }

        setProgress(Math.round((endIdx / total) * 100))
      }

      setResult({
        success: errors.length === 0,
        total,
        imported,
        rejected: errors.length,
        ncmCompletos,
        titulos,
        errors,
      })
    } catch (error) {
      setResult({
        success: false,
        total: 0,
        imported: 0,
        rejected: 1,
        ncmCompletos: 0,
        titulos: 0,
        errors: [{ linha: 0, erro: String(error), dados: {} }],
      })
    }

    setImporting(false)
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
          <h1 className="text-3xl font-bold">Importar Tabela NCM</h1>
          <p className="text-muted-foreground mt-1">Faça upload da planilha Excel com a tabela NCM completa</p>
        </div>
      </div>

      <Alert className="bg-indigo-50 border-indigo-200">
        <Info className="h-4 w-4 text-indigo-600" />
        <AlertDescription className="text-indigo-800">
          A tabela NCM será importada para uso em todo o sistema. Códigos com <strong>8 dígitos</strong> ficarão disponíveis 
          para vincular aos produtos. Títulos e subtítulos (menos de 8 dígitos) serão importados apenas para referência.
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
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-4 w-full">
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-2xl font-bold">{result.total}</p>
                  <p className="text-xs text-muted-foreground">Total Linhas</p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-2xl font-bold text-green-600">{result.imported}</p>
                  <p className="text-xs text-green-600">Importados</p>
                </div>
                <div className="bg-emerald-50 p-3 rounded-lg border-2 border-emerald-300">
                  <p className="text-2xl font-bold text-emerald-600">{result.ncmCompletos}</p>
                  <p className="text-xs text-emerald-600">NCMs Completos (8 dig)</p>
                </div>
                <div className="bg-slate-100 p-3 rounded-lg">
                  <p className="text-2xl font-bold text-slate-600">{result.titulos}</p>
                  <p className="text-xs text-slate-500">Títulos/Subtítulos</p>
                </div>
              </div>

              {result.rejected > 0 && (
                <div className="bg-red-50 p-3 rounded-lg mb-4">
                  <p className="text-2xl font-bold text-red-600">{result.rejected}</p>
                  <p className="text-xs text-red-600">Rejeitados</p>
                </div>
              )}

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
                            <TableCell>{err.linha || "-"}</TableCell>
                            <TableCell className="text-sm text-red-600">{err.erro}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    {result.errors.length > 50 && (
                      <p className="p-2 text-sm text-muted-foreground">... e mais {result.errors.length - 50} erros</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3 mt-6">
                <Link href="/cadastros/ncm">
                  <Button>Ver Tabela NCM</Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => {
                    setResult(null)
                    setFile(null)
                    setProgress(0)
                    setPreview([])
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
                      Novos NCMs serão adicionados. NCMs com mesmo código serão atualizados.
                    </p>
                  </div>
                </div>
                <div className="flex items-start space-x-3 space-y-0 rounded-md border p-4">
                  <RadioGroupItem value="replace" id="replace" />
                  <div className="space-y-1 leading-none flex-1">
                    <Label htmlFor="replace" className="font-semibold text-base cursor-pointer">
                      Substituir Toda a Tabela
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      ATENÇÃO: Toda a tabela NCM será removida antes da importação
                    </p>
                  </div>
                </div>
              </RadioGroup>

              {mode === "replace" && (
                <Alert className="mt-4" variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Esta ação é irreversível! Toda a tabela NCM atual será permanentemente excluída.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upload da Planilha</CardTitle>
              <CardDescription>Selecione o arquivo Excel (.xlsx) com a tabela NCM</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {importing ? (
                <div className="py-8 space-y-4">
                  <p className="text-center text-muted-foreground">Importando tabela NCM...</p>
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

                  {/* Preview da planilha */}
                  {preview.length > 0 && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Eye className="h-4 w-4" />
                          Preview (primeiros 100 registros)
                        </h4>
                        <div className="flex gap-2 text-sm">
                          <Badge className="bg-emerald-500">
                            {preview.filter((p) => p.nivel === "ncm").length} NCMs completos
                          </Badge>
                          <Badge variant="outline" className="bg-slate-100">
                            {preview.filter((p) => p.nivel !== "ncm").length} Títulos
                          </Badge>
                        </div>
                      </div>

                      <Dialog open={showPreview} onOpenChange={setShowPreview}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" className="w-full">
                            <Eye className="h-4 w-4 mr-2" />
                            Ver Preview Completo
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-3xl max-h-[80vh]">
                          <DialogHeader>
                            <DialogTitle>Preview da Importação NCM</DialogTitle>
                          </DialogHeader>
                          <ScrollArea className="h-[60vh]">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead className="w-32">Código</TableHead>
                                  <TableHead>Descrição</TableHead>
                                  <TableHead className="w-40">Tipo</TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {preview.map((item, idx) => (
                                  <TableRow key={idx} className={getRowStyle(item.nivel)}>
                                    <TableCell className="font-mono text-sm">{item.codigo}</TableCell>
                                    <TableCell className="text-sm">{item.descricao}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline" className={getBadgeStyle(item.nivel)}>
                                        {item.nivel === "ncm"
                                          ? `NCM (${item.digitos} dígitos)`
                                          : item.nivel === "capitulo"
                                            ? `Capítulo (${item.digitos} dígitos)`
                                            : item.nivel === "posicao"
                                              ? `Posição (${item.digitos} dígitos)`
                                              : `Subposição (${item.digitos} dígitos)`}
                                      </Badge>
                                    </TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </ScrollArea>
                        </DialogContent>
                      </Dialog>

                      {/* Mini preview */}
                      <div className="border rounded-lg overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-32">Código</TableHead>
                              <TableHead>Descrição</TableHead>
                              <TableHead className="w-32">Tipo</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {preview.slice(0, 5).map((item, idx) => (
                              <TableRow key={idx} className={getRowStyle(item.nivel)}>
                                <TableCell className="font-mono text-sm">{item.codigo}</TableCell>
                                <TableCell className="text-sm truncate max-w-[200px]">{item.descricao}</TableCell>
                                <TableCell>
                                  <Badge variant="outline" className={`text-xs ${getBadgeStyle(item.nivel)}`}>
                                    {item.nivel === "ncm" ? "NCM" : item.nivel}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        {preview.length > 5 && (
                          <p className="p-2 text-xs text-muted-foreground text-center">
                            ... e mais {preview.length - 5} registros no preview
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" disabled={!file} onClick={handleImport}>
                      <Hash className="h-4 w-4 mr-2" />
                      Iniciar Importação
                    </Button>
                    <Link href="/configuracoes/importacao/ncm">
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
