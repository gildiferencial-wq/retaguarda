"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Factory, ArrowLeft } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"
import Image from "next/image"

export default function LoginProducaoPage() {
  const router = useRouter()
  const supabase = createClient()
  const [codigo, setCodigo] = useState("")
  const [erro, setErro] = useState("")
  const [carregando, setCarregando] = useState(false)
  const [logoUrl, setLogoUrl] = useState<string | null>(null)

  useEffect(() => {
    // Verificar se ja tem operador logado e buscar logo
    const opStr = localStorage.getItem("operador_producao")
    if (opStr) {
      try {
        const op = JSON.parse(opStr)
        if (op.empresa_id) {
          supabase
            .from("empresas")
            .select("logo_url, logotipo")
            .eq("id", op.empresa_id)
            .single()
            .then(({ data }) => {
              if (data) {
                setLogoUrl(data.logo_url || data.logotipo || null)
              }
            })
        }
      } catch (e) {
        // Ignorar
      }
    }
  }, [supabase])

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

      // Buscar operador pelo codigo (pode haver mais de um com mesmo codigo em empresas diferentes)
      const { data: operadores, error } = await supabase
        .from("operadores")
        .select("*")
        .eq("codigo", codigo)
        .eq("ativo", true)

      if (error || !operadores || operadores.length === 0) {
        setErro("Operador nao encontrado")
        setCarregando(false)
        return
      }

      // Se houver mais de um operador com mesmo codigo, pegar o primeiro
      // (idealmente mostraria uma lista para escolher, mas por simplicidade pegamos o primeiro)
      const operador = operadores[0]

      // Buscar logo da empresa
      const { data: empresa } = await supabase
        .from("empresas")
        .select("logo_url, logotipo, logo_producao_url, nome_fantasia, razao_social")
        .eq("id", operador.empresa_id)
        .single()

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
          empresa_nome: empresa?.nome_fantasia || empresa?.razao_social || "",
          empresa_logo: empresa?.logo_producao_url || empresa?.logo_url || empresa?.logotipo || null,
          loginAt: new Date().toISOString(),
        })
      )

      router.push("/app-producao/dashboard")
    } catch (error) {
      setErro("Erro ao fazer login. Tente novamente.")
      setCarregando(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <Card className="w-full max-w-md bg-slate-800 border-slate-700">
        <CardHeader className="text-center relative">
          <Link href="/app-producao" className="absolute top-4 left-4 text-slate-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Link>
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
          <CardDescription className="text-slate-400">Digite seu codigo de operador</CardDescription>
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
