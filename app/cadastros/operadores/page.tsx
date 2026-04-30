import { redirect } from "next/navigation"
import { getUser } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Plus, Users } from "lucide-react"
import Link from "next/link"
import { PageLayout } from "@/components/layout/page-layout"
import { OperadorCard } from "@/components/operadores/operador-card"

export default async function OperadoresPage() {
  const user = await getUser()
  if (!user) redirect("/auth/login")

  const supabase = await createClient()
  const { data: operador } = await supabase.from("operadores").select("*, empresas(*)").eq("id", user.id).single()

  if (!operador) redirect("/auth/login")

  const { data: operadores } = await supabase
    .from("operadores")
    .select("*")
    .eq("empresa_id", operador.empresa_id)
    .order("nome")

  return (
    <PageLayout
      title="Operadores do Sistema"
      subtitle="Gerenciar usuarios e permissoes"
      icon={<Users className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={11}
    >
      <div className="flex justify-end mb-6">
        <Link href="/cadastros/operadores/novo">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Novo Operador
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {operadores?.map((op) => (
          <OperadorCard key={op.id} operador={op} />
        ))}
      </div>

      {(!operadores || operadores.length === 0) && (
        <Card className="p-12 text-center">
          <Users className="mx-auto h-12 w-12 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-semibold">Nenhum operador cadastrado</h3>
          <p className="mt-2 text-sm text-muted-foreground">Comece adicionando o primeiro operador do sistema</p>
          <Link href="/cadastros/operadores/novo">
            <Button className="mt-4">
              <Plus className="mr-2 h-4 w-4" />
              Adicionar Operador
            </Button>
          </Link>
        </Card>
      )}
    </PageLayout>
  )
}
