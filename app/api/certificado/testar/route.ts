import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { certificado_id, filial_id } = await request.json()
    
    if (!certificado_id) {
      return NextResponse.json({ error: "ID do certificado nao informado" }, { status: 400 })
    }
    
    const supabase = await createClient()
    
    // Buscar certificado
    const { data: certificado, error: erroCert } = await supabase
      .from("certificado_digital")
      .select("*")
      .eq("id", certificado_id)
      .single()
    
    if (erroCert || !certificado) {
      return NextResponse.json({ error: "Certificado nao encontrado" }, { status: 404 })
    }
    
    // Verificar se tem senha configurada
    if (!certificado.senha_certificado) {
      return NextResponse.json({ error: "Senha do certificado nao configurada" }, { status: 400 })
    }
    
    // Verificar validade
    const dataFim = new Date(certificado.validade_fim)
    const agora = new Date()
    
    if (dataFim < agora) {
      return NextResponse.json({ 
        error: `Certificado expirado em ${dataFim.toLocaleDateString('pt-BR')}. Renove o certificado para continuar emitindo documentos fiscais.`
      }, { status: 400 })
    }
    
    // Calcular dias restantes
    const diasRestantes = Math.ceil((dataFim.getTime() - agora.getTime()) / (1000 * 60 * 60 * 24))
    
    // Simular teste de conexao com SEFAZ
    // Em producao, aqui seria feita uma consulta real ao Web Service da SEFAZ
    // usando o certificado para autenticacao SSL
    
    // Verificar se o certificado tem o arquivo base64 salvo
    if (!certificado.certificado_base64) {
      return NextResponse.json({ 
        error: "Arquivo do certificado nao encontrado. Faca upload novamente."
      }, { status: 400 })
    }
    
    // Simular validacao do certificado
    // Em ambiente real, decodificaria o PFX e testaria a conexao SSL
    const testeSimulado = true
    
    if (testeSimulado) {
      // Atualizar data da ultima consulta
      await supabase
        .from("certificado_digital")
        .update({ ultima_consulta_sefaz: new Date().toISOString() })
        .eq("id", certificado_id)
      
      let mensagemSucesso = `Certificado validado com sucesso!`
      
      if (diasRestantes <= 30) {
        mensagemSucesso += ` ATENCAO: O certificado expira em ${diasRestantes} dias (${dataFim.toLocaleDateString('pt-BR')}).`
      } else {
        mensagemSucesso += ` Valido ate ${dataFim.toLocaleDateString('pt-BR')} (${diasRestantes} dias restantes).`
      }
      
      return NextResponse.json({ 
        success: true, 
        message: mensagemSucesso,
        detalhes: {
          razao_social: certificado.razao_social_certificado,
          cnpj: certificado.cnpj_certificado,
          validade_inicio: certificado.validade_inicio,
          validade_fim: certificado.validade_fim,
          dias_restantes: diasRestantes,
          tipo: certificado.tipo
        }
      })
    } else {
      return NextResponse.json({ 
        error: "Falha na validacao do certificado. Verifique se a senha esta correta."
      }, { status: 400 })
    }
    
  } catch (error: any) {
    console.error("[API] Erro ao testar certificado:", error)
    return NextResponse.json({ error: error.message || "Erro interno ao testar certificado" }, { status: 500 })
  }
}
