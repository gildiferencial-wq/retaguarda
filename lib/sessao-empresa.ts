"use client"

import { createBrowserClient } from "@/lib/supabase/client"

const SESSAO_KEY = "sessao_empresa"
const SESSAO_EXPIRY_HOURS = 24 // Sessão válida por 24 horas

interface SessaoEmpresa {
  empresaId: string
  empresaNome: string
  userId: string
  userEmail: string
  userName: string
  timestamp: number
  expiry: number
}

/**
 * Salva a sessão da empresa no localStorage (persiste mesmo fechando o navegador)
 * A sessão expira após 24 horas de inatividade
 */
export function salvarSessaoEmpresa(sessao: Omit<SessaoEmpresa, "timestamp" | "expiry">) {
  if (typeof window === "undefined") return
  
  const agora = Date.now()
  const sessaoCompleta: SessaoEmpresa = {
    ...sessao,
    timestamp: agora,
    expiry: agora + (SESSAO_EXPIRY_HOURS * 60 * 60 * 1000) // 24 horas
  }
  
  // Salvar no localStorage (persiste entre sessões do navegador)
  localStorage.setItem(SESSAO_KEY, JSON.stringify(sessaoCompleta))
  
  // Também salva no sessionStorage para acesso mais rápido na mesma aba
  sessionStorage.setItem(SESSAO_KEY, JSON.stringify(sessaoCompleta))
  
  // Manter compatibilidade com outros componentes que usam esses itens
  localStorage.setItem("empresa", JSON.stringify({ id: sessao.empresaId, razao_social: sessao.empresaNome }))
  localStorage.setItem("operador", JSON.stringify({ 
    id: sessao.userId, 
    empresa_id: sessao.empresaId, 
    nome: sessao.userName,
    email: sessao.userEmail 
  }))
}

/**
 * Renova o timestamp da sessão (chamar em cada navegação)
 */
export function renovarSessao() {
  if (typeof window === "undefined") return
  
  const sessao = getSessaoEmpresa()
  if (sessao) {
    salvarSessaoEmpresa({
      empresaId: sessao.empresaId,
      empresaNome: sessao.empresaNome,
      userId: sessao.userId,
      userEmail: sessao.userEmail,
      userName: sessao.userName
    })
  }
}

/**
 * Recupera a sessão da empresa (tenta sessionStorage primeiro, depois localStorage)
 * Verifica se a sessão não expirou
 */
export function getSessaoEmpresa(): SessaoEmpresa | null {
  if (typeof window === "undefined") return null
  
  // 1. Tentar sessionStorage primeiro (mais rápido para mesma aba)
  let sessaoStr = sessionStorage.getItem(SESSAO_KEY)
  
  // 2. Se não tem no sessionStorage, tentar localStorage
  if (!sessaoStr) {
    sessaoStr = localStorage.getItem(SESSAO_KEY)
    
    // Se encontrou no localStorage, copiar para sessionStorage
    if (sessaoStr) {
      sessionStorage.setItem(SESSAO_KEY, sessaoStr)
    }
  }
  
  if (!sessaoStr) return null
  
  try {
    const sessao = JSON.parse(sessaoStr) as SessaoEmpresa
    
    // Verificar se a sessão expirou
    if (sessao.expiry && Date.now() > sessao.expiry) {
      limparSessaoEmpresa()
      return null
    }
    
    return sessao
  } catch {
    return null
  }
}

/**
 * Limpa a sessão da empresa (usado no logout)
 */
export function limparSessaoEmpresa() {
  if (typeof window === "undefined") return
  
  // Limpar de ambos os storages
  sessionStorage.removeItem(SESSAO_KEY)
  localStorage.removeItem(SESSAO_KEY)
  
  // Limpar itens de compatibilidade
  localStorage.removeItem("empresa")
  localStorage.removeItem("operador")
  localStorage.removeItem("licenca")
}

/**
 * Verifica se há sessão válida e retorna o empresaId
 * Esta é a função PRINCIPAL que deve ser usada em todo o sistema
 */
