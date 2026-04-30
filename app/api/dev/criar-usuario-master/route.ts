import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { empresa_id, nome, email, senha } = await request.json()

    if (!empresa_id || !nome || !email || !senha) {
      return NextResponse.json(
        { error: "Campos obrigatórios: empresa_id, nome, email, senha" },
        { status: 400 }
      )
    }

    // Usar service role key para criar usuário confirmado
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Verificar se já existe um usuário com esse email no Auth
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers()
    const existingUser = existingUsers?.users?.find(u => u.email === email)

    let userId: string

    if (existingUser) {
      // Usuário já existe no Auth, verificar se já tem operador E company_user
      const { data: existingOperador } = await supabaseAdmin
        .from("operadores")
        .select("id")
        .eq("id", existingUser.id)
        .maybeSingle()

      const { data: existingCompanyUserCheck } = await supabaseAdmin
        .from("company_users")
        .select("id")
        .eq("user_id", existingUser.id)
        .eq("empresa_id", empresa_id)
        .maybeSingle()

      // Só retorna erro se AMBOS existem (operador E company_user)
      if (existingOperador && existingCompanyUserCheck) {
        return NextResponse.json(
          { error: "Este email já possui um usuário master cadastrado." },
          { status: 400 }
        )
      }

      // Usuário existe no Auth, usar o ID existente
      userId = existingUser.id
    } else {
      // Criar novo usuário no Auth com email confirmado
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: {
          nome,
          empresa_id
        }
      })

      if (authError) {
        return NextResponse.json(
          { error: "Erro ao criar usuário Auth: " + authError.message },
          { status: 400 }
        )
      }

      if (!authData.user) {
        return NextResponse.json(
          { error: "Usuário não retornado pelo Auth" },
          { status: 400 }
        )
      }

      userId = authData.user.id
    }

    // Criar ou atualizar operador na tabela operadores usando upsert
    const { data: operadorData, error: operadorError } = await supabaseAdmin
      .from("operadores")
      .upsert({
        id: userId,
        empresa_id,
        nome,
        codigo: Date.now().toString().slice(-6),
        nivel_acesso: "ADMIN",
        ativo: true,
        perm_abertura_caixa: true,
        perm_fechamento_caixa: true,
        perm_sangria: true,
        perm_suprimento: true,
        perm_cancelamento_item: true,
        perm_cancelamento_cupom: true,
        perm_desconto: true,
        perm_consulta_preco: true,
        perm_edicao_cadastros: true,
        perm_relatorios: true,
        limite_desconto_percentual: 100
      }, { onConflict: 'id' })
      .select()
      .single()

    if (operadorError) {
      // Se falhar e usuário foi criado agora, deletar
      if (!existingUser) {
        await supabaseAdmin.auth.admin.deleteUser(userId)
      }
      return NextResponse.json(
        { error: "Erro ao criar operador: " + operadorError.message },
        { status: 400 }
      )
    }

    // Verificar se já existe na tabela usuarios_sistema
    const { data: existingUsuarioSistema } = await supabaseAdmin
      .from("usuarios_sistema")
      .select("id")
      .eq("id", userId)
      .maybeSingle()

    if (!existingUsuarioSistema) {
      // Criar registro na tabela usuarios_sistema (para aparecer na lista de usuários)
      const { error: usuarioSistemaError } = await supabaseAdmin
        .from("usuarios_sistema")
        .insert({
          id: userId,
          empresa_id,
          nome,
          email: email.toLowerCase().trim(),
          nivel_acesso: "ADMINISTRADOR",
          ativo: true,
          modulo_vendas: true,
          modulo_caixa: true,
          modulo_produtos: true,
          modulo_relatorios: true,
          modulo_fiscal: true,
          modulo_usuarios: true,
          modulo_configuracoes: true,
          modulo_conexao_remota: true,
          perm_criar: true,
          perm_editar: true,
          perm_excluir: true,
          perm_aprovar: true,
          perm_cancelar: true,
          permissao_liberar_pedidos: true,
          acesso_fechamento_mensal: true
        })
      
      if (usuarioSistemaError) {
        console.error("[v0] Erro ao criar usuarios_sistema:", usuarioSistemaError)
      }
    }

    // Verificar se a empresa existe em empresas_inventario (FK de company_users)
    const { data: empresaInventario } = await supabaseAdmin
      .from("empresas_inventario")
      .select("id")
      .eq("id", empresa_id)
      .maybeSingle()

    // Se não existe, criar a partir dos dados da tabela empresas
    if (!empresaInventario) {
      const { data: empresaData } = await supabaseAdmin
        .from("empresas")
        .select("*")
        .eq("id", empresa_id)
        .single()

      if (empresaData) {
        await supabaseAdmin
          .from("empresas_inventario")
          .insert({
            id: empresaData.id,
            razao_social: empresaData.razao_social,
            nome_fantasia: empresaData.nome_fantasia,
            cnpj: empresaData.cnpj,
            inscricao_estadual: empresaData.inscricao_estadual,
            endereco: empresaData.endereco,
            cidade: empresaData.cidade,
            uf: empresaData.uf,
            cep: empresaData.cep,
            telefone: empresaData.telefone,
            email: empresaData.email,
            ativo: empresaData.ativo
          })
      }
    }

    // Verificar se já existe registro em company_users
    const { data: existingCompanyUser } = await supabaseAdmin
      .from("company_users")
      .select("id")
      .eq("user_id", userId)
      .eq("empresa_id", empresa_id)
      .maybeSingle()

    if (!existingCompanyUser) {
      // Criar registro na tabela company_users apenas se não existir
      const { error: companyUserError } = await supabaseAdmin
        .from("company_users")
        .insert({
          user_id: userId,
          empresa_id,
          nome,
          email,
          role: "ADMIN",
          ativo: true
        })
      
      if (companyUserError) {
        console.error("[v0] Erro ao criar company_user:", companyUserError)
      }
    }

    return NextResponse.json({
      success: true,
      operador: operadorData,
      user_id: userId,
      email,
      message: "Usuário master criado com sucesso"
    })

  } catch (error) {
    console.error("Erro ao criar usuário master:", error)
    return NextResponse.json(
      { error: "Erro interno ao criar usuário" },
      { status: 500 }
    )
  }
}
