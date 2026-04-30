import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { EmitirNFCeInterface } from "@/components/fiscal/emitir-nfce-interface"

export default async function EmitirNFCePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  const { data: operador } = await supabase.from("operadores").select("*, empresas(*)").eq("id", user.id).single()

  if (!operador || operador.nivel_acesso === "OPERADOR") {
    redirect("/dashboard")
  }

  // Buscar vendas finalizadas sem NFCe
  const { data: vendas } = await supabase
    .from("vendas")
    .select("*, operadores(nome), vendas_itens(*), vendas_pagamentos(*, formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(*))")
    .eq("empresa_id", operador.empresa_id)
    .eq("status", "FINALIZADO")
    .is("nfce_status", null)
    .order("data_venda", { ascending: false })
    .limit(50)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Emitir NFCe</h1>
            <p className="text-sm text-gray-600">Vendas pendentes de emissão fiscal</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/fiscal">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <EmitirNFCeInterface vendas={vendas || []} empresa={operador.empresas} />
      </main>
    </div>
  )
}
