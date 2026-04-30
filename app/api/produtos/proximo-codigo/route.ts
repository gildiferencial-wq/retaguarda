import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"
import { gerarEAN8 } from "@/lib/ean8"

export async function GET(req: NextRequest) {
  const empresaId = req.nextUrl.searchParams.get("empresa_id")
  if (!empresaId) {
    return NextResponse.json({ error: "empresa_id obrigatorio" }, { status: 400 })
  }

  const supabase = await createClient()

  // Usar funcao SQL que faz MAX() real sem limite de linhas
  const { data, error } = await supabase.rpc("get_proximo_codigo_produto", {
    p_empresa_id: empresaId,
  })

  if (error) {
    console.error("[v0] Erro ao buscar proximo codigo via RPC:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const maiorCodigo = data?.maior_codigo || 0
  const maiorEan8Seq = data?.maior_ean8_seq || 0

  const proximoCodigo = (maiorCodigo + 1).toString()
  const proximoEAN8 = gerarEAN8(maiorEan8Seq + 1)

  return NextResponse.json({
    codigo: proximoCodigo,
    codigo_barras: proximoEAN8,
  })
}
