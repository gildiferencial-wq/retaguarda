import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get("slug")

    if (!slug) {
      return NextResponse.json({ error: "slug required" }, { status: 400, headers: corsHeaders })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    const key = serviceKey || anonKey

    if (!supabaseUrl || !key) {
      return NextResponse.json({ error: "Supabase not configured" }, { status: 500, headers: corsHeaders })
    }

    const supabase = createClient(supabaseUrl, key)

    // 1. Buscar empresa
    let empresa: any = null
    const { data: emp1 } = await supabase
      .from("empresas")
      .select("id, razao_social, fantasia, nome_fantasia, logo_url, slug, slug_online")
      .eq("slug", slug)
      .single()

    if (emp1) {
      empresa = emp1
    } else {
      const { data: emp2 } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia, nome_fantasia, logo_url, slug, slug_online")
        .eq("slug_online", slug)
        .single()
      empresa = emp2
    }

    if (!empresa) {
      return NextResponse.json({ error: "Empresa not found", slug }, { status: 404, headers: corsHeaders })
    }

    const nomeLoja = empresa.fantasia || empresa.nome_fantasia || empresa.razao_social

    // 2. Buscar filiais
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, codigo, nome, cidade, uf, telefone")
      .eq("empresa_id", empresa.id)
      .eq("ativa", true)
      .order("nome")

    // 3. Buscar tabelas de preco app_online
    const { data: tabelasOnline } = await supabase
      .from("tabelas_precos")
      .select("id")
      .eq("empresa_id", empresa.id)
      .eq("app_online", true)

    const tabelaIds = (tabelasOnline || []).map((t: any) => t.id)
    let produtos: any[] = []

    if (tabelaIds.length > 0) {
      const { data: itensTabela } = await supabase
        .from("tabelas_precos_itens")
        .select("produto_id, preco_oferta, preco_original, preco")
        .in("tabela_preco_id", tabelaIds)

      if (itensTabela && itensTabela.length > 0) {
        const produtoIds = [...new Set(itensTabela.map((i: any) => i.produto_id))]

        const { data: produtosBase } = await supabase
          .from("produtos")
          .select("id, codigo, descricao, preco_venda, unidade, imagem_url, imagens, categoria_id")
          .in("id", produtoIds)
          .eq("ativo", true)
          .order("descricao")

        const precoMap = new Map<string, any>()
        for (const item of itensTabela) {
          precoMap.set(item.produto_id, item)
        }

        produtos = (produtosBase || []).map((p: any) => {
          const oferta = precoMap.get(p.id)
          return {
            ...p,
            imagem_url: p.imagem_url || (p.imagens && p.imagens.length > 0 ? p.imagens[0] : null),
            preco_oferta: oferta?.preco_oferta ? Number(oferta.preco_oferta) : oferta?.preco ? Number(oferta.preco) : null,
            preco_original: oferta?.preco_original ? Number(oferta.preco_original) : Number(p.preco_venda),
          }
        })
      }
    }

    // 4. Fallback
    if (produtos.length === 0) {
      const { data: produtosDireto } = await supabase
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

    // 5. Buscar categorias
    const categoriaIds = [...new Set(produtos.map((p: any) => p.categoria_id).filter(Boolean))]
    let categorias: any[] = []
    if (categoriaIds.length > 0) {
      const { data: cats } = await supabase
        .from("categorias")
        .select("id, nome")
        .in("id", categoriaIds)
        .order("nome")
      categorias = cats || []
    }

    return NextResponse.json({
      empresa: { ...empresa, fantasia: nomeLoja },
      filiais: filiais || [],
      produtos,
      categorias,
    }, { headers: corsHeaders })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders })
  }
}
