"use client"

import { Button } from "@/components/ui/button"
import { ExternalLink } from "lucide-react"
import { useRouter } from "next/navigation"

export function AbrirAppButton() {
  const router = useRouter()

  const handleOpenApp = () => {
    // Abrir o app de vendas interno (não o deploy externo antigo)
    window.open("/app-vendas/login", "_blank", "noopener,noreferrer")
  }

  return (
    <Button size="lg" className="gap-2" onClick={handleOpenApp}>
      <ExternalLink className="h-5 w-5" />
      Abrir App
    </Button>
  )
}
