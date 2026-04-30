import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { vendaId, motivo } = await request.json()

    if (!vendaId || !motivo) {
      return NextResponse.json({ error: "vendaId e motivo sao obrigatorios" }, { status: 400 })
    }

    const supabase = await createClient()

    // Buscar dados da venda para a ocorrencia (incluindo dados NFC-e)
    const { data: venda } = await supabase
      .from("vendas")
      .select("id, empresa_id, caixa_id, operador_id, valor_total, numero_cupom, estoque_baixado, nfce_chave_acesso, nfce_protocolo, nfce_status")
      .eq("id", vendaId)
      .single()

    if (!venda) {
      return NextResponse.json({ error: "Venda nao encontrada" }, { status: 404 })
    }

    // Se a venda tem NFC-e autorizada, cancelar na SEFAZ primeiro
    let nfceCancelada = false
    let nfceErro = null
    if (venda.nfce_chave_acesso && venda.nfce_protocolo && venda.nfce_status !== "CANCELADA") {
      try {
        const baseUrl = process.env.VERCEL_URL
          ? `https://${process.env.VERCEL_URL}`
          : process.env.NEXT_PUBLIC_SUPABASE_URL
            ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
            : "http://localhost:3000"

        const nfceRes = await fetch(`${baseUrl}/api/nfce/cancelar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ vendaId, motivo }),
        })
        const nfceData = await nfceRes.json()

        if (nfceData.sucesso) {
          nfceCancelada = true
          console.log("[API] NFC-e cancelada na SEFAZ com sucesso")
        } else {
          nfceErro = nfceData.erro || nfceData.error || "Erro ao cancelar NFC-e"
          console.warn("[API] Falha ao cancelar NFC-e na SEFAZ:", nfceErro)
          // NAO impede o cancelamento da venda, mas avisa
        }
      } catch (err: any) {
        nfceErro = err.message
        console.error("[API] Erro ao chamar cancelamento NFC-e:", err)
      }
    }

    // Buscar filial_id do caixa
    let filialId = null
    if (venda.caixa_id) {
      const { data: caixa } = await supabase
        .from("caixas")
        .select("filial_id")
        .eq("id", venda.caixa_id)
        .single()
      filialId = caixa?.filial_id
    }

    // ESTORNO DE ESTOQUE - Se a venda tinha estoque baixado, fazer entrada de estorno
    if (venda.estoque_baixado && filialId) {
      // Buscar itens da venda
      const { data: itensVenda } = await supabase
        .from("vendas_itens")
        .select("produto_id, quantidade")
        .eq("venda_id", vendaId)

      if (itensVenda && itensVenda.length > 0) {
        // Fazer estorno de cada item (entrada de estoque)
        for (const item of itensVenda) {
          // Buscar estoque atual do produto
          const { data: produto } = await supabase
            .from("produtos")
            .select("estoque_atual")
            .eq("id", item.produto_id)
            .single()

          const estoqueAnterior = Number(produto?.estoque_atual) || 0
          const novoEstoque = estoqueAnterior + item.quantidade

          // Atualizar estoque do produto (devolver)
          await supabase
            .from("produtos")
            .update({ estoque_atual: novoEstoque })
            .eq("id", item.produto_id)

          // Registrar no historico como estorno
          await supabase
            .from("estoque_historico")
            .insert({
              produto_id: item.produto_id,
              filial_id: filialId,
              tipo_movimentacao: "ESTORNO_CANCELAMENTO",
              quantidade: item.quantidade,
              estoque_anterior: estoqueAnterior,
              estoque_posterior: novoEstoque,
              origem_id: vendaId,
              observacao: `Estorno por cancelamento - Cupom #${venda.numero_cupom || vendaId}. Motivo: ${motivo}`,
              usuario_id: venda.operador_id
            })
        }
        console.log(`[API] Estorno de estoque realizado para ${itensVenda.length} itens`)
      }
    }

    // Inserir ocorrencia (com descricao preenchida)
    await supabase.from("ocorrencias").insert({
      empresa_id: venda.empresa_id,
      caixa_id: venda.caixa_id,
      operador_id: venda.operador_id,
      venda_id: vendaId,
      tipo: "CANCELAMENTO",
      descricao: `Cancelamento de venda #${venda.numero_cupom || vendaId}. Motivo: ${motivo}`,
      valor_envolvido: venda.valor_total,
      data_ocorrencia: new Date().toISOString(),
    })

    // Atualizar venda para CANCELADO (NAO DELETA - mantem para auditoria)
    const { error } = await supabase
      .from("vendas")
      .update({
        status: "CANCELADO",
        data_cancelamento: new Date().toISOString(),
        motivo_cancelamento: motivo,
      })
      .eq("id", vendaId)

    if (error) {
      console.error("[API] Erro ao cancelar venda:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true,
      message: nfceCancelada
        ? "Venda cancelada com sucesso. NFC-e cancelada na SEFAZ. Estoque estornado."
        : nfceErro
          ? `Venda cancelada. ATENCAO: NFC-e NAO cancelada na SEFAZ: ${nfceErro}`
          : "Venda cancelada com sucesso. Estoque estornado.",
      estoque_estornado: venda.estoque_baixado,
      nfce_cancelada: nfceCancelada,
      nfce_erro: nfceErro,
      tinha_nfce: !!(venda.nfce_chave_acesso && venda.nfce_protocolo),
    })
  } catch (err: any) {
    console.error("[API] Erro ao cancelar venda:", err)
    return NextResponse.json({ error: err.message || "Erro interno" }, { status: 500 })
  }
}
