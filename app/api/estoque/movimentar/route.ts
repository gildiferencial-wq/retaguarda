import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export type TipoMovimentacao = 
  | "VENDA_PDV" 
  | "VENDA_BALCAO" 
  | "PEDIDO_ONLINE" 
  | "ENTRADA_NOTA" 
  | "ENTRADA_INVENTARIO" 
  | "AJUSTE_MANUAL" 
  | "ESTORNO_CANCELAMENTO"
  | "TRANSFERENCIA_SAIDA"
  | "TRANSFERENCIA_ENTRADA"
  | "TROCA_ENTRADA"

interface MovimentarEstoqueRequest {
  produto_id: string
  filial_id: string
  quantidade: number
  tipo: TipoMovimentacao
  origem_id?: string // ID da venda, nota, inventario, etc
  observacao?: string
  usuario_id?: string
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const body: MovimentarEstoqueRequest = await request.json()

    const { produto_id, filial_id, quantidade, tipo, origem_id, observacao, usuario_id } = body

    if (!produto_id || !filial_id || quantidade === undefined || !tipo) {
      return NextResponse.json({ error: "Campos obrigatorios: produto_id, filial_id, quantidade, tipo" }, { status: 400 })
    }

    // Buscar estoque atual do produto
    const { data: produto, error: produtoError } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, estoque_atual, filial_id")
      .eq("id", produto_id)
      .single()

    if (produtoError || !produto) {
      return NextResponse.json({ error: "Produto nao encontrado" }, { status: 404 })
    }

    const estoqueAnterior = Number(produto.estoque_atual) || 0
    
    // Determinar se é entrada ou saída
    const tiposEntrada = ["ENTRADA_NOTA", "ENTRADA_INVENTARIO", "ESTORNO_CANCELAMENTO", "TRANSFERENCIA_ENTRADA", "TROCA_ENTRADA"]
    const isEntrada = tiposEntrada.includes(tipo)
    
    // Calcular novo estoque
    const novoEstoque = isEntrada 
      ? estoqueAnterior + Math.abs(quantidade)
      : estoqueAnterior - Math.abs(quantidade)

    // Buscar empresa_id do produto
    const { data: produtoEmpresa } = await supabase
      .from("produtos")
      .select("empresa_id")
      .eq("id", produto_id)
      .single()

    // 1. Atualizar estoque_filiais PRIMEIRO (fonte da verdade)
    const { data: estoqueFilial } = await supabase
      .from("estoque_filiais")
      .select("id, quantidade")
      .eq("filial_id", filial_id)
      .eq("produto_id", produto_id)
      .maybeSingle()

    let novaQtdFilial = 0
    if (estoqueFilial) {
      novaQtdFilial = isEntrada
        ? estoqueFilial.quantidade + Math.abs(quantidade)
        : estoqueFilial.quantidade - Math.abs(quantidade)
      await supabase
        .from("estoque_filiais")
        .update({ quantidade: novaQtdFilial })
        .eq("id", estoqueFilial.id)
    } else {
      novaQtdFilial = isEntrada ? Math.abs(quantidade) : 0
      const { data: prodCusto } = await supabase.from("produtos").select("preco_custo").eq("id", produto_id).single()
      await supabase.from("estoque_filiais").insert({
        filial_id,
        produto_id,
        quantidade: novaQtdFilial,
        custo_medio: prodCusto?.preco_custo || 0,
      })
    }

    // 2. Recalcular estoque_atual como SOMA de estoque_filiais (fonte da verdade)
    const { data: todosEstoques } = await supabase
      .from("estoque_filiais")
      .select("quantidade")
      .eq("produto_id", produto_id)

    const novoEstoqueGlobal = (todosEstoques || []).reduce((sum, ef) => sum + Number(ef.quantidade || 0), 0)

    const { error: updateError } = await supabase
      .from("produtos")
      .update({ estoque_atual: novoEstoqueGlobal })
      .eq("id", produto_id)

    if (updateError) {
      return NextResponse.json({ error: "Erro ao atualizar estoque: " + updateError.message }, { status: 500 })
    }

    // 3. Registrar no historico de estoque (usar origem_id_texto para IDs numericos)
    const { error: historicoError } = await supabase
      .from("estoque_historico")
      .insert({
        empresa_id: produtoEmpresa?.empresa_id,
        filial_id,
        produto_id,
        tipo: isEntrada ? "ENTRADA" : "SAIDA",
        quantidade: isEntrada ? Math.abs(quantidade) : -Math.abs(quantidade),
        saldo_anterior: estoqueAnterior,
        saldo_posterior: novoEstoqueGlobal,
        origem: tipo,
        origem_id_texto: origem_id ? String(origem_id) : null,
        observacao,
        usuario_id
      })

    if (historicoError) {
      console.error("Erro ao registrar historico:", historicoError)
    }

