import { createClient } from "@/lib/supabase/server"
import { notFound } from "next/navigation"
import PropostaClienteForm from "./proposta-cliente-form"

interface PageProps {
  params: Promise<{ token: string }>
}

export default async function PropostaPage({ params }: PageProps) {
  const { token } = await params
  const supabase = await createClient()

  // Buscar proposta pelo token
  const { data: proposta, error } = await supabase
    .from("propostas_representante")
    .select(`
      id,
      numero_proposta,
      titulo,
      mensagem_personalizada,
      status,
      valor_total,
      valor_selecionado,
      data_validade,
      validade_dias,
      cliente_id,
      representantes (
        id,
        nome,
        telefone
      ),
      clientes (
        id,
        nome_razao_social,
        fantasia
      ),
      empresas (
        id,
        razao_social,
        nome_fantasia,
        logo_url
      )
    `)
    .eq("token_acesso", token)
    .single()

  if (error || !proposta) {
    notFound()
  }

  // Se o join do cliente nao trouxe os dados, buscar separadamente
  let clienteData = proposta.clientes
  if (!clienteData || !clienteData.nome_razao_social) {
    const { data: clienteBuscado } = await supabase
      .from("clientes")
      .select("id, nome_razao_social, fantasia")
      .eq("id", proposta.cliente_id)
      .single()
    
    if (clienteBuscado) {
      clienteData = clienteBuscado
    }
  }

  // Atualizar proposta com dados do cliente
  const propostaCompleta = {
    ...proposta,
    clientes: clienteData
  }

  // Buscar itens da proposta
  const { data: itens } = await supabase
    .from("propostas_representante_itens")
    .select(`
      id,
      produto_id,
      descricao,
      codigo,
      unidade,
      quantidade,
      preco_unitario,
      preco_total,
      selecionado,
      quantidade_selecionada,
      ordem,
      produtos (
        imagem_url
      )
    `)
    .eq("proposta_id", proposta.id)
    .order("ordem")

  // Verificar se expirou
  const expirada = propostaCompleta.data_validade && new Date(propostaCompleta.data_validade) < new Date()

  // Atualizar status para visualizada se ainda nao foi
  if (propostaCompleta.status === "enviada") {
    await supabase
      .from("propostas_representante")
      .update({ 
        status: "visualizada",
        data_visualizacao: new Date().toISOString()
      })
      .eq("id", propostaCompleta.id)
  }

  return (
    <PropostaClienteForm 
      proposta={propostaCompleta as any} 
      itens={itens || []} 
      expirada={expirada || false}
      token={token}
    />
  )
}
