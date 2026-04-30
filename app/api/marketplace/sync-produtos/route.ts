import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { createMarketplaceIntegration, type MarketplaceType } from "@/lib/marketplace"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await request.json()
    const { marketplace_config_id, empresa_id, produtos_ids } = body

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

    // Buscar produtos a sincronizar
    let query = supabase
      .from("marketplace_produtos")
      .select(`
        *,
        produto:produto_id(
          id, codigo, codigo_barras, descricao, 
          preco_venda, estoque_atual, ncm, cfop,
          peso_bruto, largura, altura, comprimento
        )
      `)
      .eq("marketplace_config_id", config.id)
      .eq("ativo", true)

    if (produtos_ids && produtos_ids.length > 0) {
      query = query.in("produto_id", produtos_ids)
    }

    const { data: produtosVinculos, error: produtosError } = await query

    if (produtosError) {
      return NextResponse.json({ error: produtosError.message }, { status: 500 })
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

    let sincronizados = 0
    let erros = 0
    const detalhesErros: string[] = []

    for (const vinculo of produtosVinculos || []) {
      try {
        const produto = vinculo.produto as any
        if (!produto) continue

        // Calcular preço final com markup
        const markup = vinculo.markup_percentual || 0
        const precoBase = produto.preco_venda || 0
        const precoFinal = precoBase * (1 + markup / 100)

        const dadosProduto = {
          id: vinculo.produto_marketplace_id,
          sku: produto.codigo || produto.codigo_barras,
          titulo: vinculo.titulo_marketplace || produto.descricao,
          descricao: vinculo.descricao_marketplace || produto.descricao,
          preco: precoFinal,
          estoque: produto.estoque_atual || 0,
          ean: produto.codigo_barras,
          ncm: produto.ncm,
          peso: produto.peso_bruto,
          dimensoes: {
            largura: produto.largura,
            altura: produto.altura,
            comprimento: produto.comprimento
          },
          categoriaId: vinculo.categoria_marketplace_id
        }

        if (vinculo.produto_marketplace_id) {
          // Atualizar produto existente
          await (integration as any).atualizarProduto(vinculo.produto_marketplace_id, dadosProduto)
        } else {
          // Criar novo produto
          const resultado = await (integration as any).criarProduto(dadosProduto)
          
          // Salvar ID do marketplace
          await supabase
            .from("marketplace_produtos")
            .update({
              produto_marketplace_id: resultado.id,
              url_produto: resultado.url,
              ultima_sincronizacao: new Date().toISOString()
            })
            .eq("id", vinculo.id)
        }

        // Atualizar estoque
        if (vinculo.sincronizar_estoque) {
          await (integration as any).atualizarEstoque(
            vinculo.produto_marketplace_id || '',
            produto.estoque_atual || 0
          )
        }

        // Atualizar preço
        if (vinculo.sincronizar_preco) {
          await (integration as any).atualizarPreco(
            vinculo.produto_marketplace_id || '',
            precoFinal
          )
        }

        // Marcar última sincronização
        await supabase
          .from("marketplace_produtos")
          .update({ ultima_sincronizacao: new Date().toISOString() })
          .eq("id", vinculo.id)

        sincronizados++
      } catch (err: any) {
        console.error("Erro ao sincronizar produto:", vinculo.produto_id, err)
        erros++
        detalhesErros.push(`Produto ${vinculo.produto_id}: ${err.message}`)
      }
    }

    // Registrar log
    await supabase.from("marketplace_sync_log").insert({
      empresa_id,
      marketplace_config_id: config.id,
      tipo_sync: 'produtos',
      status: erros > 0 ? (sincronizados > 0 ? 'parcial' : 'erro') : 'sucesso',
      registros_processados: produtosVinculos?.length || 0,
      registros_sucesso: sincronizados,
      registros_erro: erros,
      detalhes: detalhesErros.length > 0 ? { erros: detalhesErros } : null
    })

    return NextResponse.json({
      sucesso: true,
      total: produtosVinculos?.length || 0,
      sincronizados,
      erros,
      detalhesErros: detalhesErros.slice(0, 10) // Limitar detalhes
    })

  } catch (error: any) {
    console.error("Erro na sincronização de produtos:", error)
    return NextResponse.json({ error: error.message || "Erro na sincronização" }, { status: 500 })
  }
}
