"use client"

import { useEffect, useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ArrowLeft, Copy, Download, QrCode, Link2, Share2, Check, ExternalLink } from "lucide-react"
import Link from "next/link"

export default function QRCodePage() {
  const [empresa, setEmpresa] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [baseUrl, setBaseUrl] = useState("")
  const qrRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Pegar a URL base do navegador
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin)
    }
    carregarEmpresa()
  }, [])

  async function carregarEmpresa() {
    const supabase = createClient()
    
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()

    if (!companyUser) return

    const { data: empresaData } = await supabase
      .from("empresas")
      .select("id, razao_social, fantasia, slug, logo_url")
      .eq("id", companyUser.empresa_id)
      .single()

    setEmpresa(empresaData)
    setLoading(false)
  }

  const storeUrl = empresa?.slug 
    ? `${baseUrl}/loja/${empresa.slug}`
    : null

  const qrCodeUrl = storeUrl 
    ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(storeUrl)}&bgcolor=ffffff&color=000000&margin=10`
    : null

  async function copiarLink() {
    if (storeUrl) {
      await navigator.clipboard.writeText(storeUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  async function baixarQRCode() {
    if (!qrCodeUrl) return
    
    try {
      const response = await fetch(qrCodeUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `qrcode-${empresa?.slug || "loja"}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Erro ao baixar QR Code:", error)
    }
  }

  async function compartilhar() {
    if (storeUrl && navigator.share) {
      try {
        await navigator.share({
          title: `${empresa?.fantasia || empresa?.razao_social} - Loja Online`,
          text: `Acesse nossa loja online: ${empresa?.fantasia || empresa?.razao_social}`,
          url: storeUrl
        })
      } catch (error) {
        // Usuário cancelou ou erro
      }
    } else {
      copiarLink()
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 px-4 max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/dashboard?module=2&level=submenus&submenu=4">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <QrCode className="h-6 w-6" />
            Link e QR Code da Loja
          </h1>
          <p className="text-muted-foreground">Compartilhe com seus clientes</p>
        </div>
      </div>

      {!empresa?.slug ? (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="text-yellow-600 text-lg font-medium">
                URL da Loja Online não configurada
              </div>
              <p className="text-yellow-700">
                Para gerar o QR Code, primeiro configure o slug da loja online no cadastro da empresa.
              </p>
              <Link href="/cadastros/empresa/editar">
                <Button>
                  Configurar URL da Loja
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {/* QR Code */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                QR Code
              </CardTitle>
              <CardDescription>
                Imprima e coloque na sua loja para os clientes escanearem
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center space-y-4">
              <div 
                ref={qrRef}
                className="bg-white p-4 rounded-lg shadow-inner border"
              >
                {qrCodeUrl && (
                  <img 
                    src={qrCodeUrl || "/placeholder.svg"} 
                    alt="QR Code da Loja Online"
                    className="w-[250px] h-[250px]"
                  />
                )}
              </div>
              
              <div className="text-center">
                <p className="font-semibold text-lg">{empresa?.fantasia || empresa?.razao_social}</p>
                <p className="text-sm text-muted-foreground">Escaneie para acessar nossa loja</p>
              </div>

              <Button onClick={baixarQRCode} className="w-full">
                <Download className="h-4 w-4 mr-2" />
                Baixar QR Code (PNG)
              </Button>
            </CardContent>
          </Card>

          {/* Link */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5" />
                Link da Loja
              </CardTitle>
              <CardDescription>
                Compartilhe este link via WhatsApp, redes sociais ou e-mail
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">URL da Loja Online</label>
                <div className="flex gap-2">
                  <Input 
                    value={storeUrl || ""} 
                    readOnly 
                    className="font-mono text-sm"
                  />
                  <Button 
                    variant="outline" 
                    size="icon"
                    onClick={copiarLink}
                  >
                    {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button onClick={copiarLink} variant="outline" className="w-full bg-transparent">
                  <Copy className="h-4 w-4 mr-2" />
                  {copied ? "Copiado!" : "Copiar Link"}
                </Button>
                
                <Button onClick={compartilhar} variant="outline" className="w-full bg-transparent">
                  <Share2 className="h-4 w-4 mr-2" />
                  Compartilhar
                </Button>
              </div>

              <a href={storeUrl || "#"} target="_blank" rel="noopener noreferrer">
                <Button className="w-full mt-2">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Abrir Loja Online
                </Button>
              </a>

              <div className="mt-6 p-4 bg-muted rounded-lg space-y-3">
                <p className="font-medium text-sm">Sugestões de uso:</p>
                <ul className="text-sm text-muted-foreground space-y-2">
                  <li className="flex items-start gap-2">
                    <span className="text-primary">1.</span>
                    <span>Imprima o QR Code e coloque no balcão ou vitrine</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary">2.</span>
                    <span>Adicione o link na bio do Instagram/Facebook</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary">3.</span>
                    <span>Envie o link por WhatsApp para clientes</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary">4.</span>
                    <span>Inclua em cartões de visita ou panfletos</span>
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Material para Impressão */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Material para Impressão</CardTitle>
              <CardDescription>
                Use este modelo para imprimir e colocar na sua loja
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center bg-white print:border-solid" id="print-area">
                <div className="max-w-sm mx-auto space-y-4">
                  <h2 className="text-2xl font-bold text-primary">{empresa?.fantasia || empresa?.razao_social}</h2>
                  <p className="text-gray-600">Faça seu pedido online!</p>
                  
                  <div className="flex justify-center py-4">
                    {qrCodeUrl && (
                      <img 
                        src={qrCodeUrl || "/placeholder.svg"} 
                        alt="QR Code"
                        className="w-[200px] h-[200px]"
                      />
                    )}
                  </div>
                  
                  <p className="text-sm text-gray-500">Escaneie o QR Code com a camera do celular</p>
                  <p className="text-xs text-gray-400 font-mono break-all">{storeUrl}</p>
                </div>
              </div>
              
              <div className="mt-4 flex justify-center">
                <Button 
                  variant="outline" 
                  onClick={() => {
                    const printContent = document.getElementById("print-area")
                    if (printContent) {
                      const printWindow = window.open("", "", "width=600,height=600")
                      if (printWindow) {
                        printWindow.document.write(`
                          <html>
                            <head>
                              <title>QR Code - ${empresa?.fantasia || empresa?.razao_social}</title>
                              <style>
                                body { font-family: system-ui, sans-serif; padding: 20px; }
                                .container { max-width: 400px; margin: 0 auto; text-align: center; }
                                h2 { color: #2563eb; margin-bottom: 8px; }
                                p { color: #666; margin: 8px 0; }
                                img { margin: 20px auto; }
                                .url { font-size: 10px; color: #999; word-break: break-all; }
                              </style>
                            </head>
                            <body>
                              <div class="container">
                                <h2>${empresa?.fantasia || empresa?.razao_social}</h2>
                                <p>Faça seu pedido online!</p>
                                <img src="${qrCodeUrl}" width="200" height="200" />
                                <p>Escaneie o QR Code com a camera do celular</p>
                                <p class="url">${storeUrl}</p>
                              </div>
                            </body>
                          </html>
                        `)
                        printWindow.document.close()
                        printWindow.print()
                      }
                    }
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Imprimir Material
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
