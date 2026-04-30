import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import FormaPagamentoForm from "@/components/formas-pagamento/forma-pagamento-form"

export default async function NovaFormaPagamentoPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  const { data: operador } = await supabase
    .from("operadores")
    .select("empresa_id, perm_edicao_cadastros")
    .eq("id", user.id)
    .single()

  if (!operador) redirect("/auth/login")
  if (!operador.perm_edicao_cadastros) redirect("/cadastros/formas-pagamento")

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900">Nova Forma de Pagamento</h1>
          <p className="text-sm text-gray-600">Cadastrar nova forma de recebimento</p>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <FormaPagamentoForm empresaId={operador.empresa_id} />
      </main>
    </div>
  )
}
