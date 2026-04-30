"use client"

import type React from "react"
import { ArrowLeft, Upload, FileText, AlertTriangle, CheckCircle2, ImageIcon, Loader2, Search, Save } from "lucide-react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createBrowserClient } from "@/lib/supabase/client"
import { Progress } from "@/components/ui/progress"

interface ExtractedProduct {
  index: number
  pageNumber: number
  imageDataUrl: string
  codigo: string | null
  codigoBarras: string | null
  productFound: boolean
  productId: string | null
  productName: string | null
  status: "pending" | "found" | "not_found" | "saved" | "error"
  message?: string
  boundingBox?: { x: number; y: number; width: number; height: number }
}

// Carregar PDF.js via script tag
const loadPdfJs = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib)
      return
    }

    const script = document.createElement("script")
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js"
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"
      resolve(pdfjsLib)
    }
    script.onerror = reject
    document.head.appendChild(script)
  })
}

export default function ImportarFotosPDFPage() {
  const [file, setFile] = useState<File | null>(null)
  const [processing, setProcessing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [progress, setProgress] = useState(0)
  const [extractedProducts, setExtractedProducts] = useState<ExtractedProduct[]>([])
  const [resultados, setResultados] = useState({ salvos: 0, erros: 0 })
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [pdfLoaded, setPdfLoaded] = useState(false)
  const supabase = createBrowserClient()

  useEffect(() => {
    const operadorStr = localStorage.getItem("operador")
    if (operadorStr) {
      const operador = JSON.parse(operadorStr)
      setEmpresaId(operador.empresa_id)
    }
    
    // Pré-carregar PDF.js
    loadPdfJs().then(() => setPdfLoaded(true)).catch(console.error)
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0]
      if (selectedFile.type === "application/pdf") {
        setFile(selectedFile)
        setExtractedProducts([])
        setSuccess(false)
      } else {
        alert("Por favor, selecione um arquivo PDF")
      }
    }
  }

  // Extrair códigos de produto (Cód: XXX) e códigos de barras do texto
  const extractCodesFromText = (text: string): { codigos: string[]; barcodes: string[] } => {
    const codigos: string[] = []
    const barcodes: string[] = []
    
    // Extrair Cód: XXX (código do produto)
    const codMatches = text.match(/C[óo]d[:\.]?\s*(\d+)/gi) || []
    codMatches.forEach(match => {
      const numMatch = match.match(/(\d+)/)
      if (numMatch) codigos.push(numMatch[1])
    })
    
    // EAN-13 (começa com 789 ou 790 para Brasil)
    const ean13Matches = text.match(/\b(7[89]\d{11})\b/g) || []
    // EAN-13 genérico
    const ean13GenericMatches = text.match(/\b(\d{13})\b/g) || []
    
    barcodes.push(...ean13Matches, ...ean13GenericMatches)
    
    return { 
      codigos: [...new Set(codigos)], 
      barcodes: [...new Set(barcodes)] 
    }
  }

  // Buscar produto pelo código interno OU código de barras
  const findProduct = async (codigo: string | null, codigoBarras: string | null): Promise<{ id: string; name: string } | null> => {
    if (!empresaId) return null
    
    // Primeiro tenta pelo código interno
    if (codigo) {
      const { data } = await supabase
        .from("produtos")
        .select("id, descricao")
        .eq("empresa_id", empresaId)
        .eq("codigo", codigo)
        .single()
      
      if (data) return { id: data.id, name: data.descricao }
    }
    
    // Depois tenta pelo código de barras
    if (codigoBarras) {
      const { data } = await supabase
        .from("produtos")
        .select("id, descricao")
        .eq("empresa_id", empresaId)
        .eq("codigo_barras", codigoBarras)
        .single()
      
      if (data) return { id: data.id, name: data.descricao }
    }
    
    return null
  }

  // Extrair região da imagem do canvas
  const extractImageRegion = (canvas: HTMLCanvasElement, x: number, y: number, width: number, height: number): string => {
    const tempCanvas = document.createElement("canvas")
    tempCanvas.width = width
    tempCanvas.height = height
    const ctx = tempCanvas.getContext("2d")
    if (ctx) {
      ctx.drawImage(canvas, x, y, width, height, 0, 0, width, height)
    }
    return tempCanvas.toDataURL("image/jpeg", 0.9)
  }

  const processarPDF = async () => {
    if (!file || !empresaId || !pdfLoaded) return

    setProcessing(true)
    setProgress(5)

    try {
      const pdfjsLib = await loadPdfJs()
      const arrayBuffer = await file.arrayBuffer()
      const uint8Array = new Uint8Array(arrayBuffer)

      // Carregar o documento PDF
      const loadingTask = pdfjsLib.getDocument({ data: uint8Array })
      const pdf = await loadingTask.promise

      const products: ExtractedProduct[] = []
      const totalPages = pdf.numPages
      let productIndex = 0

      setProgress(10)

      // Processar cada página
      for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
        const page = await pdf.getPage(pageNum)
        const scale = 2.0 // Escala maior para melhor qualidade
        const viewport = page.getViewport({ scale })
        
        // Renderizar a página como imagem
        const canvas = document.createElement("canvas")
        const context = canvas.getContext("2d")
        
        if (!context) continue

        canvas.height = viewport.height
        canvas.width = viewport.width
        
        await page.render({
          canvasContext: context,
          viewport: viewport,
        }).promise
        
        // Extrair texto com posições
        const textContent = await page.getTextContent()
        const textItems = textContent.items as any[]
        
        // PDF tem duas colunas - calcular o meio da página
        const pageMiddle = viewport.width / 2
        
        // Encontrar todos os "Cód:" na página com suas posições
        // Usar apenas código (não EAN, pois EAN se repete para diferentes códigos)
        const codigosEncontrados: { codigo: string; y: number; x: number; coluna: "esquerda" | "direita" }[] = []
        
        for (let i = 0; i < textItems.length; i++) {
          const item = textItems[i]
          const text = item.str || ""
          
          // Verificar se é um código de produto (Cód: XXX ou apenas número após "Cód")
          const codMatch = text.match(/C[óo]d[:\.]?\s*(\d+)/i)
          if (codMatch) {
            const transform = item.transform
            const y = viewport.height - (transform[5] * scale)
            const x = transform[4] * scale
            
            // Determinar em qual coluna está (esquerda ou direita)
            const coluna = x < pageMiddle ? "esquerda" : "direita"
            
            codigosEncontrados.push({
              codigo: codMatch[1],
              y,
              x,
              coluna
            })
          }
        }
        
        // Para cada código encontrado, extrair a imagem à ESQUERDA dele
        // A foto do produto está à esquerda do código, não à direita
        for (const codInfo of codigosEncontrados) {
          // Dimensões da foto do produto (ajustadas para recorte preciso)
          const imgWidth = 120 * scale  // Largura da foto
          const imgHeight = 90 * scale  // Altura da foto
          
          // Calcular posição da imagem:
          // - A foto está à ESQUERDA do código
          // - Na coluna esquerda: foto começa na margem esquerda
          // - Na coluna direita: foto começa no meio da página
          let imgX: number
          
          if (codInfo.coluna === "esquerda") {
            // Coluna esquerda: a foto está entre a margem e o código
            imgX = Math.max(10, codInfo.x - imgWidth - 30)
          } else {
            // Coluna direita: a foto está entre o meio da página e o código
            imgX = Math.max(pageMiddle + 10, codInfo.x - imgWidth - 30)
          }
          
          // A foto está alinhada verticalmente com o código (um pouco acima)
          const imgY = Math.max(0, codInfo.y - imgHeight + 20)
          
          // Extrair a região da imagem
          const imageDataUrl = extractImageRegion(canvas, imgX, imgY, imgWidth, imgHeight)
          
          // Buscar produto APENAS pelo código interno (não pelo EAN, pois EAN se repete)
          const product = await findProduct(codInfo.codigo, null)
          
          products.push({
            index: productIndex++,
            pageNumber: pageNum,
            imageDataUrl,
            codigo: codInfo.codigo,
            codigoBarras: null, // Não usar EAN pois se repete
            productFound: !!product,
            productId: product?.id || null,
            productName: product?.name || null,
            status: product ? "found" : "not_found",
            message: product 
              ? `Cód ${codInfo.codigo}: ${product.name}` 
              : `Cód ${codInfo.codigo}: Não encontrado`,
            boundingBox: { x: imgX, y: imgY, width: imgWidth, height: imgHeight }
          })
        }
        
        setProgress(10 + Math.round((pageNum / totalPages) * 80))
      }

      setExtractedProducts(products)
      setProgress(100)

    } catch (error) {
      console.error("Erro ao processar PDF:", error)
      alert("Erro ao processar o PDF. Verifique se o arquivo está correto.")
    } finally {
      setProcessing(false)
    }
  }

  const salvarFotos = async () => {
    if (!empresaId) return

    setSaving(true)
    let salvos = 0
    let erros = 0

    const updatedProducts = [...extractedProducts]

    for (let i = 0; i < updatedProducts.length; i++) {
      const product = updatedProducts[i]
      
      if (product.status !== "found" || !product.productId) {
        continue
      }

      try {
        // Converter data URL para blob
        const response = await fetch(product.imageDataUrl)
        const blob = await response.blob()
        
        // Fazer upload para o Supabase Storage
        const fileName = `produtos/${empresaId}/${product.productId}_${Date.now()}.jpg`
        
        const { error: uploadError } = await supabase.storage
          .from("imagens")
          .upload(fileName, blob, {
            contentType: "image/jpeg",
            upsert: true,
          })
        
        if (uploadError) {
          // Se o bucket não existir, salvar diretamente no campo como base64
          const { error: updateError } = await supabase
            .from("produtos")
            .update({ imagem_url: product.imageDataUrl })
            .eq("id", product.productId)
          
          if (updateError) {
            updatedProducts[i] = { ...product, status: "error", message: updateError.message }
            erros++
          } else {
            updatedProducts[i] = { ...product, status: "saved", message: "Foto salva!" }
            salvos++
          }
        } else {
          // Obter URL pública
          const { data: urlData } = supabase.storage
            .from("imagens")
            .getPublicUrl(fileName)
          
          // Atualizar produto com a URL da imagem
          const { error: updateError } = await supabase
            .from("produtos")
            .update({ imagem_url: urlData.publicUrl })
            .eq("id", product.productId)
          
          if (updateError) {
            updatedProducts[i] = { ...product, status: "error", message: updateError.message }
            erros++
          } else {
            updatedProducts[i] = { ...product, status: "saved", message: "Foto salva!" }
            salvos++
          }
        }
      } catch (err: any) {
        updatedProducts[i] = { ...product, status: "error", message: err.message || "Erro desconhecido" }
        erros++
      }
    }

    setExtractedProducts(updatedProducts)
    setResultados({ salvos, erros })
    setSaving(false)
    
    if (salvos > 0) {
      setSuccess(true)
    }
  }

  const produtosEncontrados = extractedProducts.filter(p => p.status === "found" || p.status === "saved").length
  const totalExtraidos = extractedProducts.length

  if (success) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center">
              <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
              <h3 className="text-xl font-semibold mb-2">Fotos Salvas com Sucesso!</h3>
              <p className="text-muted-foreground mb-2">
                <span className="text-green-600 font-semibold">{resultados.salvos}</span> fotos foram atualizadas nos produtos.
              </p>
              {resultados.erros > 0 && (
                <p className="text-red-600 mb-4">
                  {resultados.erros} foto(s) com erro.
                </p>
              )}
              <div className="flex gap-4 mt-4">
                <Link href="/cadastros/produtos">
                  <Button>Ver Produtos</Button>
                </Link>
                <Button variant="outline" onClick={() => { setSuccess(false); setFile(null); setExtractedProducts([]) }}>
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
          <h1 className="text-2xl font-bold">Importar Fotos de PDF</h1>
          <p className="text-muted-foreground">Procure e grave fotos de produtos a partir de PDF</p>
        </div>
      </div>

      <div className="grid gap-6">
        <Alert>
          <ImageIcon className="h-4 w-4" />
          <AlertDescription>
            <strong>Como funciona:</strong> O sistema abre o PDF da tabela de preços (duas colunas), localiza os códigos dos produtos (Cód: XXX), 
            extrai a foto que está à <strong>ESQUERDA</strong> de cada código, procura o produto correspondente no cadastro apenas pelo <strong>código interno</strong> (não pelo EAN), 
            e grava a imagem no campo de foto do produto.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Upload do PDF com Fotos
            </CardTitle>
            <CardDescription>Selecione o PDF contendo as fotos dos produtos com códigos de barras</CardDescription>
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
                  <p className="text-sm text-muted-foreground">Cada página do PDF será uma foto</p>
                </div>
              )}
            </div>

            {file && extractedProducts.length === 0 && (
              <div className="mt-4">
                <Button onClick={processarPDF} disabled={processing || !pdfLoaded} className="w-full">
                  {processing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando PDF...
                    </>
                  ) : !pdfLoaded ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Carregando...
                    </>
                  ) : (
                    <>
                      <Search className="mr-2 h-4 w-4" />
                      Procurar Produtos por Código (Cód:)
                    </>
                  )}
                </Button>
                {processing && (
                  <div className="mt-4">
                    <Progress value={progress} className="h-2" />
                    <p className="text-sm text-muted-foreground mt-2 text-center">{progress}% concluído</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {extractedProducts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Produtos Extraídos ({totalExtraidos} encontrados)</CardTitle>
              <CardDescription>
                {produtosEncontrados} produto(s) encontrado(s) no cadastro
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 max-h-[600px] overflow-y-auto">
                {extractedProducts.map((product, idx) => (
                  <div 
                    key={idx} 
                    className={`border rounded-lg p-2 ${
                      product.status === "found" ? "border-green-500 bg-green-50" :
                      product.status === "saved" ? "border-blue-500 bg-blue-50" :
                      product.status === "error" ? "border-red-500 bg-red-50" :
                      "border-gray-300"
                    }`}
                  >
                    <div className="aspect-square mb-2 overflow-hidden rounded bg-gray-100">
                      <img 
                        src={product.imageDataUrl || "/placeholder.svg"} 
                        alt={`Cód ${product.codigo}`}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="text-xs">
                      <p className="font-bold text-base">Cód: {product.codigo}</p>
                      <p className={`mt-1 truncate ${
                        product.status === "found" || product.status === "saved" ? "text-green-600" :
                        product.status === "error" ? "text-red-600" :
                        "text-orange-600"
                      }`}>
                        {product.status === "saved" && <CheckCircle2 className="inline h-3 w-3 mr-1" />}
                        {product.productName || (product.status === "not_found" ? "Não encontrado" : product.message)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {produtosEncontrados > 0 && (
                <div className="flex gap-4 mt-6">
                  <Button 
                    onClick={salvarFotos} 
                    disabled={saving} 
                    className="flex-1"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Salvando Fotos...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Salvar {produtosEncontrados} Foto(s) nos Produtos
                      </>
                    )}
                  </Button>
                  <Button variant="outline" onClick={() => { setFile(null); setExtractedProducts([]) }}>
                    Cancelar
                  </Button>
                </div>
              )}

              {totalExtraidos > 0 && produtosEncontrados === 0 && (
                <Alert className="mt-4" variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Nenhum produto foi encontrado pelo código (Cód:). Verifique se os códigos estão cadastrados nos produtos.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
