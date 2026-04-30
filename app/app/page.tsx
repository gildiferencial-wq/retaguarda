import { redirect } from "next/navigation"

// Rota curta para o App de Vendas
// Acesso: /app -> redireciona para /app-vendas/login
export default function AppRedirectPage() {
  redirect("/app-vendas/login")
}
