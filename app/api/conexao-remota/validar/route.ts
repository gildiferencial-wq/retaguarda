import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const { codigo, senha, usuario_origem } = await request.json()

    console.log("[v0] Validando conexão:", { codigo, senha, usuario_origem })

    if (!codigo || !senha || !usuario_origem) {
      return NextResponse.json({ success: false, error: "Código, senha e usuário são obrigatórios" }, { status: 400 })
    }

    const supabase = await createClient()

    // Buscar terminal destino pelo código gerado
    const { data: terminal, error } = await supabase
      .from("terminais_conectados")
      .select("*")
      .eq("sessao_id", codigo)
      .eq("status", "ONLINE")
      .single()

    console.log("[v0] Terminal encontrado:", terminal, "Erro:", error)

    if (error || !terminal) {
      return NextResponse.json({ success: false, error: "Código inválido ou terminal offline" }, { status: 404 })
    }

    // Verificar senha
    if (terminal.senha_acesso !== senha) {
      console.log("[v0] Senha incorreta:", { esperada: terminal.senha_acesso, fornecida: senha })
      return NextResponse.json({ success: false, error: "Senha incorreta" }, { status: 401 })
    }

    console.log("[v0] Conexão validada com sucesso!")

    // Atualizar última atividade e registrar usuário origem
    await supabase
      .from("terminais_conectados")
      .update({
        ultima_atividade: new Date().toISOString(),
        usuario_origem: usuario_origem,
      })
      .eq("id", terminal.id)

    return NextResponse.json({
      success: true,
      terminalId: terminal.id,
      nomeTerminal: terminal.nome_terminal,
    })
  } catch (error) {
    console.error("[v0] Erro ao validar conexão:", error)
    return NextResponse.json({ success: false, error: "Erro ao validar conexão" }, { status: 500 })
  }
}
