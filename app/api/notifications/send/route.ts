import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import webpush from "web-push"

export async function POST(request: Request) {
  try {
    const { titulo, mensagem, imagem_url, empresa_id } = await request.json()

    if (!titulo || !empresa_id) {
      return NextResponse.json({ error: "Titulo e empresa_id sao obrigatorios" }, { status: 400 })
    }

    const supabase = await createClient()

    // Salvar notificacao no banco (para o sino in-app)
    const { data: notificacao, error: notifError } = await supabase
      .from("notificacoes")
      .insert({
        empresa_id,
        titulo,
        mensagem: mensagem || "",
        imagem_url: imagem_url || null,
        tipo: "oferta",
      })
      .select()
      .single()

    if (notifError) {
      console.error("Erro ao salvar notificacao:", notifError)
      return NextResponse.json({ error: "Erro ao salvar notificacao" }, { status: 500 })
    }

    // Buscar todas as subscriptions ativas desta empresa
    const { data: subscriptions } = await supabase
      .from("push_subscriptions")
      .select("*")
      .eq("empresa_id", empresa_id)
      .eq("ativo", true)

    let enviados = 0
    let falhas = 0

    if (subscriptions && subscriptions.length > 0) {
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
      const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY

      if (vapidPublicKey && vapidPrivateKey) {
        webpush.setVapidDetails(
          "mailto:contato@lojascaraibeiras.com.br",
          vapidPublicKey,
          vapidPrivateKey
        )

        const payload = JSON.stringify({
          title: titulo,
          body: mensagem || "",
          icon: "/icons/icon-192x192.png",
          image: imagem_url || undefined,
          data: {
            url: `/loja/${subscriptions[0]?.slug || ""}`,
            notificacao_id: notificacao?.id,
          },
        })

        for (const sub of subscriptions) {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: sub.keys,
              },
              payload
            )
            enviados++
          } catch (err: any) {
            falhas++
            // Se a subscription expirou, desativar
            if (err.statusCode === 410 || err.statusCode === 404) {
              await supabase
                .from("push_subscriptions")
                .update({ ativo: false })
                .eq("id", sub.id)
            }
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      notificacao_id: notificacao?.id,
      total_subscriptions: subscriptions?.length || 0,
      enviados,
      falhas,
    })
  } catch (err) {
    console.error("Erro ao enviar notificacao:", err)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
