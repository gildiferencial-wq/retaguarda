import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

// GET - Listar notificações não lidas do operador
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const operador_id = searchParams.get("operador_id")

    if (!operador_id) {
      return NextResponse.json([], { status: 200 }) // Retorna array vazio se não tem operador
    }

    const { data: notificacoes, error } = await supabase
      .from("correio_notificacoes")
      .select(`
        *,
        conversa:correio_conversas (
          id,
          tipo,
          titulo
        )
      `)
      .eq("operador_id", operador_id)
      .eq("lida", false)
      .order("created_at", { ascending: false })
      .limit(20)

    if (error) {
      // Se tabela não existe, retorna array vazio silenciosamente
      if (error.code === "42P01" || error.message.includes("does not exist")) {
        return NextResponse.json([])
      }
      console.error("[correio/notificacoes] Erro:", error.message)
      return NextResponse.json([]) // Retorna array vazio para não travar a UI
    }

    return NextResponse.json(notificacoes || [])
  } catch (error: any) {
    console.error("[correio/notificacoes] Erro:", error)
    return NextResponse.json([]) // Retorna array vazio para não travar a UI
  }
}

// PATCH - Marcar notificações como lidas
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { notificacao_ids, operador_id, marcar_todas } = body

    if (!operador_id) {
      return NextResponse.json({ success: true }) // Ignora se não tem operador
    }

    let query = supabase
      .from("correio_notificacoes")
      .update({ lida: true, lida_em: new Date().toISOString() })
      .eq("operador_id", operador_id)

    if (!marcar_todas && notificacao_ids?.length > 0) {
      query = query.in("id", notificacao_ids)
    }

    const { error } = await query

    if (error) {
      // Se tabela não existe, ignora silenciosamente
      if (error.code === "42P01" || error.message.includes("does not exist")) {
        return NextResponse.json({ success: true })
      }
      console.error("[correio/notificacoes] Erro PATCH:", error.message)
      return NextResponse.json({ success: true }) // Não trava a UI
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[correio/notificacoes] Erro PATCH:", error)
    return NextResponse.json({ success: true }) // Não trava a UI
  }
}
