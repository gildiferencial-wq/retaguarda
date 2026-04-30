"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"

export async function aprovarPedido(pedidoId: string) {
  const supabase = await createClient()

  console.log("[v0] Iniciando aprovação do pedido:", pedidoId)

  // Atualizar o status do pedido para APROVADO
  const { data, error } = await supabase
    .from("pedidos_representantes")
    .update({
      status: "APROVADO",
      data_aprovacao: new Date().toISOString(),
    })
    .eq("id", pedidoId)
    .select()

  if (error) {
    console.log("[v0] Erro ao aprovar pedido:", error.message)
    return { success: false, error: error.message }
  }

  console.log("[v0] Pedido aprovado com sucesso:", data)

  revalidatePath("/vendas-externas/pedidos")
  revalidatePath("/pedidos/manutencao")

  return { success: true, data }
}

export async function rejeitarPedido(pedidoId: string, motivo?: string) {
  const supabase = await createClient()

  try {
    const { error } = await supabase
      .from("pedidos_representantes")
      .update({
        status: "REJEITADO",
        data_rejeicao: new Date().toISOString(),
        motivo_rejeicao: motivo || "Pedido rejeitado",
      })
      .eq("id", pedidoId)

    if (error) {
      return { success: false, error: error.message }
    }

    revalidatePath("/vendas-externas/pedidos")

    return { success: true }
  } catch (error: any) {
    console.error("Erro ao rejeitar pedido:", error)
    return { success: false, error: error.message || "Erro desconhecido" }
  }
}
