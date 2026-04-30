import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { jsPDF } from "jspdf"

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

// Gerar DANFE em PDF
export async function POST(request: NextRequest) {
  const supabase = getSupabase()
  try {
    const { nota_id, notas_ids } = await request.json()
    
    // Se for lote, gerar multiplas DANFEs
    const idsParaGerar = notas_ids || [nota_id]
    
    if (!idsParaGerar || idsParaGerar.length === 0) {
      return NextResponse.json({ error: "ID da nota nao informado" }, { status: 400 })
    }
    
    // Buscar notas com todos os dados
    const { data: notas, error } = await supabase
      .from("notas_fiscais")
      .select(`
        *,
        empresas:empresa_id (
          id, razao_social, nome_fantasia, cnpj, inscricao_estadual,
          endereco, numero, bairro, cidade, uf, cep, telefone, email, logo_url
        ),
        filiais:filial_id (
          id, nome, cnpj, inscricao_estadual, endereco, numero, bairro, cidade, uf, cep
        ),
        clientes:cliente_id (
          id, razao_social, nome_fantasia, cpf_cnpj, inscricao_estadual,
          endereco, numero, bairro, cidade, uf, cep, telefone, email
        ),
        transportadoras:transportadora_id (
          id, razao_social, cnpj, inscricao_estadual, endereco, cidade, uf,
          placa_veiculo, uf_veiculo, rntc
        ),
        notas_fiscais_itens (
          id, sequencia, produto_id, descricao, ncm, cfop, unidade,
          quantidade, valor_unitario, valor_total, valor_desconto,
          base_icms, aliquota_icms, valor_icms,
          base_ipi, aliquota_ipi, valor_ipi,
          cst_icms, cst_ipi, cst_pis, cst_cofins
        )
      `)
      .in("id", idsParaGerar)
    
    if (error || !notas || notas.length === 0) {
      return NextResponse.json({ error: "Nota nao encontrada" }, { status: 404 })
    }
    
    // Gerar PDF para cada nota
    const pdfs: { nota_id: string; numero: number; pdf: string }[] = []
    
    for (const nota of notas) {
      const pdfBase64 = await gerarDANFE(nota)
      pdfs.push({
        nota_id: nota.id,
        numero: nota.numero,
        pdf: pdfBase64
      })
    }
    
    // Se for uma unica nota, retornar o PDF diretamente
    if (pdfs.length === 1) {
      return NextResponse.json({
        success: true,
        pdf: pdfs[0].pdf,
        numero: pdfs[0].numero
      })
    }
    
    // Se for lote, retornar array
    return NextResponse.json({
      success: true,
      pdfs: pdfs,
      total: pdfs.length
    })
    
  } catch (error: any) {
    console.error("Erro ao gerar DANFE:", error)
    return NextResponse.json({ 
      error: error.message || "Erro ao gerar DANFE" 
    }, { status: 500 })
  }
}

