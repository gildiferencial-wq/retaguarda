import type React from "react"

export default function CadastrosLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Não fazer verificação de auth aqui - deixar para as páginas individuais
  // O redirecionamento no servidor estava causando loop de login
  return <>{children}</>
}
