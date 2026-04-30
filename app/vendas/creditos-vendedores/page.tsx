"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, DollarSign, TrendingUp, TrendingDown, Users, RefreshCw, Search, FileText } from "lucide-react"
import Link from "next/link"

interface Vendedor {
  id: number
  codigo: string
  nome: string
  saldo_credito_total: number
}

interface MovimentoCredito {
  id: string
  tipo: string
  valor: number
  valor_base: number
  tabela_usada: string
  tabela_cliente: string
  percentual_diferenca: number
  descricao: string
  data_movimento: string
  saldo_posterior: number
  clientes?: { nome: string }
  notas_fiscais?: { numero_nota: number }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value)
}

export default function CreditosVendedoresPage() {
  const supabase = createClient()
  
  const [vendedores, setVendedores] = useState<Vendedor[]>([])
  const [vendedorSelecionado, setVendedorSelecionado] = useState<Vendedor | null>(null)
  const [movimentos, setMovimentos] = useState<MovimentoCredito[]>([])
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState("")
  
  // Totais
  const [totalCreditos, setTotalCreditos] = useState(0)
  const [totalDebitos, setTotalDebitos] = useState(0)

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    setLoading(true)
    
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: usuario } = await supabase
        .from("usuarios")
        .select("empresa_id")
        .eq("id", user.id)
        .single()
      
      if (usuario?.empresa_id) {
        setEmpresaId(usuario.empresa_id)
        
        // Buscar vendedores
        const { data: vendedoresData } = await supabase
          .from("vendedores")
          .select("id, codigo, nome, saldo_credito_total")
          .eq("empresa_id", usuario.empresa_id)
          .eq("ativo", true)
          .order("nome")
        
        setVendedores(vendedoresData || [])
        
        // Calcular totais
        const total = (vendedoresData || []).reduce((acc, v) => acc + (v.saldo_credito_total || 0), 0)
        setTotalCreditos(total)
      }
    }
    
    setLoading(false)
  }

  async function carregarMovimentos(vendedor: Vendedor) {
    setVendedorSelecionado(vendedor)
    
    const { data } = await supabase
      .from("creditos_vendedores")
      .select(`
        *,
        clientes (nome),
        notas_fiscais (numero_nota)
      `)
      .eq("vendedor_id", vendedor.id)
      .order("data_movimento", { ascending: false })
      .limit(100)
    
    setMovimentos(data || [])
    
    // Calcular totais do vendedor
    const creditos = (data || []).filter(m => m.tipo === "CREDITO").reduce((acc, m) => acc + m.valor, 0)
    const debitos = (data || []).filter(m => m.tipo !== "CREDITO").reduce((acc, m) => acc + m.valor, 0)
    setTotalCreditos(creditos)
    setTotalDebitos(debitos)
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Voltar
              </Button>
            </Link>
            <div>
              <h1 className="text-lg font-semibold">Creditos de Vendedores</h1>
              <p className="text-xs text-muted-foreground">
                Gerencie os creditos gerados pelas tabelas flutuantes
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={carregarDados}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Atualizar
          </Button>
        </div>
      </div>

      {/* Conteudo */}
      <div className="p-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Lista de Vendedores */}
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-5 w-5" />
                Vendedores
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="text-center py-4 text-muted-foreground">Carregando...</p>
              ) : vendedores.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground">Nenhum vendedor cadastrado</p>
              ) : (
                <div className="space-y-2">
                  {vendedores.map((vendedor) => (
                    <div
                      key={vendedor.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        vendedorSelecionado?.id === vendedor.id 
                          ? "bg-primary/10 border-primary" 
                          : "hover:bg-muted"
                      }`}
                      onClick={() => carregarMovimentos(vendedor)}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{vendedor.nome}</p>
                          <p className="text-xs text-muted-foreground">
                            Codigo: {vendedor.codigo || "-"}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold ${vendedor.saldo_credito_total > 0 ? "text-green-600" : ""}`}>
                            {formatCurrency(vendedor.saldo_credito_total || 0)}
                          </p>
                          <p className="text-xs text-muted-foreground">Saldo</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Detalhes do Vendedor */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <DollarSign className="h-5 w-5" />
                {vendedorSelecionado 
                  ? `Movimentos - ${vendedorSelecionado.nome}` 
                  : "Selecione um Vendedor"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {vendedorSelecionado ? (
                <>
                  {/* Cards de resumo */}
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <Card className="bg-green-50 border-green-200">
                      <CardContent className="p-3">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-green-600" />
                          <span className="text-xs text-green-600">Creditos</span>
                        </div>
                        <p className="text-lg font-bold text-green-600">
                          {formatCurrency(totalCreditos)}
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-red-50 border-red-200">
                      <CardContent className="p-3">
                        <div className="flex items-center gap-2">
                          <TrendingDown className="h-4 w-4 text-red-600" />
                          <span className="text-xs text-red-600">Utilizados</span>
                        </div>
                        <p className="text-lg font-bold text-red-600">
                          {formatCurrency(totalDebitos)}
                        </p>
                      </CardContent>
                    </Card>
                    <Card className="bg-blue-50 border-blue-200">
                      <CardContent className="p-3">
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-4 w-4 text-blue-600" />
                          <span className="text-xs text-blue-600">Saldo Atual</span>
                        </div>
                        <p className="text-lg font-bold text-blue-600">
                          {formatCurrency(vendedorSelecionado.saldo_credito_total || 0)}
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Tabela de movimentos */}
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-24">Data</TableHead>
                          <TableHead>Descricao</TableHead>
                          <TableHead className="w-20 text-center">Tabela</TableHead>
                          <TableHead className="w-28 text-right">Valor</TableHead>
                          <TableHead className="w-28 text-right">Saldo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {movimentos.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                              Nenhum movimento encontrado
                            </TableCell>
                          </TableRow>
                        ) : (
                          movimentos.map((mov) => (
                            <TableRow key={mov.id}>
                              <TableCell className="text-xs">
                                {new Date(mov.data_movimento).toLocaleDateString("pt-BR")}
                              </TableCell>
                              <TableCell>
                                <div>
                                  <p className="text-sm">{mov.descricao || "-"}</p>
                                  {mov.clientes?.nome && (
                                    <p className="text-xs text-muted-foreground">
                                      Cliente: {mov.clientes.nome}
                                    </p>
                                  )}
                                  {mov.notas_fiscais?.numero_nota && (
                                    <p className="text-xs text-muted-foreground">
                                      NF: {mov.notas_fiscais.numero_nota}
                                    </p>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                {mov.tabela_usada && (
                                  <div className="flex items-center justify-center gap-1">
                                    <Badge variant="outline">{mov.tabela_cliente}</Badge>
                                    <span className="text-xs">→</span>
                                    <Badge>{mov.tabela_usada}</Badge>
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className={`text-right font-medium ${
                                mov.tipo === "CREDITO" ? "text-green-600" : "text-red-600"
                              }`}>
                                {mov.tipo === "CREDITO" ? "+" : "-"}
                                {formatCurrency(mov.valor)}
                              </TableCell>
                              <TableCell className="text-right text-sm">
                                {formatCurrency(mov.saldo_posterior || 0)}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>Selecione um vendedor na lista para visualizar os movimentos</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
