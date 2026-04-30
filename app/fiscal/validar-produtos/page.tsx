import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { AlertTriangle, CheckCircle, ArrowLeft, Edit } from "lucide-react"

export default async function ValidarProdutosPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect("/auth/login")

  const { data: operador } = await supabase
    .from("operadores")
    .select("*, empresas(*)")
    .eq("id", user.id)
    .single()

  if (!operador) redirect("/dashboard")

  // Buscar produtos com problemas fiscais
  // Um produto precisa ter: NCM, CFOP, CST ICMS, CST PIS, CST COFINS para emitir NFCe
  // IMPORTANTE: Aumentar o limite para buscar todos os produtos (padrao do Supabase e 1000)
  const { data: produtos, count } = await supabase
    .from("produtos")
    .select(`
      id,
      codigo,
      descricao,
      ncm_id,
      cfop_id,
      cst_icms_id,
      cst_pis_id,
      cst_cofins_id,
      aliquota_icms,
      aliquota_pis,
      aliquota_cofins,
      origem_mercadoria,
      preco_venda,
      ativo,
      ncm:ncm_id(id, codigo, descricao),
      cfop:cfop_id(id, codigo, descricao),
      cst_icms:cst_icms_id(id, codigo, descricao),
      cst_pis:cst_pis_id(id, codigo, descricao),
      cst_cofins:cst_cofins_id(id, codigo, descricao)
    `, { count: 'exact' })
    .eq("empresa_id", operador.empresa_id)
    .eq("ativo", true)
    .order("descricao")
    .range(0, 9999)

  // Analisar cada produto
  // Verificar se os relacionamentos existem (nao apenas o ID)
  const produtosComProblema: any[] = []
  const produtosOk: any[] = []

  produtos?.forEach(produto => {
    const problemas: string[] = []
    
    // Verificar NCM - pode ser ncm_id ou o relacionamento ncm
    const temNcm = produto.ncm_id && produto.ncm
    if (!temNcm) problemas.push("NCM")
    
    // Verificar CFOP
    const temCfop = produto.cfop_id && produto.cfop
    if (!temCfop) problemas.push("CFOP")
    
    // Verificar CST ICMS
    const temCstIcms = produto.cst_icms_id && produto.cst_icms
    if (!temCstIcms) problemas.push("CST ICMS")
    
    // Verificar CST PIS
    const temCstPis = produto.cst_pis_id && produto.cst_pis
    if (!temCstPis) problemas.push("CST PIS")
    
    // Verificar CST COFINS
    const temCstCofins = produto.cst_cofins_id && produto.cst_cofins
    if (!temCstCofins) problemas.push("CST COFINS")

    if (problemas.length > 0) {
      produtosComProblema.push({ ...produto, problemas })
    } else {
      produtosOk.push(produto)
    }
  })

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Validar Produtos para NFCe</h1>
            <p className="text-sm text-gray-600">{operador.empresas.nome_fantasia}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/fiscal">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        {/* Resumo */}
        <div className="mb-6 grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-gray-600">Total de Produtos Ativos</CardTitle>
            </CardHeader>
            <CardContent>
              <span className="text-2xl font-bold">{count || produtos?.length || 0}</span>
              {produtos && produtos.length < (count || 0) && (
                <p className="text-xs text-gray-500 mt-1">
                  Analisados: {produtos.length} de {count}
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-green-200 bg-green-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-green-800">Produtos OK</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <span className="text-2xl font-bold text-green-700">{produtosOk.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-200 bg-red-50">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-red-800">Produtos com Problemas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
                <span className="text-2xl font-bold text-red-700">{produtosComProblema.length}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lista de produtos com problema */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              Produtos com Informacoes Faltantes
            </CardTitle>
          </CardHeader>
          <CardContent>
            {produtosComProblema.length === 0 ? (
              <div className="py-12 text-center">
                <CheckCircle className="mx-auto mb-4 h-16 w-16 text-green-600" />
                <p className="text-lg font-semibold text-gray-900">Todos os produtos estao ok!</p>
                <p className="text-gray-600">Nenhum produto com informacoes faltantes para emissao de NFCe</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Codigo</TableHead>
                    <TableHead>Descricao</TableHead>
                    <TableHead>Preco</TableHead>
                    <TableHead>Campos Faltantes</TableHead>
                    <TableHead className="text-right">Acoes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {produtosComProblema.map(produto => (
                    <TableRow key={produto.id}>
                      <TableCell className="font-mono">{produto.codigo}</TableCell>
                      <TableCell className="max-w-[300px] truncate">{produto.descricao}</TableCell>
                      <TableCell>
                        R$ {Number(produto.preco_venda || 0).toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {produto.problemas.map((problema: string) => (
                            <Badge key={problema} variant="destructive" className="text-xs">
                              {problema}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/cadastros/produtos/editar/${produto.id}`}>
                            <Edit className="mr-1 h-3 w-3" />
                            Editar
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
