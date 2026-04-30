import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import { gerarXMLNFCe } from "@/lib/fiscal/nfce-generator"

/**
 * Endpoint de diagnostico - gera o XML da NFC-e sem enviar a SEFAZ
 * Retorna o XML para analise e validacao manual
 */
export async function POST(req: Request) {
  try {
    const body = await req.json()
    let { venda_id, empresa_id } = body

    const supabase = await createClient()

    // Se buscar_ultima, pegar a ultima venda
    if (body.buscar_ultima || (!venda_id && !empresa_id)) {
      const { data: ultimaVenda, error: vendaErr } = await supabase
        .from("vendas")
        .select("id, empresa_id, status")
        .order("created_at", { ascending: false })
        .limit(1)
        .single()
      if (!ultimaVenda) return NextResponse.json({ erro: `Nenhuma venda encontrada. ${vendaErr?.message || ""}` }, { status: 404 })
      venda_id = ultimaVenda.id
      empresa_id = ultimaVenda.empresa_id
    }

    if (!venda_id || !empresa_id) {
      return NextResponse.json({ erro: "venda_id e empresa_id sao obrigatorios" }, { status: 400 })
    }

    // Buscar empresa
    const { data: empresa } = await supabase.from("empresas").select("*").eq("id", empresa_id).single()
    if (!empresa) return NextResponse.json({ erro: "Empresa nao encontrada" }, { status: 404 })

    // Buscar venda
    const { data: venda } = await supabase.from("vendas").select("*").eq("id", venda_id).single()
    if (!venda) return NextResponse.json({ erro: "Venda nao encontrada" }, { status: 404 })

    // Buscar itens
    const { data: itensVenda, error: errItens } = await supabase
      .from("vendas_itens")
      .select("*, produtos(ncm_id, codigo_barras, unidade, origem_mercadoria, cest, ncm_ref:ncm_id(codigo))")
      .eq("venda_id", venda_id)
      .or("cancelado.is.null,cancelado.eq.false")
      .order("sequencia")

    if (errItens) return NextResponse.json({ erro: `Erro itens: ${errItens.message}` }, { status: 400 })
    if (!itensVenda?.length) return NextResponse.json({ erro: "Sem itens" }, { status: 400 })

    // Buscar pagamentos
    const { data: pagamentos, error: errPag } = await supabase
      .from("vendas_pagamentos")
      .select("*")
      .eq("venda_id", venda_id)

    if (errPag) return NextResponse.json({ erro: `Erro pagamentos: ${errPag.message}` }, { status: 400 })
    if (!pagamentos?.length) return NextResponse.json({ erro: "Sem pagamentos" }, { status: 400 })

    // Buscar formas de pagamento
    for (const pag of pagamentos) {
      if (pag.forma_pagamento_id) {
        const { data: forma } = await supabase.from("formas_pagamento").select("*").eq("id", pag.forma_pagamento_id).maybeSingle()
        pag.forma_pagamento = forma
      }
    }

    const empresaNFCe = {
      cnpj: empresa.cnpj,
      razao_social: empresa.razao_social,
      nome_fantasia: empresa.nome_fantasia,
      inscricao_estadual: empresa.inscricao_estadual,
      logradouro: empresa.logradouro,
      numero: empresa.numero,
      bairro: empresa.bairro,
      cidade: empresa.cidade,
      municipio: empresa.cidade || empresa.municipio,
      uf: empresa.uf,
      cep: empresa.cep,
      codigo_municipio: empresa.codigo_municipio,
      codigo_ibge_municipio: empresa.codigo_ibge_municipio,
      regime_tributario: empresa.regime_tributario,
      crt: empresa.crt,
      ambiente_nfce: empresa.ambiente_nfce,
      serie_nfce: empresa.serie_nfce,
      csc_nfce: empresa.csc_nfce,
      id_csc_nfce: empresa.id_csc_nfce,
    } as any

    const itensNFCe = itensVenda.map((item: any) => ({
      sequencia: item.sequencia,
      codigo_produto: item.codigo_produto || String(item.produto_id),
      descricao_produto: item.descricao_produto || "PRODUTO",
      ncm: item.produtos?.ncm_ref?.codigo || null,
      cean: item.produtos?.codigo_barras || null,
      quantidade: item.quantidade,
      unidade: item.produtos?.unidade || "UN",
      preco_unitario: item.preco_unitario,
      preco_total: item.preco_total,
      preco_final: item.preco_final,
      desconto: item.desconto,
      cfop: item.cfop || "5102",
      cst_icms: item.cst_icms,
      aliquota_icms: item.aliquota_icms,
      cst_pis: item.cst_pis,
      aliquota_pis: item.aliquota_pis,
      cst_cofins: item.cst_cofins,
      aliquota_cofins: item.aliquota_cofins,
      origem: item.produtos?.origem_mercadoria || "0",
      cest: item.produtos?.cest || null,
      origem_mercadoria: item.produtos?.origem_mercadoria || "0",
    }))

    const pagamentosNFCe = pagamentos.map((pag: any) => ({
      tipo: pag.forma_pagamento?.tipo || pag.forma_pagamento?.descricao || "DINHEIRO",
      valor: pag.valor,
    }))

    const vendaNFCe = {
      id: venda.id,
      data_venda: venda.data_venda || new Date().toISOString(),
      valor_subtotal: venda.valor_subtotal || venda.valor_total,
      valor_desconto: venda.valor_desconto || 0,
      valor_total: venda.valor_total,
      troco: venda.troco || 0,
      cpf_cnpj_consumidor: venda.cpf_cnpj || null,
    }

    const numeroNFCe = (empresa.numero_nfce_atual || 0) + 1
    const { xml, chaveAcesso } = gerarXMLNFCe(empresaNFCe, vendaNFCe, itensNFCe, pagamentosNFCe, numeroNFCe)

    // Montar tambem o enviNFe (o que a SEFAZ valida, sem SOAP)
    const idLote = String(Date.now()).slice(-15)
    const xmlEnviNFe = `<?xml version="1.0" encoding="utf-8"?><enviNFe xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><idLote>${idLote}</idLote><indSinc>1</indSinc>${xml}</enviNFe>`

    return NextResponse.json({
      sucesso: true,
      chaveAcesso,
      numeroNFCe,
      empresa: {
        cnpj: empresaNFCe.cnpj,
        razao_social: empresaNFCe.razao_social,
        uf: empresaNFCe.uf,
        crt: empresaNFCe.crt,
        ambiente: empresaNFCe.ambiente_nfce,
        serie: empresaNFCe.serie_nfce,
        municipio: empresaNFCe.codigo_ibge_municipio || empresaNFCe.codigo_municipio,
        csc: empresaNFCe.csc_nfce ? "configurado" : "NAO CONFIGURADO",
        id_csc: empresaNFCe.id_csc_nfce || "NAO CONFIGURADO",
      },
      venda: {
        id: vendaNFCe.id,
        total: vendaNFCe.valor_total,
        cpf: vendaNFCe.cpf_cnpj_consumidor || "nao informado",
      },
      totalItens: itensNFCe.length,
      itens: itensNFCe.map((i: any) => ({ cod: i.codigo_produto, desc: i.descricao_produto, ncm: i.ncm, cfop: i.cfop, qtd: i.quantidade, unit: i.preco_unitario })),
      totalPagamentos: pagamentosNFCe.length,
      pagamentos: pagamentosNFCe,
      xmlNFe: xml,
      xmlEnviNFe,
      instrucoes: "Copie o xmlEnviNFe e valide em: https://www.sefaz.rs.gov.br/NFE/NFE-VAL.aspx",
    })
  } catch (err: any) {
    return NextResponse.json({ erro: err.message }, { status: 500 })
  }
}
