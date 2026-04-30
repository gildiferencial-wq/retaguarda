import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Plus, CreditCard, DollarSign, Pencil } from "lucide-react"
import { PageLayout } from "@/components/layout/page-layout"

export default async function FormasPagamentoPage() {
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

  const { data: formasPagamento } = await supabase
    .from("formas_pagamento")
    .select("*")
    .eq("empresa_id", operador.empresa_id)
    .eq("ativo", true)
    .order("descricao")

  return (
    <PageLayout
      title="Formas de Pagamento"
      subtitle="Gerenciar formas de recebimento"
      icon={<CreditCard className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={13}
    >
      <div className="flex justify-end mb-6">
        {operador.perm_edicao_cadastros && (
          <Button asChild>
            <Link href="/cadastros/formas-pagamento/novo">
              <Plus className="mr-2 h-4 w-4" />
              Nova Forma
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {formasPagamento?.map((forma) => {
          const Icon = forma.tipo.includes("CARTAO") ? CreditCard : DollarSign
          return (
            <Card key={forma.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
                      <Icon className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <CardTitle className="text-base">{forma.descricao}</CardTitle>
                      <p className="text-xs text-gray-500">{forma.codigo}</p>
                    </div>
                  </div>
                  {operador.perm_edicao_cadastros && (
                    <Button variant="ghost" size="icon" asChild>
                      <Link href={`/cadastros/formas-pagamento/${forma.id}/editar`}>
                        <Pencil className="h-4 w-4 text-gray-500" />
                      </Link>
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-600">Tipo:</span>
                  <Badge variant="outline">{forma.tipo.replace("_", " ")}</Badge>
                </div>
                {forma.usa_tef && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">TEF:</span>
                    <Badge className="bg-green-100 text-green-700">Ativo</Badge>
                  </div>
                )}
                {forma.permite_troco && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Troco:</span>
                    <Badge className="bg-blue-100 text-blue-700">Sim</Badge>
                  </div>
                )}
                {forma.taxa_operacional > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Taxa:</span>
                    <span className="text-sm font-medium">{Number(forma.taxa_operacional).toFixed(2)}%</span>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {(!formasPagamento || formasPagamento.length === 0) && (
        <Card>
          <CardContent className="py-12 text-center">
            <CreditCard className="mx-auto mb-4 h-12 w-12 text-gray-400" />
            <p className="text-gray-600">Nenhuma forma de pagamento cadastrada</p>
            {operador.perm_edicao_cadastros && (
              <Button asChild className="mt-4">
                <Link href="/cadastros/formas-pagamento/novo">Cadastrar primeira forma</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </PageLayout>
  )
}
