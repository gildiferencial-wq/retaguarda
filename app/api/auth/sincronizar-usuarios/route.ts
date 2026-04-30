import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

// API para sincronizar usuários existentes na tabela usuarios_sistema com o Supabase Auth
// Isso cria os usuários no Auth para que possam fazer login

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

    // Cliente admin com service role key
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    })

    // Buscar todos os usuários da tabela que têm email
    const { data: usuarios, error: fetchError } = await supabaseAdmin
      .from("usuarios_sistema")
      .select("id, nome, email, senha_hash")
      .not("email", "is", null)

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 })
    }

    type ResultadoSincronizacao = {
      email: string
      status: string
      auth_id?: string
    }

    const resultados: ResultadoSincronizacao[] = []
    const senhaDefault = "Mudar@123" // Senha padrão que deve ser alterada

    for (const usuario of usuarios || []) {
      try {
        // Verificar se já existe no Auth
        const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers()
        const jaExiste = existingUsers?.users?.find(u => u.email === usuario.email)

        if (jaExiste) {
          resultados.push({ 
            email: usuario.email, 
            status: "já existe no Auth",
            auth_id: jaExiste.id
          })
          
          // Atualizar o ID na tabela usuarios_sistema para coincidir com o Auth
          if (jaExiste.id !== usuario.id) {
            await supabaseAdmin
              .from("usuarios_sistema")
              .update({ id: jaExiste.id })
              .eq("id", usuario.id)
            
            resultados[resultados.length - 1].status += " - ID atualizado"
          }
          continue
        }

        // Criar usuário no Auth
        const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: usuario.email,
          password: usuario.senha_hash || senhaDefault,
          email_confirm: true,
          user_metadata: {
            nome: usuario.nome
          }
        })

        if (authError) {
          resultados.push({ 
            email: usuario.email, 
            status: "erro: " + authError.message 
          })
          continue
        }

        // Atualizar o ID na tabela para coincidir com o Auth
        if (authUser.user) {
          await supabaseAdmin
            .from("usuarios_sistema")
            .update({ id: authUser.user.id })
            .eq("id", usuario.id)

          resultados.push({ 
            email: usuario.email, 
            status: "criado com sucesso",
            auth_id: authUser.user.id
          })
        }

      } catch (err: any) {
        resultados.push({ 
          email: usuario.email, 
          status: "erro: " + err.message 
        })
      }
    }

    return NextResponse.json({ 
      mensagem: "Sincronização concluída",
      total: usuarios?.length || 0,
      resultados 
    })

  } catch (error: any) {
    console.error("Erro na sincronização:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
