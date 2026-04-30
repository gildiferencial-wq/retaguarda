"use client"

import { Button } from "@/components/ui/button"
import { MessageCircle } from "lucide-react"

interface WhatsAppButtonProps {
  representante: {
    nome: string
    telefone?: string | null
  }
}

export function WhatsAppButton({ representante }: WhatsAppButtonProps) {
  const handleWhatsAppShare = () => {
    const appUrl = `${window.location.origin}/app-vendas`
    const mensagem = `Olá ${representante.nome}! 

Você foi cadastrado como representante no nosso sistema de vendas.

Para acessar o App de Vendas, utilize o link abaixo:
${appUrl}

Entre em contato caso tenha dúvidas sobre suas credenciais de acesso.`

    const whatsappUrl = representante.telefone
      ? `https://wa.me/${representante.telefone.replace(/\D/g, "")}?text=${encodeURIComponent(mensagem)}`
      : `https://wa.me/?text=${encodeURIComponent(mensagem)}`

    window.open(whatsappUrl, "_blank")
  }

  return (
    <Button onClick={handleWhatsAppShare} variant="outline" className="gap-2 bg-transparent">
      <MessageCircle className="h-4 w-4" />
      Enviar via WhatsApp
    </Button>
  )
}
