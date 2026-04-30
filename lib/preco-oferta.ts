import { SupabaseClient } from "@supabase/supabase-js"

interface PrecoOferta {
  temOferta: boolean
  precoOferta: number | null
  percentualDesconto: number | null
  tabelaNome: string | null
}

/**
 * Verifica se um produto tem preço de oferta vigente para o PDV
 * @param supabase - Cliente Supabase
 * @param produtoId - ID do produto
 * @returns Informações sobre o preço de oferta se existir
 */
export async function verificarPrecoOfertaPDV(
  supabase: SupabaseClient,
  produtoId: string
): Promise<PrecoOferta> {
  const hoje = new Date().toISOString().split("T")[0]
  
  // Buscar tabelas de preços ativas para PDV com o produto
  const { data, error } = await supabase
    .from("tabelas_precos_itens")
    .select(`
      preco_oferta,
      percentual_desconto,
      tabelas_precos!inner (
        id,
        nome,
        pdv_caixa,
        ativo,
        usar_periodo,
        data_inicio,
        data_fim
      )
    `)
    .eq("produto_id", produtoId)
    .eq("tabelas_precos.pdv_caixa", true)
    .eq("tabelas_precos.ativo", true)
  
  if (error || !data || data.length === 0) {
    return {
      temOferta: false,
      precoOferta: null,
      percentualDesconto: null,
      tabelaNome: null
    }
  }
  
  // Verificar qual tabela está vigente
  for (const item of data) {
    const tabela = item.tabelas_precos as any
    
    // Se não usa período, está sempre vigente
    if (!tabela.usar_periodo) {
      return {
        temOferta: true,
        precoOferta: item.preco_oferta,
        percentualDesconto: item.percentual_desconto,
        tabelaNome: tabela.nome
      }
    }
    
    // Verificar se está dentro do período
    const dataInicio = tabela.data_inicio
    const dataFim = tabela.data_fim
    
    if (dataInicio && dataFim) {
      if (hoje >= dataInicio && hoje <= dataFim) {
        return {
          temOferta: true,
          precoOferta: item.preco_oferta,
          percentualDesconto: item.percentual_desconto,
          tabelaNome: tabela.nome
        }
      }
    } else if (dataInicio && !dataFim) {
      if (hoje >= dataInicio) {
        return {
          temOferta: true,
          precoOferta: item.preco_oferta,
          percentualDesconto: item.percentual_desconto,
          tabelaNome: tabela.nome
        }
      }
    } else if (!dataInicio && dataFim) {
      if (hoje <= dataFim) {
        return {
          temOferta: true,
          precoOferta: item.preco_oferta,
          percentualDesconto: item.percentual_desconto,
          tabelaNome: tabela.nome
        }
      }
    }
  }
  
  return {
    temOferta: false,
    precoOferta: null,
    percentualDesconto: null,
    tabelaNome: null
  }
}

/**
 * Busca todos os preços de oferta vigentes para o PDV (para cache)
 * @param supabase - Cliente Supabase
 * @returns Map de produto_id -> preço de oferta
 */
export async function buscarPrecosOfertaPDV(
  supabase: SupabaseClient
): Promise<Map<string, { preco: number; tabela: string }>> {
  const hoje = new Date().toISOString().split("T")[0]
  
  const { data, error } = await supabase
    .from("tabelas_precos_itens")
    .select(`
      produto_id,
      preco_oferta,
      tabelas_precos!inner (
        id,
        nome,
        pdv_caixa,
        ativo,
        usar_periodo,
        data_inicio,
        data_fim
      )
    `)
    .eq("tabelas_precos.pdv_caixa", true)
    .eq("tabelas_precos.ativo", true)
  
  const precosOferta = new Map<string, { preco: number; tabela: string }>()
  
  if (error || !data) {
    return precosOferta
  }
  
  for (const item of data) {
    const tabela = item.tabelas_precos as any
    let vigente = false
    
    if (!tabela.usar_periodo) {
      vigente = true
    } else {
      const dataInicio = tabela.data_inicio
      const dataFim = tabela.data_fim
      
      if (dataInicio && dataFim) {
        vigente = hoje >= dataInicio && hoje <= dataFim
      } else if (dataInicio && !dataFim) {
        vigente = hoje >= dataInicio
      } else if (!dataInicio && dataFim) {
        vigente = hoje <= dataFim
      }
    }
    
    if (vigente && !precosOferta.has(item.produto_id)) {
      precosOferta.set(item.produto_id, {
        preco: item.preco_oferta,
        tabela: tabela.nome
      })
    }
  }
  
  return precosOferta
}
