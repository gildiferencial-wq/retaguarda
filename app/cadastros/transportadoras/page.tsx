import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Plus, Edit, Truck } from "lucide-react"
import { PageLayout } from "@/components/layout/page-layout"

interface Transportadora {
  id: number
  codigo: number
  nome_razao_social: string
  fantasia: string | null
  cpf_cnpj: string
  telefone: string | null
  celular: string | null
  cidade: string | null
  uf: string | null
  ativo: boolean
}

async function fetchTransportadoras() {
  const supabase = await createClient()

  const { data, error } = await supabase.from("transportadoras").select("*").order("codigo", { ascending: true })

  if (error) {
    console.error("Erro ao buscar transportadoras:", error)
    return []
  }

  return data as Transportadora[]
}

export default async function TransportadorasPage() {
  const transportadoras = await fetchTransportadoras()

  return (
    <PageLayout
      title="Transportadoras"
      subtitle="Gerenciar cadastro de transportadoras"
      icon={<Truck className="h-8 w-8 text-primary" />}
      moduleIndex={0}
      submenuIndex={4}
    >
      <div className="flex justify-end mb-4">
        <Link href="/cadastros/transportadoras/novo">
          <Button className="bg-primary hover:bg-primary/90">
            <Plus className="mr-2 h-4 w-4" />
            Nova Transportadora
          </Button>
        </Link>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Código</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Razão Social</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Fantasia</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">CPF/CNPJ</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Telefone</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Cidade/UF</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Status</th>
                <th className="h-12 px-4 text-left align-middle font-medium text-muted-foreground">Ações</th>
              </tr>
            </thead>
            <tbody>
              {transportadoras.length === 0 ? (
                <tr>
                  <td colSpan={8} className="h-24 text-center text-muted-foreground">
                    Nenhuma transportadora cadastrada.
                  </td>
                </tr>
              ) : (
                transportadoras.map((transportadora) => (
                  <tr key={transportadora.id} className="border-b hover:bg-muted/50 transition-colors">
                    <td className="p-4 font-medium">{transportadora.codigo}</td>
                    <td className="p-4">{transportadora.nome_razao_social}</td>
                    <td className="p-4">{transportadora.fantasia || "-"}</td>
                    <td className="p-4">{transportadora.cpf_cnpj}</td>
                    <td className="p-4">{transportadora.celular || transportadora.telefone || "-"}</td>
                    <td className="p-4">
                      {transportadora.cidade ? `${transportadora.cidade}/${transportadora.uf}` : "-"}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                          transportadora.ativo
                            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        }`}
                      >
                        {transportadora.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="p-4">
                      <Link href={`/cadastros/transportadoras/${transportadora.id}/editar`}>
                        <Button variant="ghost" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </PageLayout>
  )
}
