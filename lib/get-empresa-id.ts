import { createBrowserClient } from "@/lib/supabase/client"
import { useState, useEffect } from "react"

/**
 * Função centralizada para obter o empresa_id do usuário logado.
 * TODAS as páginas devem usar esta função para garantir consistência.
 * 
 * ORDEM DE BUSCA:
 * 1. sessionStorage (mais rápido, persiste durante a sessão)
 * 2. usuarios_sistema (fonte principal de verdade)
 * 3. company_users (fallback)
 * 4. operadores (compatibilidade)
 * 
 * @returns { empresaId: string | null, userId: string | null, error: string | null }
 */
export async function getEmpresaId(): Promise<{
  empresaId: string | null
  userId: string | null
  error: string | null
}> {
  try {
    const supabase = createBrowserClient()
    
    // Verificar usuario logado PRIMEIRO para validar o cache
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      // Limpar cache se usuario nao esta logado
      if (typeof window !== "undefined") {
        localStorage.removeItem("sessao_empresa")
        sessionStorage.removeItem("sessao_empresa")
        localStorage.removeItem("operador")
      }
      return { empresaId: null, userId: null, error: "Usuário não autenticado" }
    }
    
    // 1. TENTAR CACHE - mas validar que pertence ao usuario atual
    if (typeof window !== "undefined") {
      const sessaoStr = localStorage.getItem("sessao_empresa") || sessionStorage.getItem("sessao_empresa")
      if (sessaoStr) {
        try {
          const sessao = JSON.parse(sessaoStr)
          // IMPORTANTE: Verificar se o email do cache corresponde ao usuario logado
          const emailCacheValido = sessao.userEmail && 
            user.email && 
            sessao.userEmail.toLowerCase() === user.email.toLowerCase()
          
          if (emailCacheValido && sessao.empresaId && sessao.userId && (!sessao.expiry || Date.now() < sessao.expiry)) {
            if (!sessionStorage.getItem("sessao_empresa")) {
              sessionStorage.setItem("sessao_empresa", sessaoStr)
            }
            return { empresaId: sessao.empresaId, userId: sessao.userId, error: null }
          } else {
            // Cache invalido ou de outro usuario - LIMPAR
            localStorage.removeItem("sessao_empresa")
            sessionStorage.removeItem("sessao_empresa")
            localStorage.removeItem("operador")
          }
        } catch (e) {
          // Cache corrompido - limpar
          localStorage.removeItem("sessao_empresa")
          sessionStorage.removeItem("sessao_empresa")
          localStorage.removeItem("operador")
        }
      }
    }
    
    // 2. PRINCIPAL: Buscar empresa_id via usuarios_sistema (onde usuários são cadastrados)
    // IMPORTANTE: Buscar pelo EMAIL, não pelo ID, pois são diferentes
    const { data: usuarioSistema, error: usError } = await supabase
      .from("usuarios_sistema")
      .select("id, empresa_id, nome, email")
      .ilike("email", user.email || "")
      .eq("ativo", true)
      .limit(1)
    
    if (!usError && usuarioSistema && usuarioSistema.length > 0 && usuarioSistema[0].empresa_id) {
      const empId = usuarioSistema[0].empresa_id
      const usuarioId = usuarioSistema[0].id
      
      // Salvar no sessionStorage para próximas consultas
      if (typeof window !== "undefined") {
        // Buscar nome da empresa para salvar completo
        const { data: empresa } = await supabase
          .from("empresas")
          .select("razao_social, nome_fantasia")
          .eq("id", empId)
          .single()
        
        const sessao = {
          empresaId: empId,
          empresaNome: empresa?.nome_fantasia || empresa?.razao_social || "Empresa",
          userId: usuarioId,
          userEmail: usuarioSistema[0].email || user.email || "",
          userName: usuarioSistema[0].nome || user.email || "Usuário",
          timestamp: Date.now(),
          expiry: Date.now() + (24 * 60 * 60 * 1000)
        }
        sessionStorage.setItem("sessao_empresa", JSON.stringify(sessao))
        localStorage.setItem("sessao_empresa", JSON.stringify(sessao))
        localStorage.setItem("operador", JSON.stringify({
          id: usuarioId,
          empresa_id: empId,
          nome: usuarioSistema[0].nome,
          email: usuarioSistema[0].email
        }))
      }
      
      return { empresaId: empId, userId: usuarioId, error: null }
    }
    
    // 4. Fallback: buscar via company_users
    const { data: companyUsers, error: companyError } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .eq("ativo", true)
      .limit(1)
    
    if (!companyError && companyUsers && companyUsers.length > 0 && companyUsers[0].empresa_id) {
      const empId = companyUsers[0].empresa_id
      
      // Salvar no sessionStorage
      if (typeof window !== "undefined") {
        const sessao = {
          empresaId: empId,
          userId: user.id,
          timestamp: Date.now()
        }
        sessionStorage.setItem("sessao_empresa", JSON.stringify(sessao))
      }
      
      return { empresaId: empId, userId: user.id, error: null }
    }
    
    // 5. Fallback: buscar via tabela operadores (compatibilidade)
    const { data: operadores, error: opError } = await supabase
      .from("operadores")
      .select("empresa_id, nome")
      .eq("id", user.id)
      .limit(1)
    
    if (!opError && operadores && operadores.length > 0 && operadores[0].empresa_id) {
      const empId = operadores[0].empresa_id
      
      // Salvar no sessionStorage
      if (typeof window !== "undefined") {
        const sessao = {
          empresaId: empId,
          userId: user.id,
          userName: operadores[0].nome,
          timestamp: Date.now()
        }
        sessionStorage.setItem("sessao_empresa", JSON.stringify(sessao))
      }
      
      return { empresaId: empId, userId: user.id, error: null }
    }
    
    // SEGURANCA: Limpar qualquer sessao antiga para evitar vazamento de dados
    if (typeof window !== "undefined") {
      localStorage.removeItem("sessao_empresa")
      sessionStorage.removeItem("sessao_empresa")
      localStorage.removeItem("operador")
    }
    
    return { empresaId: null, userId: user.id, error: "USUARIO_SEM_EMPRESA" }
    
  } catch (err: any) {
    return { empresaId: null, userId: null, error: err.message || "Erro desconhecido" }
  }
}

