import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { randomUUID } from "crypto"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const supabase = await createClient()
    
    // Gerar UUID para o operador (operadores NAO usam Supabase Auth)
    // Operadores sao para acesso aos PDVs/Mobile, usam senha_pdv
    const operadorId = randomUUID()
    
    // Inserir diretamente na tabela operadores
    const { data, error } = await supabase
      .from("operadores")
      .insert({
        id: operadorId,
        empresa_id: body.empresa_id,
        filial_id: body.filial_id || null,
        codigo: body.codigo,
        nome: body.nome,
        cpf: body.cpf || null,
        senha_pdv: body.senha_pdv || "123456",
        nivel: body.nivel || "OPERADOR",
        nivel_acesso: body.nivel || "OPERADOR",
        limite_desconto_percentual: body.limite_desconto_percentual || 0,
        perm_abertura_caixa: body.perm_abertura_caixa ?? true,
        perm_fechamento_caixa: body.perm_fechamento_caixa ?? true,
        perm_sangria: body.perm_sangria ?? true,
        perm_cancelamento_item: body.perm_cancelamento_item ?? true,
        perm_cancelamento_cupom: body.perm_cancelamento_cupom ?? false,
        perm_desconto: body.perm_desconto ?? true,
        perm_consulta_preco: body.perm_consulta_preco ?? true,
        perm_edicao_cadastros: body.perm_edicao_cadastros ?? false,
        perm_relatorios: body.perm_relatorios ?? false,
        ativo: body.ativo ?? true,
        usuario_email: body.usuario_email || null,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ success: true, operador: data })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
