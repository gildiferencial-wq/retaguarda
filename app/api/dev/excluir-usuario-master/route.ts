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

export async function DELETE(request: Request) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const { user_id, operador_id } = await request.json()

    if (!user_id || !operador_id) {
      return NextResponse.json(
        { error: "user_id e operador_id sao obrigatorios" },
        { status: 400 }
      )
    }

    // Primeiro, excluir o registro do operador na tabela company_users
    const { error: errorOperador } = await supabaseAdmin
      .from("company_users")
      .delete()
      .eq("id", operador_id)

    if (errorOperador) {
      console.error("Erro ao excluir operador:", errorOperador)
      return NextResponse.json(
        { error: "Erro ao excluir registro do operador: " + errorOperador.message },
        { status: 400 }
      )
    }

    // Depois, excluir o usuario do Supabase Auth
    const { error: errorAuth } = await supabaseAdmin.auth.admin.deleteUser(user_id)

    if (errorAuth) {
      console.error("Erro ao excluir usuario do auth:", errorAuth)
      // Nao retornamos erro aqui pois o operador ja foi excluido
      // O usuario pode ter sido excluido anteriormente
    }

    return NextResponse.json({
      success: true,
      message: "Usuario excluido com sucesso"
    })

  } catch (error) {
    console.error("Erro na API excluir-usuario-master:", error)
    return NextResponse.json(
      { error: "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
