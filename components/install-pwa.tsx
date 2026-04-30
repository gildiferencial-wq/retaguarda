"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Download, X, Share, Plus } from "lucide-react"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showInstall, setShowInstall] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [isStandalone, setIsStandalone] = useState(false)

  useEffect(() => {
    // Verificar se é iOS
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent)
    setIsIOS(iOS)
    
    // Verificar se já está instalado (modo standalone)
    const standalone = window.matchMedia("(display-mode: standalone)").matches || 
                       (window.navigator as any).standalone === true
    setIsStandalone(standalone)
    
    if (standalone) {
      localStorage.setItem("pwa-installed", "true")
      return
    }

    // Verificar se já foi instalado ou dispensado (com timeout para mostrar novamente)
    const wasInstalled = localStorage.getItem("pwa-installed")
    const wasDismissed = localStorage.getItem("pwa-dismissed")
    const dismissedTime = localStorage.getItem("pwa-dismissed-time")
    
    // Se foi dispensado há mais de 7 dias, mostrar novamente
    if (wasDismissed && dismissedTime) {
      const daysSinceDismissed = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24)
      if (daysSinceDismissed > 7) {
        localStorage.removeItem("pwa-dismissed")
        localStorage.removeItem("pwa-dismissed-time")
      }
    }
    
    if (wasInstalled) return
    if (wasDismissed) return

    // Para iOS, mostrar instruções manuais
    if (iOS) {
      setShowInstall(true)
      return
    }

    // Para Android/Desktop, usar o prompt nativo
    const handler = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setShowInstall(true)
    }

    window.addEventListener("beforeinstallprompt", handler)
    return () => window.removeEventListener("beforeinstallprompt", handler)
  }, [])

  const handleInstall = async () => {
    if (!deferredPrompt) return

    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice

    if (outcome === "accepted") {
      localStorage.setItem("pwa-installed", "true")
    }

    setDeferredPrompt(null)
    setShowInstall(false)
  }

  const handleDismiss = () => {
    localStorage.setItem("pwa-dismissed", "true")
    localStorage.setItem("pwa-dismissed-time", Date.now().toString())
    setDismissed(true)
    setShowInstall(false)
  }

  if (!showInstall || dismissed || isStandalone) return null

  // Instruções para iOS (não tem prompt automático)
  if (isIOS) {
    return (
      <div className="fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-t from-[#004d73] to-[#006699] p-4 text-white shadow-lg">
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p className="font-bold text-base">Instalar Painel Gerencial</p>
            <p className="text-sm opacity-90 mt-1">
              Toque em <Share className="inline h-4 w-4 mx-1" /> e depois em <strong>"Adicionar a Tela de Inicio"</strong> <Plus className="inline h-4 w-4 ml-1" />
            </p>
          </div>
          <Button size="icon" variant="ghost" onClick={handleDismiss} className="text-white hover:bg-white/20 h-8 w-8">
            <X className="h-5 w-5" />
          </Button>
        </div>
      </div>
    )
  }

  // Banner para Android/Desktop
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-gradient-to-t from-[#004d73] to-[#006699] p-4 text-white shadow-lg md:bottom-4 md:left-auto md:right-4 md:max-w-sm md:rounded-lg">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <p className="font-bold text-base">Instalar Painel Gerencial</p>
          <p className="text-sm opacity-90">Acesse rapidamente pela tela inicial do seu celular</p>
        </div>
        <Button onClick={handleInstall} className="bg-white text-[#004d73] hover:bg-gray-100 gap-2 font-semibold">
          <Download className="h-4 w-4" />
          Instalar
        </Button>
        <Button size="icon" variant="ghost" onClick={handleDismiss} className="text-white hover:bg-white/20 h-8 w-8">
          <X className="h-5 w-5" />
        </Button>
      </div>
    </div>
  )
}
