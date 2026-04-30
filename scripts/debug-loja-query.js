import { createClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

console.log("URL:", supabaseUrl ? "SET" : "MISSING")
console.log("KEY:", serviceKey ? `SET (len=${serviceKey.length})` : "MISSING")

if (!supabaseUrl || !serviceKey) {
  console.log("ABORT: missing env vars")
  process.exit(1)
}

const supabase = createClient(supabaseUrl, serviceKey)

// Step 1: empresa
const { data: empresa, error: e1 } = await supabase
  .from("empresas")
  .select("id, razao_social, fantasia, nome_fantasia, logo_url, slug, slug_online")
  .eq("slug", "adilson-vasconcelos")
  .single()

console.log("\n1. Empresa:", empresa?.id, empresa?.fantasia, "Error:", e1?.message)

if (!empresa) {
  console.log("ABORT: empresa not found")
  process.exit(1)
}

// Step 2: filiais
const { data: filiais, error: e2 } = await supabase
  .from("filiais")
  .select("id, nome")
  .eq("empresa_id", empresa.id)
  .eq("ativa", true)
  .order("nome")

console.log("2. Filiais:", filiais?.length, "Error:", e2?.message)

// Step 3: tabelas_precos
const { data: tabelasOnline, error: e3 } = await supabase
  .from("tabelas_precos")
  .select("id")
  .eq("empresa_id", empresa.id)
  .eq("app_online", true)

console.log("3. Tabelas online:", tabelasOnline, "Error:", e3?.message)

const tabelaIds = (tabelasOnline || []).map(t => t.id)
console.log("   Tabela IDs:", tabelaIds)

if (tabelaIds.length > 0) {
  // Step 4: itens
  const { data: itensTabela, error: e4 } = await supabase
    .from("tabelas_precos_itens")
    .select("produto_id, preco_oferta, preco_original, preco")
    .in("tabela_preco_id", tabelaIds)

  console.log("4. Itens:", itensTabela?.length, "Error:", e4?.message)
  console.log("   Itens data:", JSON.stringify(itensTabela))

  if (itensTabela && itensTabela.length > 0) {
    const produtoIds = itensTabela.map(i => i.produto_id)
    console.log("   Produto IDs:", produtoIds)

    // Step 5: produtos
    const { data: produtosData, error: e5 } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, preco_venda, unidade, imagem_url, grupo_id")
      .in("id", produtoIds)
      .eq("ativo", true)
      .order("descricao")

    console.log("5. Produtos:", produtosData?.length, "Error:", e5?.message)
    console.log("   Produtos data:", JSON.stringify(produtosData))
  }
}

// Fallback
console.log("\n--- FALLBACK ---")
const { data: produtosDireto, error: e6 } = await supabase
  .from("produtos")
  .select("id, codigo, descricao, preco_venda, unidade, imagem_url, grupo_id")
  .eq("empresa_id", empresa.id)
  .eq("disponivel_app_online", true)
  .eq("ativo", true)
  .order("descricao")

console.log("6. Fallback produtos:", produtosDireto?.length, "Error:", e6?.message)
console.log("   Data:", JSON.stringify(produtosDireto))
