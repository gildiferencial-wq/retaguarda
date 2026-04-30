"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Users, AlertCircle, Building2, X } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import Image from "next/image"
import bcrypt from "bcryptjs"

interface EmpresaInfo {
  nome: string
  logo_url: string | null
}

export default function AppVendasLoginPage() {
  const [usuario, setUsuario] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [loading, setLoading] = useState(false)
  const [empresa, setEmpresa] = useState<EmpresaInfo | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()

  // Buscar empresa pelo slug quando a pagina carrega
  useEffect(() => {
    async function loadEmpresa() {
      const slug = searchParams.get("empresa") || localStorage.getItem("app_empresa_slug")
      if (!slug) return

      const supabase = createClient()
      const { data } = await supabase
        .from("empresas")
        .select("nome_fantasia, razao_social, logo_url, logotipo, slug")
        .eq("slug", slug)
        .single()

      if (data) {
        setEmpresa({
          nome: data.nome_fantasia || data.razao_social || "Empresa",
          logo_url: data.logo_url || data.logotipo || null
        })
        localStorage.setItem("app_empresa_slug", slug)
      }
    }
    loadEmpresa()
  }, [searchParams])

  // Buscar empresa automaticamente quando o usuario digitar o email/usuario
  useEffect(() => {
    async function buscarEmpresaPorUsuario() {
      if (!usuario || usuario.length < 3) return
      if (empresa) return // Ja tem empresa carregada

      const supabase = createClient()
      
      // Buscar representante pelo usuario
      const { data: rep } = await supabase
        .from("representantes")
        .select("empresa_id")
        .eq("usuario_app", usuario)
        .single()

      if (rep?.empresa_id) {
        // Buscar dados da empresa
        const { data: empData } = await supabase
          .from("empresas")
          .select("nome_fantasia, razao_social, logo_url, logotipo")
          .eq("id", rep.empresa_id)
          .single()

        if (empData) {
          setEmpresa({
            nome: empData.nome_fantasia || empData.razao_social || "Empresa",
            logo_url: empData.logo_url || empData.logotipo || null
          })
        }
      }
    }

    // Debounce para nao fazer muitas requisicoes
    const timer = setTimeout(buscarEmpresaPorUsuario, 500)
    return () => clearTimeout(timer)
  }, [usuario, empresa])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setErro("")
    setLoading(true)

    try {
      const supabase = createClient()
      const slug = searchParams.get("empresa") || localStorage.getItem("app_empresa_slug")

      // Se tem slug, buscar o ID da empresa primeiro
      let empresaIdDoSlug: string | null = null
      if (slug) {
        const { data: empresaSlug } = await supabase
          .from("empresas")
          .select("id")
          .eq("slug", slug)
          .single()
        
        if (empresaSlug) {
          empresaIdDoSlug = empresaSlug.id
        }
      }

      // Buscar representante pelo usuario
      const { data: representante, error: repError } = await supabase
        .from("representantes")
        .select("*")
        .eq("usuario_app", usuario)
        .eq("ativo", true)
        .single()

      if (repError || !representante) {
        setErro("Usuario nao encontrado ou inativo")
        setLoading(false)
        return
      }

      // VALIDACAO: Se tem slug, verificar se o usuario pertence a empresa do slug
      if (empresaIdDoSlug && representante.empresa_id !== empresaIdDoSlug) {
        setErro("Usuario e senha nao cadastrados nesta empresa")
        setLoading(false)
        return
      }

      const senhaValida = await bcrypt.compare(senha, representante.senha_app || "")

      if (!senhaValida) {
        setErro("Senha incorreta")
        setLoading(false)
        return
      }

      // Atualizar último acesso
      await supabase
        .from("representantes")
        .update({ ultimo_acesso_app: new Date().toISOString() })
        .eq("id", representante.id)

      // Buscar dados da empresa para salvar no localStorage
      const { data: empresa } = await supabase
        .from("empresas")
        .select("nome_fantasia, razao_social, logo_url, logotipo")
        .eq("id", representante.empresa_id)
        .single()

      // Salvar sessão no localStorage (incluindo empresa_id, filial_id e dados da empresa)
      localStorage.setItem(
        "representante_app",
        JSON.stringify({
          id: representante.id,
          nome: representante.nome,
          codigo: representante.codigo,
          tipo: representante.tipo,
          empresa_id: representante.empresa_id,
          filial_id: representante.filial_id,
          empresa_nome: empresa?.nome_fantasia || empresa?.razao_social || "",
          empresa_logo: empresa?.logo_url || empresa?.logotipo || null,
        }),
      )

      // Redirecionar para o app
      router.push("/app-vendas/dashboard")
    } catch (error) {
      console.error("Erro no login:", error)
      setErro("Erro ao fazer login. Tente novamente.")
      setLoading(false)
    }
  }

  function handleFecharApp() {
    // Limpar dados de sessao
    localStorage.removeItem("representante_app")
    localStorage.removeItem("app_empresa_slug")
    localStorage.removeItem("pedido_config")
    // Tentar fechar a janela/aba (funciona se aberto via window.open)
    if (window.opener || window.history.length <= 1) {
      window.close()
    } else {
      // Redirecionar para uma pagina em branco ou pagina inicial
      window.location.href = "about:blank"
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      {/* Botao Sair/Fechar no topo */}
      <div className="flex justify-end mb-4">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={handleFecharApp}
          className="text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4 mr-1" />
          Sair
        </Button>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-4">
          {/* Logo da Empresa ou icone padrao */}
          {empresa?.logo_url ? (
            <div className="mx-auto h-20 w-20 relative">
              <Image
                src={empresa.logo_url}
                alt={empresa.nome}
                fill
                className="object-contain rounded-lg"
              />
            </div>
          ) : (
            <div className="mx-auto h-16 w-16 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center">
              <Building2 className="h-8 w-8 text-white" />
            </div>
          )}
          <div>
            <CardTitle className="text-2xl">{empresa?.nome || "App de Vendas"}</CardTitle>
            <CardDescription>Entre com suas credenciais de representante</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <Label htmlFor="usuario">Usuário</Label>
              <Input
                id="usuario"
                type="text"
                placeholder="Ex: JOSE.SILVA"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value.toUpperCase())}
                required
                disabled={loading}
                className="uppercase"
              />
            </div>

            <div>
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                placeholder="Digite sua senha"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {erro && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800 dark:text-red-200">{erro}</p>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Entrando..." : "Entrar no App"}
            </Button>

            <p className="text-sm text-muted-foreground text-center">
              Não possui credenciais? Entre em contato com o administrador.
            </p>
          </form>
        </CardContent>
        </Card>
      </div>
    </div>
  )
}
