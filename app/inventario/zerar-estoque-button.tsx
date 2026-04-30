"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Dialog, DialogContent, DialogDescription, DialogFooter, 
  DialogHeader, DialogTitle 
} from "@/components/ui/dialog"
import { AlertTriangle, Trash2, Search, Package, Plus, X, CheckCircle } from "lucide-react"
import { toast } from "sonner"

interface Produto {
  id: string
  codigo: string
  descricao: string
  estoque_atual: number
  unidade: string
}

interface Subgrupo {
  id: number
  codigo: number
  descricao: string
  grupo_id?: number
  grupos?: { descricao: string }
}

export default function ZerarEstoqueButton() {
  const supabase = createClient()
  const [dialogAberto, setDialogAberto] = useState(false)
  const [dialogSucesso, setDialogSucesso] = useState(false)
  const [loading, setLoading] = useState(false)
  const [empresaId, setEmpresaId] = useState<string>("")
  const [filialId, setFilialId] = useState<string>("")
  
  // Estados para seleção
  const [abaSelecionada, setAbaSelecionada] = useState("produtos")
  const [buscaProduto, setBuscaProduto] = useState("")
  const [produtosDisponiveis, setProdutosDisponiveis] = useState<Produto[]>([])
  const [produtosSelecionados, setProdutosSelecionados] = useState<Produto[]>([])
  const [subgrupos, setSubgrupos] = useState<Subgrupo[]>([])
  const [subgruposSelecionados, setSubgruposSelecionados] = useState<number[]>([])
  
  // Estados de confirmação
  const [nomeInventario, setNomeInventario] = useState("")
  const [confirmarZerar, setConfirmarZerar] = useState(false)
  const [etapaAtual, setEtapaAtual] = useState<"selecao" | "confirmacao">("selecao")

  useEffect(() => {
    if (dialogAberto) {
      carregarDadosIniciais()
    }
  }, [dialogAberto])

  async function carregarDadosIniciais() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()

    if (!companyUser) return
    setEmpresaId(companyUser.empresa_id)

    // Carregar filial (usar primeira ativa)
    const { data: filiais } = await supabase
      .from("filiais")
      .select("id")
      .eq("empresa_id", companyUser.empresa_id)
      .eq("ativa", true)
      .limit(1)
      .single()

    if (filiais) setFilialId(filiais.id)

    // Carregar subgrupos
    const { data: subgruposData } = await supabase
      .from("subgrupos")
      .select("id, codigo, descricao, grupo_id, grupos(descricao)")
      .eq("empresa_id", companyUser.empresa_id)
      .eq("ativo", true)
      .order("codigo")

    if (subgruposData) setSubgrupos(subgruposData)
  }

  async function buscarProdutos() {
    if (!buscaProduto.trim() || buscaProduto.length < 2) {
      toast.error("Digite pelo menos 2 caracteres para buscar")
      return
    }

    setLoading(true)
    const { data } = await supabase
      .from("produtos")
      .select("id, codigo, descricao, estoque_atual, unidade")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .gt("estoque_atual", 0)
      .or(`codigo.ilike.%${buscaProduto}%,descricao.ilike.%${buscaProduto}%`)
      .order("descricao")
      .limit(50)

    if (data) {
      // Filtrar produtos já selecionados
      const produtosFiltrados = data.filter(p => 
        !produtosSelecionados.some(ps => ps.id === p.id)
      )
      setProdutosDisponiveis(produtosFiltrados)
    }
    setLoading(false)
  }

  function adicionarProduto(produto: Produto) {
    setProdutosSelecionados(prev => [...prev, produto])
    setProdutosDisponiveis(prev => prev.filter(p => p.id !== produto.id))
  }

  function removerProduto(produtoId: string) {
    const produto = produtosSelecionados.find(p => p.id === produtoId)
    if (produto) {
      setProdutosSelecionados(prev => prev.filter(p => p.id !== produtoId))
    }
  }

  function toggleSubgrupo(subgrupoId: number) {
    setSubgruposSelecionados(prev => {
      if (prev.includes(subgrupoId)) {
        return prev.filter(id => id !== subgrupoId)
      } else {
        return [...prev, subgrupoId]
      }
    })
  }

  async function executarZeramento() {
    if (!confirmarZerar) {
      toast.error("Você deve marcar a caixa de confirmação")
      return
    }

    if (!nomeInventario.trim()) {
      toast.error("Informe o nome do inventário")
      return
    }

    // Verificar se há seleção
    const temProdutos = produtosSelecionados.length > 0
    const temSubgrupos = subgruposSelecionados.length > 0

    if (!temProdutos && !temSubgrupos) {
      toast.error("Selecione pelo menos um produto ou subgrupo")
      return
    }

    setLoading(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      
      // Buscar produtos dos subgrupos selecionados
      let produtosParaZerar: string[] = produtosSelecionados.map(p => p.id)
      
      if (temSubgrupos) {
        const { data: produtosSubgrupo } = await supabase
          .from("produtos")
          .select("id")
          .eq("empresa_id", empresaId)
          .eq("ativo", true)
          .gt("estoque_atual", 0)
          .in("subgrupo_id", subgruposSelecionados)

        if (produtosSubgrupo) {
          const idsProdutosSubgrupo = produtosSubgrupo.map(p => p.id)
          produtosParaZerar = [...new Set([...produtosParaZerar, ...idsProdutosSubgrupo])]
        }
      }

      if (produtosParaZerar.length === 0) {
        toast.error("Nenhum produto encontrado com estoque para zerar")
        setLoading(false)
        return
      }

      // Chamar API de zeramento
      const response = await fetch("/api/estoque/zerar-inventario-parcial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaId,
          filial_id: filialId,
          produto_ids: produtosParaZerar,
          nome_inventario: nomeInventario,
          operador_nome: user?.email || "Sistema"
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Erro ao zerar estoque")
      }

      // Fechar dialog de confirmação e abrir dialog de sucesso
      setDialogAberto(false)
      setDialogSucesso(true)
      
      // Resetar estados
      resetarEstados()
    } catch (error: any) {
      toast.error(error.message || "Erro ao executar zeramento")
    } finally {
      setLoading(false)
    }
  }

  function resetarEstados() {
    setNomeInventario("")
    setConfirmarZerar(false)
    setProdutosSelecionados([])
    setSubgruposSelecionados([])
    setProdutosDisponiveis([])
    setBuscaProduto("")
    setEtapaAtual("selecao")
  }

  function fecharDialog() {
    setDialogAberto(false)
    resetarEstados()
  }

  const totalProdutosSelecionados = produtosSelecionados.length
  const totalSubgruposSelecionados = subgruposSelecionados.length

  return (
    <>
      {/* Botão principal */}
      <Card className="bg-red-50 border-red-200">
        <CardContent className="pt-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-red-100 rounded-lg">
              <Trash2 className="h-6 w-6 text-red-700" />
            </div>
            <div className="flex-1 space-y-2">
              <h3 className="font-semibold text-red-900">Zerar Estoque</h3>
              <p className="text-sm text-red-700">
                Zera o estoque de produtos selecionados para iniciar um inventário
              </p>
              <Button 
                variant="destructive" 
                className="bg-red-600 hover:bg-red-700"
                onClick={() => setDialogAberto(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Zerar Estoque
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Dialog principal */}
      <Dialog open={dialogAberto} onOpenChange={fecharDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-6 w-6" />
              Zerar Estoque para Inventário
            </DialogTitle>
            <DialogDescription>
              {etapaAtual === "selecao" 
                ? "Selecione os produtos ou subgrupos que terão o estoque zerado"
                : "Confirme o zeramento do estoque"}
            </DialogDescription>
          </DialogHeader>

          {etapaAtual === "selecao" ? (
            <>
              <Tabs value={abaSelecionada} onValueChange={setAbaSelecionada}>
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="produtos">
                    <Package className="h-4 w-4 mr-2" />
                    Por Produtos ({totalProdutosSelecionados})
                  </TabsTrigger>
                  <TabsTrigger value="subgrupos">
                    <Package className="h-4 w-4 mr-2" />
                    Por Subgrupos ({totalSubgruposSelecionados})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="produtos" className="space-y-4">
                  {/* Busca de produtos */}
                  <div className="flex gap-2">
                    <div className="flex-1 relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        placeholder="Buscar por código ou descrição..."
                        value={buscaProduto}
                        onChange={(e) => setBuscaProduto(e.target.value)}
                        className="pl-10"
                        onKeyDown={(e) => e.key === "Enter" && buscarProdutos()}
                      />
                    </div>
                    <Button onClick={buscarProdutos} disabled={loading}>
                      <Search className="h-4 w-4 mr-2" />
                      Buscar
                    </Button>
                  </div>

                  {/* Lista de produtos disponíveis */}
                  {produtosDisponiveis.length > 0 && (
                    <Card>
                      <CardHeader className="py-3">
                        <CardTitle className="text-sm">Produtos Encontrados</CardTitle>
                      </CardHeader>
                      <CardContent className="max-h-40 overflow-y-auto">
                        <div className="space-y-1">
                          {produtosDisponiveis.map(produto => (
                            <div 
                              key={produto.id}
                              className="flex items-center justify-between p-2 bg-gray-50 rounded hover:bg-gray-100 cursor-pointer"
                              onClick={() => adicionarProduto(produto)}
                            >
                              <div>
                                <span className="font-medium">{produto.codigo}</span>
                                <span className="text-gray-600 ml-2">{produto.descricao}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-gray-500">
                                  Est: {produto.estoque_atual} {produto.unidade}
                                </span>
                                <Plus className="h-4 w-4 text-green-600" />
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Produtos selecionados */}
                  <Card>
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm flex items-center justify-between">
                        <span>Produtos Selecionados ({totalProdutosSelecionados})</span>
                        {totalProdutosSelecionados > 0 && (
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setProdutosSelecionados([])}
                            className="text-red-600 hover:text-red-700"
                          >
                            Limpar Todos
                          </Button>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="max-h-60 overflow-y-auto">
                      {produtosSelecionados.length === 0 ? (
                        <p className="text-center text-gray-500 py-4">
                          Nenhum produto selecionado
                        </p>
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Código</TableHead>
                              <TableHead>Descrição</TableHead>
                              <TableHead className="text-right">Estoque</TableHead>
                              <TableHead className="w-10"></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {produtosSelecionados.map(produto => (
                              <TableRow key={produto.id}>
                                <TableCell>{produto.codigo}</TableCell>
                                <TableCell>{produto.descricao}</TableCell>
                                <TableCell className="text-right">
                                  {produto.estoque_atual} {produto.unidade}
                                </TableCell>
                                <TableCell>
                                  <Button 
                                    variant="ghost" 
                                    size="sm"
                                    onClick={() => removerProduto(produto.id)}
                                  >
                                    <X className="h-4 w-4 text-red-500" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="subgrupos" className="space-y-4">
                  <Card>
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm">Selecione os Subgrupos</CardTitle>
                      <CardDescription>
                        Todos os produtos dos subgrupos selecionados terão o estoque zerado
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="max-h-80 overflow-y-auto">
                      <div className="space-y-2">
                        {subgrupos.map(subgrupo => (
                          <div 
                            key={subgrupo.id}
                            className="flex items-center gap-3 p-2 rounded hover:bg-gray-50"
                          >
                            <Checkbox
                              checked={subgruposSelecionados.includes(subgrupo.id)}
                              onCheckedChange={() => toggleSubgrupo(subgrupo.id)}
                            />
                            <div className="flex-1">
                              <span className="font-medium">{subgrupo.codigo}</span>
                              <span className="ml-2">{subgrupo.descricao}</span>
                              {subgrupo.grupos && (
                                <Badge variant="outline" className="ml-2 text-xs">
                                  {subgrupo.grupos.descricao}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>

              <DialogFooter>
                <Button variant="outline" onClick={fecharDialog}>
                  Cancelar
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => setEtapaAtual("confirmacao")}
                  disabled={totalProdutosSelecionados === 0 && totalSubgruposSelecionados === 0}
                >
                  Continuar
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              {/* Etapa de confirmação */}
              <div className="space-y-4">
                <Card className="bg-amber-50 border-amber-200">
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                      <div>
                        <p className="font-medium text-amber-800">Atenção!</p>
                        <p className="text-sm text-amber-700">
                          Esta função vai zerar todo estoque dos itens selecionados! 
                          O sistema fará um backup automático antes de executar.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="space-y-2">
                  <Label htmlFor="nomeInventario">Nome do Inventário *</Label>
                  <Input
                    id="nomeInventario"
                    placeholder="Ex: Inventário Mensal Abril 2026"
                    value={nomeInventario}
                    onChange={(e) => setNomeInventario(e.target.value)}
                  />
                </div>

                <Card>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Resumo da Seleção</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-1 text-sm">
                      {totalProdutosSelecionados > 0 && (
                        <li>- {totalProdutosSelecionados} produto(s) selecionado(s)</li>
                      )}
                      {totalSubgruposSelecionados > 0 && (
                        <li>- {totalSubgruposSelecionados} subgrupo(s) selecionado(s)</li>
                      )}
                    </ul>
                  </CardContent>
                </Card>

                <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <Checkbox
                    id="confirmar"
                    checked={confirmarZerar}
                    onCheckedChange={(checked) => setConfirmarZerar(!!checked)}
                  />
                  <Label htmlFor="confirmar" className="text-red-700 cursor-pointer">
                    Eu confirmo que desejo ZERAR o estoque dos itens selecionados. 
                    Entendo que esta ação não pode ser desfeita automaticamente.
                  </Label>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setEtapaAtual("selecao")}>
                  Voltar
                </Button>
                <Button 
                  variant="destructive"
                  onClick={executarZeramento}
                  disabled={loading || !confirmarZerar || !nomeInventario.trim()}
                >
                  {loading ? "Processando..." : "Zerar Estoque"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog de sucesso */}
      <Dialog open={dialogSucesso} onOpenChange={setDialogSucesso}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-600">
              <CheckCircle className="h-6 w-6" />
              Sucesso
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center py-6">
            <CheckCircle className="h-16 w-16 text-green-500 mb-4" />
            <p className="text-lg font-medium text-center">
              Estoque zerado com sucesso!!!
            </p>
            <p className="text-sm text-muted-foreground mt-2 text-center">
              O backup foi realizado e o inventário foi iniciado. 
              Os relatórios e cálculos de ajuste de estoque partem desta data.
            </p>
          </div>
          <DialogFooter>
            <Button onClick={() => setDialogSucesso(false)} className="w-full">
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
