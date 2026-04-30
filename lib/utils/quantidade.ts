/**
 * Utilitário para determinar se uma quantidade deve aceitar valores decimais
 * baseado na unidade do produto.
 * 
 * Regras:
 * - Unidades tipo "FR" (fracionado) = permite decimais
 * - Unidades tipo "KG", "L", "M", etc = permite decimais
 * - Unidades tipo "UN" (unidade) = apenas inteiros
 */

// Unidades que permitem frações/decimais
const UNIDADES_FRACIONADAS = [
  'FR',   // Fracionado
  'KG',   // Quilograma
  'G',    // Grama
  'L',    // Litro
  'ML',   // Mililitro
  'M',    // Metro
  'CM',   // Centímetro
  'M2',   // Metro quadrado
  'M3',   // Metro cúbico
]

/**
 * Verifica se a unidade permite valores decimais
 */
export function unidadePermiteDecimal(unidade: string | null | undefined): boolean {
  if (!unidade) return false
  const unidadeUpper = unidade.toUpperCase().trim()
  return UNIDADES_FRACIONADAS.includes(unidadeUpper)
}

/**
 * Retorna o step para input de quantidade baseado na unidade
 */
export function getQuantidadeStep(unidade: string | null | undefined): string {
  return unidadePermiteDecimal(unidade) ? "0.001" : "1"
}

/**
 * Retorna o inputMode para input de quantidade
 */
export function getQuantidadeInputMode(unidade: string | null | undefined): "decimal" | "numeric" {
  return unidadePermiteDecimal(unidade) ? "decimal" : "numeric"
}

/**
 * Formata quantidade para exibição
 */
export function formatarQuantidade(quantidade: number, unidade: string | null | undefined): string {
  if (unidadePermiteDecimal(unidade)) {
    // Remove zeros à direita mas mantém até 3 casas decimais
    return quantidade.toLocaleString('pt-BR', { 
      minimumFractionDigits: 0,
      maximumFractionDigits: 3 
    })
  }
  return Math.round(quantidade).toString()
}

/**
 * Valida e parseia quantidade baseado na unidade
 */
export function parseQuantidade(valor: string, unidade: string | null | undefined): number {
  const parsed = parseFloat(valor.replace(',', '.'))
  if (isNaN(parsed)) return 0
  if (!unidadePermiteDecimal(unidade)) {
    return Math.round(parsed)
  }
  return parsed
}
