import { LojaClient } from "./loja-client"
import type { SupabaseClient } from "@supabase/supabase-js"
import { notFound } from "next/navigation"
import { tryCreateAdminClient } from "@/lib/supabase/admin"

export const dynamic = "force-dynamic"

export default async function LojaPage({
  params,
}: { params: Promise<{ slug: string }> }) {
  const supabaseAdmin = tryCreateAdminClient()
  if (!supabaseAdmin) return notFound()

  const { slug } = await params

  // 1. Buscar empresa pelo slug
  const { data: empresa } = await supabaseAdmin
    .from("empresas")
    .select("id, razao_social, fantasia, nome_fantasia, logo_url, banner_url, mensagem_marketing, slug, slug_online")
    .eq("slug", slug)
    .single()

  if (!empresa) {
    // Tentar slug_online
    const { data: emp2 } = await supabaseAdmin
      .from("empresas")
      .select("id, razao_social, fantasia, nome_fantasia, logo_url, banner_url, mensagem_marketing, slug, slug_online")
      .eq("slug_online", slug)
      .single()

    if (!emp2) return notFound()

    return await renderLoja(supabaseAdmin, emp2, slug)
  }

  return await renderLoja(supabaseAdmin, empresa, slug)
}

async function renderLoja(
  supabaseAdmin: SupabaseClient,
  empresa: any,
  slug: string
) {
  // 2. Buscar filiais
  const { data: filiais } = await supabaseAdmin
    .from("filiais")
    .select("id, nome")
    .eq("empresa_id", empresa.id)
    .eq("ativa", true)
    .order("nome")

  // 3. Buscar tabelas de preco app_online
  const { data: tabelasOnline } = await supabaseAdmin
    .from("tabelas_precos")
    .select("id")
    .eq("empresa_id", empresa.id)
    .eq("app_online", true)

  const tabelaIds = (tabelasOnline || []).map((t: any) => t.id)
  let produtos: any[] = []

  if (tabelaIds.length > 0) {
    // 4. Buscar itens das tabelas de preco
    const { data: itensTabela } = await supabaseAdmin
      .from("tabelas_precos_itens")
      .select("produto_id, preco_oferta, preco_original, preco")
      .in("tabela_preco_id", tabelaIds)

    if (itensTabela && itensTabela.length > 0) {
      const produtoIds = itensTabela.map((i: any) => i.produto_id)
      const ofertaMap: Record<number, any> = {}
      for (const item of itensTabela) {
        ofertaMap[item.produto_id] = item
      }

      // 5. Buscar dados dos produtos
      const { data: produtosData } = await supabaseAdmin
        .from("produtos")
        .select("id, codigo, descricao, preco_venda, unidade, imagem_url, imagens, categoria_id")
        .in("id", produtoIds)
        .eq("ativo", true)
        .order("descricao")

      produtos = (produtosData || []).map((p: any) => {
        const oferta = ofertaMap[p.id]
        return {
          ...p,
          imagem_url: p.imagem_url || (p.imagens && p.imagens.length > 0 ? p.imagens[0] : null),
          preco_oferta: oferta?.preco_oferta ? Number(oferta.preco_oferta) : null,
          preco_original: oferta?.preco_original ? Number(oferta.preco_original) : Number(p.preco_venda),
        }
      })
    }
  }

  // 6. Fallback 1: buscar produtos com disponivel_app_online
  if (produtos.length === 0) {
    const { data: produtosDireto } = await supabaseAdmin
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, unidade, imagem_url, imagens, categoria_id")
      .eq("empresa_id", empresa.id)
      .eq("disponivel_app_online", true)
      .eq("ativo", true)
      .order("descricao")

    produtos = (produtosDireto || []).map((p: any) => ({
      ...p,
      imagem_url: p.imagem_url || (p.imagens && p.imagens.length > 0 ? p.imagens[0] : null),
      preco_oferta: null,
      preco_original: Number(p.preco_venda),
    }))
  }

  // 7. Fallback 2: se ainda não tem produtos, buscar TODOS os produtos ativos da empresa
  if (produtos.length === 0) {
    const { data: todosProdutos } = await supabaseAdmin
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, unidade, imagem_url, imagens, categoria_id")
      .eq("empresa_id", empresa.id)
      .eq("ativo", true)
      .order("descricao")
      .limit(500)

    produtos = (todosProdutos || []).map((p: any) => ({
      ...p,
      imagem_url: p.imagem_url || (p.imagens && p.imagens.length > 0 ? p.imagens[0] : null),
      preco_oferta: null,
      preco_original: Number(p.preco_venda),
    }))
  }

  // 8. Buscar categorias
  const categoriaIds = [...new Set(produtos.map((p: any) => p.categoria_id).filter(Boolean))]
  let categorias: any[] = []
  if (categoriaIds.length > 0) {
    const { data: cats } = await supabaseAdmin
      .from("categorias")
      .select("id, nome")
      .in("id", categoriaIds)
      .order("nome")

    categorias = cats || []
  }

  return (
    <LojaClient
      slug={slug}
      initialData={{
        empresa: {
          id: empresa.id,
          nome: empresa.fantasia || empresa.nome_fantasia || empresa.razao_social,
          logo_url: empresa.logo_url,
          banner_url: empresa.banner_url,
          mensagem_marketing: empresa.mensagem_marketing,
        },
        filiais: filiais || [],
        produtos,
        categorias,
      }}
    />
  )
}
