import { createBrowserClient as _createBrowserClient } from "@supabase/ssr"
import {
  SUPABASE_BUILD_PLACEHOLDER_ANON_KEY,
  SUPABASE_BUILD_PLACEHOLDER_URL,
  tryGetSupabaseAnonKey,
  tryGetSupabaseUrl,
} from "@/lib/supabase/config"

let browserClient: ReturnType<typeof _createBrowserClient> | null = null

function resolveBrowserSupabaseCredentials(): { url: string; anonKey: string } {
  const url = tryGetSupabaseUrl()
  const anonKey = tryGetSupabaseAnonKey()
  if (url && anonKey) return { url, anonKey }
  if (typeof window === "undefined") {
    return {
      url: SUPABASE_BUILD_PLACEHOLDER_URL,
      anonKey: SUPABASE_BUILD_PLACEHOLDER_ANON_KEY,
    }
  }
  throw new Error(
    "Configure NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY no ambiente.",
  )
}

export function createClient() {
  if (!browserClient) {
    const { url, anonKey } = resolveBrowserSupabaseCredentials()
    browserClient = _createBrowserClient(url, anonKey)
  }
  return browserClient
}

// Alias - accepts optional args for backward compat, but always uses env vars
export function createBrowserClient(_url?: string, _key?: string) {
  return createClient()
}
