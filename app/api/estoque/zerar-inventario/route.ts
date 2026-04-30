import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const body = await request.json()
    const { 
      empresa_id, 
      filial_id, // null = todas as filiais
      nome_conferencia,
      operador_nome,
      tipo_movimentacao_id
    } = body

    console.log("[v0] API zerar-inventario - Dados recebidos:", { empresa_id, filial_id, nome_conferencia })

    if (!empresa_id || !nome_conferencia) {
      return NextResponse.json({ error: "Dados obrigatórios não informados" }, { status: 400 })
    }

    // 1. Buscar produtos que serão zerados
    let queryProdutos = supabase
      .from("produtos")
      .select("id, codigo, descricao, estoque_atual")
      .eq("empresa_id", empresa_id)
      .eq("ativo", true)
      .gt("estoque_atual", 0)

    if (filial_id) {
      queryProdutos = queryProdutos.eq("filial_id", filial_id)
    }

    const { data: produtos, error: erroProdutos } = await queryProdutos
    
    if (erroProdutos) {
      console.error("Erro ao buscar produtos:", erroProdutos)
      return NextResponse.json({ error: "Erro ao buscar produtos" }, { status: 500 })
    }

    if (!produtos || produtos.length === 0) {
      return NextResponse.json({ error: "Nenhum produto com estoque encontrado" }, { status: 400 })
    }

    // 2. Criar registro da conferência (campos corretos da tabela)
    const { data: conferencia, error: erroConferencia } = await supabase
      .from("conferencias_estoque")
      .insert({
        empresa_id,
        filial_id: filial_id || null,
        nome_conferencia,
        operador_nome: operador_nome || user.email,
        operador_id: user.id,
        status: "EM_ANDAMENTO",
        data_inicio: new Date().toISOString(),
        total_itens_conferidos: 0,
        total_divergencias: 0
      })
      .select()
      .single()

    if (erroConferencia) {
      console.error("Erro ao criar conferência:", erroConferencia)
      return NextResponse.json({ error: `Erro ao criar conferência: ${erroConferencia.message}` }, { status: 500 })
    }

    // 3. Criar itens da conferência com estoque anterior (backup)
    const itensConferencia = produtos.map(p => ({
      conferencia_id: conferencia.id,
      produto_id: p.id,
      filial_id: filial_id || null,
      quantidade_sistema: p.estoque_atual,
      quantidade_contada: null,
      divergencia: null,
      conferido: false
    }))

    const { error: erroItens } = await supabase
      .from("conferencias_estoque_itens")
      .insert(itensConferencia)

    if (erroItens) {
      console.error("Erro ao criar itens da conferência:", erroItens)
      await supabase.from("conferencias_estoque").delete().eq("id", conferencia.id)
      return NextResponse.json({ error: `Erro ao salvar itens: ${erroItens.message}` }, { status: 500 })
    }

    // 4. Zerar o estoque dos produtos
    const produtoIds = produtos.map(p => p.id)
    
    const { error: erroZerar } = await supabase
      .from("produtos")
      .update({ 
        estoque_atual: 0,
        updated_at: new Date().toISOString()
      })
      .in("id", produtoIds)

    if (erroZerar) {
      console.error("Erro ao zerar estoque:", erroZerar)
      return NextResponse.json({ error: "Erro ao zerar estoque" }, { status: 500 })
    }

    // 5. Tentar registrar no histórico (ignora erros pois tabela pode não existir)
    try {
      const historicoItens = produtos.map(p => ({
        empresa_id,
        filial_id: filial_id || null,
        produto_id: p.id,
        tipo: "saida",
        origem: "inventario",
        quantidade: p.estoque_atual,
        saldo_anterior: p.estoque_atual,
        saldo_posterior: 0,
        observacao: `Zeramento para conferência: ${nome_conferencia}`,
        usuario_id: user.id
      }))
      await supabase.from("estoque_historico").insert(historicoItens)
    } catch (e) {
      console.log("Histórico não registrado (tabela pode não existir)")
    }

    return NextResponse.json({
      success: true,
      conferencia_id: conferencia.id,
      total_produtos: produtos.length,
      total_estoque_zerado: produtos.reduce((acc, p) => acc + p.estoque_atual, 0),
      message: `Estoque zerado com sucesso. ${produtos.length} produtos afetados. Conferência #${conferencia.id} criada.`
    })

  } catch (error) {
    console.error("Erro geral:", error)
    return NextResponse.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}

// GET para listar conferências
export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const empresa_id = searchParams.get("empresa_id")

    if (!empresa_id) {
      return NextResponse.json({ error: "empresa_id obrigatório" }, { status: 400 })
    }

    const { data: conferencias, error } = await supabase
      .from("conferencias_estoque")
      .select(`
        *,
        filiais(nome, codigo)
      `)
      .eq("empresa_id", empresa_id)
      .order("created_at", { ascending: false })
      .limit(20)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(conferencias)

  } catch (error) {
    console.error("Erro:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
