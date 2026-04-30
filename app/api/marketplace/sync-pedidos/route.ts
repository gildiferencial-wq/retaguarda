import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { createMarketplaceIntegration, MAPEAMENTO_STATUS, type MarketplaceType } from "@/lib/marketplace"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await request.json()
    const { marketplace_config_id, empresa_id } = body

    if (!marketplace_config_id || !empresa_id) {
      return NextResponse.json({ error: "Parâmetros obrigatórios não informados" }, { status: 400 })
    }

    // Buscar configuração do marketplace
    const { data: config, error: configError } = await supabase
      .from("marketplace_config")
      .select("*")
      .eq("id", marketplace_config_id)
      .eq("empresa_id", empresa_id)
      .single()

    if (configError || !config) {
      return NextResponse.json({ error: "Configuração não encontrada" }, { status: 404 })
    }

    if (!config.ativo) {
      return NextResponse.json({ error: "Integração desativada" }, { status: 400 })
    }

    // Criar instância do marketplace
    const integration = createMarketplaceIntegration(config.marketplace as MarketplaceType, {
      clientId: config.client_id,
      clientSecret: config.client_secret,
      accessToken: config.access_token,
      refreshToken: config.refresh_token,
      sellerId: config.seller_id,
      sandbox: config.ambiente === 'sandbox'
    })

    // Buscar pedidos do marketplace
    const pedidosMarketplace = await (integration as any).buscarPedidos({
      dataInicio: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // últimos 7 dias
      dataFim: new Date(),
      status: ['paid', 'pending', 'shipped']
    })

    let sincronizados = 0
    let erros = 0
    const mapeamentoStatus = MAPEAMENTO_STATUS[config.marketplace as MarketplaceType] || {}

    for (const pedido of pedidosMarketplace) {
      try {
        // Verificar se pedido já existe
        const { data: existente } = await supabase
          .from("marketplace_pedidos")
          .select("id")
          .eq("marketplace_config_id", config.id)
          .eq("pedido_marketplace_id", pedido.id)
          .maybeSingle()

        const statusLocal = mapeamentoStatus[pedido.status] || 'pendente'

        if (existente) {
          // Atualizar pedido existente
          await supabase
            .from("marketplace_pedidos")
            .update({
              status_marketplace: pedido.status,
              status_local: statusLocal,
              valor_total: pedido.valorTotal,
              valor_frete: pedido.valorFrete,
              codigo_rastreio: pedido.codigoRastreio,
              data_atualizacao_marketplace: new Date().toISOString(),
              updated_at: new Date().toISOString()
            })
            .eq("id", existente.id)
        } else {
          // Criar novo pedido
          const { data: novoPedido, error: pedidoError } = await supabase
            .from("marketplace_pedidos")
            .insert({
              empresa_id,
              marketplace_config_id: config.id,
              pedido_marketplace_id: pedido.id,
              numero_pedido: pedido.numero,
              status_marketplace: pedido.status,
              status_local: statusLocal,
              cliente_nome: pedido.cliente.nome,
              cliente_documento: pedido.cliente.documento,
              cliente_email: pedido.cliente.email,
              cliente_telefone: pedido.cliente.telefone,
              endereco_cep: pedido.endereco?.cep,
              endereco_logradouro: pedido.endereco?.logradouro,
              endereco_numero: pedido.endereco?.numero,
              endereco_complemento: pedido.endereco?.complemento,
              endereco_bairro: pedido.endereco?.bairro,
              endereco_cidade: pedido.endereco?.cidade,
              endereco_estado: pedido.endereco?.estado,
              valor_total: pedido.valorTotal,
              valor_frete: pedido.valorFrete,
              valor_desconto: pedido.valorDesconto,
              data_pedido: pedido.dataPedido,
              data_pagamento: pedido.dataPagamento,
              data_atualizacao_marketplace: new Date().toISOString()
            })
            .select()
            .single()

          if (pedidoError) throw pedidoError

          // Inserir itens do pedido
          if (novoPedido && pedido.itens) {
            for (const item of pedido.itens) {
              // Tentar vincular ao produto local pelo SKU
              let produtoId = null
              if (item.sku) {
                const { data: produtoLocal } = await supabase
                  .from("produtos")
                  .select("id")
                  .eq("empresa_id", empresa_id)
                  .or(`codigo.eq.${item.sku},codigo_barras.eq.${item.sku}`)
                  .maybeSingle()
                if (produtoLocal) produtoId = produtoLocal.id
              }

              await supabase.from("marketplace_pedido_itens").insert({
                pedido_id: novoPedido.id,
                produto_id: produtoId,
                sku_marketplace: item.sku,
                titulo: item.titulo,
                quantidade: item.quantidade,
                preco_unitario: item.precoUnitario,
                preco_total: item.precoTotal
              })
            }
          }
        }

        sincronizados++
      } catch (err) {
        console.error("Erro ao sincronizar pedido:", pedido.id, err)
        erros++
      }
    }

    // Registrar log de sincronização
    await supabase.from("marketplace_sync_log").insert({
      empresa_id,
      marketplace_config_id: config.id,
      tipo_sync: 'pedidos',
      status: erros > 0 ? 'parcial' : 'sucesso',
      registros_processados: pedidosMarketplace.length,
      registros_sucesso: sincronizados,
      registros_erro: erros
    })

    // Atualizar última sincronização
    await supabase
      .from("marketplace_config")
      .update({ ultima_sincronizacao: new Date().toISOString() })
      .eq("id", config.id)

    return NextResponse.json({
      sucesso: true,
      total: pedidosMarketplace.length,
      sincronizados,
      erros
    })

  } catch (error: any) {
    console.error("Erro na sincronização:", error)
    return NextResponse.json({ error: error.message || "Erro na sincronização" }, { status: 500 })
  }
}
