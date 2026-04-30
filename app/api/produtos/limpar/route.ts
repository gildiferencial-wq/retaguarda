import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { empresaId } = await request.json()
    
    if (!empresaId) {
      return NextResponse.json({ error: "empresaId é obrigatório" }, { status: 400 })
    }

    const supabase = await createClient()
    
    // Buscar todos os IDs dos produtos da empresa
    const { data: produtos, error: fetchError } = await supabase
      .from("produtos")
      .select("id")
      .eq("empresa_id", empresaId)
    
    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 })
    }
    
    if (!produtos || produtos.length === 0) {
      return NextResponse.json({ success: true, deletados: 0, message: "Nenhum produto para deletar" })
    }
    
    const produtosIds = produtos.map(p => p.id)
    const totalProdutos = produtosIds.length
    
    // Lista de tabelas que referenciam produtos (ordem importante)
    const tabelasFilhas = [
      "pedidos_representantes_itens",
      "catalogo_sessoes_itens", 
      "combo_itens",
      "composicoes_itens",
      "tabelas_descontos_itens",
      "tabelas_precos_itens",
      "estoque_filiais",
      "estoque_historico",
      "inventarios_itens",
      "inventarios_temp",
      "inventory_counts",
      "conferencias_estoque_itens",
      "produtos_alterados",
      "produtos_avariados",
      "marketplace_produtos",
      "vendas_itens",
      "fichas_tecnicas_insumos"
    ]
    
    // Deletar em lotes de 100 para cada tabela
    const BATCH_SIZE = 100
    const erros: string[] = []
    
    for (const tabela of tabelasFilhas) {
      for (let i = 0; i < produtosIds.length; i += BATCH_SIZE) {
        const batch = produtosIds.slice(i, i + BATCH_SIZE)
        const { error } = await supabase
          .from(tabela)
          .delete()
          .in("produto_id", batch)
        
        if (error && !error.message.includes("does not exist")) {
          erros.push(`${tabela}: ${error.message}`)
        }
      }
    }
    
    // Agora deletar os produtos em si
    for (let i = 0; i < produtosIds.length; i += BATCH_SIZE) {
      const batch = produtosIds.slice(i, i + BATCH_SIZE)
      const { error } = await supabase
        .from("produtos")
        .delete()
        .in("id", batch)
        .eq("empresa_id", empresaId) // Segurança extra
      
      if (error) {
        erros.push(`produtos: ${error.message}`)
      }
    }
    
    if (erros.length > 0) {
      return NextResponse.json({ 
        success: false, 
        deletados: totalProdutos,
        erros 
      }, { status: 500 })
    }
    
    return NextResponse.json({ 
      success: true, 
      deletados: totalProdutos,
      message: `${totalProdutos} produtos deletados com sucesso`
    })
    
  } catch (error: any) {
    console.error("[API limpar produtos] Erro:", error)
    return NextResponse.json({ error: error.message || "Erro interno" }, { status: 500 })
  }
}
