"use client"

import { Button } from "@/components/ui/button"
import { MessageCircle } from "lucide-react"

export function WhatsAppButton() {
  const handleWhatsApp = () => {
    const appUrl = "https://v0-inventory-and-balance-system.vercel.app"
    const message = `📦 *Gestão de Inventário Profissional*\n\nAcesse o aplicativo para realizar a contagem:\n${appUrl}\n\nFaça login com suas credenciais para iniciar o balanço.`
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank")
  }

  return (
    <Button
      variant="outline"
      className="bg-green-50 hover:bg-green-100 text-green-700 border-green-200"
      onClick={handleWhatsApp}
    >
      <MessageCircle className="w-4 h-4 mr-2" />
      Enviar via WhatsApp
    </Button>
  )
}
