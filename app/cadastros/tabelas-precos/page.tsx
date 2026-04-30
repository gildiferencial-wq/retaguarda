import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PlusCircle, Building2 } from "lucide-react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"

export const dynamic = "force-dynamic"

async function getEmpresaId(supabase: any) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) return null

  // Tentar buscar de company_users primeiro
  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", session.user.id)
    .maybeSingle()

  if (companyUser?.empresa_id) return companyUser.empresa_id

  // Fallback para operadores
  const { data: operador } = await supabase
    .from("operadores")
    .select("empresa_id")
    .eq("id", session.user.id)
    .maybeSingle()

  return operador?.empresa_id || null
}

async function fetchTabelasPrecos() {
  const supabase = await createClient()
  
  const empresaId = await getEmpresaId(supabase)
  if (!empresaId) {
    console.error("Empresa nao identificada")
    return []
  }

  const { data, error } = await supabase
    .from("tabelas_precos")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("codigo", { ascending: true })

  if (error) {
    console.error("Erro ao buscar tabelas de preços:", error)
    return []
  }

  return data || []
}

export default async function TabelasPrecosPage() {
  const tabelas = await fetchTabelasPrecos()

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Building2 className="h-8 w-8" />
              Tabelas de Preços
            </h1>
            <p className="text-muted-foreground mt-1">Gerencie as tabelas de preços para diferentes lojas</p>
          </div>
          <div className="flex gap-2">
            <Button asChild>
              <Link href="/cadastros/tabelas-precos/novo">
                <PlusCircle className="mr-2 h-4 w-4" />
                Nova Tabela
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard?module=0&level=submenus&submenu=16">Voltar ao Dashboard</Link>
            </Button>
          </div>
        </div>

        {/* Lista */}
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right">% Acréscimo/Desconto</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tabelas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Nenhuma tabela de preços cadastrada
                  </TableCell>
                </TableRow>
              ) : (
                tabelas.map((tabela) => (
                  <TableRow key={tabela.id}>
                    <TableCell className="font-mono">{tabela.codigo}</TableCell>
                    <TableCell className="font-medium">{tabela.nome}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{tabela.descricao || "-"}</TableCell>
                    <TableCell className="text-right">
                      <span
                        className={
                          tabela.percentual_acrescimo > 0
                            ? "text-red-600"
                            : tabela.percentual_acrescimo < 0
                              ? "text-green-600"
                              : ""
                        }
                      >
                        {tabela.percentual_acrescimo > 0 ? "+" : ""}
                        {tabela.percentual_acrescimo}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant={tabela.ativo ? "default" : "secondary"}>
                        {tabela.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/cadastros/tabelas-precos/${tabela.id}/editar`}>Editar</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
