"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Factory, ArrowLeft } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import Image from "next/image"

export default function LoginProducaoSlugPage() {
  const router = useRouter()
  const params = useParams()
  const slug = typeof params?.slug === 'string' ? params.slug : Array.isArray(params?.slug) ? params.slug[0] : ''
  const supabase = createClient()
  
  const [codigo, setCodigo] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [empresa, setEmpresa] = useState<any>(null)
  const [empresaNotFound, setEmpresaNotFound] = useState(false)
  const [loadingEmpresa, setLoadingEmpresa] = useState(true)

  useEffect(() => {
    carregarEmpresa()
  }, [slug])

  async function carregarEmpresa() {
    if (!slug) {
      setEmpresaNotFound(true)
      setLoadingEmpresa(false)
      return
    }

    // Buscar empresa pelo slug ou slug_online
    let { data: emp } = await supabase
      .from("empresas")
      .select("id, razao_social, fantasia, logo_url, logotipo, logo_producao_url, slug, slug_online")
      .eq("slug", slug)
      .maybeSingle()

    // Tentar slug_online se não encontrou
    if (!emp) {
      const { data: emp2 } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia, logo_url, logotipo, logo_producao_url, slug, slug_online")
        .eq("slug_online", slug)
        .maybeSingle()
      emp = emp2
    }

    if (emp) {
      setEmpresa(emp)
      setEmpresaNotFound(false)
    } else {
      setEmpresaNotFound(true)
    }
    setLoadingEmpresa(false)
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro("")
    setCarregando(true)

    try {
      if (!codigo) {
        setErro("Por favor, digite o codigo do operador")
        setCarregando(false)
        return
      }

      if (!empresa?.id) {
        setErro("Empresa nao identificada")
        setCarregando(false)
        return
      }

      // Buscar operador pelo codigo E pela empresa_id (usando slug!)
      const { data: operador, error } = await supabase
        .from("operadores")
        .select("*")
        .eq("codigo", codigo)
        .eq("empresa_id", empresa.id)
        .eq("ativo", true)
        .maybeSingle()

      if (error || !operador) {
        setErro("Operador nao encontrado nesta empresa")
        setCarregando(false)
        return
      }

      // Se operador nao tem filial, buscar primeira filial da empresa
      let filialId = operador.filial_id
      if (!filialId) {
        const { data: filial } = await supabase
          .from("filiais")
          .select("id")
          .eq("empresa_id", operador.empresa_id)
          .eq("ativa", true)
          .limit(1)
          .maybeSingle()
        filialId = filial?.id || null
      }

      // Salvar dados do operador no localStorage
      localStorage.setItem(
        "operador_producao",
        JSON.stringify({
          id: operador.id,
          codigo: operador.codigo,
          nome: operador.nome,
          empresa_id: operador.empresa_id,
          filial_id: filialId,
          empresa_nome: empresa.fantasia || empresa.razao_social || "",
          empresa_logo: empresa.logo_producao_url || empresa.logo_url || empresa.logotipo || null,
          empresa_slug: slug,
          loginAt: new Date().toISOString(),
        })
      )

      router.push(`/app-producao/${slug}/dashboard`)
    } catch (error) {
      setErro("Erro ao fazer login. Tente novamente.")
      setCarregando(false)
    }
  }

  if (loadingEmpresa) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
      </div>
    )
  }

  if (empresaNotFound) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-slate-800 border-slate-700">
          <CardContent className="pt-6 text-center">
            <Factory className="w-16 h-16 mx-auto text-red-400 mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Empresa nao encontrada</h2>
            <p className="text-slate-400 mb-4">
              O link informado nao corresponde a nenhuma empresa cadastrada.
            </p>
            <p className="text-sm text-slate-500">
              Verifique o link com o administrador do sistema.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const logoUrl = empresa?.logo_producao_url || empresa?.logo_url || empresa?.logotipo

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-slate-800 border-slate-700">
        <CardHeader className="text-center relative">
          <div className="flex justify-center mb-4">
            {logoUrl ? (
              <Image
                src={logoUrl}
                alt="Logo"
                width={80}
                height={80}
                className="rounded-xl object-contain bg-white p-2"
              />
            ) : (
              <div className="w-16 h-16 bg-blue-600 rounded-xl flex items-center justify-center">
                <Factory className="w-9 h-9 text-white" />
              </div>
            )}
          </div>
          <CardTitle className="text-2xl text-white">Producao</CardTitle>
          <CardDescription className="text-slate-400">
            {empresa?.fantasia || empresa?.razao_social || "Digite seu codigo de operador"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            {erro && (
              <Alert variant="destructive" className="bg-red-900/50 border-red-800 text-red-200">
                <AlertDescription>{erro}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="codigo" className="text-slate-300">Codigo do Operador</Label>
              <Input
                id="codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Digite seu codigo"
                disabled={carregando}
                className="bg-slate-700 border-slate-600 text-white placeholder:text-slate-500 text-center text-2xl h-14"
                autoFocus
              />
            </div>

            <Button type="submit" className="w-full h-12 bg-blue-600 hover:bg-blue-700 text-lg" disabled={carregando}>
              {carregando ? "Entrando..." : "Entrar"}
            </Button>
          </form>

          <p className="text-xs text-center text-slate-500 mt-4">
            Nao possui codigo? Contate o administrador.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
