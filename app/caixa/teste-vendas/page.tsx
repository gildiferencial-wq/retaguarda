import { createAdminClient } from "@/lib/supabase/admin"

export default async function TesteVendasPage({
  searchParams,
}: {
  searchParams: Promise<{ caixa_id?: string }>
}) {
  const params = await searchParams
  const caixaId = params.caixa_id || "11acfe58-1005-4b61-a3c5-5a32beffdae6"
  
  const supabase = createAdminClient()
  
  // Buscar dados do caixa
  const { data: caixa } = await supabase
    .from("caixas")
    .select("*, empresas(*)")
    .eq("id", caixaId)
    .single()
  
  // Buscar TODAS as vendas deste caixa (sem filtro de status)
  // Usar FK especifica: formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey
  const { data: vendas, error: erroVendas } = await supabase
    .from("vendas")
    .select(`
      id,
      numero_cupom,
      valor_total,
      status,
      data_venda,
      empresa_id,
      caixa_id,
      vendas_pagamentos(
        valor,
        forma_pagamento_id,
        formas_pagamento!vendas_pagamentos_forma_pagamento_id_fkey(descricao, tipo)
      )
    `)
    .eq("caixa_id", caixaId)
    .order("data_venda", { ascending: false })
  
  // Buscar empresa e filial do caixa
  const { data: empresa } = await supabase
    .from("empresas")
    .select("id, nome_fantasia, razao_social")
    .eq("id", caixa?.empresa_id)
    .single()

  // Calcular total
  const totalVendas = vendas?.reduce((acc, v) => acc + (v.valor_total || 0), 0) || 0
  const totalFinalizadas = vendas?.filter(v => v.status === "FINALIZADO").length || 0

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Cabecalho */}
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <h1 className="text-2xl font-bold text-red-600">TESTE - Lista de Vendas do Banco</h1>
          <div className="grid grid-cols-3 gap-4 mt-4 text-sm">
            <div>
              <strong>Chave do Caixa:</strong><br/>
              <code className="text-xs bg-gray-100 p-1">{caixaId}</code>
            </div>
            <div>
              <strong>Empresa:</strong><br/>
              {empresa?.nome_fantasia || empresa?.razao_social || "NAO ENCONTRADA"}<br/>
              <code className="text-xs bg-gray-100 p-1">{caixa?.empresa_id}</code>
            </div>
            <div>
              <strong>Caixa Numero:</strong> {caixa?.numero}<br/>
              <strong>Status:</strong> {caixa?.status}
            </div>
          </div>
          
          <div className="mt-4 p-3 bg-yellow-100 rounded">
            <strong>Resumo:</strong> {vendas?.length || 0} vendas encontradas | 
            {totalFinalizadas} finalizadas | 
            Total: R$ {totalVendas.toFixed(2)}
            {erroVendas && <div className="text-red-600">ERRO: {erroVendas.message}</div>}
          </div>
        </div>
        
        {/* Tabela de Vendas */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-800 text-white">
              <tr>
                <th className="p-2 text-left">Chave (ID)</th>
                <th className="p-2 text-left">Cupom</th>
                <th className="p-2 text-right">Valor Total</th>
                <th className="p-2 text-left">Forma Pagamento</th>
                <th className="p-2 text-left">Status</th>
                <th className="p-2 text-left">Data</th>
              </tr>
            </thead>
            <tbody>
              {vendas && vendas.length > 0 ? (
                vendas.map((venda, index) => (
                  <tr key={venda.id} className={index % 2 === 0 ? "bg-gray-50" : "bg-white"}>
                    <td className="p-2 font-mono text-xs">{venda.id.substring(0, 8)}...</td>
                    <td className="p-2">{venda.numero_cupom || "-"}</td>
                    <td className="p-2 text-right font-bold">R$ {(venda.valor_total || 0).toFixed(2)}</td>
                    <td className="p-2">
                      {venda.vendas_pagamentos?.map((p: any, i: number) => (
                        <span key={i} className="inline-block bg-blue-100 text-blue-800 px-2 py-0.5 rounded text-xs mr-1">
                          {p.formas_pagamento?.descricao || "?"} (R$ {(p.valor || 0).toFixed(2)})
                        </span>
                      )) || "-"}
                    </td>
                    <td className="p-2">
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        venda.status === "FINALIZADO" ? "bg-green-100 text-green-800" :
                        venda.status === "CANCELADO" ? "bg-red-100 text-red-800" :
                        "bg-yellow-100 text-yellow-800"
                      }`}>
                        {venda.status}
                      </span>
                    </td>
                    <td className="p-2 text-xs">
                      {new Date(venda.data_venda).toLocaleString("pt-BR")}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-500">
                    <div className="text-xl mb-2">Nenhuma venda encontrada</div>
                    <div>Caixa ID: {caixaId}</div>
                    {erroVendas && <div className="text-red-600 mt-2">Erro: {JSON.stringify(erroVendas)}</div>}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Debug Info */}
        <div className="mt-4 bg-gray-800 text-green-400 p-4 rounded font-mono text-xs">
          <div>DEBUG INFO:</div>
          <div>Caixa ID: {caixaId}</div>
          <div>Empresa ID do Caixa: {caixa?.empresa_id}</div>
          <div>Query Error: {erroVendas ? JSON.stringify(erroVendas) : "NENHUM"}</div>
          <div>Vendas Retornadas: {vendas?.length || 0}</div>
          <div>Raw Data (primeiras 3):</div>
          <pre className="mt-2 overflow-auto max-h-40">
            {JSON.stringify(vendas?.slice(0, 3), null, 2)}
          </pre>
        </div>
      </div>
    </div>
  )
}
