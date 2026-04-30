import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { gerarXMLNFCe } from "@/lib/fiscal/nfce-generator"

/**
 * Endpoint de diagnostico para gerar o XML e retornar sem enviar a SEFAZ
 * Permite analisar o XML bruto que seria enviado
 */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { venda_id, empresa_id } = body

    const supabase = await createClient()

    // Buscar empresa
    const { data: empresaNFCe } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", empresa_id)
      .single()

    if (!empresaNFCe) {
      return NextResponse.json({ erro: "Empresa nao encontrada" }, { status: 404 })
    }

    // Buscar venda
    const { data: venda } = await supabase
      .from("vendas")
      .select("*")
      .eq("id", venda_id)
      .single()

    if (!venda) {
      return NextResponse.json({ erro: "Venda nao encontrada" }, { status: 404 })
    }

    // Buscar itens
    const { data: itensVenda, error: errItens } = await supabase
      .from("vendas_itens")
      .select("*, produtos(ncm_id, codigo_barras, unidade, origem_mercadoria, cest, ncm_ref:ncm_id(codigo))")
      .eq("venda_id", venda_id)

    if (errItens) {
      return NextResponse.json({ erro: `Erro ao buscar itens: ${errItens.message}` }, { status: 400 })
    }

    // Buscar pagamentos
    const { data: pagamentos } = await supabase
      .from("vendas_pagamentos")
      .select("*")
      .eq("venda_id", venda_id)

    // Buscar dados fiscais dos produtos
    for (const item of (itensVenda || [])) {
      if (item.produto_id) {
        const { data: fiscal } = await supabase
          .from("produtos_fiscal")
          .select("*")
          .eq("produto_id", item.produto_id)
          .maybeSingle()
        if (fiscal) {
          item._fiscal = fiscal
        }
      }
    }

    // Mapear itens
    const itensNFCe = (itensVenda || []).map((item: any) => ({
      sequencia: item.sequencia || 1,
      codigo_produto: item.codigo_produto || item.produto_id || "1",
      descricao_produto: item.descricao_produto || item.nome_produto || "PRODUTO",
      ncm: item.produtos?.ncm_ref?.codigo || item._fiscal?.ncm || null,
      cean: item.produtos?.codigo_barras || null,
      cest: item.produtos?.cest || item._fiscal?.cest || null,
      origem_mercadoria: item.produtos?.origem_mercadoria || item._fiscal?.origem || "0",
      quantidade: item.quantidade,
      unidade: item.produtos?.unidade || "UN",
      preco_unitario: item.preco_unitario,
      preco_total: item.preco_total || item.valor_total,
      preco_final: item.preco_final || item.valor_final,
      desconto: item.desconto || 0,
      cfop: item._fiscal?.cfop || "5102",
      cst_icms: item._fiscal?.csosn || item._fiscal?.cst_icms || "102",
      aliquota_icms: item._fiscal?.aliquota_icms || 0,
      cst_pis: item._fiscal?.cst_pis || "49",
      aliquota_pis: item._fiscal?.aliquota_pis || 0,
      cst_cofins: item._fiscal?.cst_cofins || "49",
      aliquota_cofins: item._fiscal?.aliquota_cofins || 0,
      origem: item.produtos?.origem_mercadoria || "0",
    }))

    // Mapear pagamentos
    const pagamentosNFCe = (pagamentos || []).map((pag: any) => ({
      tipo: pag.forma_pagamento?.tipo || pag.forma_pagamento?.descricao || pag.tipo || "DINHEIRO",
      valor: pag.valor,
    }))

    const proximoNumero = (empresaNFCe.numero_nfce_atual || 0) + 1

    // Gerar XML - adicionar municipio se não existir
    const empresaComMunicipio = {
      ...empresaNFCe,
      municipio: empresaNFCe.municipio || empresaNFCe.cidade,
    } as any
    
    const { xml, chaveAcesso } = gerarXMLNFCe(
      empresaComMunicipio,
      {
        id: venda.id,
        data_venda: venda.data_venda || new Date().toISOString(),
        valor_subtotal: venda.valor_subtotal || venda.subtotal,
        valor_desconto: venda.valor_desconto || venda.desconto || 0,
        valor_total: venda.valor_total || venda.total,
        troco: venda.troco || 0,
      },
      itensNFCe,
      pagamentosNFCe,
      proximoNumero,
    )

    // Analisar problemas no XML
    const problemas: string[] = []

    // Verificar campos obrigatorios
    if (!xml.includes("<cUF>")) problemas.push("cUF ausente")
    if (!xml.includes("<cNF>")) problemas.push("cNF ausente")
    if (!xml.includes("<mod>65</mod>")) problemas.push("mod nao e 65")
    if (!xml.includes("<CNPJ>")) problemas.push("CNPJ ausente")
    if (!xml.includes("<NCM>")) problemas.push("NCM ausente")
    if (!xml.includes("<det ")) problemas.push("Nenhum item (det)")
    if (!xml.includes("<pag>")) problemas.push("pag ausente")
    if (!xml.includes("<detPag>")) problemas.push("detPag ausente")
    if (!xml.includes("<infNFeSupl>")) problemas.push("infNFeSupl ausente")
    if (xml.includes("undefined")) problemas.push("ALERTA: XML contem 'undefined'")
    if (xml.includes("null")) problemas.push("ALERTA: XML contem 'null'")
    if (xml.includes("NaN")) problemas.push("ALERTA: XML contem 'NaN'")

    // Verificar valores monetarios
    const vNFMatch = xml.match(/<vNF>([\d.]+)<\/vNF>/)
    const vProdMatch = xml.match(/<vProd>([\d.]+)<\/vProd>/)
    if (vNFMatch && vProdMatch) {
      if (parseFloat(vNFMatch[1]) <= 0) problemas.push("vNF e zero ou negativo")
    }

    // Verificar NCM
    const ncmMatch = xml.match(/<NCM>(\d+)<\/NCM>/g)
    if (ncmMatch) {
      ncmMatch.forEach((m: string) => {
        const ncm = m.replace(/<\/?NCM>/g, "")
        if (ncm.length !== 8) problemas.push(`NCM com ${ncm.length} digitos: ${ncm}`)
        if (ncm === "00000000") problemas.push("NCM generico 00000000 - pode causar rejeicao")
      })
    }

    return NextResponse.json({
      sucesso: true,
      xml_bruto: xml,
      chave_acesso: chaveAcesso,
      tamanho_xml: xml.length,
      problemas: problemas.length > 0 ? problemas : ["Nenhum problema detectado"],
      dados: {
        empresa: {
          cnpj: empresaNFCe.cnpj,
          razao_social: empresaNFCe.razao_social,
          uf: empresaNFCe.uf,
          crt: empresaNFCe.crt || empresaNFCe.regime_tributario,
          ambiente: empresaNFCe.ambiente_nfce,
          serie: empresaNFCe.serie_nfce,
          numero: proximoNumero,
          csc: empresaNFCe.csc_nfce ? "***configurado***" : "NAO CONFIGURADO",
          id_csc: empresaNFCe.id_csc_nfce,
        },
        itens: itensNFCe.length,
        pagamentos: pagamentosNFCe.length,
      },
    })

  } catch (err: any) {
    return NextResponse.json({
      erro: `Erro ao gerar XML de diagnostico: ${err.message}`,
      stack: err.stack?.substring(0, 500),
    }, { status: 500 })
  }
}
