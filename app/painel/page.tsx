"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Loader2 } from "lucide-react"

export default function PainelIndexPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function checkAndRedirect() {
      const supabase = createClient()
      
      // Verificar se usuário está logado
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        router.push("/auth/login")
        return
      }

      // Buscar empresa do usuário via company_users
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id, empresas(slug, nome_fantasia)")
        .eq("user_id", user.id)
        .maybeSingle()
      
      if (!companyUser || !companyUser.empresa_id) {
        router.push("/auth/login")
        return
      }

      // Redireciona para a empresa do usuário
      const empresa = companyUser.empresas as any
      if (empresa?.slug) {
        router.push(`/painel/${empresa.slug}`)
      } else {
        // Fallback: buscar slug diretamente da empresa
        const { data: empresaData } = await supabase
          .from("empresas")
          .select("slug")
          .eq("id", companyUser.empresa_id)
          .single()
        
        if (empresaData?.slug) {
          router.push(`/painel/${empresaData.slug}`)
        } else {
          router.push("/auth/login")
        }
      }
    }

    checkAndRedirect()
  }, [router])

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
      <div className="text-center text-white">
        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
        <p>Carregando...</p>
      </div>
    </div>
  )
}
