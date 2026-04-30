import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

async function criarTipoMovimentacao(formData: FormData) {
  "use server"

  const supabase = await createClient()

  const codigo = Number.parseInt(formData.get("codigo") as string)
  const descricao = formData.get("descricao") as string
  const tipo = formData.get("tipo") as string
  const operacao = formData.get("operacao") as string
  const afeta_estoque = formData.get("afeta_estoque") === "on"
  const exige_lote = formData.get("exige_lote") === "on"
  const exige_validade = formData.get("exige_validade") === "on"
  const ativo = formData.get("ativo") === "on"

  await supabase.from("tipos_movimentacao").insert({
    codigo,
    descricao,
    tipo,
    operacao,
    afeta_estoque,
    exige_lote,
    exige_validade,
    ativo,
  })

  redirect("/estoques/tipos-movimentacao")
}

export default function NovoTipoMovimentacaoPage() {
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Link 
          href="/estoques/tipos-movimentacao" 
          className="rounded-lg p-2 hover:bg-slate-100 transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-slate-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Novo Tipo de Movimentação</h1>
          <p className="text-sm text-muted-foreground">Cadastrar novo tipo de movimentação de estoque</p>
        </div>
      </div>

      <form action={criarTipoMovimentacao} className="bg-card rounded-lg border p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Código</label>
            <input type="number" name="codigo" required className="w-full px-3 py-2 border rounded-md" />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Descrição</label>
            <input
              type="text"
              name="descricao"
              required
              className="w-full px-3 py-2 border rounded-md"
              placeholder="Ex: ENTRADA POR COMPRA"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Tipo</label>
            <select name="tipo" required className="w-full px-3 py-2 border rounded-md">
              <option value="">Selecione...</option>
              <option value="ENTRADA">ENTRADA</option>
              <option value="SAIDA">SAIDA</option>
              <option value="TRANSFERENCIA">TRANSFERENCIA</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Operacao</label>
            <select name="operacao" required className="w-full px-3 py-2 border rounded-md">
              <option value="">Selecione...</option>
              <option value="INCLUIR">INCLUIR</option>
              <option value="ALTERAR">ALTERAR</option>
              <option value="SOMAR">SOMAR</option>
              <option value="SUBTRAIR">SUBTRAIR</option>
              <option value="SUBSTITUIR">SUBSTITUIR</option>
              <option value="TRANSFERENCIA">TRANSFERENCIA</option>
            </select>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="afeta_estoque"
                id="afeta_estoque"
                defaultChecked
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="afeta_estoque" className="text-sm">
                Afeta Estoque
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input type="checkbox" name="exige_lote" id="exige_lote" className="w-4 h-4 rounded border-gray-300" />
              <label htmlFor="exige_lote" className="text-sm">
                Exige Lote
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="exige_validade"
                id="exige_validade"
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="exige_validade" className="text-sm">
                Exige Data de Validade
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="ativo"
                id="ativo"
                defaultChecked
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="ativo" className="text-sm">
                Ativo
              </label>
            </div>
          </div>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="px-6 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            Salvar
          </button>
          <a
            href="/estoques/tipos-movimentacao"
            className="px-6 py-2 border rounded-md hover:bg-muted transition-colors"
          >
            Cancelar
          </a>
        </div>
      </form>
    </div>
  )
}
