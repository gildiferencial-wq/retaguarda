import { createClient } from "@/lib/supabase/server"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { FileText, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { PrintButton } from "@/components/relatorios/print-button"
import { RelatorioEntradaSaidaSaldo } from "@/components/relatorios/relatorio-entrada-saida-saldo"
import { RelatorioMovimentoFilial } from "@/components/relatorios/relatorio-movimento-filial"
import { RelatorioEstoqueValorizado } from "@/components/relatorios/relatorio-estoque-valorizado"

interface Produto {
  id: string
  codigo: string
  descricao: string
  estoque_atual: number
  estoque_minimo: number
  preco_custo: number
  preco_venda: number
  ativo: boolean
  fornecedor_id: string | null
  fornecedores: { id: string; razao_social: string } | null
  data_validade: string | null
}

export default async function ResultadoRelatorioPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const supabase = await createClient()

  // Buscar empresa do usuário
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: companyUser } = await supabase
    .from("company_users")
    .select("empresa_id")
    .eq("user_id", user.id)
    .single()

  if (!companyUser) redirect("/login")
  const empresaId = companyUser.empresa_id

  // Parâmetros
  const tipoRelatorio = (params.tipo as string) || "por_produtos"
  const filialId = params.filial_id as string
  const fornecedorId = params.fornecedor_id as string
  const ordenacao = (params.ordenacao as string) || "codigo"
  const situacao = (params.situacao as string) || "todos"
  const tipoEstoque = (params.tipo_estoque as string) || "todos"
  const produtoEspecifico = params.produto_especifico as string

  // Filtros de secao/subgrupo/grupo (podem ser arrays)
  const secaoIds = Array.isArray(params.secao_id) ? params.secao_id : params.secao_id ? [params.secao_id] : []
  const subgrupoIds = Array.isArray(params.subgrupo_id) ? params.subgrupo_id : params.subgrupo_id ? [params.subgrupo_id] : []
  const grupoIds = Array.isArray(params.grupo_id) ? params.grupo_id : params.grupo_id ? [params.grupo_id] : []

  // Buscar TODOS os produtos com paginacao (Supabase limita a 1000 por request)
  let todosProdutos: any[] = []
  let pagina = 0
  const tamanhoPagina = 1000
  let temMais = true

  while (temMais) {
    let query = supabase
      .from("produtos")
      .select(`
        id,
        codigo,
        descricao,
        estoque_atual,
        estoque_minimo,
        preco_custo,
        preco_venda,
        ativo,
        fornecedor_id,
        fornecedores (id, razao_social),
        data_validade,
        secao_id,
        grupo_id,
        subgrupo_id
      `)
      .eq("empresa_id", empresaId)

    // Filtros basicos
    if (situacao === "ativos") query = query.eq("ativo", true)
    else if (situacao === "inativos") query = query.eq("ativo", false)

    if (tipoEstoque === "com_estoque") query = query.gt("estoque_atual", 0)
    else if (tipoEstoque === "sem_estoque") query = query.lte("estoque_atual", 0)

    if (fornecedorId) query = query.eq("fornecedor_id", fornecedorId)

    // Filtro por produto especifico
    if (produtoEspecifico) {
      query = query.or(`codigo.eq.${produtoEspecifico},codigo_barras.eq.${produtoEspecifico}`)
    }

    // Filtros de secao/grupo/subgrupo
    if (secaoIds.length > 0) query = query.in("secao_id", secaoIds)
    if (subgrupoIds.length > 0) query = query.in("subgrupo_id", subgrupoIds)
    if (grupoIds.length > 0) query = query.in("grupo_id", grupoIds)

    // Ordenacao
    switch (ordenacao) {
      case "descricao": query = query.order("descricao"); break
      case "estoque": query = query.order("estoque_atual", { ascending: false }); break
      case "valor": query = query.order("preco_venda", { ascending: false }); break
      default: query = query.order("codigo")
    }

    // Paginacao
    query = query.range(pagina * tamanhoPagina, (pagina + 1) * tamanhoPagina - 1)

    const { data: produtos } = await query

    if (produtos && produtos.length > 0) {
      todosProdutos = [...todosProdutos, ...produtos]
      pagina++
      temMais = produtos.length === tamanhoPagina
    } else {
      temMais = false
    }
  }

  const produtosList = todosProdutos as unknown as Produto[]

  // Filtrar estoque mínimo manualmente
  let produtosFiltrados = produtosList
  if (tipoEstoque === "estoque_minimo") {
    produtosFiltrados = produtosList.filter(p => p.estoque_atual <= (p.estoque_minimo || 0))
  }

  // Buscar filial se selecionada
  let filialNome = "Todas"
  if (filialId) {
    const { data: filial } = await supabase
      .from("filiais")
      .select("codigo, nome")
      .eq("id", filialId)
      .single()
    if (filial) filialNome = `${filial.codigo} - ${filial.nome}`
  }

  // Agrupar por fornecedor se necessário
  const produtosPorFornecedor: Record<string, Produto[]> = {}
  if (tipoRelatorio === "por_fornecedor" || tipoRelatorio === "estoque_minimo" || tipoRelatorio === "estoque_valorizado") {
    produtosFiltrados.forEach(p => {
      const fornecedor = p.fornecedores?.razao_social || "Sem Fornecedor"
      if (!produtosPorFornecedor[fornecedor]) produtosPorFornecedor[fornecedor] = []
      produtosPorFornecedor[fornecedor].push(p)
    })
  }

  // Calcular totais
  const totalCusto = produtosFiltrados.reduce((acc, p) => acc + (p.preco_custo || 0) * (p.estoque_atual || 0), 0)
  const totalVenda = produtosFiltrados.reduce((acc, p) => acc + (p.preco_venda || 0) * (p.estoque_atual || 0), 0)

  const getTituloRelatorio = () => {
    switch (tipoRelatorio) {
      case "por_produtos": return "Relatório de Estoque por Produto"
      case "por_fornecedor": return "Relatório de Estoque por Fornecedor"
      case "entrada_saida_saldo": return "Relatório de Entrada/Saída/Saldo"
      case "prazo_validade": return "Relatório de Prazo de Validade"
      case "movimento_filial": return "Relatório de Movimento por Filial"
      case "estoque_minimo": return "Relatório de Estoque Mínimo"
      case "estoque_valorizado": return "Relatório de Estoque Valorizado"
      case "inventario": return "Listagem para Inventário"
      default: return "Relatório de Estoque"
    }
  }

  return (
    <div className="p-6 space-y-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-4">
          <Link
            href="/estoques/relatorios/posicao-estoques"
            className="flex items-center gap-2 text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Link>
          <div className="flex items-center gap-3">
            <FileText className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">{getTituloRelatorio()}</h1>
              <p className="text-muted-foreground">Filial: {filialNome}</p>
            </div>
          </div>
        </div>
        <PrintButton />
      </div>

      {/* Conteúdo do Relatório */}
      <Card>
        <CardHeader className="print:pb-2">
          <CardTitle className="print:text-lg">{getTituloRelatorio()}</CardTitle>
          <p className="text-sm text-muted-foreground">
            Gerado em: {new Date().toLocaleDateString("pt-BR")} às {new Date().toLocaleTimeString("pt-BR")}
          </p>
        </CardHeader>
        <CardContent>
          {/* Relatório 1: Por Produto */}
          {tipoRelatorio === "por_produtos" && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-3 py-2 text-left font-medium">Código</th>
                    <th className="px-3 py-2 text-left font-medium">Nome do Produto</th>
                    <th className="px-3 py-2 text-right font-medium">Estoque</th>
                    <th className="px-3 py-2 text-right font-medium">Valor Custo</th>
                    <th className="px-3 py-2 text-right font-medium">Valor Venda</th>
                  </tr>
                </thead>
                <tbody>
                  {produtosFiltrados.map((p) => (
                    <tr key={p.id} className="border-b hover:bg-muted/30">
                      <td className="px-3 py-2">{p.codigo}</td>
                      <td className="px-3 py-2">{p.descricao}</td>
                      <td className="px-3 py-2 text-right">{(p.estoque_atual || 0).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">R$ {(p.preco_custo || 0).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">R$ {(p.preco_venda || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/50 font-medium">
                    <td colSpan={2} className="px-3 py-2">Total: {produtosFiltrados.length} produtos</td>
                    <td className="px-3 py-2 text-right">{produtosFiltrados.reduce((a, p) => a + (p.estoque_atual || 0), 0).toFixed(2)}</td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Relatório 2: Por Fornecedor */}
          {tipoRelatorio === "por_fornecedor" && (
            <div className="space-y-6">
              {Object.entries(produtosPorFornecedor).map(([fornecedor, prods]) => (
                <div key={fornecedor} className="border rounded-lg p-4">
                  <h3 className="font-semibold text-lg mb-3 border-b pb-2">{fornecedor}</h3>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-3 py-2 text-left font-medium">Código</th>
                        <th className="px-3 py-2 text-left font-medium">Nome do Produto</th>
                        <th className="px-3 py-2 text-right font-medium">Estoque</th>
                        <th className="px-3 py-2 text-right font-medium">Valor Custo</th>
                        <th className="px-3 py-2 text-right font-medium">Valor Venda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {prods.map((p) => (
                        <tr key={p.id} className="border-b hover:bg-muted/30">
                          <td className="px-3 py-2">{p.codigo}</td>
                          <td className="px-3 py-2">{p.descricao}</td>
                          <td className="px-3 py-2 text-right">{(p.estoque_atual || 0).toFixed(2)}</td>
                          <td className="px-3 py-2 text-right">R$ {(p.preco_custo || 0).toFixed(2)}</td>
                          <td className="px-3 py-2 text-right">R$ {(p.preco_venda || 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-muted/30 font-medium">
                        <td colSpan={2} className="px-3 py-2">Subtotal: {prods.length} produtos</td>
                        <td className="px-3 py-2 text-right">{prods.reduce((a, p) => a + (p.estoque_atual || 0), 0).toFixed(2)}</td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* Relatório 3: Entrada/Saída/Saldo - Renderizado via componente separado */}
          {tipoRelatorio === "entrada_saida_saldo" && (
            <RelatorioEntradaSaidaSaldo 
              empresaId={empresaId} 
              dataInicio={params.data_inicial as string} 
              dataFim={params.data_final as string}
              filialId={filialId}
              produtoIds={produtosFiltrados.map(p => p.id)}
            />
          )}

          {/* Relatório 4: Prazo de Validade */}
          {tipoRelatorio === "prazo_validade" && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="px-3 py-2 text-left font-medium">Código</th>
                    <th className="px-3 py-2 text-left font-medium">Produto</th>
                    <th className="px-3 py-2 text-right font-medium">Estoque</th>
                    <th className="px-3 py-2 text-center font-medium">Data Validade</th>
                    <th className="px-3 py-2 text-center font-medium">Dias Restantes</th>
                    <th className="px-3 py-2 text-center font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {produtosFiltrados.map((p) => {
                    const validade = p.data_validade ? new Date(p.data_validade) : null
                    const hoje = new Date()
                    const diasRestantes = validade ? Math.ceil((validade.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24)) : null
                    const status = diasRestantes === null ? "N/A" : diasRestantes < 0 ? "VENCIDO" : diasRestantes <= 30 ? "PRÓXIMO" : "OK"
                    const statusColor = status === "VENCIDO" ? "text-red-600 bg-red-100" : status === "PRÓXIMO" ? "text-yellow-600 bg-yellow-100" : status === "OK" ? "text-green-600 bg-green-100" : "text-gray-600 bg-gray-100"
                    
                    return (
                      <tr key={p.id} className="border-b hover:bg-muted/30">
                        <td className="px-3 py-2">{p.codigo}</td>
                        <td className="px-3 py-2">{p.descricao}</td>
                        <td className="px-3 py-2 text-right">{(p.estoque_atual || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-center">
                          {validade ? validade.toLocaleDateString("pt-BR") : "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {diasRestantes !== null ? diasRestantes : "-"}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${statusColor}`}>
                            {status}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Relatório 5: Movimento por Filial - Produtos que se movimentaram */}
          {tipoRelatorio === "movimento_filial" && (
            <RelatorioMovimentoFilial 
              empresaId={empresaId} 
              filialId={filialId} 
              filialNome={filialNome}
              produtoIds={produtosFiltrados.map(p => p.id)}
            />
          )}

          {/* Relatório 6: Estoque Mínimo */}
          {tipoRelatorio === "estoque_minimo" && (
            <div className="space-y-6">
              {Object.entries(produtosPorFornecedor).map(([fornecedor, prods]) => {
                const produtosAbaixoMinimo = prods.filter(p => p.estoque_atual <= (p.estoque_minimo || 0))
                if (produtosAbaixoMinimo.length === 0) return null
                
                return (
                  <div key={fornecedor} className="border rounded-lg p-4 border-orange-300 bg-orange-50/50">
                    <h3 className="font-semibold text-lg mb-3 border-b pb-2 text-orange-800">{fornecedor}</h3>
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-orange-100/50">
                          <th className="px-3 py-2 text-left font-medium">Código</th>
                          <th className="px-3 py-2 text-left font-medium">Produto</th>
                          <th className="px-3 py-2 text-right font-medium">Estoque Atual</th>
                          <th className="px-3 py-2 text-right font-medium">Estoque Mínimo</th>
                          <th className="px-3 py-2 text-right font-medium">Faltando</th>
                        </tr>
                      </thead>
                      <tbody>
                        {produtosAbaixoMinimo.map((p) => (
                          <tr key={p.id} className="border-b hover:bg-orange-100/30">
                            <td className="px-3 py-2">{p.codigo}</td>
                            <td className="px-3 py-2">{p.descricao}</td>
                            <td className="px-3 py-2 text-right text-red-600 font-medium">{(p.estoque_atual || 0).toFixed(2)}</td>
                            <td className="px-3 py-2 text-right">{(p.estoque_minimo || 0).toFixed(2)}</td>
                            <td className="px-3 py-2 text-right text-red-600 font-medium">
                              {Math.max(0, (p.estoque_minimo || 0) - (p.estoque_atual || 0)).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              })}
              {Object.values(produtosPorFornecedor).every(prods => 
                prods.filter(p => p.estoque_atual <= (p.estoque_minimo || 0)).length === 0
              ) && (
                <div className="text-center py-8 text-muted-foreground">
                  Nenhum produto abaixo do estoque mínimo encontrado.
                </div>
              )}
            </div>
          )}

          {/* Relatório 7: Estoque Valorizado - Analítico ou Sintético */}
          {tipoRelatorio === "estoque_valorizado" && (
            <RelatorioEstoqueValorizado 
              empresaId={empresaId} 
              filialId={filialId} 
              filialNome={filialNome}
              formato={(params.formato as string) || "analitico"}
            />
          )}

          {/* Relatório 8: Listagem Inventário */}
          {tipoRelatorio === "inventario" && (
            <div className="overflow-x-auto">
              <div className="mb-4 p-3 bg-yellow-100 rounded-lg border border-yellow-300">
                <p className="font-medium text-yellow-800">Formulário para Contagem de Inventário</p>
                <p className="text-sm text-yellow-700">Preencha a coluna "Quantidade Contada" durante a contagem física.</p>
              </div>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-2 border-black bg-gray-200">
                    <th className="px-3 py-2 text-left font-medium border border-black w-32">Código</th>
                    <th className="px-3 py-2 text-center font-medium border border-black w-40">Qtd. Contada</th>
                    <th className="px-3 py-2 text-left font-medium border border-black">Observações</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 30 }).map((_, i) => (
                    <tr key={i} className="border border-black">
                      <td className="px-3 py-4 border border-black"></td>
                      <td className="px-3 py-4 border border-black"></td>
                      <td className="px-3 py-4 border border-black"></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p><strong>Data da Contagem:</strong> _____/_____/_____</p>
                  <p className="mt-2"><strong>Responsável:</strong> _________________________________</p>
                </div>
                <div>
                  <p><strong>Filial:</strong> {filialNome}</p>
                  <p className="mt-2"><strong>Assinatura:</strong> _________________________________</p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