// Funcao para gerar DANFE
async function gerarDANFE(nota: any): Promise<string> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  })
  
  const empresa = nota.empresas || {}
  const cliente = nota.clientes || {}
  const transportadora = nota.transportadoras || {}
  const itens = nota.notas_fiscais_itens || []
  
  // Margens
  const ml = 10 // margem esquerda
  const mr = 10 // margem direita
  const mt = 10 // margem superior
  const pw = 210 - ml - mr // largura util
  
  let y = mt
  
  // ===== CABECALHO =====
  doc.setDrawColor(0)
  doc.setLineWidth(0.5)
  
  // Quadro do emitente (esquerda)
  doc.rect(ml, y, 100, 35)
  
  // Logo da empresa (se existir)
  if (empresa.logo_url) {
    try {
      const response = await fetch(empresa.logo_url)
      const blob = await response.blob()
      const base64 = await blobToBase64(blob)
      doc.addImage(base64, "PNG", ml + 2, y + 2, 25, 15)
    } catch (e) {
      // Se nao conseguir carregar o logo, continua sem
    }
  }
  
  // Dados do emitente
  doc.setFontSize(8)
  doc.setFont("helvetica", "bold")
  doc.text(empresa.razao_social || "", ml + 30, y + 6)
  doc.setFont("helvetica", "normal")
  doc.setFontSize(7)
  doc.text(`${empresa.endereco || ""}, ${empresa.numero || ""}`, ml + 30, y + 11)
  doc.text(`${empresa.bairro || ""} - ${empresa.cidade || ""}/${empresa.uf || ""}`, ml + 30, y + 15)
  doc.text(`CEP: ${empresa.cep || ""} - Fone: ${empresa.telefone || ""}`, ml + 30, y + 19)
  doc.text(`CNPJ: ${empresa.cnpj || ""}`, ml + 30, y + 23)
  doc.text(`IE: ${empresa.inscricao_estadual || ""}`, ml + 30, y + 27)
  
  // Quadro DANFE (centro)
  doc.rect(ml + 100, y, 40, 35)
  doc.setFontSize(10)
  doc.setFont("helvetica", "bold")
  doc.text("DANFE", ml + 120, y + 8, { align: "center" })
  doc.setFontSize(6)
  doc.setFont("helvetica", "normal")
  doc.text("Documento Auxiliar da", ml + 120, y + 12, { align: "center" })
  doc.text("Nota Fiscal Eletronica", ml + 120, y + 15, { align: "center" })
  
  // Entrada/Saida
  doc.setFontSize(8)
  doc.text("0 - ENTRADA", ml + 105, y + 20)
  doc.text("1 - SAIDA", ml + 105, y + 24)
  doc.rect(ml + 130, y + 17, 8, 8)
  doc.setFont("helvetica", "bold")
  doc.text(nota.tipo === "entrada" ? "0" : "1", ml + 134, y + 23, { align: "center" })
  
  // Numero e serie
  doc.setFontSize(9)
  doc.text(`N°: ${String(nota.numero).padStart(9, "0")}`, ml + 105, y + 30)
  doc.text(`Serie: ${nota.serie || 1}`, ml + 105, y + 34)
  
  // Quadro codigo de barras (direita)
  doc.rect(ml + 140, y, 50, 35)
  doc.setFontSize(6)
  doc.text("CHAVE DE ACESSO", ml + 165, y + 4, { align: "center" })
  
  // Chave de acesso formatada
  const chave = nota.chave_acesso || ""
  const chaveFormatada = chave.replace(/(.{4})/g, "$1 ").trim()
  doc.setFontSize(7)
  doc.text(chaveFormatada.substring(0, 24), ml + 165, y + 10, { align: "center" })
  doc.text(chaveFormatada.substring(24, 48), ml + 165, y + 14, { align: "center" })
  
  doc.setFontSize(5)
  doc.text("Consulta de autenticidade no portal nacional", ml + 165, y + 20, { align: "center" })
  doc.text("da NF-e www.nfe.fazenda.gov.br/portal", ml + 165, y + 23, { align: "center" })
  
  // Natureza da operacao
  y += 35
  doc.rect(ml, y, pw, 8)
  doc.setFontSize(5)
  doc.text("NATUREZA DA OPERACAO", ml + 2, y + 3)
  doc.setFontSize(8)
  doc.text(nota.natureza_operacao || "VENDA DE MERCADORIA", ml + 2, y + 7)
  
  // Protocolo de autorizacao
  y += 8
  doc.rect(ml, y, pw, 8)
  doc.setFontSize(5)
  doc.text("PROTOCOLO DE AUTORIZACAO DE USO", ml + 2, y + 3)
  doc.setFontSize(8)
  doc.text(nota.protocolo_autorizacao || "", ml + 2, y + 7)
  
  // ===== DESTINATARIO =====
  y += 8
  doc.setFillColor(220, 220, 220)
  doc.rect(ml, y, pw, 5, "F")
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("DESTINATARIO/REMETENTE", ml + 2, y + 4)
  
  y += 5
  // Linha 1 destinatario
  doc.rect(ml, y, 120, 10)
  doc.rect(ml + 120, y, 40, 10)
  doc.rect(ml + 160, y, 30, 10)
  
  doc.setFont("helvetica", "normal")
  doc.setFontSize(5)
  doc.text("NOME/RAZAO SOCIAL", ml + 2, y + 3)
  doc.text("CNPJ/CPF", ml + 122, y + 3)
  doc.text("DATA EMISSAO", ml + 162, y + 3)
  
  doc.setFontSize(7)
  doc.text(cliente.razao_social || cliente.nome_fantasia || "", ml + 2, y + 8)
  doc.text(cliente.cpf_cnpj || "", ml + 122, y + 8)
  doc.text(new Date(nota.data_emissao).toLocaleDateString("pt-BR"), ml + 162, y + 8)
  
  // Linha 2 destinatario
  y += 10
  doc.rect(ml, y, 90, 10)
  doc.rect(ml + 90, y, 40, 10)
  doc.rect(ml + 130, y, 30, 10)
  doc.rect(ml + 160, y, 30, 10)
  
  doc.setFontSize(5)
  doc.text("ENDERECO", ml + 2, y + 3)
  doc.text("BAIRRO/DISTRITO", ml + 92, y + 3)
  doc.text("CEP", ml + 132, y + 3)
  doc.text("DATA SAIDA/ENTRADA", ml + 162, y + 3)
  
  doc.setFontSize(7)
  doc.text(`${cliente.endereco || ""}, ${cliente.numero || ""}`, ml + 2, y + 8)
  doc.text(cliente.bairro || "", ml + 92, y + 8)
  doc.text(cliente.cep || "", ml + 132, y + 8)
  doc.text(nota.data_saida ? new Date(nota.data_saida).toLocaleDateString("pt-BR") : "", ml + 162, y + 8)
  
  // Linha 3 destinatario
  y += 10
  doc.rect(ml, y, 80, 10)
  doc.rect(ml + 80, y, 30, 10)
  doc.rect(ml + 110, y, 40, 10)
  doc.rect(ml + 150, y, 40, 10)
  
  doc.setFontSize(5)
  doc.text("MUNICIPIO", ml + 2, y + 3)
  doc.text("UF", ml + 82, y + 3)
  doc.text("FONE/FAX", ml + 112, y + 3)
  doc.text("INSCRICAO ESTADUAL", ml + 152, y + 3)
  
  doc.setFontSize(7)
  doc.text(cliente.cidade || "", ml + 2, y + 8)
  doc.text(cliente.uf || "", ml + 82, y + 8)
  doc.text(cliente.telefone || "", ml + 112, y + 8)
  doc.text(cliente.inscricao_estadual || "", ml + 152, y + 8)
  
  // ===== PRODUTOS =====
  y += 10
  doc.setFillColor(220, 220, 220)
  doc.rect(ml, y, pw, 5, "F")
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("DADOS DOS PRODUTOS/SERVICOS", ml + 2, y + 4)
  
  // Cabecalho da tabela de produtos
  y += 5
  const colWidths = [12, 60, 12, 10, 12, 18, 18, 10, 10, 10, 18]
  const colHeaders = ["COD", "DESCRICAO", "NCM", "CST", "CFOP", "UN", "QTD", "VL.UNIT", "VL.TOT", "BC ICMS", "VL.ICMS"]
  
  doc.setFontSize(5)
  doc.setFont("helvetica", "bold")
  let x = ml
  for (let i = 0; i < colHeaders.length; i++) {
    doc.rect(x, y, colWidths[i], 6)
    doc.text(colHeaders[i], x + 1, y + 4)
    x += colWidths[i]
  }
  
  // Dados dos produtos
  y += 6
  doc.setFont("helvetica", "normal")
  doc.setFontSize(5)
  
  for (const item of itens.slice(0, 20)) { // Limitar a 20 itens por pagina
    x = ml
    const row = [
      item.produto_id?.toString().slice(-6) || "",
      (item.descricao || "").substring(0, 35),
      item.ncm || "",
      item.cst_icms || "",
      item.cfop || "",
      item.unidade || "",
      (item.quantidade || 0).toFixed(2),
      (item.valor_unitario || 0).toFixed(2),
      (item.valor_total || 0).toFixed(2),
      (item.base_icms || 0).toFixed(2),
      (item.valor_icms || 0).toFixed(2)
    ]
    
    for (let i = 0; i < row.length; i++) {
      doc.rect(x, y, colWidths[i], 5)
      doc.text(row[i], x + 1, y + 3.5)
      x += colWidths[i]
    }
    y += 5
  }
  
  // ===== TOTAIS =====
  y += 5
  doc.setFillColor(220, 220, 220)
  doc.rect(ml, y, pw, 5, "F")
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("CALCULO DO IMPOSTO", ml + 2, y + 4)
  
  y += 5
  // Linha totais
  doc.rect(ml, y, 32, 10)
  doc.rect(ml + 32, y, 32, 10)
  doc.rect(ml + 64, y, 32, 10)
  doc.rect(ml + 96, y, 32, 10)
  doc.rect(ml + 128, y, 32, 10)
  doc.rect(ml + 160, y, 30, 10)
  
  doc.setFontSize(5)
  doc.setFont("helvetica", "normal")
  doc.text("BASE DE CALCULO ICMS", ml + 2, y + 3)
  doc.text("VALOR DO ICMS", ml + 34, y + 3)
  doc.text("BASE CALC. ICMS ST", ml + 66, y + 3)
  doc.text("VALOR DO ICMS ST", ml + 98, y + 3)
  doc.text("VALOR TOTAL PRODUTOS", ml + 130, y + 3)
  doc.text("VALOR DO FRETE", ml + 162, y + 3)
  
  doc.setFontSize(8)
  doc.text((nota.base_icms || 0).toFixed(2), ml + 2, y + 8)
  doc.text((nota.valor_icms || 0).toFixed(2), ml + 34, y + 8)
  doc.text((nota.base_icms_st || 0).toFixed(2), ml + 66, y + 8)
  doc.text((nota.valor_icms_st || 0).toFixed(2), ml + 98, y + 8)
  doc.text((nota.valor_produtos || 0).toFixed(2), ml + 130, y + 8)
  doc.text((nota.valor_frete || 0).toFixed(2), ml + 162, y + 8)
  
  // Segunda linha totais
  y += 10
  doc.rect(ml, y, 32, 10)
  doc.rect(ml + 32, y, 32, 10)
  doc.rect(ml + 64, y, 32, 10)
  doc.rect(ml + 96, y, 32, 10)
  doc.rect(ml + 128, y, 62, 10)
  
  doc.setFontSize(5)
  doc.text("VALOR DO SEGURO", ml + 2, y + 3)
  doc.text("DESCONTO", ml + 34, y + 3)
  doc.text("OUTRAS DESPESAS", ml + 66, y + 3)
  doc.text("VALOR DO IPI", ml + 98, y + 3)
  doc.text("VALOR TOTAL DA NOTA", ml + 130, y + 3)
  
  doc.setFontSize(8)
  doc.text((nota.valor_seguro || 0).toFixed(2), ml + 2, y + 8)
  doc.text((nota.valor_desconto || 0).toFixed(2), ml + 34, y + 8)
  doc.text((nota.outras_despesas || 0).toFixed(2), ml + 66, y + 8)
  doc.text((nota.valor_ipi || 0).toFixed(2), ml + 98, y + 8)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(10)
  doc.text(`R$ ${(nota.valor_total || 0).toFixed(2)}`, ml + 130, y + 8)
  
  // ===== TRANSPORTADOR =====
  y += 10
  doc.setFillColor(220, 220, 220)
  doc.rect(ml, y, pw, 5, "F")
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("TRANSPORTADOR/VOLUMES TRANSPORTADOS", ml + 2, y + 4)
  
  y += 5
  doc.rect(ml, y, 80, 10)
  doc.rect(ml + 80, y, 20, 10)
  doc.rect(ml + 100, y, 30, 10)
  doc.rect(ml + 130, y, 20, 10)
  doc.rect(ml + 150, y, 40, 10)
  
  doc.setFontSize(5)
  doc.setFont("helvetica", "normal")
  doc.text("RAZAO SOCIAL", ml + 2, y + 3)
  doc.text("FRETE", ml + 82, y + 3)
  doc.text("CODIGO ANTT", ml + 102, y + 3)
  doc.text("PLACA", ml + 132, y + 3)
  doc.text("UF", ml + 152, y + 3)
  
  doc.setFontSize(7)
  doc.text(transportadora.razao_social || "", ml + 2, y + 8)
  doc.text(nota.modalidade_frete === "CIF" ? "0-CIF" : "1-FOB", ml + 82, y + 8)
  doc.text(transportadora.rntc || "", ml + 102, y + 8)
  doc.text(transportadora.placa_veiculo || "", ml + 132, y + 8)
  doc.text(transportadora.uf_veiculo || "", ml + 152, y + 8)
  
  // ===== DADOS ADICIONAIS =====
  y += 15
  doc.setFillColor(220, 220, 220)
  doc.rect(ml, y, pw, 5, "F")
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  doc.text("DADOS ADICIONAIS", ml + 2, y + 4)
  
  y += 5
  doc.rect(ml, y, pw, 25)
  doc.setFontSize(5)
  doc.setFont("helvetica", "normal")
  doc.text("INFORMACOES COMPLEMENTARES", ml + 2, y + 3)
  
  // Quebrar texto em linhas
  const infoComplementares = nota.informacoes_complementares || ""
  const linhas = doc.splitTextToSize(infoComplementares, pw - 4)
  doc.setFontSize(6)
  doc.text(linhas.slice(0, 6), ml + 2, y + 7)
  
  // Retornar PDF em base64
  const pdfBuffer = doc.output("arraybuffer")
  const base64 = Buffer.from(pdfBuffer).toString("base64")
  
  return base64
}

// Converter blob para base64
async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  return `data:${blob.type};base64,${Buffer.from(buffer).toString("base64")}`
}
