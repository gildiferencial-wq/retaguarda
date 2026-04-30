"use client"

import type React from "react"
import { ArrowLeft, Upload, FileText, AlertTriangle, CheckCircle2, ImageIcon, Loader2 } from "lucide-react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createBrowserClient } from "@/lib/supabase/client"
import { Progress } from "@/components/ui/progress"

interface ProdutoPDF {
  foto?: string
  codigo?: string
  unidade?: string
  valor_venda?: number
  descricao?: string
  informacoes?: string
  complemento?: string
  referencia?: string
  codigo_barras?: string
  ncm?: string
  marca?: string
}

export default function ImportarProdutosPDFPage() {
  const [file, setFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [parsing, setParsing] = useState(false)
  const [success, setSuccess] = useState(false)
  const [resultados, setResultados] = useState({ importados: 0, erros: 0 })
  const [listaErros, setListaErros] = useState<{ linha: number; campo: string; motivo: string }[]>([])
  const [produtosExtraidos, setProdutosExtraidos] = useState<ProdutoPDF[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const supabase = createBrowserClient()

  useEffect(() => {
    const operadorStr = localStorage.getItem("operador")
    if (operadorStr) {
      const operador = JSON.parse(operadorStr)
      setEmpresaId(operador.empresa_id)
    }
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      if (selectedFile.type === "application/pdf") {
        setFile(selectedFile)
        setProdutosExtraidos([])
        setSuccess(false)
      } else {
        alert("Por favor, selecione um arquivo PDF")
      }
    }
  }

  const extrairDadosPDF = async () => {
    if (!file) return

    setParsing(true)
    setProgress(10)

    try {
      // Enviar para API processar o PDF
      const formData = new FormData()
      formData.append("file", file)
      
      setProgress(30)
      
      const response = await fetch("/api/parse-pdf", {
        method: "POST",
        body: formData,
      })
      
      setProgress(50)
      
      const result = await response.json()
      
      if (!response.ok) {
        throw new Error(result.error || "Erro ao processar PDF")
      }
      
      const textoCompleto = result.texto || ""
      
      if (!textoCompleto || textoCompleto.length < 10) {
        alert("Nao foi possivel extrair texto do PDF. O arquivo pode estar protegido ou ser baseado em imagens. Tente converter para Excel primeiro.")
        setParsing(false)
        return
      }
      
      setProgress(60)
      
      const produtos: ProdutoPDF[] = []

      setProgress(70)

      // Parser específico para o formato da tabela Acwreta/J A Comercio
      // Formato: Cód: XXX | UNIDAD/1 | R$ XX,XX | Descrição | Referência | Código de barras | NCM
      
      // Dividir texto em blocos usando "Cód:" como separador
      const blocos = textoCompleto.split(/Cód[.:]?\s*/i).filter(b => b.trim())
      
      let marcaAtual = ""
      
      for (const bloco of blocos) {
        // Verificar se é uma marca (ex: AZALEIA, BEIRA RIO)
        const marcaMatch = bloco.match(/^([A-Z\s]{3,30})\s*Cód/i)
        if (marcaMatch) {
          marcaAtual = marcaMatch[1].trim()
        }
        
        // Extrair código do produto (número após Cód:)
        const codigoMatch = bloco.match(/^(\d+)/)
        if (!codigoMatch) continue
        
        const codigo = codigoMatch[1]
        
        // Extrair valor (R$ XX,XX)
        const valorMatch = bloco.match(/R\$\s*(\d+[.,]\d{2})/)
        const valor = valorMatch ? Number.parseFloat(valorMatch[1].replace(",", ".")) : 0
        
        // Extrair unidade (UNIDAD/1 ou UN ou similar)
        const unidadeMatch = bloco.match(/UNIDAD\/?\d*|UN\b|PC\b|KG\b|CX\b|PAR\b/i)
        const unidade = unidadeMatch ? "UN" : "UN"
        
        // Extrair código de barras (13-14 dígitos começando com 789 ou 790)
        const codigoBarrasMatch = bloco.match(/\b(7[89]\d{11,12})\b/)
        const codigoBarras = codigoBarrasMatch ? codigoBarrasMatch[1] : null
        
        // Extrair NCM (8 dígitos)
        const ncmMatch = bloco.match(/NCM\s*(\d{8})/i) || bloco.match(/\b(\d{8})\b(?![\d])/)
        const ncm = ncmMatch ? ncmMatch[1] : null
        
        // Extrair referência (número de 4-6 dígitos após "Referência" ou similar)
        const referenciaMatch = bloco.match(/Refer[eê]ncia\s*(\d{4,6})/i) || bloco.match(/Ref[.:]?\s*(\d{4,6})/i)
        const referencia = referenciaMatch ? referenciaMatch[1] : null
        
        // Extrair descrição - texto entre o código e os outros dados
        let descricao = bloco
          .replace(/^\d+\s*/, "") // Remove código
          .replace(/R\$\s*\d+[.,]\d{2}/g, "") // Remove valores
          .replace(/UNIDAD\/?\d*/gi, "") // Remove unidade
          .replace(/\b7[89]\d{11,12}\b/g, "") // Remove código de barras
          .replace(/NCM\s*\d{8}/gi, "") // Remove NCM
          .replace(/Refer[eê]ncia\s*\d+/gi, "") // Remove referência
          .replace(/C[oó]digo de barras\s*\d+/gi, "") // Remove label código barras
          .replace(/\d{8}/g, "") // Remove NCM avulso
          .trim()
        
        // Limpar descrição
        descricao = descricao
          .split(/\s{3,}/)[0] // Pegar primeira parte antes de múltiplos espaços
          .replace(/\s+/g, " ")
          .trim()
        
        if (descricao.length < 5) continue // Ignorar se descrição muito curta
        
        // Adicionar marca à descrição se não estiver presente
        if (marcaAtual && !descricao.toUpperCase().includes(marcaAtual.toUpperCase())) {
          descricao = `${marcaAtual} - ${descricao}`
        }
        
        produtos.push({
          codigo,
          descricao,
          unidade,
          valor_venda: valor,
          codigo_barras: codigoBarras || undefined,
          ncm: ncm || undefined,
          referencia: referencia || undefined,
          marca: marcaAtual || undefined,
        })
      }

      setProgress(90)
      setProdutosExtraidos(produtos)
      setProgress(100)

    } catch (error) {
      console.error("[v0] Erro ao processar PDF:", error)
      alert("Erro ao processar o PDF. Verifique se o arquivo está correto.")
    } finally {
      setParsing(false)
    }
  }

  const handleImport = async () => {
    if (!empresaId || produtosExtraidos.length === 0) return

    setImporting(true)
    let importados = 0
    let erros = 0
    const errosDetalhados: { linha: number; campo: string; motivo: string }[] = []

    try {
      for (let i = 0; i < produtosExtraidos.length; i++) {
        const produto = produtosExtraidos[i]
        const numLinha = i + 1

        try {
          if (!produto.descricao) {
            errosDetalhados.push({ linha: numLinha, campo: "descricao", motivo: "Descrição não encontrada" })
            erros++
            continue
          }

          const novoProduto = {
            empresa_id: empresaId,
            codigo: produto.codigo ? Number.parseInt(produto.codigo) : null,
            descricao: produto.descricao,
            unidade: produto.unidade || "UN",
            preco_venda: produto.valor_venda || 0,
            codigo_barras: produto.codigo_barras || null,
            ncm: produto.ncm || null,
            referencia: produto.referencia || null,
            informacoes: produto.informacoes || null,
            complemento: produto.complemento || null,
            imagem_url: produto.foto || null,
            disponivel_pdv: true,
            disponivel_balcao: true,
            disponivel_app_vendas: true,
            ativo: true,
          }

          const { error } = await supabase.from("produtos").insert(novoProduto)

          if (error) {
            const campoMatch = error.message.match(/column "(\w+)"/)
            const campoErro = campoMatch ? campoMatch[1] : "registro"
            errosDetalhados.push({ linha: numLinha, campo: campoErro, motivo: error.message })
            erros++
          } else {
            importados++
          }
        } catch (err: any) {
          errosDetalhados.push({ linha: numLinha, campo: "sistema", motivo: err.message || "Erro desconhecido" })
          erros++
        }
      }

      setResultados({ importados, erros })
      setListaErros(errosDetalhados)
      setSuccess(true)
    } catch (err) {
      console.error("[v0] Erro na importação:", err)
      alert("Erro ao importar produtos.")
    } finally {
      setImporting(false)
    }
  }

  if (success) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center">
              <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
              <h3 className="text-xl font-semibold mb-2">Importação Concluída!</h3>
              <p className="text-muted-foreground mb-2">
                <span className="text-green-600 font-semibold">{resultados.importados}</span> produtos importados com sucesso.
              </p>
              {resultados.erros > 0 && (
                <div className="w-full max-w-2xl mb-4">
                  <p className="text-red-600 font-semibold mb-2">
                    {resultados.erros} registro(s) com erro:
                  </p>
                  <div className="max-h-60 overflow-y-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-muted sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left">Linha</th>
                          <th className="px-3 py-2 text-left">Campo</th>
                          <th className="px-3 py-2 text-left">Motivo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {listaErros.map((erro, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="px-3 py-2">{erro.linha}</td>
                            <td className="px-3 py-2">{erro.campo}</td>
                            <td className="px-3 py-2 text-red-600">{erro.motivo}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
              <div className="flex gap-4 mt-4">
                <Link href="/cadastros/produtos">
                  <Button>Ver Produtos</Button>
                </Link>
                <Button variant="outline" onClick={() => { setSuccess(false); setFile(null); setProdutosExtraidos([]) }}>
                  Nova Importação
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/configuracoes/importacao">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Importar Produtos de PDF</h1>
          <p className="text-muted-foreground">Extraia produtos de tabelas em arquivos PDF</p>
        </div>
      </div>

      <div className="grid gap-6">
        <Alert>
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>Importante:</strong> A importação de PDF funciona melhor com tabelas bem estruturadas. 
            O sistema tentará identificar: Código de Barras, Descrição, Valor, Unidade, NCM e Referência.
            As imagens do PDF não podem ser extraídas automaticamente nesta versão.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Upload do PDF
            </CardTitle>
            <CardDescription>Selecione o arquivo PDF com a tabela de produtos</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary transition-colors"
              onClick={() => document.getElementById("pdf-input")?.click()}
            >
              <input
                id="pdf-input"
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={handleFileChange}
              />
              {file ? (
                <div className="flex flex-col items-center gap-2">
                  <FileText className="h-12 w-12 text-red-500" />
                  <p className="font-medium">{file.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-12 w-12 text-muted-foreground" />
                  <p className="font-medium">Clique para selecionar o PDF</p>
                  <p className="text-sm text-muted-foreground">ou arraste e solte aqui</p>
                </div>
              )}
            </div>

            {file && !produtosExtraidos.length && (
              <div className="mt-4">
                <Button onClick={extrairDadosPDF} disabled={parsing} className="w-full">
                  {parsing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando PDF...
                    </>
                  ) : (
                    <>
                      <FileText className="mr-2 h-4 w-4" />
                      Extrair Dados do PDF
                    </>
                  )}
                </Button>
                {parsing && (
                  <div className="mt-4">
                    <Progress value={progress} className="h-2" />
                    <p className="text-sm text-muted-foreground mt-2 text-center">{progress}% concluído</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {produtosExtraidos.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Produtos Encontrados ({produtosExtraidos.length})</CardTitle>
              <CardDescription>Revise os produtos extraídos antes de importar</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="max-h-96 overflow-y-auto border rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left">Cód</th>
                      <th className="px-3 py-2 text-left">Descrição</th>
                      <th className="px-3 py-2 text-left">Referência</th>
                      <th className="px-3 py-2 text-left">Cód. Barras</th>
                      <th className="px-3 py-2 text-left">UN</th>
                      <th className="px-3 py-2 text-right">Valor</th>
                      <th className="px-3 py-2 text-left">NCM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {produtosExtraidos.map((produto, idx) => (
                      <tr key={idx} className="border-t hover:bg-muted/50">
                        <td className="px-3 py-2 font-mono">{produto.codigo || "-"}</td>
                        <td className="px-3 py-2 max-w-xs truncate" title={produto.descricao}>{produto.descricao || "-"}</td>
                        <td className="px-3 py-2 font-mono text-xs">{produto.referencia || "-"}</td>
                        <td className="px-3 py-2 font-mono text-xs">{produto.codigo_barras || "-"}</td>
                        <td className="px-3 py-2">{produto.unidade || "-"}</td>
                        <td className="px-3 py-2 text-right">
                          {produto.valor_venda ? `R$ ${produto.valor_venda.toFixed(2)}` : "-"}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs">{produto.ncm || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                <p className="text-sm font-medium mb-2">Campos adicionais que serão preenchidos automaticamente:</p>
                <ul className="text-sm text-muted-foreground list-disc list-inside">
                  <li>disponivel_pdv = Sim</li>
                  <li>disponivel_balcao = Sim</li>
                  <li>disponivel_app_vendas = Sim</li>
                  <li>ativo = Sim</li>
                </ul>
              </div>

              <div className="flex gap-4 mt-4">
                <Button onClick={handleImport} disabled={importing} className="flex-1">
                  {importing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Importando...
                    </>
                  ) : (
                    <>
                      <Upload className="mr-2 h-4 w-4" />
                      Importar {produtosExtraidos.length} Produtos
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={() => { setFile(null); setProdutosExtraidos([]) }}>
                  Cancelar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
