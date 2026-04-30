"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import type { Operador } from "@/lib/auth"

interface CheckPermissionProps {
  children: React.ReactNode
  permission?: keyof Operador
  nivelMinimo?: "GERENTE" | "SUPERVISOR" | "OPERADOR"
  fallback?: React.ReactNode
}

export function CheckPermission({ children, permission, nivelMinimo, fallback = null }: CheckPermissionProps) {
  const [hasPermission, setHasPermission] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const verificar = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setHasPermission(false)
        setLoading(false)
        return
      }

      const { data: operador } = await supabase.from("operadores").select("*").eq("id", user.id).single()

      if (!operador) {
        setHasPermission(false)
        setLoading(false)
        return
      }

      // Verificar nível de acesso
      if (nivelMinimo) {
        const niveis = { OPERADOR: 1, SUPERVISOR: 2, GERENTE: 3 }
        const nivelOperador = niveis[operador.nivel_acesso as keyof typeof niveis]
        const nivelRequerido = niveis[nivelMinimo]

        if (nivelOperador >= nivelRequerido) {
          setHasPermission(true)
        } else {
          setHasPermission(false)
        }
      }
      // Verificar permissão específica
      else if (permission) {
        setHasPermission(!!operador[permission])
      }
      // Se não especificou nada, libera
      else {
        setHasPermission(true)
      }

      setLoading(false)
    }

    verificar()
  }, [permission, nivelMinimo])

  if (loading) {
    return null
  }

  if (!hasPermission) {
    return <>{fallback}</>
  }

  return <>{children}</>
}
