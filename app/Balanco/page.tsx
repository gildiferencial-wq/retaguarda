"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { ArrowLeft, Package, Loader2 } from "lucide-react"
import Link from "next/link"

// URL interna do aplicativo de inventário (com B maiúsculo para compatibilidade)
const INVENTARIO_INTERNO_URL = "/app-inventario/Balanco"

export default function BalancoPage() {
  const router = useRouter()

  // Redirecionar automaticamente para a versão interna
  useEffect(() => {
    const timer = setTimeout(() => {
      router.push(INVENTARIO_INTERNO_URL)
    }, 1500)
    return () => clearTimeout(timer)
  }, [router])

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-indigo-800 flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <Card className="shadow-2xl border-0">
          <CardContent className="p-8">
            <div className="text-center">
              {/* Icone */}
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 shadow-lg">
                <Package className="h-10 w-10 text-white" />
              </div>

              {/* Titulo */}
              <h1 className="mb-2 text-2xl font-bold text-gray-900">
                Aplicativo de Balanco/Inventario
              </h1>
              <p className="text-gray-500 mb-6">
                Sistema de contagem fisica de estoque
              </p>

              {/* Loading */}
              <div className="flex items-center justify-center gap-2 text-purple-600 mb-6">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Redirecionando para o aplicativo...</span>
              </div>

              {/* Botao principal */}
              <Link href={INVENTARIO_INTERNO_URL}>
                <Button 
                  size="lg" 
                  className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
                >
                  <Package className="mr-2 h-5 w-5" />
                  Abrir Aplicativo de Inventario
                </Button>
              </Link>

              {/* Botao voltar */}
              <Button 
                variant="ghost" 
                onClick={() => router.back()} 
                className="mt-4 w-full"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <p className="text-center text-white/60 text-sm mt-6">
          Sistema de Gestao Empresarial - Modulo de Inventario
        </p>
      </div>
    </div>
  )
}
