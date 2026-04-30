import { createClient } from "@/lib/supabase/server"
import { Plus, Pencil, ArrowLeft } from "lucide-react"
import Link from "next/link"

export default async function TiposMovimentacaoPage() {
  const supabase = await createClient()

  const { data: tipos } = await supabase.from("tipos_movimentacao").select("*").order("codigo", { ascending: true })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/estoques"
            className="inline-flex items-center justify-center w-9 h-9 rounded-md border bg-card hover:bg-muted transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="sr-only">Voltar</span>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold text-foreground">Tipos de Movimentação</h1>
            <p className="text-sm text-muted-foreground">Gerenciar tipos de movimentação de estoque</p>
          </div>
        </div>
        <Link
          href="/estoques/tipos-movimentacao/novo"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Novo Tipo
        </Link>
      </div>

      <div className="bg-card rounded-lg border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium">Código</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Descrição</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Tipo</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Operação</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Afeta Estoque</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Exige Lote</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Exige Validade</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                <th className="px-4 py-3 text-left text-sm font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tipos?.map((tipo) => (
                <tr key={tipo.id} className="hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3 text-sm">{tipo.codigo}</td>
                  <td className="px-4 py-3 text-sm font-medium">{tipo.descricao}</td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                        tipo.tipo === "ENTRADA" ? "bg-green-100 text-green-800" : tipo.tipo === "TRANSFERENCIA" ? "bg-blue-100 text-blue-800" : "bg-red-100 text-red-800"
                      }`}
                    >
                      {tipo.tipo}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">{tipo.operacao}</td>
                  <td className="px-4 py-3 text-sm">{tipo.afeta_estoque ? "Sim" : "Não"}</td>
                  <td className="px-4 py-3 text-sm">{tipo.exige_lote ? "Sim" : "Não"}</td>
                  <td className="px-4 py-3 text-sm">{tipo.exige_validade ? "Sim" : "Não"}</td>
                  <td className="px-4 py-3 text-sm">
                    <span
                      className={`inline-flex px-2 py-1 rounded text-xs font-medium ${
                        tipo.ativo ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {tipo.ativo ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <Link
                      href={`/estoques/tipos-movimentacao/${tipo.id}/editar`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-primary bg-primary/10 hover:bg-primary/20 rounded-md transition-colors"
                    >
                      <Pencil className="w-3 h-3" />
                      Alterar
                    </Link>
                  </td>
                </tr>
              ))}
              {!tipos ||
                (tipos.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-sm text-muted-foreground">
                      Nenhum tipo de movimentação encontrado
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
