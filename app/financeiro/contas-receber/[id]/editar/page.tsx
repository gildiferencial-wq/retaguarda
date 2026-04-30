import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import Link from "next/link"

async function atualizarContaReceber(formData: FormData) {
  "use server"
  const supabase = await createClient()
  const id = formData.get("id") as string
  const clienteId = formData.get("cliente_id") ? Number(formData.get("cliente_id")) : null
  const returnUrl = formData.get("returnUrl") as string || "/financeiro/contas-receber"

  // Buscar nome do cliente
  let clienteNome = ""
  if (clienteId) {
    const { data: cliente } = await supabase
      .from("clientes")
      .select("nome_razao_social")
      .eq("id", clienteId)
      .single()
    clienteNome = cliente?.nome_razao_social || ""
  }

  await supabase.from("contas_receber").update({
    filial_id: formData.get("filial_id") || null,
    titulo: formData.get("titulo"),
    numero_bancario: formData.get("numero_bancario"),
    cliente_id: clienteId,
    cliente_nome: clienteNome,
    data_emissao: formData.get("data_emissao"),
    data_vencimento: formData.get("data_vencimento"),
    valor_documento: Number(formData.get("valor_documento")),
    juros: Number(formData.get("juros")) || 0,
    acrescimos: Number(formData.get("acrescimos")) || 0,
    descontos: Number(formData.get("descontos")) || 0,
    local_cobranca_id: formData.get("local_cobranca_id") || null,
    forma_pagamento_id: formData.get("forma_pagamento_id") || null,
    observacao: formData.get("observacao"),
  }).eq("id", id)

  redirect(returnUrl)
}

export default async function EditarContaReceberPage({ 
  params,
  searchParams 
}: { 
  params: Promise<{ id: string }>,
  searchParams: Promise<{ returnUrl?: string }>
}) {
  const { id } = await params
  const { returnUrl } = await searchParams
  const supabase = await createClient()

  const { data: conta } = await supabase
    .from("contas_receber")
    .select("*")
    .eq("id", id)
    .single()

  if (!conta) {
    redirect("/financeiro/contas-receber")
  }

  // Obter empresa_id do usuário logado
  const { data: { user } } = await supabase.auth.getUser()
  let empresaId = null
  if (user) {
    const { data: operador } = await supabase
      .from("operadores")
      .select("empresa_id")
      .eq("id", user.id)
      .single()
    empresaId = operador?.empresa_id
  }

  const { data: filiais } = await supabase
    .from("filiais")
    .select("id, nome, codigo")
    .eq("ativa", true)
    .eq("empresa_id", empresaId)
    .order("codigo")

  const { data: clientes } = await supabase
    .from("clientes")
    .select("id, nome_razao_social")
    .eq("empresa_id", empresaId)
    .order("nome_razao_social")
    .limit(500)

  const { data: locaisCobranca } = await supabase
    .from("locais_cobranca")
    .select("id, nome")
    .eq("ativo", true)
    .eq("empresa_id", empresaId)
    .order("nome")

  const { data: formasPagamento } = await supabase
    .from("formas_pagamento")
    .select("id, descricao")
    .eq("ativo", true)
    .eq("empresa_id", empresaId)
    .order("descricao")

  return (
  <div className="flex flex-col gap-6 p-6">
  <div className="flex items-center gap-3">
    <Link href={returnUrl || "/financeiro/contas-receber"} className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-input bg-transparent hover:bg-accent">
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
    </Link>
    <h1 className="text-3xl font-bold">Editar Titulo a Receber</h1>
  </div>

      <form action={atualizarContaReceber} className="rounded-lg border bg-card p-6">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="returnUrl" value={returnUrl || "/financeiro/contas-receber"} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="text-sm font-medium mb-2 block">Filial</label>
            <select name="filial_id" defaultValue={conta.filial_id || ""} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Selecione...</option>
              {filiais?.map((f) => (
                <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Titulo</label>
            <input type="text" name="titulo" defaultValue={conta.titulo || ""} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Numero Bancario</label>
            <input type="text" name="numero_bancario" defaultValue={conta.numero_bancario || ""} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Cliente</label>
            <select name="cliente_id" defaultValue={conta.cliente_id || ""} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Selecione...</option>
              {clientes?.map((c) => (
                <option key={c.id} value={c.id}>{c.nome_razao_social}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Data Emissao</label>
            <input type="date" name="data_emissao" defaultValue={conta.data_emissao?.split("T")[0] || ""} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Data Vencimento</label>
            <input type="date" name="data_vencimento" defaultValue={conta.data_vencimento?.split("T")[0] || ""} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Valor Documento</label>
            <input type="number" name="valor_documento" step="0.01" defaultValue={conta.valor_documento || 0} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block text-amber-600">Juros</label>
            <input type="number" name="juros" step="0.01" defaultValue={conta.juros || 0} className="w-full rounded-md border border-amber-300 bg-background px-3 py-2" placeholder="0,00" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block text-amber-600">Acrescimos</label>
            <input type="number" name="acrescimos" step="0.01" defaultValue={conta.acrescimos || 0} className="w-full rounded-md border border-amber-300 bg-background px-3 py-2" placeholder="0,00" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block text-green-600">Descontos</label>
            <input type="number" name="descontos" step="0.01" defaultValue={conta.descontos || 0} className="w-full rounded-md border border-green-300 bg-background px-3 py-2" placeholder="0,00" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Local de Cobranca</label>
            <select name="local_cobranca_id" defaultValue={conta.local_cobranca_id || ""} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Selecione...</option>
              {locaisCobranca?.map((l) => (
                <option key={l.id} value={l.id}>{l.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Forma de Pagamento</label>
            <select name="forma_pagamento_id" defaultValue={conta.forma_pagamento_id || ""} className="w-full rounded-md border border-input bg-background px-3 py-2">
              <option value="">Selecione...</option>
              {formasPagamento?.map((f) => (
                <option key={f.id} value={f.id}>{f.descricao}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="text-sm font-medium mb-2 block">Observacao</label>
            <textarea name="observacao" rows={3} defaultValue={conta.observacao || ""} className="w-full rounded-md border border-input bg-background px-3 py-2" />
          </div>
        </div>
        <div className="flex gap-4 mt-6">
          <button type="submit" className="rounded-md bg-green-600 px-6 py-2 text-sm font-medium text-white hover:bg-green-700">Salvar</button>
          <a href={returnUrl || "/financeiro/contas-receber"} className="rounded-md border border-input bg-transparent px-6 py-2 text-sm font-medium hover:bg-accent">Retornar</a>
        </div>
      </form>
    </div>
  )
}
