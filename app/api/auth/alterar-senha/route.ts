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
    const { user_id, nova_senha } = body

    if (!user_id || !nova_senha) {
      return NextResponse.json(
        { error: "ID do usuário e nova senha são obrigatórios" },
        { status: 400 }
      )
    }

    if (nova_senha.length < 6) {
      return NextResponse.json(
        { error: "A senha deve ter no mínimo 6 caracteres" },
        { status: 400 }
      )
    }

    // Verificar se usuario existe no Auth
    const { data: authUser, error: getUserError } = await supabaseAdmin.auth.admin.getUserById(user_id)
    
    if (getUserError || !authUser?.user) {
      // Usuario nao existe no Auth - buscar email na tabela usuarios_sistema e criar
      const { data: usuarioSistema } = await supabaseAdmin
        .from("usuarios_sistema")
        .select("email, nome")
        .eq("id", user_id)
        .single()
      
      if (!usuarioSistema) {
        return NextResponse.json(
          { error: "Usuário não encontrado no sistema. Verifique se o cadastro está correto." },
          { status: 404 }
        )
      }
      
      // Criar usuario no Auth com o email encontrado
      const { data: newAuthUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: usuarioSistema.email,
        password: nova_senha,
        email_confirm: true,
        user_metadata: { nome: usuarioSistema.nome }
      })
      
      if (createError) {
        // Se email ja existe no Auth com outro ID - buscar o ID correto e sincronizar
        if (createError.message.includes("already been registered")) {
          // Buscar usuario existente no Auth pelo email
          const { data: allUsers } = await supabaseAdmin.auth.admin.listUsers()
          const existingAuthUser = allUsers?.users?.find(u => u.email === usuarioSistema.email)
          
          if (existingAuthUser) {
            // Atualizar o ID e senha_hash na tabela usuarios_sistema para corresponder ao Auth
            const senhaHashSync = await bcrypt.hash(nova_senha, 10)
            await supabaseAdmin
              .from("usuarios_sistema")
              .update({ id: existingAuthUser.id, senha_hash: senhaHashSync })
              .eq("id", user_id)
            
            // Atualizar a senha do usuario existente e confirmar email
            const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
              existingAuthUser.id,
              { password: nova_senha, email_confirm: true }
            )
            
            if (updateError) {
              return NextResponse.json(
                { error: "Erro ao atualizar senha: " + updateError.message },
                { status: 400 }
              )
            }
            
            return NextResponse.json({
              success: true,
              message: "Cadastro sincronizado e senha atualizada com sucesso."
            })
          }
        }
        console.error("Erro ao criar usuario no Auth:", createError)
        return NextResponse.json(
          { error: "Erro ao criar credenciais de acesso: " + createError.message },
          { status: 400 }
        )
      }
      
      // Atualizar o ID e senha_hash na tabela usuarios_sistema para corresponder ao Auth
      const senhaHashNovo = await bcrypt.hash(nova_senha, 10)
      if (newAuthUser?.user?.id && newAuthUser.user.id !== user_id) {
        await supabaseAdmin
          .from("usuarios_sistema")
          .update({ id: newAuthUser.user.id, senha_hash: senhaHashNovo })
          .eq("id", user_id)
      } else {
        // Mesmo ID, apenas atualizar senha_hash
        await supabaseAdmin
          .from("usuarios_sistema")
          .update({ senha_hash: senhaHashNovo })
          .eq("id", user_id)
      }
      
      return NextResponse.json({
        success: true,
        message: "Credenciais de acesso criadas com sucesso. O usuário já pode fazer login."
      })
    }
    
    // Usuario existe no Auth - alterar senha
    const { error } = await supabaseAdmin.auth.admin.updateUserById(
      user_id,
      { password: nova_senha }
    )

    if (error) {
      console.error("Erro ao alterar senha no Auth:", error)
      return NextResponse.json(
        { error: "Erro ao alterar senha: " + error.message },
        { status: 400 }
      )
    }
    
    // IMPORTANTE: Atualizar tambem o campo senha_hash na tabela usuarios_sistema
    // para que a validacao de liberacao de pedidos funcione corretamente
    const senhaHash = await bcrypt.hash(nova_senha, 10)
    await supabaseAdmin
      .from("usuarios_sistema")
      .update({ senha_hash: senhaHash })
      .eq("id", user_id)

    return NextResponse.json({
      success: true,
      message: "Senha alterada com sucesso"
    })

  } catch (error: any) {
    console.error("Erro na API alterar-senha:", error)
    return NextResponse.json(
      { error: error.message || "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
