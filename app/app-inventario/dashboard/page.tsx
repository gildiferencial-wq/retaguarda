"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ClipboardList, Package, LogOut, Upload, CheckCircle } from "lucide-react"

export default function DashboardInventarioPage() {
  const router = useRouter()
  const [usuario, setUsuario] = useState<any>(null)

  useEffect(() => {
    const usuarioData = localStorage.getItem("inventario_usuario")
    if (!usuarioData) {
      router.push("/app-inventario/login")
      return
    }
    setUsuario(JSON.parse(usuarioData))
  }, [router])

  const handleLogout = () => {
    localStorage.removeItem("inventario_usuario")
    router.push("/app-inventario/login")
  }

  const handleAbrirContagem = () => {
    const appUrl = process.env.NEXT_PUBLIC_APP_INVENTARIO_URL || "http://localhost:3001"
    window.open(appUrl, "_blank")
  }

  if (!usuario) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
              <ClipboardList className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg">App de Inventário</h1>
              <p className="text-sm text-gray-500">{usuario.nome}</p>
            </div>
          </div>
          <Button variant="ghost" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500">Itens Contados</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">0</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500">Produtos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">0</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-500">Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-medium text-orange-600">Em Andamento</div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
                <Package className="w-6 h-6 text-blue-600" />
              </div>
              <CardTitle>Contar Produtos</CardTitle>
              <CardDescription>Iniciar ou continuar contagem de produtos</CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" onClick={handleAbrirContagem}>
                Abrir Contagem
              </Button>
            </CardContent>
          </Card>

          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4">
                <Upload className="w-6 h-6 text-green-600" />
              </div>
              <CardTitle>Enviar Inventário</CardTitle>
              <CardDescription>Finalizar e enviar dados para o sistema</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" className="w-full bg-transparent" disabled>
                Nenhum item para enviar
              </Button>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6 bg-blue-50 border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-blue-600" />
              Como Funciona
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-gray-700">
            <p>✓ Faça a contagem física dos produtos usando o leitor de código de barras</p>
            <p>✓ O app salva automaticamente cada item contado</p>
            <p>✓ Ao finalizar, clique em "Enviar Inventário"</p>
            <p>✓ Os dados serão enviados para análise e aprovação no sistema principal</p>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
