"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ClipboardList, Eye, EyeOff, ArrowLeft } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createClient } from "@/lib/supabase/client"

export default function LoginInventarioPage() {
  const router = useRouter()
  const [nomeOperador, setNomeOperador] = useState("")
  const [senha, setSenha] = useState("")
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro("")
    setCarregando(true)

    try {
      if (!nomeOperador.trim() || !senha.trim()) {
        setErro("Por favor, preencha todos os campos")
        setCarregando(false)
        return
      }

      const supabase = createClient()

      // Buscar operador pelo nome ou código
      const { data: operador, error } = await supabase
        .from("operadores")
        .select("id, nome, codigo, empresa_id, filial_id, nivel_acesso, ativo, senha_pdv, auth_user_id")
        .or(`nome.ilike.%${nomeOperador.trim()}%,codigo.eq.${nomeOperador.trim()}`)
        .eq("ativo", true)
        .maybeSingle()

      if (error) {
        console.error("[v0] Erro ao buscar operador:", error)
        setErro("Erro ao buscar operador. Tente novamente.")
        setCarregando(false)
        return
      }

      if (!operador) {
        setErro("Operador nao encontrado ou inativo")
        setCarregando(false)
        return
      }

      // Verificar senha do PDV
      if (operador.senha_pdv !== senha) {
        setErro("Senha incorreta")
        setCarregando(false)
        return
      }

      // Salvar dados do operador no localStorage
      localStorage.setItem(
        "inventario_usuario",
        JSON.stringify({
          id: operador.id,
          codigo: operador.codigo,
          nome: operador.nome,
          empresa_id: operador.empresa_id,
          filial_id: operador.filial_id,
          nivel_acesso: operador.nivel_acesso,
          auth_user_id: operador.auth_user_id,
          loginAt: new Date().toISOString(),
        }),
      )

      router.push("/app-inventario/Balanco")
    } catch (error) {
      console.error("[v0] Erro no login:", error)
      setErro("Erro ao fazer login. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  const handleSair = () => {
    // Volta para a página principal do sistema
    router.push("/dashboard")
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center">
              <ClipboardList className="w-9 h-9 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl">App de Inventario</CardTitle>
          <CardDescription>Entre com suas credenciais de operador</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            {erro && (
              <Alert variant="destructive">
                <AlertDescription>{erro}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="nomeOperador">Nome do Operador</Label>
              <Input
                id="nomeOperador"
                value={nomeOperador}
                onChange={(e) => setNomeOperador(e.target.value)}
                placeholder="Digite o nome ou codigo do operador"
                disabled={carregando}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="senha">Senha do PDV</Label>
              <div className="relative">
                <Input
                  id="senha"
                  type={mostrarSenha ? "text" : "password"}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Digite a senha do PDV"
                  disabled={carregando}
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={carregando}>
              {carregando ? "Entrando..." : "Entrar no App"}
            </Button>

            <Button 
              type="button" 
              variant="outline" 
              className="w-full" 
              onClick={handleSair}
              disabled={carregando}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Sair
            </Button>
          </form>

          <p className="text-xs text-center text-gray-500 mt-4">
            Use o nome e senha cadastrados no modulo de Operadores do sistema.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
