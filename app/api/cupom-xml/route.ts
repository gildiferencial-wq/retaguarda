import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

// GET - Buscar XMLs pendentes para impressao
export async function GET(request: Request) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    
    const empresaId = searchParams.get("empresa_id")
    const filialId = searchParams.get("filial_id")
    const marcarProcessado = searchParams.get("marcar_processado") === "true"
    const id = searchParams.get("id") // ID específico para buscar
    
    // Buscar XML especifico por ID
    if (id) {
      const { data: xml, error } = await supabase
        .from("cupons_xml")
        .select("*")
        .eq("id", id)
        .single()
      
      if (error || !xml) {
        return NextResponse.json({ error: "XML nao encontrado" }, { status: 404 })
      }
      
      // Marcar como processado se solicitado
      if (marcarProcessado) {
        await supabase
          .from("cupons_xml")
          .update({ processado: true, processado_em: new Date().toISOString() })
          .eq("id", id)
      }
      
      return NextResponse.json(xml)
    }
    
    // Buscar todos os XMLs pendentes
    let query = supabase
      .from("cupons_xml")
      .select("*")
      .eq("processado", false)
      .order("created_at", { ascending: true })
    
    if (empresaId) {
      query = query.eq("empresa_id", empresaId)
    }
    
    if (filialId) {
      query = query.eq("filial_id", filialId)
    }
    
    const { data: xmls, error } = await query.limit(50)
    
    if (error) {
      console.error("[v0] Erro ao buscar XMLs:", error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    
    return NextResponse.json({
      total: xmls?.length || 0,
      xmls: xmls || []
    })
    
  } catch (error: any) {
    console.error("[v0] Erro ao buscar XMLs:", error)
    return NextResponse.json({ error: error.message || "Erro ao buscar XMLs" }, { status: 500 })
  }
}

// PATCH - Marcar XML como processado
export async function PATCH(request: Request) {
  try {
    const supabase = await createClient()
    const { id, ids } = await request.json()
    
    // Marcar um ou varios XMLs como processados
    const idsParaAtualizar = ids || (id ? [id] : [])
    
    if (idsParaAtualizar.length === 0) {
      return NextResponse.json({ error: "Informe id ou ids" }, { status: 400 })
    }
    
    const { error } = await supabase
      .from("cupons_xml")
      .update({ processado: true, processado_em: new Date().toISOString() })
      .in("id", idsParaAtualizar)
    
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    
    return NextResponse.json({ sucesso: true, atualizados: idsParaAtualizar.length })
    
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Erro ao atualizar" }, { status: 500 })
  }
}

// POST - Gerar XML do cupom
export async function POST(request: Request) {
  try {
    const dados = await request.json()
    const supabase = await createClient()

    // Extrair dados da estrutura enviada pelo finalizar-venda-dialog
    const empresaData = dados.empresa || {}
    const filialData = dados.filial
    const vendaData = dados.venda || {}
    const itensData = dados.itens || []
    const pagamentosData = dados.pagamentos || []
    const operadorData = dados.operador || {}
    const caixaData = dados.caixa || {}

    // Preparar dados normalizados
    const dadosNormalizados = {
      empresa_id: dados.empresa_id || empresaData.id,
      filial_id: dados.filial_id || filialData?.id,
      cupom_numero: vendaData.numero || vendaData.id || Date.now(),
      caixa_numero: caixaData.numero || 1,
      operador_nome: operadorData.nome || "OPERADOR",
      data_hora: vendaData.data_venda || new Date().toISOString(),
      itens: itensData.map((item: any) => ({
        codigo: item.codigo || "",
        descricao: item.descricao || "",
        quantidade: item.quantidade || 1,
        preco_unitario: item.preco_unitario || 0,
        subtotal: item.valor_total || item.subtotal || ((item.quantidade || 1) * (item.preco_unitario || 0)),
        unidade: item.unidade || "UN"
      })),
      subtotal: vendaData.valor_subtotal || 0,
      desconto: vendaData.valor_desconto || 0,
      acrescimo: vendaData.valor_acrescimo || 0,
      total: vendaData.valor_total || 0,
      pagamentos: pagamentosData.map((pag: any) => ({
        forma: pag.forma || pag.tipo || "DINHEIRO",
        valor: pag.valor || 0,
        bandeira: pag.bandeira
      })),
      troco: dados.troco || 0,
      nfce: dados.nfce
    }

    // Gerar XML do cupom
    const xml = gerarXmlCupom(dadosNormalizados, empresaData, filialData)

    // Salvar XML na tabela de cupons_xml para o servico externo buscar
    const nomeArquivo = `cupom_${dadosNormalizados.cupom_numero}_${Date.now()}.xml`
    
    const { error: erroInsert } = await supabase
      .from("cupons_xml")
      .insert({
        empresa_id: dadosNormalizados.empresa_id,
        filial_id: dadosNormalizados.filial_id,
        cupom_numero: dadosNormalizados.cupom_numero,
        nome_arquivo: nomeArquivo,
        conteudo_xml: xml,
        processado: false,
        created_at: new Date().toISOString()
      })

    if (erroInsert) {
      console.error("[v0] Erro ao salvar XML:", erroInsert)
      // Continuar mesmo com erro - retornar o XML para download
    }

    return NextResponse.json({
      sucesso: true,
      nome_arquivo: nomeArquivo,
      xml: xml
    })

  } catch (error: any) {
    console.error("[v0] Erro ao gerar XML do cupom:", error)
    return NextResponse.json(
      { error: error.message || "Erro ao gerar XML" },
      { status: 500 }
    )
  }
}

