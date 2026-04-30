import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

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
    const { empresa_id, filial_id, produto_ids, nome_inventario, operador_nome } = body

    if (!empresa_id) {
      return NextResponse.json({ error: "Empresa não identificada" }, { status: 400 })
    }

    if (!produto_ids || produto_ids.length === 0) {
      return NextResponse.json({ error: "Nenhum produto selecionado" }, { status: 400 })
    }

    if (!nome_inventario) {
      return NextResponse.json({ error: "Nome do inventário é obrigatório" }, { status: 400 })
    }

    // 1. Criar registro do inventário
    const { data: inventario, error: errInv } = await supabaseAdmin
      .from("inventarios")
      .insert({
        codigo: `INV-${Date.now()}`,
        descricao: nome_inventario,
        nome_balanco: nome_inventario,
        status: "EM_ANDAMENTO",
        data_inicio: new Date().toISOString(),
        responsavel_app: operador_nome,
        total_produtos: produto_ids.length,
        total_itens: produto_ids.length
      })
      .select()
      .single()

    if (errInv) {
      console.error("Erro ao criar inventário:", errInv)
      return NextResponse.json({ error: "Erro ao criar inventário" }, { status: 500 })
    }

    // 2. Buscar produtos com estoque atual para backup
    const { data: produtos, error: errProd } = await supabaseAdmin
      .from("produtos")
      .select("id, codigo, descricao, estoque_atual, unidade")
      .eq("empresa_id", empresa_id)
      .in("id", produto_ids)

    if (errProd || !produtos) {
      return NextResponse.json({ error: "Erro ao buscar produtos" }, { status: 500 })
    }

    // 3. Fazer backup do estoque atual
    const backupItems = produtos.map(p => ({
      inventario_id: inventario.id,
      produto_id: p.id,
      quantidade_anterior: p.estoque_atual || 0,
      data_backup: new Date().toISOString()
    }))

    const { error: errBackup } = await supabaseAdmin
      .from("estoque_backup")
      .insert(backupItems)

    if (errBackup) {
      console.error("Erro ao fazer backup:", errBackup)
      // Continua mesmo com erro no backup
    }

    // 4. Zerar estoque dos produtos selecionados
    const produtosZerados: string[] = []
    const erros: string[] = []

    for (const produto of produtos) {
      const estoqueAnterior = produto.estoque_atual || 0
      
      if (estoqueAnterior === 0) continue // Pula produtos já zerados

      // Atualizar estoque para zero
      const { error: errUpdate } = await supabaseAdmin
        .from("produtos")
        .update({ estoque_atual: 0 })
        .eq("id", produto.id)

      if (errUpdate) {
        erros.push(`Erro ao zerar ${produto.codigo}: ${errUpdate.message}`)
        continue
      }

      // Registrar no histórico
      await supabaseAdmin.from("estoque_historico").insert({
        empresa_id,
        filial_id: filial_id || null,
        produto_id: produto.id,
        tipo: "SAIDA",
        quantidade: estoqueAnterior,
        saldo_anterior: estoqueAnterior,
        saldo_posterior: 0,
        origem: "inventario",
        nome_balanco: nome_inventario,
        observacao: `Zeramento para inventário: ${nome_inventario}`
      })

      // Criar item do inventário
      await supabaseAdmin.from("inventarios_itens").insert({
        inventario_id: inventario.id,
        produto_id: produto.id,
        codigo_produto: produto.codigo,
        quantidade_sistema: estoqueAnterior,
        quantidade_contada: 0,
        divergencia: -estoqueAnterior,
        data_contagem: new Date().toISOString()
      })

      produtosZerados.push(produto.id)
    }

    // 5. Atualizar data de estoque inicial nas configurações
    await supabaseAdmin
      .from("configuracoes_sistema")
      .upsert({
        empresa_id,
        filial_id: filial_id || null,
        data_estoque_inicial: new Date().toISOString().split("T")[0]
      }, {
        onConflict: "empresa_id,filial_id"
      })

    return NextResponse.json({
      success: true,
      message: `Estoque zerado com sucesso! ${produtosZerados.length} produto(s) zerado(s).`,
      inventario_id: inventario.id,
      produtos_zerados: produtosZerados.length,
      erros: erros.length > 0 ? erros : undefined
    })

  } catch (error: any) {
    console.error("Erro na API zerar-inventario-parcial:", error)
    return NextResponse.json(
      { error: error.message || "Erro interno do servidor" },
      { status: 500 }
    )
  }
}
