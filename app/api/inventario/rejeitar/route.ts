import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { inventarioId } = await request.json()
    const supabase = await createClient()

    // Marcar inventário como rejeitado
    const { error } = await supabase.from("inventarios").update({ status: "REJEITADO" }).eq("id", inventarioId)

    if (error) {
      return NextResponse.json({ error: "Erro ao rejeitar inventário" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Erro ao rejeitar inventário:", error)
    return NextResponse.json({ error: "Erro ao rejeitar inventário" }, { status: 500 })
  }
}
