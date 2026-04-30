import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

// GET - Listar mensagens de uma conversa
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const conversa_id = searchParams.get("conversa_id")
    const operador_id = searchParams.get("operador_id")
    const limit = parseInt(searchParams.get("limit") || "50")
    const offset = parseInt(searchParams.get("offset") || "0")

    if (!conversa_id || !operador_id) {
      return NextResponse.json({ error: "conversa_id e operador_id são obrigatórios" }, { status: 400 })
    }

    // Verificar se operador é participante da conversa
    const { data: participante } = await supabase
      .from("correio_participantes")
      .select("id, operador_id")
      .eq("conversa_id", conversa_id)

    // Verificar se o operador_id está entre os participantes
    const isParticipante = participante?.some(p => p.operador_id === operador_id)
    
    if (!isParticipante) {
      // Tentar buscar pela empresa - permitir se a conversa for da mesma empresa
      const { data: conversa } = await supabase
        .from("correio_conversas")
        .select("empresa_id")
        .eq("id", conversa_id)
        .single()

      // Se não encontrar conversa ou não for participante, verificar se tem acesso pela empresa
      if (!conversa) {
        return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 })
      }
      
      // Por enquanto, permitir acesso se tiver o ID válido (simplificado)
      // TODO: Implementar verificação mais robusta de acesso
    }

    // Buscar mensagens (apenas liberadas ou do próprio remetente)
    const agora = new Date().toISOString()
    const { data: mensagens, error } = await supabase
      .from("correio_mensagens")
      .select("*")
      .eq("conversa_id", conversa_id)
      .eq("deletada", false)
      .or(`agendada_para.is.null,agendada_para.lte.${agora},remetente_id.eq.${operador_id}`)
      .order("created_at", { ascending: true })
      .range(offset, offset + limit - 1)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Buscar dados dos remetentes de todas as mensagens
    const remetenteIds = [...new Set(mensagens?.map(m => m.remetente_id).filter(Boolean) || [])]
    
    // Buscar de usuarios_sistema
    const { data: usuariosSistema } = await supabase
      .from("usuarios_sistema")
      .select("id, nome, email")
      .in("id", remetenteIds)

    // Buscar de company_users
    const { data: companyUsers } = await supabase
      .from("company_users")
      .select("id, nome, email")
      .in("id", remetenteIds)

    // Criar mapa de remetentes
    const remetentesMap = new Map()
    usuariosSistema?.forEach(u => remetentesMap.set(u.id, u))
    companyUsers?.forEach(u => remetentesMap.set(u.id, u))

    // Adicionar dados do remetente às mensagens
    const mensagensComRemetente = mensagens?.map(m => ({
      ...m,
      remetente: remetentesMap.get(m.remetente_id) || { id: m.remetente_id, nome: "Usuário" }
    })) || []

    // Marcar mensagens como lidas
    const mensagemIds = mensagens?.map(m => m.id) || []
    if (mensagemIds.length > 0) {
      // Verificar quais já foram lidas
      const { data: jaLidas } = await supabase
        .from("correio_leituras")
        .select("mensagem_id")
        .eq("operador_id", operador_id)
        .in("mensagem_id", mensagemIds)

      const jaLidasIds = jaLidas?.map(l => l.mensagem_id) || []
      const paraMarcar = mensagemIds.filter(id => !jaLidasIds.includes(id))

      if (paraMarcar.length > 0) {
        await supabase
          .from("correio_leituras")
          .insert(paraMarcar.map(mensagem_id => ({
            mensagem_id,
            operador_id
          })))
      }
    }

    return NextResponse.json(mensagensComRemetente)
  } catch (error: any) {
    console.error("[correio/mensagens] Erro:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Enviar nova mensagem
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { 
      conversa_id, 
      remetente_id, 
      conteudo, 
      tipo = "texto",
      arquivo_url,
      arquivo_nome,
      arquivo_tamanho,
      agendada_para 
    } = body

    if (!conversa_id || !remetente_id || !conteudo) {
      return NextResponse.json({ 
        error: "conversa_id, remetente_id e conteudo são obrigatórios" 
      }, { status: 400 })
    }

    // Verificar se conversa existe
    const { data: conversaExiste } = await supabase
      .from("correio_conversas")
      .select("id")
      .eq("id", conversa_id)
      .single()

    if (!conversaExiste) {
      return NextResponse.json({ error: "Conversa não encontrada" }, { status: 404 })
    }

    // Criar mensagem
    const { data: mensagem, error } = await supabase
      .from("correio_mensagens")
      .insert({
        conversa_id,
        remetente_id,
        conteudo,
        tipo,
        arquivo_url,
        arquivo_nome,
        arquivo_tamanho,
        agendada_para: agendada_para || null,
        liberada: !agendada_para,
        deletada: false,
        editada: false
      })
      .select("*")
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Buscar dados do remetente
    let remetenteData: { id: string; nome: string; email?: string } | null = null
    const { data: usuarioSistema } = await supabase
      .from("usuarios_sistema")
      .select("id, nome, email")
      .eq("id", remetente_id)
      .single()

    if (usuarioSistema) {
      remetenteData = usuarioSistema
    } else {
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("id, nome, email")
        .eq("id", remetente_id)
        .single()
      remetenteData = companyUser
    }

    const mensagemComRemetente = {
      ...mensagem,
      remetente: remetenteData || { id: remetente_id, nome: "Usuário" }
    }

    // Atualizar updated_at da conversa
    await supabase
      .from("correio_conversas")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversa_id)

    // Se não é agendada, criar notificações para outros participantes
    if (!agendada_para) {
      const { data: participantes } = await supabase
        .from("correio_participantes")
        .select("operador_id")
        .eq("conversa_id", conversa_id)
        .neq("operador_id", remetente_id)

      if (participantes && participantes.length > 0) {
        const notificacoes = participantes.map(p => ({
          operador_id: p.operador_id,
          conversa_id,
          mensagem_id: mensagem.id,
          visualizado: false
        }))

        await supabase
          .from("correio_notificacoes")
          .insert(notificacoes)
      }
    }

    return NextResponse.json(mensagemComRemetente)
  } catch (error: any) {
    console.error("[correio/mensagens] Erro POST:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
