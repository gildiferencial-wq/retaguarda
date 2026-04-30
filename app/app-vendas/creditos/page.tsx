"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowLeft, DollarSign, TrendingUp, TrendingDown, Users, RefreshCw, Home, ShoppingCart, MessageSquare, FileText } from "lucide-react"
import Link from "next/link"

interface CreditoCliente {
  cliente_id: number
  cliente_nome: string
  saldo: number
}

interface MovimentoCredito {
  id: string
  tipo: string
  valor: number
  tabela_usada: string
  tabela_cliente: string
  descricao: string
  data_movimento: string
  clientes?: { nome_razao_social: string }
  notas_fiscais?: { numero_nota: number }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value)
}

export default function CreditosAppPage() {
  const [loading, setLoading] = useState(true)
  const [representanteId, setRepresentanteId] = useState<number | null>(null)
  const [saldoTotal, setSaldoTotal] = useState(0)
  const [creditosPorCliente, setCreditosPorCliente] = useState<CreditoCliente[]>([])
  const [movimentos, setMovimentos] = useState<MovimentoCredito[]>([])
  const [representanteNome, setRepresentanteNome] = useState("")

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (repData) {
      const rep = JSON.parse(repData)
      setRepresentanteId(rep.id)
      setRepresentanteNome(rep.nome)
      loadDados(rep.id)
    }
  }, [])

  async function loadDados(repId: number) {
    setLoading(true)
    const supabase = createClient()
    
    // Buscar saldo total do vendedor
    const { data: vendedorData } = await supabase
      .from("vendedores")
      .select("saldo_credito_total")
      .eq("id", repId)
      .single()
    
    if (vendedorData) {
      setSaldoTotal(vendedorData.saldo_credito_total || 0)
    }
    
    // Buscar clientes do representante com saldo
    const { data: clientesRep } = await supabase
      .from("clientes_representantes")
      .select("cliente_id")
      .eq("representante_id", repId)
      .eq("ativo", true)
    
    const clienteIds = clientesRep?.map(c => c.cliente_id) || []
    
    // Buscar tambem clientes onde vendedor_id = repId
    const { data: clientesDireto } = await supabase
      .from("clientes")
      .select("id")
      .eq("vendedor_id", repId)
    
    const idsDireto = clientesDireto?.map(c => c.id) || []
    const todosIds = [...new Set([...clienteIds, ...idsDireto])]
    
    if (todosIds.length > 0) {
      const { data: clientesData } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, saldo_credito_vendedor")
        .in("id", todosIds)
        .gt("saldo_credito_vendedor", 0)
        .order("saldo_credito_vendedor", { ascending: false })
      
      if (clientesData) {
        setCreditosPorCliente(clientesData.map(c => ({
          cliente_id: c.id,
          cliente_nome: c.nome_razao_social,
          saldo: c.saldo_credito_vendedor || 0
        })))
      }
    }
    
    // Buscar ultimos movimentos
    const { data: movimentosData } = await supabase
      .from("creditos_vendedores")
      .select(`
        *,
        clientes (nome_razao_social),
        notas_fiscais (numero_nota)
      `)
      .eq("vendedor_id", repId)
      .order("data_movimento", { ascending: false })
      .limit(20)
    
    if (movimentosData) {
      setMovimentos(movimentosData as any)
    }
    
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-white border-b px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Link href="/app-vendas/dashboard">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex-1">
            <h1 className="font-semibold">Meus Creditos</h1>
            <p className="text-xs text-muted-foreground">{representanteNome}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={() => representanteId && loadDados(representanteId)}>
            <RefreshCw className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {/* Card Saldo Total */}
          <Card className="bg-gradient-to-r from-green-500 to-green-600 text-white">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm opacity-90">Saldo Total Disponivel</p>
                  <p className="text-3xl font-bold mt-1">{formatCurrency(saldoTotal)}</p>
                  <p className="text-xs opacity-75 mt-2">
                    Utilize esse saldo como desconto em qualquer cliente
                  </p>
                </div>
                <DollarSign className="h-12 w-12 opacity-50" />
              </div>
            </CardContent>
          </Card>

          {/* Creditos por Cliente */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-5 w-5" />
                Creditos por Cliente
              </CardTitle>
              <CardDescription>
                Clientes que geraram credito para voce
              </CardDescription>
            </CardHeader>
            <CardContent>
              {creditosPorCliente.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground text-sm">
                  Nenhum credito acumulado ainda
                </p>
              ) : (
                <div className="space-y-2">
                  {creditosPorCliente.map((cliente) => (
                    <div 
                      key={cliente.cliente_id}
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                    >
                      <div>
                        <p className="font-medium text-sm">{cliente.cliente_nome}</p>
                      </div>
                      <Badge variant="secondary" className="bg-green-100 text-green-700">
                        {formatCurrency(cliente.saldo)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ultimos Movimentos */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Ultimos Movimentos
              </CardTitle>
            </CardHeader>
            <CardContent>
              {movimentos.length === 0 ? (
                <p className="text-center py-4 text-muted-foreground text-sm">
                  Nenhum movimento registrado
                </p>
              ) : (
                <div className="space-y-3">
                  {movimentos.map((mov) => (
                    <div 
                      key={mov.id}
                      className="flex items-start justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-start gap-3">
                        {mov.tipo === "CREDITO" ? (
                          <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
                        ) : (
                          <TrendingDown className="h-5 w-5 text-red-600 mt-0.5" />
                        )}
                        <div>
                          <p className="text-sm font-medium">
                            {mov.clientes?.nome_razao_social || "Cliente"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {mov.descricao || `Tabela ${mov.tabela_cliente} → ${mov.tabela_usada}`}
                          </p>
                          {mov.notas_fiscais?.numero_nota && (
                            <p className="text-xs text-muted-foreground">
                              NF: {mov.notas_fiscais.numero_nota}
                            </p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            {new Date(mov.data_movimento).toLocaleDateString("pt-BR")}
                          </p>
                        </div>
                      </div>
                      <span className={`font-bold ${
                        mov.tipo === "CREDITO" ? "text-green-600" : "text-red-600"
                      }`}>
                        {mov.tipo === "CREDITO" ? "+" : "-"}{formatCurrency(mov.valor)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Explicacao */}
          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="p-4">
              <h3 className="font-medium text-blue-800 mb-2">Como funciona?</h3>
              <ul className="text-sm text-blue-700 space-y-1">
                <li>• Ao usar uma tabela de preco com acrescimo (B, C, D...), a diferenca gera credito</li>
                <li>• O credito e liberado apos a emissao da nota fiscal</li>
                <li>• Voce pode usar o saldo como desconto em qualquer cliente</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Menu inferior */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t flex justify-around py-2 px-4 z-50">
        <Link href="/app-vendas/dashboard" className="flex flex-col items-center text-muted-foreground">
          <Home className="h-5 w-5" />
          <span className="text-xs mt-1">Inicio</span>
        </Link>
        <Link href="/app-vendas/pedidos" className="flex flex-col items-center text-muted-foreground">
          <ShoppingCart className="h-5 w-5" />
          <span className="text-xs mt-1">Pedidos</span>
        </Link>
        <Link href="/app-vendas/creditos" className="flex flex-col items-center text-primary">
          <DollarSign className="h-5 w-5" />
          <span className="text-xs mt-1">Creditos</span>
        </Link>
        <Link href="/app-vendas/mensagens" className="flex flex-col items-center text-muted-foreground">
          <MessageSquare className="h-5 w-5" />
          <span className="text-xs mt-1">Mensagens</span>
        </Link>
      </nav>
    </div>
  )
}
