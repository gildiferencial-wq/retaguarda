import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const busca = searchParams.get("q") || ""
  const empresaIdParam = searchParams.get("empresa_id")
  
  const supabase = await createClient()
  
  // Buscar empresa_id do usuario logado se nao foi passado
  let empresaId = empresaIdParam
  if (!empresaId) {
    const { data: { user } } = await supabase.auth.getUser()
    
    if (user) {
      // Tentar buscar na tabela usuarios
      const { data: usuario } = await supabase
        .from("usuarios")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      
      if (usuario?.empresa_id) {
        empresaId = usuario.empresa_id
      } else {
        // Fallback: buscar no user_metadata ou company_users
        empresaId = user.user_metadata?.empresa_id
        if (!empresaId) {
          const { data: companyUser } = await supabase
            .from("company_users")
            .select("empresa_id")
            .eq("user_id", user.id)
            .maybeSingle()
          empresaId = companyUser?.empresa_id
        }
      }
    }
  }
  
  // IMPORTANTE: Se nao tem empresa_id, retornar lista vazia (seguranca multicliente)
  if (!empresaId) {
    return NextResponse.json([])
  }
  
  // Buscar produtos ativos filtrados por empresa
  let query = supabase
    .from("produtos")
    .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, estoque_atual")
    .eq("ativo", true)
    .eq("empresa_id", empresaId)
    .order("descricao")
    .limit(50)
  
  // Se tiver termo de busca, filtrar
  if (busca.trim()) {
    query = query.or(`descricao.ilike.%${busca}%,codigo.ilike.%${busca}%,codigo_barras.ilike.%${busca}%`)
  }
  
  const { data, error } = await query
  
  if (error) {
    console.error("Erro ao buscar produtos:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  
  return NextResponse.json(data || [])
}
