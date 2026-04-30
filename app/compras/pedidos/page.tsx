import { createClient } from "@/lib/supabase/server"
import { PageLayout } from "@/components/layout/page-layout"
import { ShoppingCart } from "lucide-react"
import { PedidosCompraList } from "@/components/compras/pedidos-compra-list"

async function getEmpresaIdFromUser(supabase: any) {
  // Buscar usuário logado
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null
  
  // Buscar empresa_id via company_users
  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .eq("ativo", true)
    .limit(1)
    .single()
  
  return companyUser?.empresa_id || null
}

async function fetchPedidosCompra(supabase: any, empresaId: string | null) {
  if (!empresaId) return []
  
  // Buscar pedidos da empresa do usuário
  const { data, error } = await supabase
    .from("pedidos_compra")
    .select("*")
    .eq("empresa_id", empresaId)
    .order("data_pedido", { ascending: false })
    .limit(200)

  if (error) {
    console.error("Erro ao buscar pedidos:", error)
    return []
  }
  
  // Buscar nomes dos fornecedores separadamente
  const fornecedorIds = [...new Set(data?.map((p: any) => p.fornecedor_id).filter(Boolean))]
  let fornecedoresMap: Record<number, string> = {}
  
  if (fornecedorIds.length > 0) {
    const { data: fornecedores } = await supabase
      .from("fornecedores")
      .select("id, razao_social")
      .in("id", fornecedorIds)
    
    fornecedores?.forEach((f: any) => {
      fornecedoresMap[f.id] = f.razao_social
    })
  }
  
  return (data || []).map((p: any) => ({
    ...p,
    fornecedor_nome: fornecedoresMap[p.fornecedor_id] || "Fornecedor não informado"
  }))
}

export default async function PedidosCompraPage() {
  const supabase = await createClient()
  const empresaId = await getEmpresaIdFromUser(supabase)
  const pedidos = await fetchPedidosCompra(supabase, empresaId)

  return (
    <PageLayout
      title="Pedidos de Compras"
      subtitle="Gerencie os pedidos de compra e recebimentos"
      icon={<ShoppingCart className="h-6 w-6" />}
      moduleIndex={3}
    >
      <PedidosCompraList pedidos={pedidos} empresaId={empresaId || ""} />
    </PageLayout>
  )
}
