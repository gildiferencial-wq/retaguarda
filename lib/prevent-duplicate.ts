import { createBrowserClient } from "@/lib/supabase/client"

export interface DuplicateCheckResult {
  isDuplicate: boolean
  existingId?: string
  error?: string
}

export interface InsertWithCheckResult {
  success: boolean
  data?: any
  isDuplicate?: boolean
  existingId?: string
  error?: string
}

/**
 * Verifica se um registro já existe antes de inserir
 * Esta função deve ser usada em TODAS as operações de INSERT do sistema
 */
export async function checkDuplicate(
  tabela: string,
  filtros: Record<string, any>,
  empresaId: string
): Promise<DuplicateCheckResult> {
  const supabase = createBrowserClient()
  
  try {
    let query = supabase.from(tabela).select("id").eq("empresa_id", empresaId)
    
    // Aplicar todos os filtros
    for (const [campo, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== undefined) {
        query = query.eq(campo, valor)
      }
    }
    
    const { data, error } = await query.limit(1)
    
    if (error) {
      return { isDuplicate: false, error: error.message }
    }
    
    if (data && data.length > 0) {
      return { isDuplicate: true, existingId: data[0].id }
    }
    
    return { isDuplicate: false }
  } catch (err: any) {
    return { isDuplicate: false, error: err.message }
  }
}

/**
 * Registra tentativa de duplicidade no log de erros
 */
export async function logDuplicateAttempt(
  tabela: string,
  chaveUnica: string,
  dadosTentativa: Record<string, any>,
  empresaId: string,
  usuarioId?: string,
  mensagem?: string
): Promise<void> {
  const supabase = createBrowserClient()
  
  try {
    await supabase.from("logs_erros_duplicidade").insert({
      tabela,
      chave_unica: chaveUnica,
      dados_tentativa: dadosTentativa,
      empresa_id: empresaId,
      usuario_id: usuarioId,
      mensagem: mensagem || `Tentativa de inserir registro duplicado na tabela ${tabela}`
    })
  } catch (err) {
    console.error("Erro ao registrar log de duplicidade:", err)
  }
}

/**
 * Insere um registro com verificação de duplicidade
 * Se já existir, registra no log e retorna o registro existente
 */
export async function insertWithDuplicateCheck(
  tabela: string,
  dados: Record<string, any>,
  camposUnicos: string[], // Campos que definem a unicidade
  empresaId: string,
  usuarioId?: string
): Promise<InsertWithCheckResult> {
  const supabase = createBrowserClient()
  
  // Montar filtros de unicidade
  const filtros: Record<string, any> = {}
  for (const campo of camposUnicos) {
    if (dados[campo] !== undefined) {
      filtros[campo] = dados[campo]
    }
  }
  
  // Verificar duplicidade
  const checkResult = await checkDuplicate(tabela, filtros, empresaId)
  
  if (checkResult.isDuplicate) {
    // Registrar tentativa no log
    const chaveUnica = camposUnicos.map(c => `${c}:${dados[c]}`).join("|")
    await logDuplicateAttempt(tabela, chaveUnica, dados, empresaId, usuarioId)
    
    return {
      success: false,
      isDuplicate: true,
      existingId: checkResult.existingId,
      error: `Registro já existe na tabela ${tabela}`
    }
  }
  
  // Inserir o registro
  try {
    const { data, error } = await supabase
      .from(tabela)
      .insert({ ...dados, empresa_id: empresaId })
      .select()
      .single()
    
    if (error) {
      // Se for erro de constraint de unicidade, registrar no log
      if (error.code === "23505") {
        const chaveUnica = camposUnicos.map(c => `${c}:${dados[c]}`).join("|")
        await logDuplicateAttempt(tabela, chaveUnica, dados, empresaId, usuarioId, error.message)
        
        return {
          success: false,
          isDuplicate: true,
          error: "Registro duplicado detectado pelo banco de dados"
        }
      }
      
      return { success: false, error: error.message }
    }
    
    return { success: true, data }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}

/**
 * Função específica para movimentos de cobrança
 * Verifica duplicidade por: documento_id, tipo, valor, data_movimento, local_cobranca_id
 */
export async function insertMovimentoCobranca(
  dados: {
    empresa_id: string
    local_cobranca_id: string
    documento_id?: string | number
    tipo: string
    valor: number
    data_movimento: string
    descricao?: string
    motivo?: string
    origem?: string
    filial_id?: string
    [key: string]: any
  },
  usuarioId?: string
): Promise<InsertWithCheckResult> {
  const supabase = createBrowserClient()
  
  // Se não tem documento_id, inserir direto (movimentos manuais podem não ter)
  if (!dados.documento_id) {
    try {
      const { data, error } = await supabase
        .from("movimentos_cobranca")
        .insert(dados)
        .select()
        .single()
      
      if (error) {
        return { success: false, error: error.message }
      }
      return { success: true, data }
    } catch (err: any) {
      return { success: false, error: err.message }
    }
  }
  
  // Extrair apenas a data (sem hora) para comparação
  const dataMovimento = dados.data_movimento.split("T")[0]
  
  // Verificar se já existe movimento com mesmo documento no mesmo dia
  const { data: existente, error: checkError } = await supabase
    .from("movimentos_cobranca")
    .select("id")
    .eq("empresa_id", dados.empresa_id)
    .eq("local_cobranca_id", dados.local_cobranca_id)
    .eq("documento_id", dados.documento_id)
    .eq("tipo", dados.tipo)
    .eq("valor", dados.valor)
    .gte("data_movimento", `${dataMovimento}T00:00:00`)
    .lte("data_movimento", `${dataMovimento}T23:59:59`)
    .limit(1)
  
  if (existente && existente.length > 0) {
    // Registrar tentativa de duplicidade
    await logDuplicateAttempt(
      "movimentos_cobranca",
      `doc:${dados.documento_id}|tipo:${dados.tipo}|valor:${dados.valor}|data:${dataMovimento}|local:${dados.local_cobranca_id}`,
      dados,
      dados.empresa_id,
      usuarioId,
      "Movimento duplicado detectado - mesmo documento, tipo, valor e data"
    )
    
    return {
      success: false,
      isDuplicate: true,
      existingId: existente[0].id,
      error: "Movimento já registrado para este documento"
    }
  }
  
  // Inserir o movimento
  try {
    const { data, error } = await supabase
      .from("movimentos_cobranca")
      .insert(dados)
      .select()
      .single()
    
    if (error) {
      // Verificar se é erro de unicidade (constraint do banco)
      if (error.code === "23505") {
        await logDuplicateAttempt(
          "movimentos_cobranca",
          `doc:${dados.documento_id}|tipo:${dados.tipo}|valor:${dados.valor}|data:${dataMovimento}`,
          dados,
          dados.empresa_id,
          usuarioId,
          `Constraint violation: ${error.message}`
        )
        
        return {
          success: false,
          isDuplicate: true,
          error: "Movimento duplicado detectado pelo banco de dados"
        }
      }
      
      return { success: false, error: error.message }
    }
    
    return { success: true, data }
  } catch (err: any) {
    return { success: false, error: err.message }
  }
}
