import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}

export async function POST(request: Request) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const body = await request.json()
    const { email, senha, nome, empresa_id, dados_usuario } = body

    if (!email || !senha) {
      return NextResponse.json(
        { error: "Email e senha são obrigatórios" },
        { status: 400 }
      )
    }

    if (!empresa_id) {
      return NextResponse.json(
        { error: "Empresa não identificada" },
        { status: 400 }
      )
    }

    const emailLower = email.toLowerCase().trim()

    // Verificar se já existe usuário com este email NESTA empresa específica
    const { data: existente } = await supabaseAdmin
      .from("usuarios_sistema")
      .select("id")
      .eq("email", emailLower)
      .eq("empresa_id", empresa_id)
      .single()

    if (existente) {
      return NextResponse.json(
        { error: "Este email já está cadastrado nesta empresa" },
        { status: 409 }
      )
    }

    // Verificar se já existe no Supabase Auth
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers()
    const existingAuthUser = existingUsers?.users?.find(u => u.email === emailLower)

    let userId: string

    if (existingAuthUser) {
      // Usuário já existe no Auth, usar o ID existente
      userId = existingAuthUser.id
    } else {
      // Criar novo usuário no Supabase Auth com email confirmado
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: emailLower,
        password: senha,
        email_confirm: true,
        user_metadata: {
          nome,
          empresa_id
        }
      })

      if (authError) {
        console.error("Erro ao criar usuário no Auth:", authError)
        return NextResponse.json(
          { error: "Erro ao criar usuário: " + authError.message },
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

    // Gerar hash da senha para armazenar na tabela usuarios_sistema
    const senhaHash = await bcrypt.hash(senha, 10)

    // Inserir na tabela usuarios_sistema
    const { data: usuarioData, error: usuarioError } = await supabaseAdmin
      .from("usuarios_sistema")
      .insert([
        {
          id: userId,
          empresa_id,
          nome,
          email: emailLower,
          senha_hash: senhaHash,
          ...dados_usuario,
          ativo: true,
          senha_deve_ser_alterada: false
        }
      ])
      .select()
      .single()

    if (usuarioError) {
      console.error("Erro ao inserir usuário na tabela:", usuarioError)
      // Se falhou ao inserir na tabela e o usuário foi criado no Auth agora, deletar
      if (!existingAuthUser) {
        await supabaseAdmin.auth.admin.deleteUser(userId)
      }
      return NextResponse.json(
        { error: usuarioError.message },
        { status: 400 }
      )
    }

    return NextResponse.json({
      success: true,
      user_id: userId,
      usuario: usuarioData,
      message: "Usuário criado com sucesso. Login disponível imediatamente."
    })

  } catch (error: any) {
    console.error("Erro na API criar-usuario:", error)
    return NextResponse.json(
      { error: error.message || "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
