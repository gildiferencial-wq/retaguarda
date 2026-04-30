import { NextResponse } from "next/server"

export async function GET() {
  // URL do App de Vendas - usa variável de ambiente se disponível
  const appVendasUrl =
    process.env.NEXT_PUBLIC_APP_VENDAS_URL || `${process.env.NEXT_PUBLIC_APP_URL || ""}/app-vendas/login`

  // Se tiver URL externa configurada, redireciona direto
  if (process.env.NEXT_PUBLIC_APP_VENDAS_URL) {
    return NextResponse.redirect(process.env.NEXT_PUBLIC_APP_VENDAS_URL)
  }

  // Fallback: redireciona para app-vendas/login do mesmo projeto
  return NextResponse.redirect(
    new URL(
      "/app-vendas/login",
      process.env.NEXT_PUBLIC_APP_URL || "https://v0-supermarket-pos-system-snowy.vercel.app",
    ),
  )
}
