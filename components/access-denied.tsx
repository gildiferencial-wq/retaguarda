"use client"

import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

interface AccessDeniedProps {
  message?: string
  showBackButton?: boolean
}

export function AccessDenied({ 
  message = "Seu usuário não está vinculado a nenhuma empresa. Entre em contato com o administrador do sistema.",
  showBackButton = true
}: AccessDeniedProps) {
  const router = useRouter()
  
  return (
    <div className="flex flex-col items-center justify-center py-20">
      <div className="bg-red-50 border border-red-200 rounded-lg p-8 max-w-md text-center">
        <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <h2 className="text-lg font-semibold text-red-800 mb-2">Acesso Negado</h2>
        <p className="text-red-600 mb-4">{message}</p>
        {showBackButton && (
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Voltar ao Dashboard
          </Button>
        )}
      </div>
    </div>
  )
}
