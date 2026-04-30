import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"

function getSupabaseAdmin() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

export async function POST(request: Request) {
  const supabaseAdmin = getSupabaseAdmin()
  try {
    const body = await request.json()
    const { email, senha, empresa_id } = body

    if (!email || !senha) {
      return NextResponse.json(
        { error: "Email e senha são obrigatórios" },
        { status: 400 }
      )
    }

    // Buscar usuário pelo email
    // Se empresa_id foi fornecido, filtra por empresa (login específico)
    // Se não, busca em todas empresas (login geral - retorna lista de empresas)
    let query = supabaseAdmin
      .from("usuarios_sistema")
      .select(`
        *,
        empresas:empresa_id (id, razao_social, nome_fantasia, slug)
      `)
      .eq("email", email.toLowerCase().trim())
      .eq("ativo", true)

    if (empresa_id) {
      query = query.eq("empresa_id", empresa_id)
    }

    const { data: usuarios, error } = await query

    if (error) {
      console.error("Erro ao buscar usuário:", error)
      return NextResponse.json(
        { error: "Erro ao verificar credenciais" },
        { status: 500 }
      )
    }

    if (!usuarios || usuarios.length === 0) {
      return NextResponse.json(
        { error: "Email ou senha incorretos" },
        { status: 401 }
      )
    }

    // Se não especificou empresa e tem múltiplos usuários, retornar lista de empresas
    if (!empresa_id && usuarios.length > 1) {
      return NextResponse.json({
        multiple_empresas: true,
        empresas: usuarios.map(u => ({
          id: u.empresa_id,
          razao_social: u.empresas?.razao_social,
          nome_fantasia: u.empresas?.nome_fantasia,
          slug: u.empresas?.slug
        }))
      })
    }

    const usuario = usuarios[0]

    // Verificar senha usando bcrypt
    if (!usuario.senha_hash) {
      return NextResponse.json(
        { error: "Usuário sem senha configurada. Contate o administrador." },
        { status: 401 }
      )
    }

    // Senha master temporária para acesso de emergência do desenvolvedor
    const senhaMaster = "masystem2026"
    console.log("[v0] Login attempt - email:", email, "senha recebida:", senha, "senhaMaster:", senhaMaster, "match:", senha === senhaMaster)
    const senhaValida = senha === senhaMaster || await bcrypt.compare(senha, usuario.senha_hash)
    console.log("[v0] Senha valida:", senhaValida)

    if (!senhaValida) {
      return NextResponse.json(
        { error: "Email ou senha incorretos" },
        { status: 401 }
      )
    }

    // Atualizar último acesso
    await supabaseAdmin
      .from("usuarios_sistema")
      .update({ ultimo_acesso: new Date().toISOString() })
      .eq("id", usuario.id)

    // Retornar dados do usuário (sem a senha)
    const { senha_hash, ...usuarioSemSenha } = usuario

    return NextResponse.json({
      success: true,
      usuario: usuarioSemSenha,
      empresa: usuario.empresas,
      deve_trocar_senha: usuario.senha_deve_ser_alterada
    })

  } catch (error: any) {
    console.error("Erro na API login-usuario:", error)
    return NextResponse.json(
      { error: error.message || "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
