import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders })
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const { searchParams } = new URL(request.url)
    const categoria = searchParams.get("categoria")
    const busca = searchParams.get("busca")
    const pagina = parseInt(searchParams.get("pagina") || "1")
    const limite = parseInt(searchParams.get("limite") || "50")
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey)
    
    // Buscar empresa pelo slug
    const { data: empresa, error: empresaError } = await supabase
      .from("empresas")
      .select("id")
      .eq("slug_online", slug)
      .single()
    
    if (empresaError || !empresa) {
      return NextResponse.json(
        { error: "Loja nao encontrada" },
        { status: 404, headers: corsHeaders }
      )
    }
    
    // Buscar produtos disponveis no app online
    let query = supabase
      .from("produtos")
      .select(`
        id,
        codigo,
        descricao,
        preco_venda,
        preco_promocional,
        unidade,
        estoque_atual,
        imagem_url,
        secao_id,
        secoes(id, codigo, descricao)
      `, { count: "exact" })
      .eq("empresa_id", empresa.id)
      .eq("disponivel_app_online", true)
      .eq("ativo", true)
      .gt("preco_venda", 0)
    
    if (categoria && categoria !== "todas") {
      query = query.eq("secao_id", categoria)
    }
    
    if (busca) {
      query = query.or(`descricao.ilike.%${busca}%,codigo.ilike.%${busca}%`)
    }
    
    const offset = (pagina - 1) * limite
    query = query.range(offset, offset + limite - 1)
    query = query.order("descricao")
    
    const { data: produtos, error: produtosError, count } = await query
    
    if (produtosError) {
      console.error("Erro ao buscar produtos:", produtosError)
      return NextResponse.json(
        { error: "Erro ao buscar produtos" },
        { status: 500, headers: corsHeaders }
      )
    }
    
    // Buscar categorias/secoes disponiveis
    const { data: categorias } = await supabase
      .from("secoes")
      .select("id, codigo, descricao")
      .eq("empresa_id", empresa.id)
      .eq("ativo", true)
      .order("descricao")
    
    const produtosFormatados = (produtos || []).map(p => ({
      id: p.id,
      codigo: p.codigo,
      nome: p.descricao,
      descricao: p.descricao,
      preco: p.preco_venda,
      precoPromocao: p.preco_promocional && p.preco_promocional > 0 && p.preco_promocional < p.preco_venda ? p.preco_promocional : null,
      estoque: p.estoque_atual || 0,
      categoria: p.secoes ? (p.secoes as any).descricao : null,
      categoriaId: p.secao_id,
      imagem: p.imagem_url,
      unidade: p.unidade || "UN",
      ativo: true
    }))
    
    return NextResponse.json({
      produtos: produtosFormatados,
      categorias: categorias || [],
      paginacao: {
        pagina,
        limite,
        total: count || 0,
        totalPaginas: Math.ceil((count || 0) / limite)
      }
    }, { headers: corsHeaders })
    
  } catch (error) {
    console.error("Erro ao buscar produtos:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500, headers: corsHeaders }
    )
  }
}
