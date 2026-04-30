import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createClient()

  // Verificar se usuario esta logado
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return redirect("/auth/login")
  }

  // Verificar se operador existe
  const { data: operador } = await supabase
    .from("operadores")
    .select("id, nome, empresa_id")
    .eq("id", id)
    .single()

  if (!operador) {
    return redirect("/cadastros/operadores?error=nao_encontrado")
  }

  // Verificar se nao tem caixas abertos com este operador
  const { data: caixasAbertos } = await supabase
    .from("caixas")
    .select("id")
    .eq("operador_atual_id", id)
    .eq("status", "ABERTO")
    .limit(1)

  if (caixasAbertos && caixasAbertos.length > 0) {
    return redirect("/cadastros/operadores?error=caixa_aberto")
  }

  // Excluir operador (soft delete - apenas desativar)
  // Ou exclusao real se preferir
  const { error } = await supabase
    .from("operadores")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("[v0] Erro ao excluir operador:", error)
    return redirect("/cadastros/operadores?error=erro_exclusao")
  }

  return redirect("/cadastros/operadores?success=excluido")
}
