import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  )
}

export async function GET() {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    // Buscar TODAS as empresas (usando service role para bypass de RLS)
    const { data: empresas, error } = await supabaseAdmin
      .from("empresas")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) {
      console.error("[v0] Erro ao buscar empresas:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(empresas || [])
  } catch (error: any) {
    console.error("[v0] Erro na API de empresas:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const body = await request.json()
    const { nome_fantasia, razao_social, cnpj } = body

    if (!nome_fantasia || !cnpj) {
      return NextResponse.json(
        { error: "Nome fantasia e CNPJ são obrigatórios" },
        { status: 400 }
      )
    }

    // Verificar se CNPJ já existe
    const { data: existente } = await supabaseAdmin
      .from("empresas")
      .select("id")
      .eq("cnpj", cnpj)
      .single()

    if (existente) {
      return NextResponse.json(
        { error: "Já existe uma empresa com este CNPJ" },
        { status: 400 }
      )
    }

    // Criar empresa usando service role (bypass RLS)
    const { data: empresa, error } = await supabaseAdmin
      .from("empresas")
      .insert({
        nome_fantasia,
        razao_social: razao_social || nome_fantasia,
        cnpj,
        ativo: true,
        empresa_desenvolvedora: false
      })
      .select()
      .single()

    if (error) {
      console.error("[v0] Erro ao criar empresa:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Também criar em empresas_inventario para manter sincronizado
    await supabaseAdmin
      .from("empresas_inventario")
      .insert({
        id: empresa.id,
        nome_fantasia,
        razao_social: razao_social || nome_fantasia,
        cnpj,
        ativo: true
      })

    return NextResponse.json(empresa)
  } catch (error: any) {
    console.error("[v0] Erro na API de criar empresa:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
