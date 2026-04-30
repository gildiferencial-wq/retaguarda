import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import ControleTerminalClient from "@/components/controle-terminal-client"

async function fetchTerminal(id: string) {
  const supabase = await createClient()

  console.log("[v0] Buscando terminal com ID:", id)

  const { data: terminal, error } = await supabase.from("terminais_conectados").select("*").eq("id", id).single()

  console.log("[v0] Terminal encontrado:", terminal)
  console.log("[v0] Erro:", error)

  if (error || !terminal) {
    return null
  }

  return terminal
}

export default async function ControlarTerminalPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }> // params agora é uma Promise no Next.js 15+
  searchParams: Promise<{ usuario?: string }> // searchParams também é Promise
}) {
  const { id } = await params
  const { usuario } = await searchParams

  const terminal = await fetchTerminal(id)

  if (!terminal) {
    notFound()
  }

  return <ControleTerminalClient terminal={terminal} usuarioOrigem={usuario || "Usuário"} />
}
