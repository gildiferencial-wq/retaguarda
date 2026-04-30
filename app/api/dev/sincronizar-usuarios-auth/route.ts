import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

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
    const { senha_padrao } = body

    if (!senha_padrao || senha_padrao.length < 6) {
      return NextResponse.json(
        { error: "Informe uma senha padrão com pelo menos 6 caracteres" },
        { status: 400 }
      )
    }

    // Buscar todos os usuarios_sistema
    const { data: usuariosSistema, error: fetchError } = await supabaseAdmin
      .from("usuarios_sistema")
      .select("id, nome, email, empresa_id")
      .eq("ativo", true)

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 400 })
    }

    // Buscar todos os usuarios do Auth
    const { data: authUsers } = await supabaseAdmin.auth.admin.listUsers()
    const authEmails = new Set(authUsers?.users?.map(u => u.email?.toLowerCase()) || [])
    const authIds = new Set(authUsers?.users?.map(u => u.id) || [])

    const resultados = {
      total: usuariosSistema?.length || 0,
      ja_existiam: 0,
      criados: 0,
      erros: [] as string[]
    }

    for (const usuario of usuariosSistema || []) {
      const emailLower = usuario.email?.toLowerCase().trim()
      
      // Verificar se já existe no Auth (por ID ou email)
      if (authIds.has(usuario.id) || authEmails.has(emailLower)) {
        resultados.ja_existiam++
        continue
      }

      // Criar no Supabase Auth
      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: emailLower,
        password: senha_padrao,
        email_confirm: true,
        user_metadata: {
          nome: usuario.nome,
          empresa_id: usuario.empresa_id
        }
      })

      if (createError) {
        resultados.erros.push(`${emailLower}: ${createError.message}`)
        continue
      }

      // Se o ID do Auth for diferente do ID na tabela, atualizar a tabela
      if (newUser.user && newUser.user.id !== usuario.id) {
        await supabaseAdmin
          .from("usuarios_sistema")
          .update({ id: newUser.user.id })
          .eq("id", usuario.id)
      }

      resultados.criados++
    }

    return NextResponse.json({
      success: true,
      message: `Sincronização concluída. ${resultados.criados} usuários criados no Auth.`,
      resultados
    })

  } catch (error: any) {
    console.error("Erro na sincronização:", error)
    return NextResponse.json(
      { error: error.message || "Erro interno" },
      { status: 500 }
    )
  }
}
