import { createClient } from "@/lib/supabase/server"
import ConexaoRemotaClient from "@/components/conexao-remota-client"

async function fetchDados() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: terminais } = await supabase
    .from("terminais_conectados")
    .select("*")
    .eq("status", "ONLINE") // Apenas terminais online
    .order("ultima_atividade", { ascending: false }) // Mais recentes primeiro

  // Buscar solicitações pendentes
  const { data: solicitacoes } = await supabase
    .from("solicitacoes_conexao")
    .select("*")
    .eq("status", "AGUARDANDO")
    .order("created_at", { ascending: false })

  // Buscar convites
  const { data: convites } = await supabase
    .from("convites_conexao")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10)

  return {
    terminais: terminais || [],
    solicitacoes: solicitacoes || [],
    convites: convites || [],
    userEmail: user?.email || "",
  }
}

export default async function ConexaoRemotaPage() {
  const dados = await fetchDados()

  return <ConexaoRemotaClient {...dados} />
}
