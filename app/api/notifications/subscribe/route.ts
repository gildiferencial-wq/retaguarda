import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { subscription, empresa_id, slug } = await request.json()

    if (!subscription || !subscription.endpoint) {
      return NextResponse.json({ error: "Subscription invalida" }, { status: 400 })
    }

    const supabase = await createClient()

    // Upsert subscription (update if endpoint already exists)
    const { error } = await supabase
      .from("push_subscriptions")
      .upsert(
        {
          endpoint: subscription.endpoint,
          keys: subscription.keys || {},
          empresa_id: empresa_id || null,
          slug: slug || null,
          ativo: true,
        },
        { onConflict: "endpoint" }
      )

    if (error) {
      console.error("Erro ao salvar subscription:", error)
      return NextResponse.json({ error: "Erro ao salvar" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error("Erro na subscription:", err)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
