import { createClient, type SupabaseClient } from "@supabase/supabase-js"
import {
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  tryGetSupabaseServiceRoleKey,
  tryGetSupabaseUrl,
} from "@/lib/supabase/config"

const adminClientOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
} as const

// Cliente admin com service_role_key - bypassa RLS
// Usar APENAS no servidor para operacoes administrativas
export function createAdminClient(): SupabaseClient {
  const supabaseUrl = getSupabaseUrl()
  const supabaseServiceKey = getSupabaseServiceRoleKey()

  return createClient(supabaseUrl, supabaseServiceKey, adminClientOptions)
}

/** Para rotas que precisam compilar sem .env (ex.: `next build` em CI); retorna null se faltar URL ou service key. */
export function tryCreateAdminClient(): SupabaseClient | null {
  const supabaseUrl = tryGetSupabaseUrl()
  const supabaseServiceKey = tryGetSupabaseServiceRoleKey()
  if (!supabaseUrl || !supabaseServiceKey) return null
  return createClient(supabaseUrl, supabaseServiceKey, adminClientOptions)
}
