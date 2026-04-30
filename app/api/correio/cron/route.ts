import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

// Esta rota pode ser chamada por um cron job para processar mensagens agendadas
// Configure no Vercel: cron: "*/5 * * * *" (a cada 5 minutos)

export async function GET(request: NextRequest) {
  try {
    // Verificar authorization header para segurança (opcional)
    const authHeader = request.headers.get("authorization")
    const cronSecret = process.env.CRON_SECRET

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const supabase = await createClient()
    const agora = new Date().toISOString()

    // Buscar mensagens agendadas que já devem ser liberadas
    const { data: mensagens, error } = await supabase
      .from("correio_mensagens")
      .select(`
        id,
        conversa_id,
        remetente_id,
        conteudo,
        remetente:operadores!correio_mensagens_remetente_id_fkey (
          nome
        )
      `)
      .not("agendado_para", "is", null)
      .lte("agendado_para", agora)

    if (error) {
      console.error("[correio/cron] Erro ao buscar mensagens:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!mensagens || mensagens.length === 0) {
      return NextResponse.json({ processed: 0 })
    }

    let notificacoesEnviadas = 0

    // Para cada mensagem agendada, criar notificações
    for (const msg of mensagens) {
      // Buscar participantes da conversa (exceto remetente)
      const { data: participantes } = await supabase
        .from("correio_participantes")
        .select("operador_id")
        .eq("conversa_id", msg.conversa_id)
        .eq("ativo", true)
        .neq("operador_id", msg.remetente_id)

      if (participantes && participantes.length > 0) {
        const notificacoes = participantes.map(p => ({
          operador_id: p.operador_id,
          conversa_id: msg.conversa_id,
          mensagem_id: msg.id,
          titulo: (msg.remetente as any)?.nome || "Nova mensagem",
          conteudo: msg.conteudo.substring(0, 100)
        }))

        await supabase
          .from("correio_notificacoes")
          .insert(notificacoes)

        notificacoesEnviadas += notificacoes.length
      }

      // Limpar o campo agendado_para para marcar como processada
      await supabase
        .from("correio_mensagens")
        .update({ agendado_para: null })
        .eq("id", msg.id)
    }

    return NextResponse.json({
      processed: mensagens.length,
      notifications_sent: notificacoesEnviadas
    })
  } catch (error: any) {
    console.error("[correio/cron] Erro:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
