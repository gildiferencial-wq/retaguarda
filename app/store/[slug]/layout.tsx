import React from "react"
import type { Metadata } from "next"
import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const supabase = await createClient()
  
  const { data: empresa } = await supabase
    .from("empresas")
    .select("nome_fantasia, razao_social")
    .eq("slug_online", slug)
    .single()

  if (!empresa) {
    return { title: "Loja não encontrada" }
  }

  return {
    title: `${empresa.nome_fantasia} - Loja Online`,
    description: `Faça seu pedido online na ${empresa.nome_fantasia}`,
  }
}

export default async function StoreLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const supabase = await createClient()

  // Verificar se empresa existe
  const { data: empresa } = await supabase
    .from("empresas")
    .select("id, nome_fantasia, razao_social, logo_url")
    .eq("slug_online", slug)
    .single()

  if (!empresa) {
    notFound()
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {empresa.logo_url ? (
              <img src={empresa.logo_url || "/placeholder.svg"} alt={empresa.nome_fantasia} className="h-10 w-auto" />
            ) : (
              <div className="h-10 w-10 bg-primary rounded-lg flex items-center justify-center text-white font-bold">
                {empresa.nome_fantasia?.charAt(0) || "L"}
              </div>
            )}
            <div>
              <h1 className="font-bold text-lg text-gray-900">{empresa.nome_fantasia}</h1>
              <p className="text-xs text-gray-500">Loja Online</p>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main>{children}</main>

      {/* Footer */}
      <footer className="bg-white border-t mt-auto py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-gray-500">
          <p>{empresa.nome_fantasia} - Todos os direitos reservados</p>
          <p className="mt-1">Powered by Store Pop</p>
        </div>
      </footer>
    </div>
  )
}
