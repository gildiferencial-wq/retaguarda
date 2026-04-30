"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { MessageCircle, Monitor } from "lucide-react"

export default function InventarioActions() {
  const router = useRouter()
  
  // URL interna do aplicativo de inventário (com B maiúsculo)
  const appUrl = "/app-inventario/Balanco"
  const appUrlCompleta = typeof window !== "undefined" 
    ? `${window.location.origin}${appUrl}` 
    : appUrl

  const handleWhatsApp = () => {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : ""
    const linkCompleto = `${baseUrl}/app-inventario/Balanco`
    const message = `📦 *Gestão de Inventário Profissional*\n\nAcesse o aplicativo para realizar a contagem:\n\n🔗 *Link do Aplicativo:*\n${linkCompleto}\n\nFaça login com suas credenciais para iniciar o balanço.`
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank")
  }

  const handleOpenApp = () => {
    router.push(appUrl)
  }

  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        className="bg-green-50 hover:bg-green-100 text-green-700 border-green-200"
        onClick={handleWhatsApp}
      >
        <MessageCircle className="w-4 h-4 mr-2" />
        Enviar via WhatsApp
      </Button>
      <Button variant="default" onClick={handleOpenApp}>
        <Monitor className="w-4 h-4 mr-2" />
        Abrir Aplicativo
      </Button>
    </div>
  )
}
