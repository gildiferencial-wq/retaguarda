import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

// Gera numero do cupom no formato: EEFFPPNNNNN
// EE = 2 digitos da empresa (sequencial)
// FF = 2 digitos da filial (numero)
// PP = 2 digitos do PDV (numero do caixa)
// NNNNN = 5 digitos sequencial (comeca em 00001)
export async function POST(request: Request) {
  try {
    const { empresa_id, filial_id, caixa_numero } = await request.json()

    if (!empresa_id || !caixa_numero) {
      return NextResponse.json({ error: "empresa_id e caixa_numero obrigatorios" }, { status: 400 })
    }

    const supabase = await createClient()

    // Buscar dados da empresa para pegar um identificador (usaremos os 2 primeiros digitos do id ou sequencial)
    const { data: empresa } = await supabase
      .from("empresas")
      .select("id")
      .eq("id", empresa_id)
      .single()

    // Buscar numero da filial
    let filialNumero = 1
    if (filial_id) {
      const { data: filial } = await supabase
        .from("filiais")
        .select("numero")
        .eq("id", filial_id)
        .single()
      filialNumero = filial?.numero || 1
    }

    // Buscar ultimo numero de cupom para este caixa/filial no dia atual
    const hoje = new Date().toISOString().split("T")[0]
    
    const { data: ultimaVenda } = await supabase
      .from("vendas")
      .select("numero_cupom")
      .eq("empresa_id", empresa_id)
      .gte("created_at", hoje + "T00:00:00")
      .lte("created_at", hoje + "T23:59:59")
      .not("numero_cupom", "is", null)
      .order("numero_cupom", { ascending: false })
      .limit(1)
      .maybeSingle()

    // Extrair sequencial do ultimo cupom ou iniciar em 1
    let sequencial = 1
    if (ultimaVenda?.numero_cupom) {
      const ultimoNumero = String(ultimaVenda.numero_cupom)
      // Pegar os ultimos 5 digitos
      const ultimoSequencial = parseInt(ultimoNumero.slice(-5), 10)
      if (!isNaN(ultimoSequencial)) {
        sequencial = ultimoSequencial + 1
      }
    }

    // Montar numero do cupom
    // EE = digitos 01 a 99 (usaremos 01 por padrao ou baseado em algum identificador)
    const empresaDigitos = "01" // Pode ser ajustado conforme necessidade
    const filialDigitos = String(filialNumero).padStart(2, "0")
    const caixaDigitos = String(caixa_numero).padStart(2, "0")
    const sequencialDigitos = String(sequencial).padStart(5, "0")

    const numeroCupom = `${empresaDigitos}${filialDigitos}${caixaDigitos}${sequencialDigitos}`

    return NextResponse.json({ 
      numero_cupom: numeroCupom,
      sequencial,
      empresa: empresaDigitos,
      filial: filialDigitos,
      caixa: caixaDigitos
    })

  } catch (error) {
    console.error("Erro ao gerar numero do cupom:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
