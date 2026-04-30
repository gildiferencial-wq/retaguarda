import React from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { tryCreateAdminClient } from "@/lib/supabase/admin"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const supabaseAdmin = tryCreateAdminClient()
  if (!supabaseAdmin) {
    return { title: "Loja Online" }
  }

  const { slug } = await params
  const { data: empresa } = await supabaseAdmin
    .from("empresas")
    .select("fantasia, razao_social")
    .eq("slug", slug)
    .single()

  if (!empresa) {
    return { title: "Loja nao encontrada" }
  }

  const nome = empresa.fantasia || empresa.razao_social
  return {
    title: `${nome} - Loja Online`,
    description: `Faca seu pedido online na ${nome}`,
  }
}

export default async function LojaLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ slug: string }>
}) {
  const supabaseAdmin = tryCreateAdminClient()
  if (!supabaseAdmin) {
    notFound()
  }

  const { slug } = await params

  const { data: empresa } = await supabaseAdmin
    .from("empresas")
    .select("id, fantasia, razao_social, logo_url")
    .eq("slug", slug)
    .single()

  if (!empresa) {
    notFound()
  }

  const nomeLoja = empresa.fantasia || empresa.razao_social

  return (
    <div className="h-dvh bg-gray-50 overflow-hidden">
      <main className="h-full">{children}</main>
    </div>
  )
}