/**
 * Verifica se o usuario pode acessar dados da empresa
 * Retorna false se o usuario nao tem empresa vinculada
 */
export async function verificarAcessoEmpresa(): Promise<{
  temAcesso: boolean
  empresaId: string | null
  mensagem: string
}> {
  const { empresaId, error } = await getEmpresaId()
  
  if (!empresaId) {
    return {
      temAcesso: false,
      empresaId: null,
      mensagem: error === "USUARIO_SEM_EMPRESA" 
        ? "Seu usuário não está vinculado a nenhuma empresa. Entre em contato com o administrador."
        : error || "Erro ao verificar acesso"
    }
  }
  
  return {
    temAcesso: true,
    empresaId,
    mensagem: "OK"
  }
}

/**
 * Hook para usar em componentes React
 */
export function useEmpresaId() {
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  useEffect(() => {
    getEmpresaId().then(result => {
      setEmpresaId(result.empresaId)
      setUserId(result.userId)
      setError(result.error)
      setLoading(false)
    })
  }, [])
  
  return { empresaId, userId, loading, error }
}

/**
 * Hook COM PROTECAO - bloqueia acesso se usuario nao tem empresa
 * Retorna erroAcesso que pode ser usado para mostrar tela de erro
 */
export function useProtectedEmpresa() {
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [erroAcesso, setErroAcesso] = useState<string | null>(null)
  
  useEffect(() => {
    getEmpresaId().then(result => {
      if (result.empresaId) {
        setEmpresaId(result.empresaId)
        setUserId(result.userId)
      } else if (result.error === "USUARIO_SEM_EMPRESA") {
        setErroAcesso("Seu usuário não está vinculado a nenhuma empresa. Entre em contato com o administrador do sistema.")
      } else if (result.error) {
        setErroAcesso(result.error)
      }
      setLoading(false)
    })
  }, [])
  
  return { empresaId, userId, loading, erroAcesso }
}

/**
 * Limpa a sessão da empresa (usar no logout)
 */
export function limparSessaoEmpresa() {
  if (typeof window === "undefined") return
  
  sessionStorage.removeItem("sessao_empresa")
  localStorage.removeItem("operador")
  localStorage.removeItem("usuario_sistema")
  localStorage.removeItem("empresa")
  localStorage.removeItem("licenca")
}
