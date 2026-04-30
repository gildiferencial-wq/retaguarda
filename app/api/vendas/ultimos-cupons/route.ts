import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    
    // Obter usuário logado
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 })
    }
    
    // Buscar empresa do usuário
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()
    
    if (!companyUser?.empresa_id) {
      return NextResponse.json({ error: "Empresa não encontrada" }, { status: 404 })
    }
    
    // Buscar parâmetros
    const url = new URL(request.url)
    const status = url.searchParams.get("status") || "FINALIZADO"
    const limit = parseInt(url.searchParams.get("limit") || "5")
    const caixaId = url.searchParams.get("caixa_id")
    
    // Construir query base - incluir dados da NFCe para reimpressão
    // NOTA: nfce_xml é necessário para reimpressão de cupons fiscais
    let query = supabase
      .from("vendas")
      .select(`
        id, 
        numero_cupom, 
        valor_total,
        valor_subtotal,
        data_venda,
        status,
        caixa_id,
        cpf_cnpj_consumidor,
        nfce_status,
        nfce_chave_acesso,
        nfce_protocolo,
        nfce_numero,
        nfce_serie,
        nfce_xml,
        operadores(nome), 
        caixas(numero, filial_id),
        vendas_itens(*, produtos(descricao, codigo)), 
        vendas_pagamentos(valor, forma_pagamento_id, formas_pagamento:forma_pagamento_id(descricao, tipo))
      `)
      .eq("empresa_id", companyUser.empresa_id)
      .in("status", status === "ALL" ? ["FINALIZADO", "CANCELADO"] : [status])
      .order("data_venda", { ascending: false })
      .limit(limit)
    
    // Filtrar por caixa_id se fornecido
    if (caixaId) {
      query = query.eq("caixa_id", caixaId)
    }
    
    const { data: cupons, error } = await query
    
    if (error) {
      console.error("[API] Erro ao buscar cupons:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    
    return NextResponse.json({ cupons: cupons || [] })
  } catch (err: any) {
    console.error("[API] Erro ao buscar cupons:", err)
    return NextResponse.json({ error: err.message || "Erro interno" }, { status: 500 })
  }
}
