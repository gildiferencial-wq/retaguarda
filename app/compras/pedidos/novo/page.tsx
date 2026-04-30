import { createClient } from "@/lib/supabase/server"
import { ShoppingCart } from "lucide-react"
import { PageLayout } from "@/components/layout/page-layout"
import { PedidoCompraForm } from "@/components/compras/pedido-compra-form"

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

async function fetchFornecedores(supabase: any, empresaId: string) {
  const { data } = await supabase
    .from("fornecedores")
    .select("id, razao_social, telefone")
    .eq("empresa_id", empresaId)
    .eq("ativo", true)
    .order("razao_social")
  return data || []
}

async function fetchSubgrupos(supabase: any, empresaId: string) {
  // Buscar seções da empresa primeiro (subgrupos.secao_id -> secoes.empresa_id)
  const { data: secoes } = await supabase
    .from("secoes")
    .select("id")
    .eq("empresa_id", empresaId)
  
  const secaoIds = secoes?.map((s: any) => s.id) || []
  if (secaoIds.length === 0) return []
  
  const { data } = await supabase
    .from("subgrupos")
    .select("id, descricao, grupo_id")
    .in("secao_id", secaoIds)
    .eq("ativo", true)
    .order("descricao")
  return data || []
}

async function fetchGrupos(supabase: any, empresaId: string) {
  // Buscar seções da empresa primeiro
  const { data: secoes } = await supabase
    .from("secoes")
    .select("id")
    .eq("empresa_id", empresaId)
  
  const secaoIds = secoes?.map((s: any) => s.id) || []
  if (secaoIds.length === 0) return []
  
  // Buscar subgrupos dessas seções para obter os grupo_ids
  const { data: subgrupos } = await supabase
    .from("subgrupos")
    .select("grupo_id")
    .in("secao_id", secaoIds)
    .not("grupo_id", "is", null)
  
  const grupoIds = [...new Set(subgrupos?.map((s: any) => s.grupo_id).filter(Boolean) || [])]
  if (grupoIds.length === 0) return []
  
  // Buscar os grupos com esses IDs
  const { data } = await supabase
    .from("grupos")
    .select("id, descricao")
    .in("id", grupoIds)
    .eq("ativo", true)
    .order("descricao")
  return data || []
}

async function fetchFiliais(supabase: any, empresaId: string) {
  const { data } = await supabase
    .from("filiais")
    .select("id, codigo, nome")
    .eq("empresa_id", empresaId)
    .eq("ativa", true)
    .order("codigo")
  return data || []
}

async function fetchEmpresaNome(supabase: any, empresaId: string) {
  const { data } = await supabase
    .from("empresas")
    .select("razao_social")
    .eq("id", empresaId)
    .single()
  return data?.razao_social || "Empresa"
}

export default async function NovaOrdemCompraPage() {
  const supabase = await createClient()
  const empresaId = await getEmpresaId(supabase)
  
  if (!empresaId) {
    return (
      <PageLayout
        title="Nova Ordem de Compra"
        subtitle="Criar novo pedido de compra"
        icon={<ShoppingCart className="h-6 w-6" />}
        moduleIndex={3}
        submenuIndex={1}
      >
        <div className="text-center py-8 text-muted-foreground">
          Sessao expirada. Por favor, faca login novamente.
        </div>
      </PageLayout>
    )
  }

  const [fornecedores, subgrupos, grupos, filiais, empresaNome] = await Promise.all([
    fetchFornecedores(supabase, empresaId),
    fetchSubgrupos(supabase, empresaId),
    fetchGrupos(supabase, empresaId),
    fetchFiliais(supabase, empresaId),
    fetchEmpresaNome(supabase, empresaId),
  ])

  return (
    <PageLayout
      title="Nova Ordem de Compra"
      subtitle="Criar novo pedido de compra"
      icon={<ShoppingCart className="h-6 w-6" />}
      moduleIndex={3}
      submenuIndex={1}
    >
      <PedidoCompraForm
        fornecedores={fornecedores}
        subgrupos={subgrupos}
        grupos={grupos}
        filiais={filiais}
        empresaId={empresaId}
        empresaNome={empresaNome}
      />
    </PageLayout>
  )
}
