import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { PDVInterface } from "@/components/pdv/pdv-interface"

export default async function PDVPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  // IMPORTANTE: Buscar a empresa do usuario atraves da tabela usuarios_sistema (PRINCIPAL)
  // Isso garante que o usuario so acesse dados da empresa vinculada a ele
  let empresa: any = null
  let operador: any = null

  // 1. PRINCIPAL: Buscar via usuarios_sistema (onde usuarios sao cadastrados)
  const { data: usuarioSistema } = await supabase
    .from("usuarios_sistema")
    .select("empresa_id, nome, email")
    .eq("id", user.id)
    .maybeSingle()

  if (usuarioSistema?.empresa_id) {
    // Buscar empresa separadamente
    const { data: empresaData } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", usuarioSistema.empresa_id)
      .maybeSingle()
    
    empresa = empresaData

    // Buscar operador DESTA empresa especifica
    const { data: opDaEmpresa } = await supabase
      .from("operadores")
      .select("*, empresas(*), filiais(*)")
      .eq("auth_user_id", user.id)
      .eq("empresa_id", usuarioSistema.empresa_id)
      .maybeSingle()

    if (opDaEmpresa) {
      operador = opDaEmpresa
    }
  } else {
    // 2. Fallback: Buscar via company_users
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("*")
      .eq("user_id", user.id)
      .eq("ativo", true)
      .maybeSingle()

    if (companyUser?.empresa_id) {
      const { data: empresaData } = await supabase
        .from("empresas")
        .select("*")
        .eq("id", companyUser.empresa_id)
        .maybeSingle()
      
      empresa = empresaData

      const { data: opDaEmpresa } = await supabase
        .from("operadores")
        .select("*, empresas(*), filiais(*)")
        .eq("auth_user_id", user.id)
        .eq("empresa_id", companyUser.empresa_id)
        .maybeSingle()

      if (opDaEmpresa) {
        operador = opDaEmpresa
      }
    } else {
      // 3. Fallback: Buscar pelo operador antigo
      const { data: opByAuth } = await supabase
        .from("operadores")
        .select("*, empresas(*), filiais(*)")
        .eq("auth_user_id", user.id)
        .maybeSingle()

      if (opByAuth) {
        operador = opByAuth
        empresa = opByAuth.empresas
      }
    }
  }

  // Se ainda nao tem empresa, ERRO - nao buscar primeira empresa aleatoria!
  // Isso evita que usuarios vejam dados de outras empresas
  if (!empresa) {
    console.error("Usuario sem empresa vinculada:", user.id, user.email)
    redirect("/dashboard?error=empresa_nao_encontrada")
  }

  // Buscar formas de pagamento DA EMPRESA CORRETA
  const { data: formasPagamento } = await supabase
    .from("formas_pagamento")
    .select("*")
    .eq("empresa_id", empresa.id)
    .eq("ativo", true)
    .order("descricao")

  // O PDV agora mostrará a tela de login de operador
  // Passamos a empresa obrigatoriamente para validar o operador
  return (
    <PDVInterface
      operadorInicial={operador}
      empresaInicial={empresa}
      formasPagamento={formasPagamento || []}
    />
  )
}
