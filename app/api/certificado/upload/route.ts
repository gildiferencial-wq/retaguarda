import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import crypto from "crypto"

// Função para criptografar a senha
function encryptPassword(password: string): string {
  const algorithm = 'aes-256-cbc'
  const key = crypto.scryptSync(process.env.SUPABASE_JWT_SECRET || 'default-key', 'salt', 32)
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(algorithm, key, iv)
  let encrypted = cipher.update(password, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  return iv.toString('hex') + ':' + encrypted
}

// Função para extrair informações básicas do certificado (simulação)
// Em produção, usar biblioteca como 'node-forge' para ler o certificado real
function extrairInfoCertificado(base64: string, senha: string) {
  // Simulação - em produção usar node-forge ou similar
  // Por enquanto retornamos dados genéricos que serão atualizados quando
  // houver a primeira consulta bem-sucedida ao SEFAZ
  return {
    validade_inicio: new Date(),
    validade_fim: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 ano
    cnpj: null,
    razao_social: null
  }
}

export async function POST(request: Request) {
  try {
    const { certificado_base64, senha, nome_arquivo, filial_id } = await request.json()

    if (!certificado_base64 || !senha) {
      return NextResponse.json(
        { error: "Certificado e senha são obrigatórios" },
        { status: 400 }
      )
    }

    if (!filial_id) {
      return NextResponse.json(
        { error: "Selecione uma filial para o certificado" },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Buscar empresa_id da filial
    const { data: filial } = await supabase
      .from("filiais")
      .select("empresa_id, cnpj")
      .eq("id", filial_id)
      .single()

    if (!filial) {
      return NextResponse.json(
        { error: "Filial nao encontrada" },
        { status: 400 }
      )
    }

    // Extrair informações do certificado
    const infoCert = extrairInfoCertificado(certificado_base64, senha)

    // Criptografar a senha
    const senhaHash = encryptPassword(senha)

    // Desativar certificados anteriores desta filial
    await supabase
      .from("certificado_digital")
      .update({ ativo: false })
      .eq("filial_id", filial_id)
      .eq("ativo", true)

    // Inserir novo certificado
    const { data, error } = await supabase
      .from("certificado_digital")
      .insert({
        nome_arquivo,
        certificado_base64,
        senha_hash: senhaHash,
        senha_certificado: senha, // Salvar senha também no campo direto
        validade_inicio: infoCert.validade_inicio.toISOString(),
        validade_fim: infoCert.validade_fim.toISOString(),
        cnpj_certificado: infoCert.cnpj,
        razao_social_certificado: infoCert.razao_social,
        tipo: 'A1',
        ativo: true,
        filial_id: filial_id,
        empresa_id: filial.empresa_id
      })
      .select()
      .single()

    if (error) {
      console.error("Erro ao salvar certificado:", error)
      return NextResponse.json(
        { error: "Erro ao salvar certificado: " + error.message },
        { status: 500 }
      )
    }

    return NextResponse.json({ 
      success: true, 
      message: "Certificado configurado com sucesso",
      certificado: {
        id: data.id,
        nome_arquivo: data.nome_arquivo,
        validade_fim: data.validade_fim
      }
    })

  } catch (error: any) {
    console.error("Erro no upload do certificado:", error)
    return NextResponse.json(
      { error: error.message || "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
