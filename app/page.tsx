import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export default async function HomePage() {
  let shouldRedirectToDashboard = false

  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      shouldRedirectToDashboard = true
    }
  } catch {
    // Erro ao verificar auth - redireciona para login
  }

  if (shouldRedirectToDashboard) {
    redirect("/dashboard")
  }

  redirect("/auth/login")
}
