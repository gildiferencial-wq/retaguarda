"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useState, Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Download, Smartphone, Check, ExternalLink, Share, MoreVertical } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

function InstalarPainelContent() {
  const searchParams = useSearchParams()
  const slugParam = searchParams.get("slug")
  
  const [empresaNome, setEmpresaNome] = useState("")
  const [empresaLogo, setEmpresaLogo] = useState("")
  const [loading, setLoading] = useState(true)
  const [isIOS, setIsIOS] = useState(false)
  const [isAndroid, setIsAndroid] = useState(false)
  const [canInstall, setCanInstall] = useState(false)
  const [installed, setInstalled] = useState(false)
  
  useEffect(() => {
    // Detectar dispositivo
    const ua = navigator.userAgent
    setIsIOS(/iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream)
    setIsAndroid(/Android/.test(ua))
    
    // Salvar slug no localStorage imediatamente
    if (slugParam) {
      localStorage.setItem("painel_mobile_slug", slugParam)
    }
    
    // Verificar se pode instalar (Android)
    const checkInstall = () => {
      if ((window as any).deferredPrompt) {
        setCanInstall(true)
      }
    }
    checkInstall()
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault()
      ;(window as any).deferredPrompt = e
      setCanInstall(true)
    })
    
    // Carregar dados da empresa
    async function loadEmpresa() {
      if (!slugParam) {
        setLoading(false)
        return
      }
      
      const supabase = createClient()
      
      // Tentar slug_online primeiro
      let { data } = await supabase
        .from("empresas")
        .select("fantasia, razao_social, logo_url, logotipo")
        .eq("slug_online", slugParam)
        .maybeSingle()
      
      if (!data) {
        const { data: data2 } = await supabase
          .from("empresas")
          .select("fantasia, razao_social, logo_url, logotipo")
          .eq("slug", slugParam)
          .maybeSingle()
        data = data2
      }
      
      if (data) {
        setEmpresaNome(data.fantasia || data.razao_social || "Empresa")
        setEmpresaLogo(data.logo_url || data.logotipo || "")
      }
      
      setLoading(false)
    }
    
    loadEmpresa()
  }, [slugParam])
  
  async function instalarApp() {
    const deferredPrompt = (window as any).deferredPrompt
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === "accepted") {
        setInstalled(true)
        setCanInstall(false)
      }
      ;(window as any).deferredPrompt = null
    }
  }
  
  function abrirPainel() {
    window.location.href = `/painel-mobile?slug=${slugParam}`
  }
  
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    )
  }
  
  if (!slugParam) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="text-red-600">Link Invalido</CardTitle>
            <CardDescription>
              Este link precisa conter o parametro slug da empresa.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardHeader className="text-center">
          {empresaLogo && (
            <div className="flex justify-center mb-4">
              <img 
                src={empresaLogo} 
                alt={empresaNome}
                className="h-20 w-20 object-contain rounded-xl border-2 border-slate-200"
              />
            </div>
          )}
          <CardTitle className="text-2xl">{empresaNome}</CardTitle>
          <CardDescription>Instalar Painel Gerencial no Celular</CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {installed ? (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <Check className="h-8 w-8 text-green-600" />
              </div>
              <p className="text-green-600 font-medium">App instalado com sucesso!</p>
              <p className="text-sm text-muted-foreground">
                Procure o icone "{empresaNome}" na sua tela inicial.
              </p>
            </div>
          ) : (
            <>
              {/* Instruções para iOS */}
              {isIOS && (
                <div className="space-y-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h3 className="font-semibold text-blue-800 mb-3 flex items-center gap-2">
                      <Smartphone className="h-5 w-5" />
                      Instrucoes para iPhone/iPad
                    </h3>
                    <ol className="space-y-3 text-sm text-blue-900">
                      <li className="flex gap-2">
                        <span className="font-bold">1.</span>
                        <span>Toque no botao <strong>"Abrir Painel"</strong> abaixo</span>
                      </li>
                      <li className="flex gap-2">
                        <span className="font-bold">2.</span>
                        <span>Toque no icone <Share className="inline h-4 w-4" /> <strong>Compartilhar</strong> (na barra inferior do Safari)</span>
                      </li>
                      <li className="flex gap-2">
                        <span className="font-bold">3.</span>
                        <span>Role para baixo e toque em <strong>"Adicionar a Tela de Inicio"</strong></span>
                      </li>
                      <li className="flex gap-2">
                        <span className="font-bold">4.</span>
                        <span>Confirme tocando em <strong>"Adicionar"</strong></span>
                      </li>
                    </ol>
                  </div>
                  
                  <Button onClick={abrirPainel} className="w-full" size="lg">
                    <ExternalLink className="h-5 w-5 mr-2" />
                    Abrir Painel no Safari
                  </Button>
                </div>
              )}
              
              {/* Instruções para Android */}
              {isAndroid && (
                <div className="space-y-4">
                  {canInstall ? (
                    <>
                      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                        <p className="text-green-800 text-sm">
                          Clique no botao abaixo para instalar o app diretamente na sua tela inicial.
                        </p>
                      </div>
                      <Button onClick={instalarApp} className="w-full bg-green-600 hover:bg-green-700" size="lg">
                        <Download className="h-5 w-5 mr-2" />
                        Instalar App
                      </Button>
                    </>
                  ) : (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h3 className="font-semibold text-blue-800 mb-3 flex items-center gap-2">
                        <Smartphone className="h-5 w-5" />
                        Instrucoes para Android
                      </h3>
                      <ol className="space-y-3 text-sm text-blue-900">
                        <li className="flex gap-2">
                          <span className="font-bold">1.</span>
                          <span>Toque no botao <strong>"Abrir Painel"</strong> abaixo</span>
                        </li>
                        <li className="flex gap-2">
                          <span className="font-bold">2.</span>
                          <span>Toque nos <MoreVertical className="inline h-4 w-4" /> <strong>3 pontos</strong> no canto superior direito</span>
                        </li>
                        <li className="flex gap-2">
                          <span className="font-bold">3.</span>
                          <span>Toque em <strong>"Adicionar a tela inicial"</strong> ou <strong>"Instalar app"</strong></span>
                        </li>
                      </ol>
                    </div>
                  )}
                  
                  <Button onClick={abrirPainel} variant="outline" className="w-full" size="lg">
                    <ExternalLink className="h-5 w-5 mr-2" />
                    Abrir Painel no Navegador
                  </Button>
                </div>
              )}
              
              {/* Desktop ou outro dispositivo */}
              {!isIOS && !isAndroid && (
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground text-center">
                    Acesse este link no seu celular para instalar o app.
                  </p>
                  <Button onClick={abrirPainel} className="w-full" size="lg">
                    <ExternalLink className="h-5 w-5 mr-2" />
                    Abrir Painel
                  </Button>
                </div>
              )}
            </>
          )}
          
          <div className="border-t pt-4">
            <p className="text-xs text-muted-foreground text-center">
              O app sera instalado com o icone da empresa e abrira diretamente o painel gerencial.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function InstalarPainelPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-800 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white"></div>
      </div>
    }>
      <InstalarPainelContent />
    </Suspense>
  )
}
