"use client"

import type React from "react"
import { createClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { Settings, Code, X } from "lucide-react"
import { loginAction } from "./actions"

export default function LoginPage() {
  useBlockBrowserKeys()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isDevLoading, setIsDevLoading] = useState(false)
  const [debugInfo, setDebugInfo] = useState<string[]>([])
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const addDebug = (msg: string) => {
    setDebugInfo((prev) => [...prev, `${new Date().toLocaleTimeString()}: ${msg}`])
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    const formData = new FormData()
    formData.set("email", email)
    formData.set("password", password)

    startTransition(async () => {
      const result = await loginAction(formData)
      if (result?.error) {
        setError(result.error)
        setIsLoading(false)
      } else if (result?.success) {
        // Limpa localStorage de sessões anteriores antes de redirecionar
        localStorage.removeItem("operador")
        localStorage.removeItem("usuario_sistema")
        localStorage.removeItem("empresa")
        localStorage.removeItem("licenca")
        localStorage.removeItem("sessao_empresa")
        // Redireciona para o dashboard
        window.location.href = "/dashboard"
      }
    })
  }

  const handleDevLogin = async () => {
    addDebug("Botão Dev clicado")

    const emailTrimmed = email.trim().toLowerCase()
    const passwordTrimmed = password.trim()

    addDebug(`Email: ${emailTrimmed}, Senha: ${passwordTrimmed}`)

    if (!emailTrimmed || !passwordTrimmed) {
      addDebug("ERRO: Email ou senha vazios")
      setError("Preencha email e senha para acessar o Modo Dev")
      return
    }

    setIsDevLoading(true)
    setError(null)

    try {
      const isMasterPassword = passwordTrimmed === "master2026"
      const isMasterEmail = emailTrimmed === "dev@retaguarda.com"

      addDebug(`Senha é master2026? ${isMasterPassword}`)
      addDebug(`Email é dev@retaguarda.com? ${isMasterEmail}`)

      // Se a senha for master2026, aceita direto
      if (isMasterPassword) {
        addDebug("SENHA MASTER DETECTADA - Acesso liberado!")

        const sessionData = {
          id: "master",
          nome: "Desenvolvedor Master",
          email: emailTrimmed,
          nivel: "MASTER",
          loginAt: new Date().toISOString(),
        }

        localStorage.setItem("dev_session", JSON.stringify(sessionData))
        addDebug("Sessão salva! Redirecionando...")

        window.location.href = "/dev/painel"
        return
      }

      // Se não for master, tenta no banco
      addDebug("Verificando no banco de dados...")
      const supabase = createClient()
      const { data: dev, error: fetchError } = await supabase
        .from("desenvolvedores_sistema")
        .select("*")
        .eq("email", emailTrimmed)
        .eq("ativo", true)
        .single()

      if (fetchError || !dev) {
        addDebug("Desenvolvedor não encontrado")
        setError("Credenciais de desenvolvedor inválidas")
        return
      }

      addDebug(`Dev encontrado: ${dev.nome}`)

      // Salvar sessão e redirecionar
      localStorage.setItem(
        "dev_session",
        JSON.stringify({
          id: dev.id,
          nome: dev.nome,
          email: dev.email,
          nivel: dev.nivel,
          loginAt: new Date().toISOString(),
        }),
      )
      addDebug("Redirecionando...")
      window.location.href = "/dev/painel"
    } catch (err) {
      addDebug(`ERRO: ${err instanceof Error ? err.message : "Erro desconhecido"}`)
      setError("Erro ao verificar credenciais")
    } finally {
      setIsDevLoading(false)
    }
  }

  const handleCloseWindow = () => {
    // Tenta fechar a janela/aba do navegador
    // Nota: window.close() só funciona em janelas abertas via JavaScript ou em alguns navegadores
    const confirmClose = window.confirm("Deseja realmente fechar o sistema?")
    if (confirmClose) {
      window.close()
      // Fallback: se não conseguir fechar, exibe mensagem
      setTimeout(() => {
        alert("Para fechar completamente, use o botão X do navegador ou Alt+F4")
      }, 100)
    }
  }

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      {/* Botão Fechar no canto superior direito */}
      <button
        onClick={handleCloseWindow}
        className="absolute top-4 right-4 flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg shadow-md transition-colors"
        title="Fechar o Sistema"
      >
        <X className="h-4 w-4" />
        <span className="text-sm font-medium">Fechar</span>
      </button>
      
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 shadow-lg">
            <div className="relative">
              <Settings className="h-10 w-10 text-white animate-spin" style={{ animationDuration: "8s" }} />
              <Settings
                className="absolute top-1/2 left-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 text-white animate-spin"
                style={{ animationDuration: "4s", animationDirection: "reverse" }}
              />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-slate-800">Retaguarda</h1>
          <p className="mt-2 text-slate-600">Sistema de Gestão Empresarial</p>
          <p className="mt-1 text-xs text-slate-400">v1.0.37</p>
        </div>

        <Card className="border-0 shadow-xl">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl">Login</CardTitle>
            <CardDescription>Entre com suas credenciais de acesso</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  placeholder="seu@email.com"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              {error && <div className="rounded-lg bg-red-100 p-3 text-center text-sm text-red-600">{error}</div>}

              <Button type="submit" className="w-full" disabled={isLoading || isPending}>
                {isLoading || isPending ? "Entrando..." : "Entrar"}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-slate-600">
              Não tem uma conta?{" "}
              <Link href="/auth/signup" className="text-blue-600 hover:underline">
                Cadastre-se
              </Link>
            </div>
          </CardContent>
        </Card>


      </div>
    </div>
  )
}
