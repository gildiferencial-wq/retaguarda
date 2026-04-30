import { createClient } from "@/lib/supabase/server"
import { redirect, notFound } from "next/navigation"

async function atualizarTipoMovimentacao(formData: FormData) {
  "use server"

  const supabase = await createClient()

  const id = formData.get("id") as string
  const codigo = Number.parseInt(formData.get("codigo") as string)
  const descricao = formData.get("descricao") as string
  const tipo = formData.get("tipo") as string
  const operacao = formData.get("operacao") as string
  const afeta_estoque = formData.get("afeta_estoque") === "on"
  const exige_lote = formData.get("exige_lote") === "on"
  const exige_validade = formData.get("exige_validade") === "on"
  const ativo = formData.get("ativo") === "on"

  await supabase.from("tipos_movimentacao").update({
    codigo,
    descricao,
    tipo,
    operacao,
    afeta_estoque,
    exige_lote,
    exige_validade,
    ativo,
  }).eq("id", id)

  redirect("/estoques/tipos-movimentacao")
}

export default async function EditarTipoMovimentacaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: tipo, error } = await supabase
    .from("tipos_movimentacao")
    .select("*")
    .eq("id", id)
    .single()

  if (error || !tipo) {
    notFound()
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Alterar Tipo de Movimentação</h1>
        <p className="text-sm text-muted-foreground">Editar tipo de movimentação de estoque</p>
      </div>

      <form action={atualizarTipoMovimentacao} className="bg-card rounded-lg border p-6 space-y-6">
        <input type="hidden" name="id" value={tipo.id} />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Código</label>
            <input 
              type="number" 
              name="codigo" 
              required 
              defaultValue={tipo.codigo}
              className="w-full px-3 py-2 border rounded-md" 
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Descrição</label>
            <input
              type="text"
              name="descricao"
              required
              defaultValue={tipo.descricao}
              className="w-full px-3 py-2 border rounded-md"
              placeholder="Ex: ENTRADA POR COMPRA"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Tipo</label>
            <select name="tipo" required defaultValue={tipo.tipo} className="w-full px-3 py-2 border rounded-md">
              <option value="">Selecione...</option>
              <option value="ENTRADA">ENTRADA</option>
              <option value="SAIDA">SAIDA</option>
              <option value="TRANSFERENCIA">TRANSFERENCIA</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Operacao</label>
            <select name="operacao" required defaultValue={tipo.operacao} className="w-full px-3 py-2 border rounded-md">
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
                defaultChecked={tipo.afeta_estoque}
                className="w-4 h-4 rounded border-gray-300"
              />
              <label htmlFor="afeta_estoque" className="text-sm">
                Afeta Estoque
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input 
                type="checkbox" 
                name="exige_lote" 
                id="exige_lote" 
                defaultChecked={tipo.exige_lote}
                className="w-4 h-4 rounded border-gray-300" 
              />
              <label htmlFor="exige_lote" className="text-sm">
                Exige Lote
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                name="exige_validade"
                id="exige_validade"
                defaultChecked={tipo.exige_validade}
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
                defaultChecked={tipo.ativo}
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
            Salvar Alterações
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
