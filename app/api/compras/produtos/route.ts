import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const subgrupoId = searchParams.get("subgrupoId")
  const subIds = searchParams.get("subIds")
  const grupoId = searchParams.get("grupoId")
  const ordem = searchParams.get("ordem") || "descricao"
  const empresaId = searchParams.get("empresaId")
  const busca = searchParams.get("busca")

  const supabase = await createClient()

  let query = supabase
    .from("produtos")
    .select("id, codigo, codigo_barras, descricao, estoque_atual, preco_custo, preco_venda, unidade, subgrupo_id, referencia")
    .eq("ativo", true)
    .limit(500)

  // Filtrar por empresa obrigatoriamente
  if (empresaId) {
    query = query.eq("empresa_id", empresaId)
  }

  // Busca individual por código/barras/nome
  if (busca) {
    query = query.or(`codigo_barras.ilike.%${busca}%,codigo.ilike.%${busca}%,descricao.ilike.%${busca}%`)
  } else if (subgrupoId) {
    query = query.eq("subgrupo_id", Number(subgrupoId))
  } else if (subIds) {
    const ids = subIds.split(",").map(Number)
    if (ids.length > 0) {
      query = query.in("subgrupo_id", ids)
    } else {
      return NextResponse.json([])
    }
  } else if (grupoId && empresaId) {
    // Buscar seções da empresa primeiro (subgrupos.secao_id -> secoes.empresa_id)
    const { data: secoes } = await supabase
      .from("secoes")
      .select("id")
      .eq("empresa_id", empresaId)
    
    const secaoIds = secoes?.map((s: any) => s.id) || []
    
    if (secaoIds.length === 0) {
      return NextResponse.json([])
    }
    
    // Buscar subgrupos vinculados ao grupo e às seções da empresa
    const { data: subgruposDoGrupo } = await supabase
      .from("subgrupos")
      .select("id")
      .eq("grupo_id", parseInt(grupoId))
      .in("secao_id", secaoIds)
      .eq("ativo", true)
    
    if (subgruposDoGrupo && subgruposDoGrupo.length > 0) {
      const subgrupoIds = subgruposDoGrupo.map((s: any) => s.id)
      query = query.in("subgrupo_id", subgrupoIds)
    } else {
      // Se não houver subgrupos vinculados ao grupo, retornar vazio
      return NextResponse.json([])
    }
  } else {
    return NextResponse.json([])
  }

  // Sempre ordenar - por padrão alfabético pela descrição
  if (ordem === "codigo") {
    query = query.order("codigo_barras", { ascending: true }).order("descricao", { ascending: true })
  } else if (ordem === "referencia") {
    query = query.order("codigo", { ascending: true }).order("descricao", { ascending: true })
  } else {
    query = query.order("descricao", { ascending: true })
  }

  const { data, error } = await query

  if (error) {
    console.error("Erro buscar produtos:", error.message)
    return NextResponse.json([])
  }

  return NextResponse.json(data || [])
}
