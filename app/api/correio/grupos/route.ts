import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

// GET - Listar grupos da empresa
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const empresa_id = searchParams.get("empresa_id")

    if (!empresa_id) {
      return NextResponse.json({ error: "empresa_id é obrigatório" }, { status: 400 })
    }

    const { data: grupos, error } = await supabase
      .from("correio_conversas")
      .select(`
        *,
        correio_participantes (
          operador_id,
          papel,
          operadores (id, nome, avatar_url)
        )
      `)
      .eq("empresa_id", empresa_id)
      .eq("tipo", "grupo")
      .order("titulo", { ascending: true })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(grupos || [])
  } catch (error: any) {
    console.error("[correio/grupos] Erro:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// POST - Criar novo grupo
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { empresa_id, criador_id, titulo, participantes_ids } = body

    if (!empresa_id || !criador_id || !titulo) {
      return NextResponse.json({ 
        error: "empresa_id, criador_id e titulo são obrigatórios" 
      }, { status: 400 })
    }

    // Criar conversa do tipo grupo
    const { data: grupo, error: errGrupo } = await supabase
      .from("correio_conversas")
      .insert({
        empresa_id,
        criador_id,
        tipo: "grupo",
        titulo
      })
      .select()
      .single()

    if (errGrupo) {
      return NextResponse.json({ error: errGrupo.message }, { status: 500 })
    }

    // Adicionar criador como admin
    const participantesParaInserir = [
      { conversa_id: grupo.id, operador_id: criador_id, papel: "admin" }
    ]

    // Adicionar outros participantes
    if (participantes_ids?.length > 0) {
      participantes_ids.forEach((id: string) => {
        if (id !== criador_id) {
          participantesParaInserir.push({
            conversa_id: grupo.id,
            operador_id: id,
            papel: "membro"
          })
        }
      })
    }

    const { error: errPart } = await supabase
      .from("correio_participantes")
      .insert(participantesParaInserir)

    if (errPart) {
      // Rollback
      await supabase.from("correio_conversas").delete().eq("id", grupo.id)
      return NextResponse.json({ error: errPart.message }, { status: 500 })
    }

    return NextResponse.json(grupo)
  } catch (error: any) {
    console.error("[correio/grupos] Erro POST:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// PATCH - Atualizar grupo (adicionar/remover participantes)
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient()
    const body = await request.json()
    const { grupo_id, titulo, adicionar_participantes, remover_participantes } = body

    if (!grupo_id) {
      return NextResponse.json({ error: "grupo_id é obrigatório" }, { status: 400 })
    }

    // Atualizar título se fornecido
    if (titulo) {
      await supabase
        .from("correio_conversas")
        .update({ titulo })
        .eq("id", grupo_id)
    }

    // Adicionar novos participantes
    if (adicionar_participantes?.length > 0) {
      const novos = adicionar_participantes.map((id: string) => ({
        conversa_id: grupo_id,
        operador_id: id,
        papel: "membro"
      }))

      await supabase
        .from("correio_participantes")
        .upsert(novos, { onConflict: "conversa_id,operador_id" })
    }

    // Remover participantes (marcar como inativo)
    if (remover_participantes?.length > 0) {
      await supabase
        .from("correio_participantes")
        .update({ ativo: false })
        .eq("conversa_id", grupo_id)
        .in("operador_id", remover_participantes)
    }

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[correio/grupos] Erro PATCH:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
