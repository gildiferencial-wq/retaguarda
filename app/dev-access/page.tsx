"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { salvarSessaoEmpresa } from "@/lib/sessao-empresa"

export default function DevAccessPage() {
  const router = useRouter()

  useEffect(() => {
    // Salvar sessão da Masystem diretamente
    salvarSessaoEmpresa({
      empresaId: "dd087007-8e7e-43ff-ad80-0a232a74fec1",
      empresaNome: "MASYSTEM INFORMATICA LTDA",
      userId: "ac5fa73b-a2f1-429a-b2a4-530b2509e4b1",
      userEmail: "gibasah@outlook.com",
      userName: "Administrador"
    })

    // Redirecionar para o dashboard
    router.push("/dashboard")
  }, [router])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Acesso Desenvolvedor</h1>
        <p>Redirecionando para o painel Masystem...</p>
      </div>
    </div>
  )
}
