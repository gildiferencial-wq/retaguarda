// Re-export supabase browser client for convenience (singleton)
// Note: For server-side code, import directly from "./supabase-server"
export { createClient, createBrowserClient } from "@/lib/supabase/client"
