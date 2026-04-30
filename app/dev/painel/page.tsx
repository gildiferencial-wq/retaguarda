"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Shield, LogOut, Building2, Key } from "lucide-react"

export default function DevPainelPage() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Verificar sessão no cliente
    const stored = localStorage.getItem("dev_session")
    if (stored) {
      setSession(JSON.parse(stored))
    }
    setLoading(false)
  }, [])

  const handleLogout = () => {
    localStorage.removeItem("dev_session")
    window.location.href = "/auth/login"
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white text-xl">Carregando...</div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <Card className="w-96 bg-gray-800 border-red-500">
          <CardHeader>
            <CardTitle className="text-red-500">Acesso Negado</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-300 mb-4">Sessão não encontrada.</p>
            <Button onClick={() => (window.location.href = "/auth/login")} className="w-full">
              Voltar ao Login
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <header className="bg-yellow-600 p-4 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8" />
          <div>
            <h1 className="text-xl font-bold">PAINEL DO DESENVOLVEDOR</h1>
            <p className="text-sm opacity-80">Logado como: {session.nome || session.email}</p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={handleLogout}
          className="text-black border-black hover:bg-yellow-500 bg-transparent"
        >
          <LogOut className="w-4 h-4 mr-2" />
          Sair
        </Button>
      </header>

      {/* Conteúdo */}
      <main className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="flex flex-row items-center gap-3">
              <Building2 className="w-8 h-8 text-blue-400" />
              <div>
                <CardTitle className="text-white">Empresas</CardTitle>
                <p className="text-gray-400 text-sm">Gerenciar clientes</p>
              </div>
            </CardHeader>
            <CardContent>
              <Button className="w-full bg-blue-600 hover:bg-blue-700">Ver Empresas</Button>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="flex flex-row items-center gap-3">
              <Key className="w-8 h-8 text-green-400" />
              <div>
                <CardTitle className="text-white">Licenças</CardTitle>
                <p className="text-gray-400 text-sm">Gerenciar chaves</p>
              </div>
            </CardHeader>
            <CardContent>
              <Button className="w-full bg-green-600 hover:bg-green-700">Ver Licenças</Button>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardHeader className="flex flex-row items-center gap-3">
              <Shield className="w-8 h-8 text-yellow-400" />
              <div>
                <CardTitle className="text-white">Sistema</CardTitle>
                <p className="text-gray-400 text-sm">Configurações</p>
              </div>
            </CardHeader>
            <CardContent>
              <Button className="w-full bg-yellow-600 hover:bg-yellow-700">Configurar</Button>
            </CardContent>
          </Card>
        </div>

        {/* Info da Sessão */}
        <Card className="bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle className="text-white">Informações da Sessão</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="bg-gray-900 p-4 rounded text-green-400 text-sm overflow-auto">
              {JSON.stringify(session, null, 2)}
            </pre>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
