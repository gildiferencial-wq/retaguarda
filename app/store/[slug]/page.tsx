import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import { StoreContent } from "./store-content"

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createClient()

  // Buscar empresa pelo slug
  const { data: empresa } = await supabase
    .from("empresas")
    .select("id, nome_fantasia")
    .eq("slug_online", slug)
    .single()

  if (!empresa) {
    notFound()
  }

  // Buscar filiais ativas da empresa
  const { data: filiais } = await supabase
    .from("filiais")
    .select("id, codigo, nome, endereco, telefone")
    .eq("empresa_id", empresa.id)
    .eq("ativa", true)
    .order("codigo")

  // Buscar produtos disponíveis para app online
  const { data: produtos } = await supabase
    .from("produtos")
    .select("id, codigo, descricao, preco_venda, imagem_url, unidade")
    .eq("empresa_id", empresa.id)
    .eq("ativo", true)
    .eq("disponivel_app_online", true)
    .order("descricao")

  return (
    <StoreContent
      empresaId={empresa.id}
      empresaNome={empresa.nome_fantasia}
      filiais={filiais || []}
      produtos={produtos || []}
      slug={slug}
    />
  )
}
