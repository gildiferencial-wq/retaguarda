"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export async function loginAction(formData: FormData) {
  const email = (formData.get("email") as string)?.trim()?.toLowerCase()
  const password = (formData.get("password") as string)?.trim()

  if (!email || !password) {
    return { error: "Preencha email e senha" }
  }

  try {
    const supabase = await createClient()

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      if (error.message.includes("Invalid login credentials")) {
        return { error: "Email ou senha incorretos. Verifique suas credenciais." }
      }
      if (error.message.includes("Failed to fetch")) {
        return { error: "Erro de conexao. Verifique sua internet e tente novamente." }
      }
      return { error: error.message }
    }
  } catch (e: any) {
    if (e?.message?.includes("Failed to fetch")) {
      return { error: "Erro de conexao com o servidor. Tente novamente em alguns segundos." }
    }
    return { error: "Erro inesperado. Tente novamente." }
  }

  // Retorna sucesso para o cliente limpar o localStorage antes do redirect
  return { success: true, clearStorage: true }
}
