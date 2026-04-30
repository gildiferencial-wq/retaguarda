import { createServerClient } from "@supabase/ssr"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import {
  SUPABASE_BUILD_PLACEHOLDER_ANON_KEY,
  SUPABASE_BUILD_PLACEHOLDER_URL,
  getSupabaseAnonKey,
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  isNextProductionBuildPhase,
  tryGetSupabaseAnonKey,
  tryGetSupabaseUrl,
} from "@/lib/supabase/config"

// Cliente administrativo (bypassa RLS) - criado sob demanda
let _adminClient: ReturnType<typeof createSupabaseClient> | null = null

export function getAdminClient() {
  if (!_adminClient) {
    const supabaseUrl = getSupabaseUrl()
    const supabaseServiceKey = getSupabaseServiceRoleKey()

    _adminClient = createSupabaseClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })
  }
  return _adminClient
}

// Alias para compatibilidade
export const adminClient = {
  from: (table: string) => getAdminClient().from(table),
  auth: {
    getUser: () => getAdminClient().auth.getUser()
  }
}

function resolveServerAnonCredentials(): { url: string; anonKey: string } {
  const url = tryGetSupabaseUrl()
  const anonKey = tryGetSupabaseAnonKey()
  if (url && anonKey) return { url, anonKey }
  if (isNextProductionBuildPhase()) {
    return {
      url: SUPABASE_BUILD_PLACEHOLDER_URL,
      anonKey: SUPABASE_BUILD_PLACEHOLDER_ANON_KEY,
    }
  }
  return { url: getSupabaseUrl(), anonKey: getSupabaseAnonKey() }
}

export async function createClient() {
  const { url, anonKey } = resolveServerAnonCredentials()

  const cookieStore = await cookies()
  type MutableCookieStore = {
    set(name: string, value: string, options?: Record<string, unknown>): void
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          const mutableStore = cookieStore as unknown as MutableCookieStore
          for (const { name, value, options } of cookiesToSet) {
            mutableStore.set(name, value, options as Record<string, unknown> | undefined)
          }
        } catch {
          // setAll pode falhar em Server Components (somente leitura)
        }
      },
    },
  })
}
