/**
 * Utilitários para validação e formatação de CPF e CNPJ
 */

/**
 * Remove caracteres não numéricos
 */
export function limparDocumento(doc: string): string {
  return String(doc || "").replace(/\D/g, "")
}

/**
 * Valida CPF
 * @param cpf CPF com ou sem formatação
 * @returns true se válido
 */
export function validarCPF(cpf: string): boolean {
  cpf = limparDocumento(cpf)
  
  if (cpf.length !== 11) return false
  
  // Verifica se todos os dígitos são iguais
  if (/^(\d)\1+$/.test(cpf)) return false
  
  // Validação do primeiro dígito verificador
  let soma = 0
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpf.charAt(i)) * (10 - i)
  }
  let resto = (soma * 10) % 11
  if (resto === 10 || resto === 11) resto = 0
  if (resto !== parseInt(cpf.charAt(9))) return false
  
  // Validação do segundo dígito verificador
  soma = 0
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpf.charAt(i)) * (11 - i)
  }
  resto = (soma * 10) % 11
  if (resto === 10 || resto === 11) resto = 0
  if (resto !== parseInt(cpf.charAt(10))) return false
  
  return true
}

/**
 * Valida CNPJ
 * @param cnpj CNPJ com ou sem formatação
 * @returns true se válido
 */
export function validarCNPJ(cnpj: string): boolean {
  cnpj = limparDocumento(cnpj)
  
  if (cnpj.length !== 14) return false
  
  // Verifica se todos os dígitos são iguais
  if (/^(\d)\1+$/.test(cnpj)) return false
  
  // Validação do primeiro dígito verificador
  let tamanho = cnpj.length - 2
  let numeros = cnpj.substring(0, tamanho)
  const digitos = cnpj.substring(tamanho)
  let soma = 0
  let pos = tamanho - 7
  
  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--
    if (pos < 2) pos = 9
  }
  
  let resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11)
  if (resultado !== parseInt(digitos.charAt(0))) return false
  
  // Validação do segundo dígito verificador
  tamanho = tamanho + 1
  numeros = cnpj.substring(0, tamanho)
  soma = 0
  pos = tamanho - 7
  
  for (let i = tamanho; i >= 1; i--) {
    soma += parseInt(numeros.charAt(tamanho - i)) * pos--
    if (pos < 2) pos = 9
  }
  
  resultado = soma % 11 < 2 ? 0 : 11 - (soma % 11)
  if (resultado !== parseInt(digitos.charAt(1))) return false
  
  return true
}

/**
 * Valida documento (auto-detecta CPF ou CNPJ)
 */
export function validarDocumento(doc: string): boolean {
  const docLimpo = limparDocumento(doc)
  if (docLimpo.length === 11) return validarCPF(doc)
  if (docLimpo.length === 14) return validarCNPJ(doc)
  return false
}

/**
 * Formata CPF: 000.000.000-00
 */
export function formatarCPF(cpf: string): string {
  cpf = limparDocumento(cpf)
  if (cpf.length > 11) cpf = cpf.substring(0, 11)
  
  return cpf
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
}

/**
 * Formata CNPJ: 00.000.000/0000-00
 */
export function formatarCNPJ(cnpj: string): string {
  cnpj = limparDocumento(cnpj)
  if (cnpj.length > 14) cnpj = cnpj.substring(0, 14)
  
  return cnpj
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2")
}

/**
 * Formata documento (auto-detecta CPF ou CNPJ)
 */
export function formatarDocumento(doc: string): string {
  const docLimpo = limparDocumento(doc)
  if (docLimpo.length <= 11) return formatarCPF(doc)
  return formatarCNPJ(doc)
}

/**
 * Detecta tipo do documento
 */
export function detectarTipoDocumento(doc: string): "CPF" | "CNPJ" | "INVALIDO" {
  const docLimpo = limparDocumento(doc)
  if (docLimpo.length === 11) return "CPF"
  if (docLimpo.length === 14) return "CNPJ"
  return "INVALIDO"
}

/**
 * Interface para dados retornados da consulta CNPJ
 */
export interface DadosCNPJ {
  cnpj: string
  razao_social: string
  nome_fantasia: string
  situacao: string
  tipo: string
  porte: string
  abertura: string
  natureza_juridica: string
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  municipio: string
  uf: string
  cep: string
  email: string
  telefone: string
  atividade_principal: { code: string; text: string }[]
  capital_social: number
}

/**
 * Consulta dados do CNPJ via API (ReceitaWS ou BrasilAPI)
 * @param cnpj CNPJ a ser consultado
 * @returns Dados da empresa ou null em caso de erro
 */
export async function consultarCNPJ(cnpj: string): Promise<DadosCNPJ | null> {
  const cnpjLimpo = limparDocumento(cnpj)
  
  if (!validarCNPJ(cnpjLimpo)) {
    console.error("[v0] CNPJ inválido:", cnpj)
    return null
  }
  
  try {
    // Usar BrasilAPI (gratuita e sem limites severos)
    const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpjLimpo}`)
    
    if (!response.ok) {
      console.error("[v0] Erro na consulta CNPJ:", response.status)
      return null
    }
    
    const data = await response.json()
    
    return {
      cnpj: cnpjLimpo,
      razao_social: data.razao_social || "",
      nome_fantasia: data.nome_fantasia || "",
      situacao: data.descricao_situacao_cadastral || "",
      tipo: data.descricao_tipo_de_sociedade || "",
      porte: data.porte || "",
      abertura: data.data_inicio_atividade || "",
      natureza_juridica: data.natureza_juridica || "",
      logradouro: data.logradouro || "",
      numero: data.numero || "",
      complemento: data.complemento || "",
      bairro: data.bairro || "",
      municipio: data.municipio || "",
      uf: data.uf || "",
      cep: data.cep || "",
      email: data.email || "",
      telefone: data.ddd_telefone_1 || "",
      atividade_principal: data.cnae_fiscal_descricao 
        ? [{ code: String(data.cnae_fiscal || ""), text: data.cnae_fiscal_descricao }]
        : [],
      capital_social: data.capital_social || 0,
    }
  } catch (error) {
    console.error("[v0] Erro ao consultar CNPJ:", error)
    return null
  }
}
