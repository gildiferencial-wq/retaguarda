"use server"

import { createClient } from "@/lib/supabase/server"

function gerarCodigoAleatorio() {
  return Math.random().toString(36).substring(2, 10).toUpperCase()
}

export async function enviarConviteWhatsApp(nomeTerminal: string, telefone: string, mensagem?: string) {
  try {
    const supabase = await createClient()
    const codigoConvite = gerarCodigoAleatorio()
    const dataExpiracao = new Date()
    dataExpiracao.setHours(dataExpiracao.getHours() + 24) // Expira em 24h

    // Criar convite no banco
    const { data, error } = await supabase
      .from("convites_conexao")
      .insert({
        codigo_convite: codigoConvite,
        nome_terminal: nomeTerminal,
        telefone: telefone,
        mensagem: mensagem || "",
        data_expiracao: dataExpiracao.toISOString(),
        usuario_criador: "Admin",
      })
      .select()
      .single()

    if (error) throw error

    // Aqui você integraria com a API do WhatsApp
    // Por enquanto, simulamos o envio
    const mensagemWhatsApp = `
🔐 *Convite de Conexão - Sistema POS*

Olá! Você foi convidado a conectar o terminal *${nomeTerminal}* ao sistema.

*Código de Acesso:* ${codigoConvite}

Acesse o link para conectar:
${process.env.NEXT_PUBLIC_APP_URL || "https://seu-app.com"}/conectar-terminal

${mensagem ? `\n📝 Mensagem: ${mensagem}` : ""}

⏰ Este código expira em 24 horas.
    `.trim()

    console.log("[v0] Mensagem WhatsApp:", mensagemWhatsApp)
    console.log("[v0] Telefone:", telefone)

    // Atualizar status de envio
    await supabase
      .from("convites_conexao")
      .update({
        enviado_whatsapp: true,
        data_envio_whatsapp: new Date().toISOString(),
      })
      .eq("id", data.id)

    return { success: true, codigo: codigoConvite }
  } catch (error) {
    console.error("[v0] Erro ao enviar convite:", error)
    return { success: false, error: "Erro ao enviar convite" }
  }
}

export async function solicitarConexao(codigoAcesso: string | null, nomeTerminal: string, senha: string | null) {
  try {
    const supabase = await createClient()

    // Verificar código ou senha
    let conviteValido: { id: number } | null = null
    if (codigoAcesso) {
      const { data } = await supabase
        .from("convites_conexao")
        .select("*")
        .eq("codigo_convite", codigoAcesso)
        .eq("status", "PENDENTE")
        .single()

      if (!data) {
        return { success: false, error: "Código inválido ou expirado" }
      }
      conviteValido = data
    }

    // Obter IP do cliente (simulado)
    const ipTerminal = "192.168.0." + Math.floor(Math.random() * 255)

    // Criar solicitação
    const { data: solicitacao, error } = await supabase
      .from("solicitacoes_conexao")
      .insert({
        convite_id: conviteValido?.id || null,
        codigo_acesso: codigoAcesso,
        nome_terminal: nomeTerminal,
        ip_terminal: ipTerminal,
        senha_acesso: senha,
        navegador: "Chrome",
        sistema_operacional: "Windows 10",
      })
      .select()
      .single()

    if (error) throw error

    return { success: true, solicitacaoId: solicitacao.id }
  } catch (error) {
    console.error("[v0] Erro ao solicitar conexão:", error)
    return { success: false, error: "Erro ao solicitar conexão" }
  }
}

export async function aprovarSolicitacao(solicitacaoId: number) {
  try {
    const supabase = await createClient()

    // Atualizar solicitação
    await supabase
      .from("solicitacoes_conexao")
      .update({
        status: "APROVADO",
        data_aprovacao: new Date().toISOString(),
        usuario_aprovador: "Admin",
      })
      .eq("id", solicitacaoId)

    // Buscar dados da solicitação
    const { data: solicitacao } = await supabase
      .from("solicitacoes_conexao")
      .select("*")
      .eq("id", solicitacaoId)
      .single()

    if (solicitacao) {
      // Criar terminal conectado
      await supabase.from("terminais_conectados").insert({
        solicitacao_id: solicitacaoId,
        nome_terminal: solicitacao.nome_terminal,
        ip_terminal: solicitacao.ip_terminal,
        sessao_id: `SESSION_${Date.now()}`,
        status: "ONLINE",
      })
    }

    return { success: true }
  } catch (error) {
    console.error("[v0] Erro ao aprovar solicitação:", error)
    return { success: false, error: "Erro ao aprovar solicitação" }
  }
}

export async function rejeitarSolicitacao(solicitacaoId: number, motivo?: string) {
  try {
    const supabase = await createClient()

    await supabase
      .from("solicitacoes_conexao")
      .update({
        status: "REJEITADO",
        motivo_rejeicao: motivo || "",
        data_aprovacao: new Date().toISOString(),
        usuario_aprovador: "Admin",
      })
      .eq("id", solicitacaoId)

    return { success: true }
  } catch (error) {
    console.error("[v0] Erro ao rejeitar solicitação:", error)
    return { success: false, error: "Erro ao rejeitar solicitação" }
  }
}
