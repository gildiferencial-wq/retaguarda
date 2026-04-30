/**
 * Gera um numero de lote unico com prefixo, data e hora
 * Formato: PREFIXO-YYYYMMDD-HHMMSS
 * Exemplo: ENT-20260220-143025, SAI-20260220-143025, TRF-20260220-143025
 */
export function gerarNumeroLote(prefixo: "ENT" | "SAI" | "TRF"): string {
  const now = new Date()
  const ano = now.getFullYear()
  const mes = String(now.getMonth() + 1).padStart(2, "0")
  const dia = String(now.getDate()).padStart(2, "0")
  const hora = String(now.getHours()).padStart(2, "0")
  const min = String(now.getMinutes()).padStart(2, "0")
  const seg = String(now.getSeconds()).padStart(2, "0")
  return `${prefixo}-${ano}${mes}${dia}-${hora}${min}${seg}`
}