export async function getEmpresaIdSeguro(): Promise<{
  empresaId: string | null
  userId: string | null
  userName: string | null
  empresaNome: string | null
  error: string | null
}> {
  // 1. Primeiro, tentar da sessão salva (mais rápido)
  const sessao = getSessaoEmpresa()
  if (sessao && sessao.empresaId && sessao.userId) {
    return {
      empresaId: sessao.empresaId,
      userId: sessao.userId,
      userName: sessao.userName,
      empresaNome: sessao.empresaNome,
      error: null
    }
  }
  
  // 2. Se não tem sessão, buscar do Supabase Auth e criar sessão
  try {
    const supabase = createBrowserClient()
    
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      limparSessaoEmpresa()
      return { empresaId: null, userId: null, userName: null, empresaNome: null, error: "Usuário não autenticado" }
    }
    
    // Buscar na tabela usuarios_sistema (PRINCIPAL)
    const { data: usuarioSistema, error: usError } = await supabase
      .from("usuarios_sistema")
      .select("empresa_id, nome, email")
      .eq("id", user.id)
      .limit(1)
    
    if (!usError && usuarioSistema && usuarioSistema.length > 0 && usuarioSistema[0].empresa_id) {
      const empId = usuarioSistema[0].empresa_id
      
      // Buscar nome da empresa
      const { data: empresa } = await supabase
        .from("empresas")
        .select("razao_social, nome_fantasia")
        .eq("id", empId)
        .single()
      
      const empresaNome = empresa?.razao_social || empresa?.nome_fantasia || "Empresa"
      
      // Salvar sessão para não precisar buscar novamente
      salvarSessaoEmpresa({
        empresaId: empId,
        empresaNome,
        userId: user.id,
        userEmail: usuarioSistema[0].email || user.email || "",
        userName: usuarioSistema[0].nome || user.email || "Usuário"
      })
      
      return {
        empresaId: empId,
        userId: user.id,
        userName: usuarioSistema[0].nome,
        empresaNome,
        error: null
      }
    }
    
    // Fallback: company_users
    const { data: companyUsers } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .eq("ativo", true)
      .limit(1)
    
    if (companyUsers && companyUsers.length > 0 && companyUsers[0].empresa_id) {
      const empId = companyUsers[0].empresa_id
      
      const { data: empresa } = await supabase
        .from("empresas")
        .select("razao_social, nome_fantasia")
        .eq("id", empId)
        .single()
      
      const empresaNome = empresa?.razao_social || empresa?.nome_fantasia || "Empresa"
      
      salvarSessaoEmpresa({
        empresaId: empId,
        empresaNome,
        userId: user.id,
        userEmail: user.email || "",
        userName: user.email || "Usuário"
      })
      
      return {
        empresaId: empId,
        userId: user.id,
        userName: user.email || null,
        empresaNome,
        error: null
      }
    }
    
    // Fallback: operadores
    const { data: operadores } = await supabase
      .from("operadores")
      .select("empresa_id, nome")
      .eq("id", user.id)
      .limit(1)
    
    if (operadores && operadores.length > 0 && operadores[0].empresa_id) {
      const empId = operadores[0].empresa_id
      
      const { data: empresa } = await supabase
        .from("empresas")
        .select("razao_social, nome_fantasia")
        .eq("id", empId)
        .single()
      
      const empresaNome = empresa?.razao_social || empresa?.nome_fantasia || "Empresa"
      
      salvarSessaoEmpresa({
        empresaId: empId,
        empresaNome,
        userId: user.id,
        userEmail: user.email || "",
        userName: operadores[0].nome || user.email || "Usuário"
      })
      
      return {
        empresaId: empId,
        userId: user.id,
        userName: operadores[0].nome || null,
        empresaNome,
        error: null
      }
    }
    
    return { empresaId: null, userId: user.id, userName: null, empresaNome: null, error: "Usuário sem empresa vinculada" }
    
  } catch (err: any) {
    return { empresaId: null, userId: null, userName: null, empresaNome: null, error: err.message || "Erro desconhecido" }
  }
}

/**
 * Hook React para usar em componentes
 */
import { useState, useEffect, useCallback } from "react"

export function useSessaoEmpresa() {
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const carregarSessao = useCallback(async () => {
    setLoading(true)
    const result = await getEmpresaIdSeguro()
    setEmpresaId(result.empresaId)
    setUserId(result.userId)
    setUserName(result.userName)
    setEmpresaNome(result.empresaNome)
    setError(result.error)
    setLoading(false)
  }, [])
  
  useEffect(() => {
    carregarSessao()
  }, [carregarSessao])
  
  return { 
    empresaId, 
    userId, 
    userName, 
    empresaNome, 
    loading, 
    error,
    recarregar: carregarSessao 
  }
}
