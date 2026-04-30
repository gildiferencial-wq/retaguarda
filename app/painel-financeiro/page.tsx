"use client"

import React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createBrowserClient } from "@/lib/supabase-client"
import { Lock, DollarSign } from "lucide-react"

export default function PainelFinanceiroLoginPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  
  const [login, setLogin] = useState("")
  const [senha, setSenha] = useState("")
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState("")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro("")
    setLoading(true)

    try {
      // Buscar usuário com acesso ao painel financeiro
      const { data: usuario, error } = await supabase
        .from("usuarios_sistema")
        .select("*")
        .eq("nome_acesso", login)
        .eq("acesso_painel_financeiro", true)
        .eq("ativo", true)
        .single()

      if (error || !usuario) {
        setErro("Usuário não encontrado ou sem acesso ao painel financeiro")
        setLoading(false)
        return
      }

      // Verificar senha do painel financeiro
      if (usuario.senha_painel_financeiro !== senha) {
        setErro("Senha do painel incorreta")
        setLoading(false)
        return
      }

      // Salvar usuário no sessionStorage e redirecionar
      sessionStorage.setItem("painel_financeiro_usuario", JSON.stringify({
        id: usuario.id,
        nome: usuario.nome_usuario,
        nivel_acesso: usuario.nivel_acesso
      }))

      router.push("/painel-financeiro/dashboard")
    } catch (error) {
      console.error("Erro no login:", error)
      setErro("Erro ao realizar login")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-blue-800 to-indigo-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-blue-100 flex items-center justify-center">
            <DollarSign className="h-8 w-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl">Painel Financeiro</CardTitle>
          <CardDescription>Acesso exclusivo para gerentes e diretores</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label htmlFor="login">Login</Label>
              <Input
                id="login"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Seu nome de acesso"
                required
              />
            </div>
            <div>
              <Label htmlFor="senha">Senha do Painel</Label>
              <div className="relative">
                <Input
                  id="senha"
                  type="password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Senha especial do painel"
                  required
                />
                <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              </div>
            </div>

            {erro && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">
                {erro}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Entrando..." : "Acessar Painel"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
