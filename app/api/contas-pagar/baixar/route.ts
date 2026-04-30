import { createClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: NextRequest) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const body = await request.json()
    const { id, filial_id, valor_pago, data_pagamento } = body

    console.log("[v0] API baixar titulo - ID:", id, "Filial:", filial_id, "Valor:", valor_pago)

    if (!id) {
      return NextResponse.json({ error: "ID do titulo nao informado" }, { status: 400 })
    }

    // Buscar o titulo primeiro para verificar se existe
    const { data: titulo, error: erroConsulta } = await supabaseAdmin
      .from("contas_pagar")
      .select("id, situacao, documento, fornecedor_nome")
      .eq("id", id)
      .single()

    if (erroConsulta || !titulo) {
      console.error("[v0] Titulo nao encontrado:", erroConsulta)
      return NextResponse.json({ 
        error: "Titulo nao encontrado", 
        details: erroConsulta?.message 
      }, { status: 404 })
    }

    console.log("[v0] Titulo encontrado:", titulo)

    // Atualizar como LIQUIDADO
    const { data, error } = await supabaseAdmin
      .from("contas_pagar")
      .update({
        valor_pago: valor_pago,
        data_pagamento: data_pagamento,
        situacao: "LIQUIDADO",
        selecionado_pagamento: false,
      })
      .eq("id", id)
      .select()

    if (error) {
      console.error("[v0] Erro ao atualizar titulo:", error)
      return NextResponse.json({ 
        error: "Erro ao atualizar titulo", 
        details: error.message 
      }, { status: 500 })
    }

    console.log("[v0] Titulo baixado com sucesso:", data)

    return NextResponse.json({ 
      success: true, 
      data: data?.[0],
      message: "Titulo baixado com sucesso"
    })

  } catch (err: any) {
    console.error("[v0] Erro inesperado:", err)
    return NextResponse.json({ 
      error: "Erro inesperado", 
      details: err?.message 
    }, { status: 500 })
  }
}
