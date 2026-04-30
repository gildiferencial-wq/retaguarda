"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Factory, Package, FileText } from "lucide-react"
import Image from "next/image"

export default function AppProducaoPage() {
  const router = useRouter()
  const supabase = createClient()
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState("")
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    try {
      // Primeiro: Verificar se ja tem operador logado no localStorage
      const opStr = localStorage.getItem("operador_producao")
      if (opStr) {
        try {
          const op = JSON.parse(opStr)
          if (op.empresa_logo) {
            setLogoUrl(op.empresa_logo)
            setEmpresaNome(op.empresa_nome || "")
          }
          
          // Buscar logo atualizado do banco
          if (op.empresa_id) {
            const { data: empresa } = await supabase
              .from("empresas")
              .select("logo_url, logotipo, logo_producao_url, nome_fantasia, razao_social")
              .eq("id", op.empresa_id)
              .single()
            
            if (empresa) {
              const novoLogo = empresa.logo_producao_url || empresa.logo_url || empresa.logotipo || null
              if (novoLogo) {
                setLogoUrl(novoLogo)
              }
              setEmpresaNome(empresa.nome_fantasia || empresa.razao_social || "")
            }
            setCarregando(false)
            return
          }
        } catch (e) {
          console.error("Erro ao parsear operador:", e)
        }
      }

      // Segundo: Se nao tem operador logado, buscar via usuario autenticado (como QR Code da Loja)
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: companyUser } = await supabase
          .from("company_users")
          .select("empresa_id")
          .eq("user_id", user.id)
          .single()

        if (companyUser?.empresa_id) {
          const { data: empresa } = await supabase
            .from("empresas")
            .select("logo_url, logotipo, logo_producao_url, nome_fantasia, razao_social")
            .eq("id", companyUser.empresa_id)
            .single()

          if (empresa) {
            const novoLogo = empresa.logo_producao_url || empresa.logo_url || empresa.logotipo || null
            if (novoLogo) {
              setLogoUrl(novoLogo)
            }
            setEmpresaNome(empresa.nome_fantasia || empresa.razao_social || "")
          }
        }
      }
    } catch (e) {
      console.error("Erro ao carregar dados:", e)
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col items-center justify-center p-6">
      {/* Logo */}
      <div className="mb-8 text-center">
        {logoUrl ? (
          <div className="mb-4">
            <Image
              src={logoUrl}
              alt="Logo da Empresa"
              width={120}
              height={120}
              className="mx-auto rounded-2xl shadow-xl object-contain bg-white p-2"
            />
          </div>
        ) : (
          <div className="w-24 h-24 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl shadow-blue-600/30">
            <Factory className="w-14 h-14 text-white" />
          </div>
        )}
        <h1 className="text-3xl font-bold text-white tracking-tight">Producao</h1>
        {empresaNome && (
          <p className="text-slate-300 text-sm mt-1">{empresaNome}</p>
        )}
        <p className="text-slate-400 text-xs mt-1">Sistema de Gestao de Producao</p>
      </div>

      {/* Botoes principais */}
      <div className="w-full max-w-xs space-y-3">
        <Button
          variant="default"
          size="lg"
          className="w-full h-14 text-lg bg-blue-600 hover:bg-blue-700"
          onClick={() => router.push("/app-producao/login")}
        >
          <Package className="w-5 h-5 mr-3" />
          Producao
        </Button>

        <Button
          variant="outline"
          size="lg"
          className="w-full h-14 text-lg border-slate-600 text-white hover:bg-slate-800"
          onClick={() => router.push("/app-producao/romaneios")}
        >
          <FileText className="w-5 h-5 mr-3" />
          Romaneios
        </Button>
      </div>

      {/* Versao */}
      <p className="text-slate-500 text-xs mt-12">App de Producao v1.0.0</p>
    </div>
  )
}
