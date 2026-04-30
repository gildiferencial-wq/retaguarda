"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { ArrowLeft, User, Building2, Bell, Shield, HelpCircle, Info, LogOut, ChevronRight } from "lucide-react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"

interface Representante {
  id: number
  nome: string
  codigo: string
  empresa_id: string
  empresa_nome?: string
  empresa_logo?: string
}

export default function ConfiguracoesPage() {
  const [representante, setRepresentante] = useState<Representante | null>(null)
  const router = useRouter()

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }
    setRepresentante(JSON.parse(repData))
  }, [router])

  function handleLogout() {
    localStorage.removeItem("representante_app")
    router.push("/app-vendas/login")
  }

  if (!representante) return null

  return (
    <div className="h-dvh flex flex-col bg-gray-50 overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3 flex items-center gap-3">
          <Link href="/app-vendas/dashboard" className="p-2 -ml-2 rounded-full hover:bg-gray-100">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="font-bold text-lg">Mais</h1>
            <p className="text-xs text-muted-foreground">Configuracoes e informacoes</p>
          </div>
        </div>
      </header>

      {/* Conteudo */}
      <main className="flex-1 overflow-auto p-4 space-y-4">
        {/* Perfil */}
        <Card className="p-4">
          <div className="flex items-center gap-4">
            {representante.empresa_logo ? (
              <div className="h-14 w-14 relative flex-shrink-0">
                <Image
                  src={representante.empresa_logo}
                  alt={representante.empresa_nome || "Empresa"}
                  fill
                  className="object-contain rounded-lg"
                />
              </div>
            ) : (
              <div className="h-14 w-14 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center flex-shrink-0">
                <User className="h-7 w-7 text-white" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-bold truncate">{representante.nome}</p>
              <p className="text-sm text-muted-foreground">Codigo: {representante.codigo}</p>
              <p className="text-xs text-muted-foreground truncate">{representante.empresa_nome}</p>
            </div>
          </div>
        </Card>

        {/* Menu de Opcoes */}
        <Card className="divide-y">
          <Link href="/app-vendas/comissoes" className="flex items-center gap-4 p-4 hover:bg-gray-50">
            <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
              <Building2 className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Minhas Comissoes</p>
              <p className="text-xs text-muted-foreground">Veja seus ganhos</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>

          <Link href="/app-vendas/pedidos" className="flex items-center gap-4 p-4 hover:bg-gray-50">
            <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Info className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Meus Pedidos</p>
              <p className="text-xs text-muted-foreground">Historico de pedidos</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>

          <Link href="/app-vendas/mensagens" className="flex items-center gap-4 p-4 hover:bg-gray-50">
            <div className="h-10 w-10 bg-purple-100 rounded-full flex items-center justify-center">
              <Bell className="h-5 w-5 text-purple-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Notificacoes</p>
              <p className="text-xs text-muted-foreground">Mensagens e alertas</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>

          <Link href="/app-vendas/titulos" className="flex items-center gap-4 p-4 hover:bg-gray-50">
            <div className="h-10 w-10 bg-orange-100 rounded-full flex items-center justify-center">
              <Shield className="h-5 w-5 text-orange-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Titulos em Aberto</p>
              <p className="text-xs text-muted-foreground">Contas a receber</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </Link>
        </Card>

        {/* Ajuda e Suporte */}
        <Card className="divide-y">
          <button className="w-full flex items-center gap-4 p-4 hover:bg-gray-50 text-left">
            <div className="h-10 w-10 bg-cyan-100 rounded-full flex items-center justify-center">
              <HelpCircle className="h-5 w-5 text-cyan-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium">Ajuda</p>
              <p className="text-xs text-muted-foreground">Suporte e FAQ</p>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground" />
          </button>
        </Card>

        {/* Sair */}
        <Card>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-4 p-4 hover:bg-red-50 text-left"
          >
            <div className="h-10 w-10 bg-red-100 rounded-full flex items-center justify-center">
              <LogOut className="h-5 w-5 text-red-600" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-red-600">Sair do App</p>
              <p className="text-xs text-muted-foreground">Encerrar sessao</p>
            </div>
          </button>
        </Card>

        <p className="text-center text-xs text-muted-foreground py-2">
          Versao 1.0.0
        </p>
      </main>
    </div>
  )
}