    return NextResponse.json({
      success: true,
      produto_id,
      estoque_anterior: estoqueAnterior,
      estoque_atual: novoEstoqueGlobal,
      quantidade_movimentada: isEntrada ? quantidade : -quantidade,
      tipo
    })

  } catch (error) {
    console.error("Erro na movimentacao de estoque:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}

// Movimentar multiplos produtos de uma vez (para vendas)
export async function PUT(request: Request) {
  try {
    const supabase = await createClient()
    const body = await request.json()

    const { itens, filial_id, tipo, tipo_movimento_id, origem_id, observacao, usuario_id } = body

    if (!itens || !Array.isArray(itens) || itens.length === 0) {
      return NextResponse.json({ error: "Lista de itens obrigatoria" }, { status: 400 })
    }

    if (!tipo) {
      return NextResponse.json({ error: "tipo obrigatorio" }, { status: 400 })
    }
    
    // VERIFICACAO DE DUPLICIDADE: Se for ENTRADA_NOTA, verificar se já existe movimentação
    if (tipo === "ENTRADA_NOTA" && origem_id) {
      const origemIdStr = String(origem_id)
      const { data: movExistente } = await supabase
        .from("estoque_historico")
        .select("id")
        .eq("origem", "ENTRADA_NOTA")
        .eq("origem_id_texto", origemIdStr)
        .limit(1)
      
      if (movExistente && movExistente.length > 0) {
        return NextResponse.json({ 
          error: "Esta nota ja teve o estoque movimentado anteriormente. Duplicidade evitada.",
          duplicidade: true 
        }, { status: 409 })
      }
    }
    
    // Buscar o tipo de movimento para determinar a operacao (SOMAR/SUBTRAIR)
    let operacao = "SUBTRAIR" // padrao para vendas
    let tipoMovimento = "SAIDA"
    
    if (tipo_movimento_id) {
      const { data: tipoMov } = await supabase
        .from("tipos_movimentacao")
        .select("tipo, operacao")
        .eq("id", tipo_movimento_id)
        .single()
      
      if (tipoMov) {
        operacao = tipoMov.operacao
        tipoMovimento = tipoMov.tipo
      }
    } else {
      // Fallback para lógica antiga
    const tiposEntrada = ["ENTRADA_NOTA", "ENTRADA_INVENTARIO", "ESTORNO_CANCELAMENTO", "TRANSFERENCIA_ENTRADA", "TROCA_ENTRADA"]
      if (tiposEntrada.includes(tipo)) {
        operacao = "SOMAR"
        tipoMovimento = "ENTRADA"
      }
    }

    type ResultadoMovimentacao = {
      produto_id: string
      estoque_anterior?: number
      estoque_atual?: number
      erro_update?: string
      erro_historico?: string
      historico_id?: string
      estoque_filial?: number
      estoque_global?: number
      ok?: boolean
    }

    const resultados: ResultadoMovimentacao[] = []

    for (const item of itens) {
      const { produto_id, quantidade } = item

      // Buscar estoque atual e dados do produto
      const { data: produto } = await supabase
        .from("produtos")
        .select("id, estoque_atual, empresa_id, filial_id")
        .eq("id", produto_id)
        .single()

      if (!produto) continue

      const estoqueAnterior = Number(produto.estoque_atual) || 0
      
      // Calcular novo estoque baseado na operacao do tipo de movimento
      const novoEstoque = operacao === "SOMAR" 
        ? estoqueAnterior + Math.abs(quantidade)
        : estoqueAnterior - Math.abs(quantidade)
      
      // Usar filial_id fornecido ou do produto
      const filialIdFinal = filial_id || produto.filial_id

      // 1. Atualizar estoque_filiais PRIMEIRO (fonte da verdade)
      if (filialIdFinal) {
        const { data: estoqueFilial } = await supabase
          .from("estoque_filiais")
          .select("id, quantidade")
          .eq("filial_id", filialIdFinal)
          .eq("produto_id", produto_id)
          .maybeSingle()

        if (estoqueFilial) {
          const novaQtdFilial = operacao === "SOMAR"
            ? estoqueFilial.quantidade + Math.abs(quantidade)
            : estoqueFilial.quantidade - Math.abs(quantidade)
          await supabase
            .from("estoque_filiais")
            .update({ quantidade: novaQtdFilial })
            .eq("id", estoqueFilial.id)
        } else if (operacao === "SOMAR") {
          await supabase.from("estoque_filiais").insert({
            filial_id: filialIdFinal,
            produto_id,
            quantidade: Math.abs(quantidade),
            custo_medio: 0,
          })
        }
      }

      // 2. Recalcular estoque_atual como SOMA de estoque_filiais
      const { data: todosEstoques } = await supabase
        .from("estoque_filiais")
        .select("quantidade")
        .eq("produto_id", produto_id)

      const novoEstoqueGlobal = (todosEstoques || []).reduce((sum: number, ef: any) => sum + Number(ef.quantidade || 0), 0)

      await supabase
        .from("produtos")
        .update({ estoque_atual: novoEstoqueGlobal })
        .eq("id", produto_id)

      // 3. Registrar historico (usar origem_id_texto para IDs numericos)
      const historicoData: any = {
        empresa_id: produto.empresa_id,
        filial_id: filialIdFinal,
        produto_id,
        tipo: tipoMovimento,
        tipo_movimento_id: tipo_movimento_id || null,
        quantidade: operacao === "SOMAR" ? Math.abs(quantidade) : -Math.abs(quantidade),
        saldo_anterior: estoqueAnterior,
        saldo_posterior: novoEstoqueGlobal,
        origem: tipo,
        origem_id_texto: origem_id ? String(origem_id) : null, // Usar campo texto para IDs de qualquer tipo
        observacao,
        usuario_id
      }
      
      const { error: insertError } = await supabase
        .from("estoque_historico")
        .insert(historicoData)
      
      if (insertError) {
        console.error("Erro ao inserir historico:", insertError)
      }

      resultados.push({ produto_id, estoque_anterior: estoqueAnterior, estoque_atual: novoEstoqueGlobal })
    }
    
    return NextResponse.json({
      success: true,
      total_itens: resultados.length,
      resultados
    })

  } catch (error) {
    console.error("Erro na movimentacao em lote:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
