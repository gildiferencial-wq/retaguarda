"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ArrowLeft, Smartphone, Copy, Check, ExternalLink, QrCode, Share2 } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"

export default function PainelMobilePage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  
  const [empresa, setEmpresa] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [copiado, setCopiado] = useState(false)
  const [baseUrl, setBaseUrl] = useState("")

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin)
    }
    carregarEmpresa()
  }, [])

  async function carregarEmpresa() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // Buscar empresa do usuário
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .maybeSingle()

    if (companyUser?.empresa_id) {
      const { data: emp } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia, slug, slug_online")
        .eq("id", companyUser.empresa_id)
        .single()
      
      setEmpresa(emp)
    }
    setLoading(false)
  }

  // URL do painel MOBILE - usa /painel-mobile?slug=...
  const slug = empresa?.slug_online || empresa?.slug
  const painelUrl = slug 
    ? `${baseUrl}/painel-mobile?slug=${slug}`
    : null

  const copiarLink = () => {
    if (painelUrl) {
      navigator.clipboard.writeText(painelUrl)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }
  }

  const compartilhar = async () => {
    if (painelUrl && navigator.share) {
      try {
        await navigator.share({
          title: `Painel Gerencial - ${empresa?.fantasia || empresa?.razao_social}`,
          text: "Acesse o painel gerencial pelo celular",
          url: painelUrl
        })
      } catch (e) {
        copiarLink()
      }
    } else {
      copiarLink()
    }
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Smartphone className="h-6 w-6 text-purple-600" />
            Painel Gerencial Mobile
          </h1>
          <p className="text-muted-foreground">
            Link exclusivo para acesso da gerência pelo celular
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
        </div>
      ) : !empresa ? (
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground">Empresa não encontrada</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {/* QR Code */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-purple-600" />
                QR Code do Painel
              </CardTitle>
              <CardDescription>
                Escaneie com o celular para acessar o painel gerencial
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center">
              {painelUrl ? (
                <>
                  <div className="bg-white p-4 rounded-lg shadow-sm border">
                    <QRCodeSVG 
                      value={painelUrl} 
                      size={200}
                      level="H"
                      includeMargin
                    />
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground text-center">
                    {empresa?.fantasia || empresa?.razao_social}
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  Configure o slug da empresa para gerar o QR Code
                </p>
              )}
            </CardContent>
          </Card>

          {/* Link */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ExternalLink className="h-5 w-5 text-purple-600" />
                Link do Painel
              </CardTitle>
              <CardDescription>
                Compartilhe este link apenas com a gerência
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {painelUrl ? (
                <>
                  <div className="flex gap-2">
                    <Input 
                      value={painelUrl} 
                      readOnly 
                      className="font-mono text-sm"
                    />
                    <Button 
                      variant="outline" 
                      size="icon"
                      onClick={copiarLink}
                    >
                      {copiado ? (
                        <Check className="h-4 w-4 text-green-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      className="flex-1 bg-purple-600 hover:bg-purple-700"
                      onClick={copiarLink}
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      {copiado ? "Copiado!" : "Copiar Link"}
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={compartilhar}
                    >
                      <Share2 className="h-4 w-4 mr-2" />
                      Compartilhar
                    </Button>
                  </div>

                  <a href={painelUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" className="w-full mt-2">
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Abrir Painel
                    </Button>
                  </a>
                </>
              ) : (
                <p className="text-muted-foreground text-center py-4">
                  Configure o slug da empresa nas configurações
                </p>
              )}
            </CardContent>
          </Card>

          {/* Informações */}
          <Card className="md:col-span-2">
            <CardHeader>
              <CardTitle>Informações Importantes</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="text-purple-600 font-bold">1.</span>
                  <span>Este link é exclusivo para a gerência visualizar dados de vendas e tesouraria.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-purple-600 font-bold">2.</span>
                  <span>O painel permite consultar até 3 dias anteriores de movimentação.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-purple-600 font-bold">3.</span>
                  <span>Não compartilhe este link com pessoas não autorizadas.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-purple-600 font-bold">4.</span>
                  <span>O link pode ser salvo como atalho na tela inicial do celular.</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
