import { createBrowserClient as _createBrowserClient } from "@supabase/ssr"

export function createClient() {
  return _createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )
}

// Alias - accepts optional args for backward compat, but always uses env vars
export function createBrowserClient(_url?: string, _key?: string) {
  return createClient()
}
