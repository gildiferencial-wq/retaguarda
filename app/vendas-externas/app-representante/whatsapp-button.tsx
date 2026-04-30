"use client"

import { Button } from "@/components/ui/button"
import { MessageCircle } from "lucide-react"

export function WhatsAppButton() {
  const handleWhatsAppShare = () => {
    // Gerar URL dinâmica baseada no domínio atual
    const appUrl = typeof window !== "undefined" 
      ? `${window.location.origin}/app-vendas/login`
      : "/app-vendas/login"
    
    const message = `*App de Vendas - Equipe Comercial*

Olá! Seu acesso ao App de Vendas está pronto.

Acesse: ${appUrl}

Use seu usuário e senha de representante para entrar.`

    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`

    window.open(whatsappUrl, "_blank", "noopener,noreferrer")
  }

  return (
    <Button size="lg" variant="outline" className="gap-2 bg-transparent" onClick={handleWhatsAppShare}>
      <MessageCircle className="h-5 w-5" />
      Enviar via WhatsApp
    </Button>
  )
}
