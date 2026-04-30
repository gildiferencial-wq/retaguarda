import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import OperadorForm from "@/components/operadores/operador-form"

export default async function EditarOperadorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()

  // Verificar autenticação
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  // Buscar dados do operador
  const { data: operador, error } = await supabase.from("operadores").select("*, filiais(*)").eq("id", id).single()

  if (error || !operador) {
    redirect("/cadastros/operadores")
  }

  // Buscar filiais ativas - se tiver empresa_id filtra, senão busca todas
  let filiaisQuery = supabase
    .from("filiais")
    .select("id, nome, codigo, ativa, empresa_id")
    .eq("ativa", true)
    .order("codigo")
  
  if (operador.empresa_id) {
    filiaisQuery = filiaisQuery.eq("empresa_id", operador.empresa_id)
  }
  
  const { data: filiais } = await filiaisQuery

  // Buscar fornecedores da empresa
  let fornecedoresQuery = supabase
    .from("fornecedores")
    .select("id, razao_social, nome_fantasia")
    .eq("ativo", true)
    .order("razao_social")
  
  if (operador.empresa_id) {
    fornecedoresQuery = fornecedoresQuery.eq("empresa_id", operador.empresa_id)
  }
  
  const { data: fornecedores } = await fornecedoresQuery

  // Buscar clientes da empresa
  let clientesQuery = supabase
    .from("clientes")
    .select("id, nome_razao_social, fantasia")
    .eq("ativo", true)
    .order("nome_razao_social")
  
  if (operador.empresa_id) {
    clientesQuery = clientesQuery.eq("empresa_id", operador.empresa_id)
  }
  
  const { data: clientes } = await clientesQuery

  // Buscar usuários do sistema da empresa (para vincular ao correio interno)
  let usuariosQuery = supabase
    .from("usuarios_sistema")
    .select("id, nome, email")
    .eq("ativo", true)
    .order("nome")
  
  if (operador.empresa_id) {
    usuariosQuery = usuariosQuery.eq("empresa_id", operador.empresa_id)
  }
  
  const { data: usuariosSistema } = await usuariosQuery

  return (
    <div className="container mx-auto py-6">
      <h1 className="text-2xl font-bold mb-6">Editar Operador</h1>
      <OperadorForm 
        operador={operador} 
        filiais={filiais || []} 
        fornecedores={fornecedores || []} 
        clientes={clientes || []} 
        usuariosSistema={usuariosSistema || []}
      />
    </div>
  )
}
