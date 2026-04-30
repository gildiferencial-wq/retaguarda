import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { MAPEAMENTO_STATUS, type MarketplaceType } from "@/lib/marketplace"

// Webhook para receber notificações dos marketplaces
export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    
    // Ler headers para identificar marketplace
    const headers = Object.fromEntries(request.headers.entries())
    const body = await request.json()
    
    // Identificar marketplace pelo header ou corpo
    let marketplace: MarketplaceType | null = null
    let configId: string | null = null
    
    // Mercado Livre
    if (headers['x-signature'] || body.topic) {
      marketplace = 'mercado_livre'
    }
    // Shopee
    else if (headers['authorization']?.startsWith('Shopee') || body.shop_id) {
      marketplace = 'shopee'
    }
    // TikTok
    else if (headers['x-tts-signature'] || body.type?.startsWith('ORDER')) {
      marketplace = 'tiktok'
    }
    // Amazon
    else if (body.notificationType || headers['x-amz-sns-message-type']) {
      marketplace = 'amazon'
    }
    // iFood
    else if (body.code || headers['x-ifood-signature']) {
      marketplace = 'ifood'
    }

    if (!marketplace) {
      console.log("Webhook recebido de marketplace não identificado:", headers)
      return NextResponse.json({ error: "Marketplace não identificado" }, { status: 400 })
    }

    // Buscar configuração ativa do marketplace
    // Normalmente o webhook teria um identificador da loja
    let sellerId = ''
    switch (marketplace) {
      case 'mercado_livre':
        sellerId = body.user_id?.toString() || ''
        break
      case 'shopee':
        sellerId = body.shop_id?.toString() || ''
        break
      case 'tiktok':
        sellerId = body.shop_id || ''
        break
      case 'amazon':
        sellerId = body.sellerId || ''
        break
      case 'ifood':
        sellerId = body.merchantId || ''
        break
    }

    const { data: config } = await supabase
      .from("marketplace_config")
      .select("*")
      .eq("marketplace", marketplace)
      .eq("seller_id", sellerId)
      .eq("ativo", true)
      .maybeSingle()

    if (!config) {
      console.log(`Configuração não encontrada para ${marketplace}/${sellerId}`)
      return NextResponse.json({ received: true })
    }

    // Processar notificação baseado no tipo
    const notificationType = getNotificationType(marketplace, body)
    
    switch (notificationType) {
      case 'order_created':
      case 'order_updated':
        await processOrderNotification(supabase, config, marketplace, body)
        break
      
      case 'question':
        await processQuestionNotification(supabase, config, marketplace, body)
        break
      
      case 'message':
        await processMessageNotification(supabase, config, marketplace, body)
        break
      
      default:
        console.log(`Notificação ${notificationType} não processada:`, body)
    }

    // Registrar log do webhook
    await supabase.from("marketplace_sync_log").insert({
      empresa_id: config.empresa_id,
      marketplace_config_id: config.id,
      tipo_sync: 'webhook',
      status: 'sucesso',
      detalhes: {
        tipo: notificationType,
        body: body
      }
    })

    return NextResponse.json({ received: true })

  } catch (error: any) {
    console.error("Erro no webhook:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

function getNotificationType(marketplace: MarketplaceType, body: any): string {
  switch (marketplace) {
    case 'mercado_livre':
      if (body.topic === 'orders_v2') return 'order_updated'
      if (body.topic === 'questions') return 'question'
      if (body.topic === 'messages') return 'message'
      return body.topic || 'unknown'
    
    case 'shopee':
      if (body.code === 3) return 'order_updated'
      return 'unknown'
    
    case 'tiktok':
      if (body.type?.includes('ORDER')) return 'order_updated'
      return body.type || 'unknown'
    
    case 'amazon':
      return body.notificationType || 'unknown'
    
    case 'ifood':
      if (body.code === 'PLACED' || body.code === 'CONFIRMED') return 'order_created'
      if (body.code?.startsWith('ORDER')) return 'order_updated'
      return body.code || 'unknown'
    
    default:
      return 'unknown'
  }
}

async function processOrderNotification(
  supabase: any,
  config: any,
  marketplace: MarketplaceType,
  body: any
) {
  // Extrair ID do pedido baseado no marketplace
  let pedidoMarketplaceId = ''
  let novoStatus = ''
  
  switch (marketplace) {
    case 'mercado_livre':
      pedidoMarketplaceId = body.resource?.split('/').pop() || ''
      break
    case 'shopee':
      pedidoMarketplaceId = body.data?.ordersn || ''
      novoStatus = body.data?.status || ''
      break
    case 'tiktok':
      pedidoMarketplaceId = body.data?.order_id || ''
      novoStatus = body.data?.order_status || ''
      break
    case 'amazon':
      pedidoMarketplaceId = body.orderId || ''
      break
    case 'ifood':
      pedidoMarketplaceId = body.orderId || body.id || ''
      novoStatus = body.code || ''
      break
  }

  if (!pedidoMarketplaceId) return

  const mapeamentoStatus = MAPEAMENTO_STATUS[marketplace] || {}
  const statusLocal = mapeamentoStatus[novoStatus] || 'pendente'

  // Verificar se pedido existe
  const { data: pedidoExistente } = await supabase
    .from("marketplace_pedidos")
    .select("id")
    .eq("marketplace_config_id", config.id)
    .eq("pedido_marketplace_id", pedidoMarketplaceId)
    .maybeSingle()

  if (pedidoExistente) {
    // Atualizar status
    await supabase
      .from("marketplace_pedidos")
      .update({
        status_marketplace: novoStatus,
        status_local: statusLocal,
        data_atualizacao_marketplace: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq("id", pedidoExistente.id)
  } else {
    // Pedido novo - marcar para sincronização completa
    // A sincronização buscará os dados completos via API
    console.log(`Novo pedido detectado: ${pedidoMarketplaceId}. Sincronização completa necessária.`)
  }
}

async function processQuestionNotification(
  supabase: any,
  config: any,
  marketplace: MarketplaceType,
  body: any
) {
  // Implementar lógica para processar perguntas
  console.log(`Pergunta recebida do ${marketplace}:`, body)
}

async function processMessageNotification(
  supabase: any,
  config: any,
  marketplace: MarketplaceType,
  body: any
) {
  // Implementar lógica para processar mensagens
  console.log(`Mensagem recebida do ${marketplace}:`, body)
}

// GET para validação de webhook (alguns marketplaces exigem)
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  
  // Mercado Livre challenge
  const challenge = searchParams.get('challenge')
  if (challenge) {
    return NextResponse.json({ challenge })
  }
  
  // TikTok verification
  const verifyToken = searchParams.get('verify_token')
  if (verifyToken) {
    return new Response(verifyToken, { status: 200 })
  }
  
  return NextResponse.json({ status: 'ok' })
}
