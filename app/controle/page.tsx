"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function ControlePage() {
  const router = useRouter()

  useEffect(() => {
    // Redireciona para o dashboard principal
    router.replace("/dashboard")
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Redirecionando para o sistema...</p>
      </div>
    </div>
  )
}
