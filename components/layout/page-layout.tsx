"use client"

import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter, useSearchParams } from "next/navigation"
import type { ReactNode } from "react"
import { Suspense, useEffect, useCallback, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { CorreioBadge } from "@/components/correio/correio-badge"
import { getSessaoEmpresa, renovarSessao, getEmpresaIdSeguro } from "@/lib/sessao-empresa"

interface PageLayoutProps {
  children: ReactNode
  title: string
  subtitle?: string
  icon?: ReactNode
  backTo?: string
  moduleIndex?: number
  submenuIndex?: number
}

function PageLayoutContent({
  children,
  title,
  subtitle,
  icon,
  backTo,
  moduleIndex = 0,
  submenuIndex = 0,
}: PageLayoutProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [empresaNome, setEmpresaNome] = useState("Carregando...")

  const returnModule = searchParams.get("returnModule")
  const returnSubmenu = searchParams.get("returnSubmenu")
  const [operadorId, setOperadorId] = useState<string | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)

  useEffect(() => {
    async function carregarEmpresa() {
      const supabase = createBrowserClient()
      
      try {
        // Renovar sessão
        renovarSessao()
        
        let empresaIdLocal: string | null = null
        let nomeEmpresaLocal: string | null = null
        let userIdLocal: string | null = null
        
        // PRIMEIRO: Tentar localStorage (mais rapido, ja tem dados do dashboard)
        try {
          const sessaoStr = localStorage.getItem("sessao_empresa")
          if (sessaoStr) {
            const sessao = JSON.parse(sessaoStr)
            if (sessao.empresaId && sessao.empresaNome) {
              empresaIdLocal = sessao.empresaId
              nomeEmpresaLocal = sessao.empresaNome
              userIdLocal = sessao.userId
            }
          }
          
          // Fallback: operador no localStorage
          if (!empresaIdLocal) {
            const operadorStr = localStorage.getItem("operador")
            if (operadorStr) {
              const operador = JSON.parse(operadorStr)
              if (operador.empresa_id) {
                empresaIdLocal = operador.empresa_id
                userIdLocal = operador.id
              }
            }
          }
        } catch (e) {
          // Continua
        }
        
        // Se encontrou no localStorage, usar e buscar nome se necessario
        if (empresaIdLocal) {
          setEmpresaId(empresaIdLocal)
          if (userIdLocal) setOperadorId(userIdLocal)
          
          if (nomeEmpresaLocal && nomeEmpresaLocal !== "Empresa") {
            setEmpresaNome(nomeEmpresaLocal)
            return
          }
          
          // Buscar nome da empresa no banco
          const { data: empresa } = await supabase
            .from("empresas")
            .select("razao_social, nome_fantasia")
            .eq("id", empresaIdLocal)
            .single()
          
          if (empresa) {
            setEmpresaNome(empresa.nome_fantasia || empresa.razao_social || "Empresa")
            return
          }
        }
        
        // SEGUNDO: Tentar Supabase Auth se localStorage falhou
        const { data: { user } } = await supabase.auth.getUser()
        
        if (user?.email) {
          const { data: usuarioSistema } = await supabase
            .from("usuarios_sistema")
            .select("id, nome, empresa_id, empresas:empresa_id(razao_social, nome_fantasia)")
            .ilike("email", user.email)
            .eq("ativo", true)
            .maybeSingle()
          
          if (usuarioSistema) {
            setOperadorId(usuarioSistema.id)
            
            // Usuario admin sem empresa vinculada
            if (!usuarioSistema.empresa_id) {
              setEmpresaNome("Sistema Retaguarda")
              return
            }
            
            if (usuarioSistema.empresas) {
              const emp = usuarioSistema.empresas as any
              const nomeEmpresa = emp.nome_fantasia || emp.razao_social || "Empresa"
              setEmpresaId(usuarioSistema.empresa_id)
              setEmpresaNome(nomeEmpresa)
              
              // Salvar no localStorage para proximas paginas
              const sessao = {
                empresaId: usuarioSistema.empresa_id,
                empresaNome: nomeEmpresa,
                userId: usuarioSistema.id,
                timestamp: Date.now()
              }
              localStorage.setItem("sessao_empresa", JSON.stringify(sessao))
              return
            }
          }
        }
        
        setEmpresaNome("Empresa")
      } catch (error) {
        setEmpresaNome("Empresa")
      }
    }

    carregarEmpresa()
  }, [])

  const handleBack = useCallback(() => {
    if (backTo) {
      router.push(backTo)
    } else {
      const modIndex = returnModule !== null ? returnModule : moduleIndex
      const subIndex = returnSubmenu !== null ? returnSubmenu : submenuIndex
      router.push(`/dashboard?module=${modIndex}&level=submenus&submenu=${subIndex}`)
    }
  }, [backTo, returnModule, returnSubmenu, moduleIndex, submenuIndex, router])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "v") {
        e.preventDefault()
        handleBack()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleBack])

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Moldura superior */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleBack}
                className="rounded-full hover:bg-slate-100"
                title="Voltar (Alt+V)"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>

              <div className="flex items-center gap-3">
                {icon && <div className="p-2 rounded-lg bg-primary/10 text-primary">{icon}</div>}
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
                  {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {operadorId && empresaId && (
                <CorreioBadge 
                  operadorId={operadorId} 
                  empresaId={empresaId} 
                />
              )}
              <div className="text-xs text-slate-400">
                <kbd className="px-2 py-1 bg-slate-100 rounded border text-slate-600">Alt+V</kbd>
                <span className="ml-1">Voltar</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">{children}</div>
      </div>

      {/* Moldura inferior */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 py-2">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Sistema Retaguarda</span>
            <span>Licenciado para: {empresaNome}</span>
            <span>v1.0.0</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export function PageLayout(props: PageLayoutProps) {
  return (
    <Suspense fallback={null}>
      <PageLayoutContent {...props} />
    </Suspense>
  )
}
