import { createClient as createServerClient } from "@/lib/supabase/server"
import { createClient as createBrowserClient } from "@/lib/supabase/client"

export interface Operador {
  id: string
  empresa_id: string
  codigo: string
  nome: string
  cpf: string | null
  nivel_acesso: "GERENTE" | "SUPERVISOR" | "OPERADOR"
  perm_abertura_caixa: boolean
  perm_fechamento_caixa: boolean
  perm_sangria: boolean
  perm_cancelamento_item: boolean
  perm_cancelamento_cupom: boolean
  perm_desconto: boolean
  perm_consulta_preco: boolean
  perm_edicao_cadastros: boolean
  perm_relatorios: boolean
  senha_pdv: string | null
  saldo_diferencas: number
  ativo: boolean
}

// Buscar dados do operador logado (server-side)
export async function getOperadorAtual(): Promise<Operador | null> {
  const supabase = await createServerClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  const { data: operador } = await supabase.from("operadores").select("*").eq("id", user.id).single()

  return operador
}

export async function getUser() {
  const supabase = await createServerClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  return user
}

// Interface para usuario do sistema
export interface UsuarioSistema {
  id: string
  empresa_id: string
  nome: string
  email: string
  nivel_acesso: string
  ativo: boolean
  modulo_vendas: boolean
  modulo_caixa: boolean
  modulo_produtos: boolean
  modulo_relatorios: boolean
  modulo_fiscal: boolean
  modulo_usuarios: boolean
  modulo_configuracoes: boolean
  modulo_conexao_remota: boolean
  perm_criar: boolean
  perm_editar: boolean
  perm_excluir: boolean
  perm_aprovar: boolean
  perm_cancelar: boolean
  permissao_liberar_pedidos: boolean
  acesso_fechamento_mensal: boolean
}

// Buscar dados do usuario logado da tabela usuarios_sistema (server-side)
export async function getUsuarioAtual(): Promise<UsuarioSistema | null> {
  const supabase = await createServerClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  // Buscar primeiro na tabela usuarios_sistema
  const { data: usuario } = await supabase
    .from("usuarios_sistema")
    .select("*")
    .eq("id", user.id)
    .eq("ativo", true)
    .single()

  if (usuario) {
    return usuario
  }

  // Se nao encontrou, buscar no company_users como fallback
  const { data: companyUser } = await supabase
    .from("company_users")
    .select("*")
    .eq("user_id", user.id)
    .single()

  if (companyUser) {
    return {
      id: companyUser.user_id,
      empresa_id: companyUser.empresa_id,
      nome: companyUser.nome || user.email || "",
      email: companyUser.email || user.email || "",
      nivel_acesso: companyUser.role === "ADMIN" ? "ADMINISTRADOR" : "USUARIO",
      ativo: true,
      modulo_vendas: true,
      modulo_caixa: true,
      modulo_produtos: true,
      modulo_relatorios: true,
      modulo_fiscal: true,
      modulo_usuarios: companyUser.role === "ADMIN",
      modulo_configuracoes: companyUser.role === "ADMIN",
      modulo_conexao_remota: true,
      perm_criar: true,
      perm_editar: true,
      perm_excluir: companyUser.role === "ADMIN",
      perm_aprovar: companyUser.role === "ADMIN",
      perm_cancelar: companyUser.role === "ADMIN",
      permissao_liberar_pedidos: companyUser.role === "ADMIN",
      acesso_fechamento_mensal: companyUser.role === "ADMIN",
    }
  }

  return null
}

// Verificar permissão específica
export async function verificarPermissao(permissao: keyof Operador): Promise<boolean> {
  const operador = await getOperadorAtual()

  if (!operador) return false

  // Gerente tem todas as permissões
  if (operador.nivel_acesso === "GERENTE") return true

  return !!operador[permissao]
}

// Login com senha PDV (client-side)
export async function validarSenhaPDV(
  codigoOperador: string,
  senhaPDV: string,
): Promise<{ success: boolean; operador?: Operador; error?: string }> {
  const supabase = createBrowserClient()

  const { data: operador, error } = await supabase
    .from("operadores")
    .select("*")
    .eq("codigo", codigoOperador)
    .eq("ativo", true)
    .single()

  if (error || !operador) {
    return { success: false, error: "Operador não encontrado" }
  }

  // Aqui você deve usar bcrypt para validar a senha em produção
  // Por enquanto, comparação simples para demonstração
  if (operador.senha_pdv !== senhaPDV) {
    return { success: false, error: "Senha incorreta" }
  }

  return { success: true, operador }
}
