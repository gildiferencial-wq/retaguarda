import { createClient } from "@supabase/supabase-js"

// Cliente admin com service_role_key - bypassa RLS
// Usar APENAS no servidor para operacoes administrativas
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  // Tentar diferentes nomes de variavel para service key
  const supabaseServiceKey = 
    process.env.SUPABASE_SERVICE_ROLE_KEY || 
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error("[v0] Admin Client - URL:", supabaseUrl ? "OK" : "FALTA")
    console.error("[v0] Admin Client - Key:", supabaseServiceKey ? "OK" : "FALTA")
    throw new Error("Variaveis de ambiente Supabase Admin nao configuradas")
  }

  return createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
