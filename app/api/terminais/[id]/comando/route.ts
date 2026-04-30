import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const { comando } = await request.json()
    const terminalId = id

    const supabase = await createClient()

    // Buscar terminal destino
    const { data: terminal, error } = await supabase
      .from("terminais_conectados")
      .select("*")
      .eq("id", terminalId)
      .single()

    if (error || !terminal) {
      return NextResponse.json({ error: "Terminal não encontrado" }, { status: 404 })
    }

    // Salvar comando no banco para o terminal destino processar
    const { error: insertError } = await supabase.from("comandos_remotos").insert({
      terminal_id: Number.parseInt(terminalId),
      comando,
      status: "PENDENTE",
    })

    if (insertError) {
      console.error("[v0] Erro ao salvar comando:", insertError)
      return NextResponse.json({ error: "Erro ao enviar comando" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      output: `Comando "${comando}" enviado ao terminal ${terminal.nome_terminal}`,
    })
  } catch (error) {
    console.error("[v0] Erro no endpoint de comando:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
