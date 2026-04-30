"use server"

import { createClient } from "@/lib/supabase/server"
import bcrypt from "bcryptjs"

export async function validarUsuarioLiberacao(
  email: string,
  senha: string,
  empresaId: string
): Promise<{ success: boolean; usuario?: any; error?: string }> {
  const supabase = await createClient()

  // Buscar usuário na tabela usuarios_sistema pelo email
  const { data: usuario, error } = await supabase
    .from("usuarios_sistema")
    .select("*")
    .eq("email", email)
    .eq("ativo", true)
    .single()

  if (error || !usuario) {
    return { success: false, error: "Usuário não encontrado" }
  }

  // Validar senha com bcrypt
  const senhaValida = await bcrypt.compare(senha, usuario.senha_hash || "")

  if (!senhaValida) {
    return { success: false, error: "Senha incorreta" }
  }

  // Verificar permissão: nivel_acesso >= 3 (Gerencial ou Diretoria) pode liberar pedidos
  if (usuario.nivel_acesso < 3) {
    return { success: false, error: "Usuário não tem permissão para liberar pedidos" }
  }

  return { success: true, usuario }
}
