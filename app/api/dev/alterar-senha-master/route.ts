import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}

export async function POST(request: Request) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const { user_id, nova_senha } = await request.json()

    if (!user_id || !nova_senha) {
      return NextResponse.json(
        { error: "user_id e nova_senha sao obrigatorios" },
        { status: 400 }
      )
    }

    // Alterar senha usando a Admin API do Supabase
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
      user_id,
      { password: nova_senha }
    )

    if (error) {
      console.error("Erro ao alterar senha:", error)
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "Senha alterada com sucesso"
    })

  } catch (error) {
    console.error("Erro na API alterar-senha-master:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
