import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

// GET - Listar conversas do operador
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const operador_id = searchParams.get("operador_id")
    const empresa_id = searchParams.get("empresa_id")

    if (!operador_id || !empresa_id) {
      return NextResponse.json({ error: "operador_id e empresa_id são obrigatórios" }, { status: 400 })
    }

    // Buscar conversas onde o operador é participante
    const { data: participacoes, error: errPart } = await supabase
      .from("correio_participantes")
      .select("conversa_id")
      .eq("operador_id", operador_id)

    if (errPart) {
      return NextResponse.json({ error: errPart.message }, { status: 500 })
    }

    const conversaIds = participacoes?.map(p => p.conversa_id) || []

    if (conversaIds.length === 0) {
      return NextResponse.json([])
    }

    // Buscar detalhes das conversas com última mensagem
    const { data: conversas, error: errConv } = await supabase
      .from("correio_conversas")
      .select(`
        *,
        correio_mensagens (
          id,
          conteudo,
          created_at,
          remetente_id
        )
      `)
      .in("id", conversaIds)
      .eq("empresa_id", empresa_id)
      .order("updated_at", { ascending: false })

    if (errConv) {
      return NextResponse.json({ error: errConv.message }, { status: 500 })
    }

    // Processar conversas para incluir última mensagem e contagem de não lidas
    const conversasProcessadas = await Promise.all((conversas || []).map(async (conv) => {
      // Ordenar mensagens e pegar a última
      const mensagens = conv.correio_mensagens || []
      const ultimaMensagem = mensagens.sort((a: any, b: any) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )[0]

      // Contar mensagens não lidas (simplificado)
      const { count: totalMensagens } = await supabase
        .from("correio_mensagens")
        .select("*", { count: "exact", head: true })
        .eq("conversa_id", conv.id)

      const { count: mensagensLidas } = await supabase
        .from("correio_leituras")
        .select("*", { count: "exact", head: true })
        .eq("operador_id", operador_id)

      const naoLidas = Math.max(0, (totalMensagens || 0) - (mensagensLidas || 0))

      // Buscar participantes - primeiro tenta usuarios_sistema, depois company_users
      const { data: participantes } = await supabase
        .from("correio_participantes")
        .select("operador_id")
        .eq("conversa_id", conv.id)

      const participanteIds = participantes?.map(p => p.operador_id).filter(Boolean) || []
      
      // Buscar dados dos participantes de usuarios_sistema
      const { data: usuariosSistema } = await supabase
        .from("usuarios_sistema")
        .select("id, nome, email")
        .in("id", participanteIds)

      // Buscar dados dos participantes de company_users
      const { data: companyUsers } = await supabase
        .from("company_users")
        .select("id, nome, email")
        .in("id", participanteIds)

      // Combinar resultados
      const participantesProcessados = [
        ...(usuariosSistema || []),
        ...(companyUsers || [])
      ]

      return {
        ...conv,
        ultima_mensagem: ultimaMensagem,
        nao_lidas: naoLidas || 0,
        participantes: participantesProcessados,
        correio_mensagens: undefined
      }
    }))

    return NextResponse.json(conversasProcessadas)
  } catch (error: any) {
    console.error("[correio/conversas] Erro:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Criar nova conversa
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { 
      empresa_id, 
      criador_id, 
      tipo, 
      titulo, 
      participantes_ids,
      mensagem_inicial 
    } = body

    if (!empresa_id || !criador_id || !tipo || !participantes_ids?.length) {
      return NextResponse.json({ 
        error: "empresa_id, criador_id, tipo e participantes_ids são obrigatórios" 
      }, { status: 400 })
    }

    // Verificar se já existe conversa privada entre dois usuários
    if (tipo === "privada" && participantes_ids.length === 1) {
      const outroParticipante = participantes_ids[0]
      
      // Buscar conversas privadas do criador
      const { data: convExistentes } = await supabase
        .from("correio_conversas")
        .select(`
          id,
          correio_participantes (operador_id)
        `)
        .eq("empresa_id", empresa_id)
        .eq("tipo", "privada")

      // Verificar se alguma conversa tem exatamente esses dois participantes
      for (const conv of convExistentes || []) {
        const participantesConv = conv.correio_participantes?.map((p: any) => p.operador_id) || []
        if (
          participantesConv.length === 2 &&
          participantesConv.includes(criador_id) &&
          participantesConv.includes(outroParticipante)
        ) {
          return NextResponse.json({ id: conv.id, existente: true })
        }
      }
    }

    // Criar conversa (usando criado_por que é o nome da coluna no banco)
    const { data: conversa, error: errConv } = await supabase
      .from("correio_conversas")
      .insert({
        empresa_id,
        criado_por: criador_id,
        tipo,
        nome: titulo || null
      })
      .select()
      .single()

    if (errConv) {
      return NextResponse.json({ error: errConv.message }, { status: 500 })
    }

    // Adicionar criador como participante admin
    const participantesParaInserir = [
      { conversa_id: conversa.id, operador_id: criador_id, admin: true },
      ...participantes_ids.map((id: string) => ({
        conversa_id: conversa.id,
        operador_id: id,
        admin: false
      }))
    ]

    const { error: errPart } = await supabase
      .from("correio_participantes")
      .insert(participantesParaInserir)

    if (errPart) {
      // Rollback: deletar conversa
      await supabase.from("correio_conversas").delete().eq("id", conversa.id)
      return NextResponse.json({ error: errPart.message }, { status: 500 })
    }

    // Se há mensagem inicial, criar
    if (mensagem_inicial) {
      await supabase
        .from("correio_mensagens")
        .insert({
          conversa_id: conversa.id,
          remetente_id: criador_id,
          conteudo: mensagem_inicial,
          tipo: "texto",
          liberada: true,
          deletada: false,
          editada: false
        })
    }

    return NextResponse.json(conversa)
  } catch (error: any) {
    console.error("[correio/conversas] Erro POST:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
