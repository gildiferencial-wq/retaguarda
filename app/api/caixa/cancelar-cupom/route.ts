import { createAdminClient } from "@/lib/supabase/admin"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { vendaId } = await request.json()

    if (!vendaId) {
      return NextResponse.json({ error: "ID da venda não informado" }, { status: 400 })
    }

    const adminClient = createAdminClient()

    // Atualizar status da venda para "C" (Cancelado)
    const { data, error } = await adminClient
      .from("vendas")
      .update({ status: "C" })
      .eq("id", vendaId)
      .select()
      .single()

    if (error) {
      console.error("Erro ao cancelar cupom:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, data })
  } catch (err: any) {
    console.error("Erro na API cancelar-cupom:", err)
    return NextResponse.json({ error: err.message || "Erro interno" }, { status: 500 })
  }
}
