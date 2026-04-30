"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function RelatoriosRedirectPage() {
  const router = useRouter()
  
  useEffect(() => {
    router.replace("/estoques/relatorios/posicao-estoques")
  }, [router])

  return (
    <div className="flex h-screen items-center justify-center">
      <p className="text-slate-500">Redirecionando...</p>
    </div>
  )
}
