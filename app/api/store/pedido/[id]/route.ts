import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { getDataBrasil } from "@/lib/utils"

// GET - Buscar detalhes de um pedido
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()

  const { data: pedido, error } = await supabase
    .from("pedidos_online")
    .select(`
      *,
      filiais(codigo, nome),
      pedidos_online_itens(
        *,
        produtos(codigo, descricao)
      )
    `)
    .eq("id", id)
    .single()

  if (error || !pedido) {
    return NextResponse.json({ error: "Pedido não encontrado" }, { status: 404 })
  }

  return NextResponse.json(pedido)
}

// PATCH - Atualizar status do pedido (cancelar, etc)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()
  const body = await request.json()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const updateData: Record<string, unknown> = {
    updated_at: getDataBrasil(),
  }

  if (body.status) {
    updateData.status = body.status
    
    if (body.status === "CANCELADO") {
      updateData.importado_em = getDataBrasil()
      updateData.importado_por = user.id
    }
  }

  const { data: pedido, error } = await supabase
    .from("pedidos_online")
    .update(updateData)
    .eq("id", id)
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(pedido)
}
