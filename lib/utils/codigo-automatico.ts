import { createBrowserClient } from "@/lib/supabase/client"

/**
 * Configuração das tabelas e seus campos de código
 */
const TABELA_CONFIG: Record<string, { colunaCodigo: string; tipoNumerico: boolean }> = {
  clientes: { colunaCodigo: "codigo", tipoNumerico: true },
  fornecedores: { colunaCodigo: "codigo", tipoNumerico: true },
  representantes: { colunaCodigo: "codigo", tipoNumerico: true },
  transportadoras: { colunaCodigo: "codigo", tipoNumerico: true },
  grupos: { colunaCodigo: "codigo", tipoNumerico: true },
  subgrupos: { colunaCodigo: "codigo", tipoNumerico: true },
  secoes: { colunaCodigo: "codigo", tipoNumerico: true },
  familias_produtos: { colunaCodigo: "codigo", tipoNumerico: true },
  unidades: { colunaCodigo: "codigo", tipoNumerico: true },
  composicoes: { colunaCodigo: "codigo", tipoNumerico: false },
  operadores: { colunaCodigo: "codigo", tipoNumerico: false },
  usuarios_sistema_completo: { colunaCodigo: "codigo", tipoNumerico: true },
  formas_pagamento: { colunaCodigo: "codigo", tipoNumerico: false },
  condicoes_faturamento: { colunaCodigo: "codigo", tipoNumerico: true },
  tabelas_precos: { colunaCodigo: "codigo", tipoNumerico: true },
  grupos_empresariais: { colunaCodigo: "codigo", tipoNumerico: true },
  filiais: { colunaCodigo: "codigo", tipoNumerico: false },
  locais_cobranca: { colunaCodigo: "codigo", tipoNumerico: false },
  produtos: { colunaCodigo: "codigo", tipoNumerico: true },
}

/**
 * Gera o próximo código sequencial para uma tabela
 * @param tabela Nome da tabela no banco de dados
 * @param empresaId UUID da empresa (opcional, usado para filtrar por empresa)
 * @param tamanho Tamanho do código formatado (padrão: 4, ex: "0001")
 * @returns Objeto com código numérico e formatado
 */
export async function gerarProximoCodigo(
  tabela: string,
  empresaId?: string | null,
  tamanho: number = 4
): Promise<{ codigo: number; codigoFormatado: string }> {
  const supabase = createBrowserClient()
  const config = TABELA_CONFIG[tabela]
  
  if (!config) {
    console.warn(`[v0] Tabela "${tabela}" não encontrada na configuração. Usando padrão.`)
    return { codigo: 1, codigoFormatado: "0001" }
  }
  
  try {
    let query = supabase
      .from(tabela)
      .select(config.colunaCodigo)
      .order(config.colunaCodigo, { ascending: false })
      .limit(1)
    
    // Filtrar por empresa se tiver a coluna empresa_id
    if (empresaId) {
      query = query.eq("empresa_id", empresaId)
    }
    
    const { data, error } = await query
    
    if (error) {
      console.error(`[v0] Erro ao buscar código para ${tabela}:`, error)
      return { codigo: 1, codigoFormatado: "1".padStart(tamanho, "0") }
    }
    
    let proximoCodigo = 1
    
    if (data && data.length > 0) {
      const codigoAtual = data[0][config.colunaCodigo]
      
      if (config.tipoNumerico) {
        // Código numérico
        proximoCodigo = (Number(codigoAtual) || 0) + 1
      } else {
        // Código string - extrair número
        const match = String(codigoAtual).match(/\d+/)
        if (match) {
          proximoCodigo = parseInt(match[0], 10) + 1
        }
      }
    }
    
    return {
      codigo: proximoCodigo,
      codigoFormatado: String(proximoCodigo).padStart(tamanho, "0")
    }
  } catch (err) {
    console.error(`[v0] Erro ao gerar código para ${tabela}:`, err)
    return { codigo: 1, codigoFormatado: "1".padStart(tamanho, "0") }
  }
}

/**
 * Hook React para usar código automático
 * Pode ser usado em componentes de cadastro
 */
export function useCodigoAutomatico() {
  return { gerarProximoCodigo }
}

/**
 * Formata código numérico para string com zeros à esquerda
 * @param codigo Código numérico
 * @param tamanho Tamanho final da string
 * @returns Código formatado
 */
export function formatarCodigo(codigo: number | string, tamanho: number = 4): string {
  return String(codigo).padStart(tamanho, "0")
}
