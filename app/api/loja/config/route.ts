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

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const slug = searchParams.get("slug")

    if (!slug) {
      return NextResponse.json(
        { error: "Parametro slug e obrigatorio. Ex: ?slug=lojas-caraibeiras" },
        { status: 400, headers: corsHeaders }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey)

    const { data: empresa, error } = await supabase
      .from("empresas")
      .select("id, nome_fantasia, razao_social, cnpj, logo_url, telefone, email, endereco, cidade, estado, cep")
      .eq("slug", slug)
      .single()

    if (error || !empresa) {
      return NextResponse.json(
        { error: "Loja nao encontrada" },
        { status: 404, headers: corsHeaders }
      )
    }

    const { data: filiais } = await supabase
      .from("filiais")
      .select("id, codigo, nome, endereco, cidade, estado, telefone")
      .eq("empresa_id", empresa.id)
      .eq("ativo", true)
      .order("codigo")

    return NextResponse.json({
      id: empresa.id,
      nome: empresa.razao_social,
      fantasia: empresa.nome_fantasia || empresa.razao_social,
      cnpj: empresa.cnpj,
      logo: empresa.logo_url,
      telefone: empresa.telefone,
      email: empresa.email,
      endereco: [empresa.endereco, empresa.cidade, empresa.estado].filter(Boolean).join(", "),
      filiais: (filiais || []).map((f: any) => ({
        id: f.id,
        codigo: f.codigo,
        nome: f.nome,
        endereco: [f.endereco, f.cidade, f.estado].filter(Boolean).join(", "),
        telefone: f.telefone,
      })),
    }, { headers: corsHeaders })
  } catch (error) {
    console.error("Erro ao buscar config da loja:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500, headers: corsHeaders }
    )
  }
}
