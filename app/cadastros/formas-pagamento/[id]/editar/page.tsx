import { redirect, notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import FormaPagamentoForm from "@/components/formas-pagamento/forma-pagamento-form"

export default async function EditarFormaPagamentoPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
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

  const { data: formaPagamento } = await supabase
    .from("formas_pagamento")
    .select("*")
    .eq("id", id)
    .eq("empresa_id", operador.empresa_id)
    .single()

  if (!formaPagamento) notFound()

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <h1 className="text-2xl font-bold text-gray-900">Editar Forma de Pagamento</h1>
          <p className="text-sm text-gray-600">Alterar configuracoes de {formaPagamento.descricao}</p>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <FormaPagamentoForm empresaId={operador.empresa_id} formaPagamento={formaPagamento} />
      </main>
    </div>
  )
}
