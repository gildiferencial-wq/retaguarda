import { redirect } from "next/navigation"
import { getUser } from "@/lib/auth"
import { createClient } from "@/lib/supabase/server"
import OperadorForm from "@/components/operadores/operador-form"

export default async function NovoOperadorPage() {
  const user = await getUser()
  if (!user) redirect("/auth/login")

  const supabase = await createClient()
  const { data: operador } = await supabase.from("operadores").select("*").eq("id", user.id).single()

  if (!operador) redirect("/auth/login")

  // Verificar se tem permissão para criar operadores
  if (operador.nivel_acesso !== "GERENTE") {
    redirect("/cadastros/operadores")
  }

  // Buscar empresa
  const { data: empresa } = await supabase.from("empresas").select("id, razao_social, nome_fantasia").eq("id", operador.empresa_id).single()

  // Buscar filiais ativas
  const { data: filiais } = await supabase
    .from("filiais")
    .select("id, nome, codigo, ativa, empresa_id")
    .eq("ativa", true)
    .eq("empresa_id", operador.empresa_id)
    .order("codigo")

  // Buscar fornecedores da empresa
  const { data: fornecedores } = await supabase
    .from("fornecedores")
    .select("id, razao_social, nome_fantasia")
    .eq("empresa_id", operador.empresa_id)
    .eq("ativo", true)
    .order("razao_social")

  // Buscar clientes da empresa
  const { data: clientes } = await supabase
    .from("clientes")
    .select("id, nome_razao_social, fantasia")
    .eq("empresa_id", operador.empresa_id)
    .eq("ativo", true)
    .order("nome_razao_social")

  // Buscar usuários do sistema da empresa (para vincular ao correio interno)
  const { data: usuariosSistema } = await supabase
    .from("usuarios_sistema")
    .select("id, nome, email")
    .eq("empresa_id", operador.empresa_id)
    .eq("ativo", true)
    .order("nome")

  return <OperadorForm empresa={empresa} filiais={filiais || []} fornecedores={fornecedores || []} clientes={clientes || []} usuariosSistema={usuariosSistema || []} />
}
