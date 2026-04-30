/** Placeholders só para compilar/prerender sem .env — nunca use em produção real. */
export const SUPABASE_BUILD_PLACEHOLDER_URL = "https://build-placeholder.invalid"
export const SUPABASE_BUILD_PLACEHOLDER_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIn0.build-placeholder"

/** `next build` define esta fase; `next dev` / `next start` normalmente não. */
export function isNextProductionBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build"
}

function readEnv(...keys: string[]): string | undefined {
  for (const key of keys) {
    const value = process.env[key]
    if (value && value.trim().length > 0) {
      return value
    }
  }
  return undefined
}

export function tryGetSupabaseUrl(): string | undefined {
  return readEnv("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL")
}

export function getSupabaseUrl(): string {
  const value = tryGetSupabaseUrl()
  if (!value) {
    throw new Error("Supabase URL não configurada (NEXT_PUBLIC_SUPABASE_URL/SUPABASE_URL)")
  }
  return value
}

export function tryGetSupabaseAnonKey(): string | undefined {
  return readEnv(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  )
}

export function getSupabaseAnonKey(): string {
  const value = tryGetSupabaseAnonKey()
  if (!value) {
    throw new Error(
      "Supabase anon key não configurada (NEXT_PUBLIC_SUPABASE_ANON_KEY/SUPABASE_ANON_KEY)",
    )
  }
  return value
}

export function tryGetSupabaseServiceRoleKey(): string | undefined {
  return readEnv("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SERVICE_KEY", "SUPABASE_SECRET_KEY")
}

export function getSupabaseServiceRoleKey(): string {
  const value = tryGetSupabaseServiceRoleKey()
  if (!value) {
    throw new Error(
      "Supabase service key não configurada (SUPABASE_SERVICE_ROLE_KEY/SUPABASE_SERVICE_KEY)",
    )
  }
  return value
}
