"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

export default function AppInventarioPage() {
  const router = useRouter()

  useEffect(() => {
    router.push("/app-inventario/login")
  }, [router])

  return null
}
