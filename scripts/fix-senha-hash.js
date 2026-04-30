import bcrypt from "bcryptjs"
import { createClient } from "@supabase/supabase-js"

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
)

async function fixSenhaHash() {
  // Buscar usuarios com senha em texto plano (sem $2a$ ou $2b$)
  const { data: usuarios, error } = await supabase
    .from("usuarios_sistema")
    .select("id, email, senha_hash")
    .not("senha_hash", "like", "$2%")

  if (error) {
    console.error("Erro ao buscar usuarios:", error)
    return
  }

  console.log(`Encontrados ${usuarios?.length || 0} usuarios com senha em texto plano`)

  for (const usuario of usuarios || []) {
    if (!usuario.senha_hash) continue
    
    // Gerar hash bcrypt da senha atual (que está em texto plano)
    const hash = await bcrypt.hash(usuario.senha_hash, 10)
    
    // Atualizar no banco
    const { error: updateError } = await supabase
      .from("usuarios_sistema")
      .update({ senha_hash: hash })
      .eq("id", usuario.id)

    if (updateError) {
      console.error(`Erro ao atualizar usuario ${usuario.email}:`, updateError)
    } else {
      console.log(`Usuario ${usuario.email} atualizado com sucesso`)
    }
  }

  console.log("Processo finalizado!")
}

fixSenhaHash()
