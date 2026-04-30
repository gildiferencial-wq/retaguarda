import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Edit, Trash2, CreditCard } from "lucide-react"
import Link from "next/link"
import { PageLayout } from "@/components/layout/page-layout"

async function fetchCartoes() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("cartoes_credito")
    .select("*, bandeiras_cartao(nome)")
    .order("codigo", { ascending: true })

  if (error) {
    console.error("Erro ao buscar cartões:", error)
    return []
  }

  return data || []
}

export default async function CartoesPage() {
  const cartoes = await fetchCartoes()

  return (
    <PageLayout
      title="Cartões de Crédito/Débito"
      subtitle="Gerenciar cartões e bandeiras"
      icon={<CreditCard className="h-6 w-6" />}
      moduleIndex={0}
      submenuIndex={14}
    >
      <div className="flex justify-end mb-4">
        <Link href="/cadastros/cartoes-credito/novo">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Novo Cartão
          </Button>
        </Link>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Código</TableHead>
            <TableHead>Cód. Cartão</TableHead>
            <TableHead>Nome</TableHead>
            <TableHead>Bandeira</TableHead>
            <TableHead>Taxa Admin (%)</TableHead>
            <TableHead>Prazo Pgto (dias)</TableHead>
            <TableHead>Fidelidade</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cartoes.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="text-center text-muted-foreground">
                Nenhum cartão cadastrado
              </TableCell>
            </TableRow>
          ) : (
            cartoes.map((cartao) => (
              <TableRow key={cartao.id}>
                <TableCell>{cartao.codigo}</TableCell>
                <TableCell>{cartao.cod_cartao}</TableCell>
                <TableCell>{cartao.nome_cartao}</TableCell>
                <TableCell>{cartao.bandeiras_cartao?.nome || "-"}</TableCell>
                <TableCell>{cartao.taxa_administracao}%</TableCell>
                <TableCell>{cartao.prazo_pagamento_dias}</TableCell>
                <TableCell>{cartao.cartao_fidelidade ? "Sim" : "Não"}</TableCell>
                <TableCell>
                  <span
                    className={`px-2 py-1 rounded text-xs ${cartao.ativo ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}
                  >
                    {cartao.ativo ? "Ativo" : "Inativo"}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm">
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </PageLayout>
  )
}
