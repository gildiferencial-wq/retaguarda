import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import bcrypt from "bcryptjs"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  const supabaseAdmin = getSupabaseAdmin()
  
  try {
    const { representanteId, novaSenha } = await request.json()

    if (!representanteId || !novaSenha) {
      return NextResponse.json(
        { error: "Dados incompletos" },
        { status: 400 }
      )
    }

    if (novaSenha.length < 4) {
      return NextResponse.json(
        { error: "A senha deve ter no minimo 4 caracteres" },
        { status: 400 }
      )
    }

    // Hash da senha com bcrypt
    const senhaHash = await bcrypt.hash(novaSenha, 10)

    // Atualizar no banco
    const { error } = await supabaseAdmin
      .from("representantes")
      .update({ senha_app: senhaHash })
      .eq("id", representanteId)

    if (error) {
      console.error("Erro ao atualizar senha:", error)
      return NextResponse.json(
        { error: "Erro ao atualizar senha: " + error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Erro ao atualizar senha:", error)
    return NextResponse.json(
      { error: "Erro interno: " + error.message },
      { status: 500 }
    )
  }
}
