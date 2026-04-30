import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Retorna a data/hora atual no fuso horario de Brasilia (UTC-3) em formato ISO
 * Garante que a data gravada no banco corresponde ao horario real do Brasil
 */
export function getDataBrasil(): string {
  const now = new Date()
  // Formatar cada parte no timezone de Brasilia
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now)

  const get = (type: string) => parts.find(p => p.type === type)?.value || '00'
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`
}

/**
 * Formata uma data ISO para exibicao no formato brasileiro (horario de Brasilia)
 * SEMPRE use esta funcao para exibir datas - NUNCA use toLocaleString/toLocaleDateString direto
 * @param formato: "completo" = "07/02/2026, 14:24:00" | "data" = "07/02/2026" | "hora" = "14:24" | "data-hora" = "07/02/2026, 14:24"
 */
export function formatarDataBrasil(dataISO: string | Date, formato: "completo" | "data" | "hora" | "data-hora" = "data-hora"): string {
  if (!dataISO) return ""
  const data = typeof dataISO === 'string' ? new Date(dataISO) : dataISO
  if (isNaN(data.getTime())) return ""
  
  const opcoes: Intl.DateTimeFormatOptions = { timeZone: 'America/Sao_Paulo' }
  
  if (formato === "data") {
    opcoes.day = '2-digit'
    opcoes.month = '2-digit'
    opcoes.year = 'numeric'
  } else if (formato === "hora") {
    opcoes.hour = '2-digit'
    opcoes.minute = '2-digit'
  } else if (formato === "data-hora") {
    opcoes.day = '2-digit'
    opcoes.month = '2-digit'
    opcoes.year = 'numeric'
    opcoes.hour = '2-digit'
    opcoes.minute = '2-digit'
  } else {
    opcoes.day = '2-digit'
    opcoes.month = '2-digit'
    opcoes.year = 'numeric'
    opcoes.hour = '2-digit'
    opcoes.minute = '2-digit'
    opcoes.second = '2-digit'
  }
  
  return data.toLocaleString('pt-BR', opcoes)
}
