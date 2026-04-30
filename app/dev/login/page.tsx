"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Shield, ArrowLeft } from "lucide-react"

export default function DevLoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    // Verificação simples - senha mestre
    if (email === "dev@retaguarda.com" && password === "master2026") {
      // Salvar sessão do desenvolvedor
      localStorage.setItem(
        "dev_session",
        JSON.stringify({
          id: "dev-master",
          nome: "Desenvolvedor Master",
          email: email,
          nivel: "MASTER",
          loginAt: new Date().toISOString(),
        }),
      )

      router.push("/dev/painel")
      return
    }

    // Se não for a senha mestre, tenta no banco
    try {
      const { createClient } = await import("@/lib/supabase/client")
      const supabase = createClient()

      const { data: dev, error: devError } = await supabase
        .from("desenvolvedores_sistema")
        .select("*")
        .eq("email", email)
        .eq("ativo", true)
        .single()

      if (devError || !dev) {
        throw new Error("Credenciais inválidas")
      }

      // Salvar sessão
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

      router.push("/dev/painel")
    } catch {
      setError("Credenciais inválidas. Use: dev@retaguarda.com / master2026")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-slate-900 to-slate-800 p-6">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-4 inline-block rounded-full bg-amber-500 px-4 py-1 text-xs font-bold text-black uppercase tracking-wider">
            MODO DESENVOLVEDOR
          </div>
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 shadow-lg">
            <Shield className="h-10 w-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Área do Desenvolvedor</h1>
          <p className="text-slate-400 font-medium">Acesso restrito ao administrador do sistema</p>
        </div>

        <Card className="shadow-xl bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-xl text-white">Login Desenvolvedor</CardTitle>
            <CardDescription className="text-slate-400">Entre com suas credenciais de desenvolvedor</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin}>
              <div className="flex flex-col gap-5">
                <div className="grid gap-2">
                  <Label htmlFor="email" className="text-slate-300">
                    Email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="dev@retaguarda.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="password" className="text-slate-300">
                    Senha
                  </Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="master2026"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
                  />
                </div>
                {error && (
                  <div className="rounded-lg bg-red-900/50 border border-red-700 p-3 text-sm text-red-300">{error}</div>
                )}
                <Button
                  type="submit"
                  className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  disabled={isLoading}
                >
                  {isLoading ? "Verificando..." : "Acessar Painel"}
                </Button>
              </div>
            </form>

            <div className="mt-4 p-3 bg-amber-900/30 rounded-lg border border-amber-700">
              <p className="text-xs text-amber-300 text-center font-medium">
                Credenciais: dev@retaguarda.com / master2026
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-700">
              <a
                href="/auth/login"
                className="flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-slate-300"
              >
                <ArrowLeft className="h-4 w-4" />
                Voltar ao login normal
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