// Funcao para gerar o XML do cupom
function gerarXmlCupom(dados: any, empresa: any, filial: any): string {
  const escapeXml = (str: string | undefined | null): string => {
    if (!str) return ""
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;")
  }

  const formatarValor = (valor: number | undefined | null): string => {
    const v = Number(valor) || 0
    return v.toFixed(2).replace(".", ",")
  }

  const formatarQtd = (valor: number | undefined | null): string => {
    const v = Number(valor) || 0
    return v.toFixed(3).replace(".", ",")
  }

  // Gerar itens XML
  const itensXml = (dados.itens || []).map((item: any, index: number) => `
    <item sequencia="${index + 1}">
      <codigo>${escapeXml(item.codigo)}</codigo>
      <descricao>${escapeXml(item.descricao)}</descricao>
      <unidade>${escapeXml(item.unidade || "UN")}</unidade>
      <quantidade>${formatarQtd(item.quantidade)}</quantidade>
      <preco_unitario>${formatarValor(item.preco_unitario)}</preco_unitario>
      <subtotal>${formatarValor(item.subtotal)}</subtotal>
    </item>`).join("")

  // Gerar pagamentos XML
  const pagamentosXml = (dados.pagamentos || []).map((pag: any, index: number) => `
    <pagamento sequencia="${index + 1}">
      <forma>${escapeXml(pag.forma)}</forma>
      <valor>${formatarValor(pag.valor)}</valor>
      ${pag.bandeira ? `<bandeira>${escapeXml(pag.bandeira)}</bandeira>` : ""}
    </pagamento>`).join("")

  // Montar XML completo
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<cupom>
  <cabecalho>
    <numero>${dados.cupom_numero || 0}</numero>
    <caixa>${dados.caixa_numero || 0}</caixa>
    <operador>${escapeXml(dados.operador_nome)}</operador>
    <data_hora>${escapeXml(dados.data_hora)}</data_hora>
  </cabecalho>
  
  <empresa>
    <razao_social>${escapeXml(empresa?.razao_social)}</razao_social>
    <fantasia>${escapeXml(empresa?.fantasia || empresa?.nome_fantasia)}</fantasia>
    <cnpj>${escapeXml(empresa?.cnpj)}</cnpj>
    <endereco>${escapeXml(empresa?.endereco)}</endereco>
    <cidade>${escapeXml(empresa?.cidade)}</cidade>
    <uf>${escapeXml(empresa?.uf)}</uf>
    <telefone>${escapeXml(empresa?.telefone)}</telefone>
  </empresa>
  
  ${filial ? `<filial>
    <codigo>${escapeXml(filial.codigo)}</codigo>
    <nome>${escapeXml(filial.nome || filial.nome_fantasia)}</nome>
    <endereco>${escapeXml(filial.endereco)}</endereco>
    <cidade>${escapeXml(filial.cidade)}</cidade>
    <uf>${escapeXml(filial.uf)}</uf>
    <telefone>${escapeXml(filial.telefone)}</telefone>
  </filial>` : ""}
  
  <itens>${itensXml}
  </itens>
  
  <totais>
    <subtotal>${formatarValor(dados.subtotal)}</subtotal>
    <desconto>${formatarValor(dados.desconto)}</desconto>
    <acrescimo>${formatarValor(dados.acrescimo)}</acrescimo>
    <total>${formatarValor(dados.total)}</total>
    ${dados.troco ? `<troco>${formatarValor(dados.troco)}</troco>` : ""}
  </totais>
  
  <pagamentos>${pagamentosXml}
  </pagamentos>
  
  ${dados.nfce ? `<nfce>
    <chave_acesso>${escapeXml(dados.nfce.chave_acesso)}</chave_acesso>
    <protocolo>${escapeXml(dados.nfce.protocolo)}</protocolo>
    <numero>${dados.nfce.numero || 0}</numero>
    ${dados.nfce.qrcode_url ? `<qrcode_url>${escapeXml(dados.nfce.qrcode_url)}</qrcode_url>` : ""}
  </nfce>` : ""}
</cupom>`

  return xml
}
