import { type NextRequest, NextResponse } from "next/server"
import { adminClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const supabase = adminClient

    const { data, error } = await supabase.from("sessoes_conexao_remota").insert(body).select().single()

    if (error) {
      console.error("[API] Erro ao inserir sessão:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data, { status: 200 })
  } catch (error) {
    console.error("[API] Erro no endpoint:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
