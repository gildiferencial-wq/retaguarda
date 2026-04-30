"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ClipboardList, Eye, EyeOff, ArrowLeft } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createClient } from "@/lib/supabase/client"
import Image from "next/image"

export default function LoginInventarioSlugPage() {
  const router = useRouter()
  const params = useParams()
  const slug = params.slug as string
  
  const [empresa, setEmpresa] = useState<any>(null)
  const [nomeOperador, setNomeOperador] = useState("")
  const [senha, setSenha] = useState("")
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [carregandoEmpresa, setCarregandoEmpresa] = useState(true)

  // Carregar dados da empresa pelo slug
  useEffect(() => {
    const carregarEmpresa = async () => {
      const supabase = createClient()
      
      const { data, error } = await supabase
        .from("empresas")
        .select("id, razao_social, nome_fantasia, logo_url, slug")
        .eq("slug", slug)
        .single()
      
      if (error || !data) {
        setErro("Empresa nao encontrada")
        setCarregandoEmpresa(false)
        return
      }
      
      setEmpresa(data)
      setCarregandoEmpresa(false)
    }
    
    carregarEmpresa()
  }, [slug])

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

      if (!empresa?.id) {
        setErro("Empresa nao identificada")
        setCarregando(false)
        return
      }

      const supabase = createClient()

      // Buscar operador pelo nome ou código - SOMENTE da empresa do slug
      const { data: operador, error } = await supabase
        .from("operadores")
        .select("id, nome, codigo, empresa_id, filial_id, nivel_acesso, ativo, senha_pdv, auth_user_id")
        .eq("empresa_id", empresa.id)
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

      // Salvar dados do operador no localStorage COM o slug
      localStorage.setItem(
        `inventario_usuario_${slug}`,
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

      router.push(`/${slug}/app-inventario/Balanco`)
    } catch (error) {
      console.error("[v0] Erro no login:", error)
      setErro("Erro ao fazer login. Tente novamente.")
    } finally {
      setCarregando(false)
    }
  }

  if (carregandoEmpresa) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  if (!empresa) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-6">
            <p className="text-red-600 font-medium">Empresa nao encontrada</p>
            <p className="text-sm text-gray-500 mt-2">Verifique o endereco e tente novamente</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {empresa.logo_url ? (
              <div className="w-20 h-20 rounded-full overflow-hidden bg-white shadow-md flex items-center justify-center">
                <Image 
                  src={empresa.logo_url} 
                  alt={empresa.nome_fantasia || "Logo"} 
                  width={80} 
                  height={80}
                  className="object-contain"
                />
              </div>
            ) : (
              <div className="w-16 h-16 bg-purple-500 rounded-full flex items-center justify-center">
                <ClipboardList className="w-9 h-9 text-white" />
              </div>
            )}
          </div>
          <CardTitle className="text-2xl">{empresa.nome_fantasia || "App de Inventario"}</CardTitle>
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

            <Button type="submit" className="w-full bg-purple-600 hover:bg-purple-700" disabled={carregando}>
              {carregando ? "Entrando..." : "Entrar no App"}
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
