"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Search, Phone, Mail, MapPin, DollarSign, AlertCircle, ShoppingCart } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"

export default function ClientesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const modoSelecao = searchParams.get("selecionar") === "true"
  
  const [clientes, setClientes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [representanteId, setRepresentanteId] = useState<number | null>(null)
  const [representanteCodigo, setRepresentanteCodigo] = useState<string | null>(null)

  useEffect(() => {
    loadRepresentante()
  }, [])

  useEffect(() => {
    if (representanteId) {
      loadClientes()
    }
  }, [representanteId])

  async function loadRepresentante() {
    const representanteData = localStorage.getItem("representante_app")
    if (!representanteData) {
      router.push("/app-vendas/login")
      return
    }

    try {
      const representante = JSON.parse(representanteData)
      setRepresentanteId(representante.id)
      setRepresentanteCodigo(representante.codigo)
    } catch {
      router.push("/app-vendas/login")
    }
  }

  async function loadClientes() {
    const supabase = createClient()

    // Buscar vinculos da tabela clientes_representantes
    const { data: vinculos } = await supabase
      .from("clientes_representantes")
      .select("cliente_id")
      .eq("representante_id", representanteId)
      .eq("ativo", true)

    const clienteIdsVinculados = vinculos?.map((v: any) => v.cliente_id) || []

    // Buscar clientes onde vendedor_id = representante.id (codigo do representante na tabela clientes)
    const { data: clientesDireto } = await supabase
      .from("clientes")
      .select(`
        id,
        codigo,
        nome_razao_social,
        fantasia,
        cpf_cnpj,
        telefone,
        celular,
        email,
        endereco,
        bairro,
        cidade,
        uf,
        ativo
      `)
      .eq("vendedor_id", representanteId)
      .eq("ativo", true)

    // Combinar IDs unicos
    const idsClientesDireto = clientesDireto?.map((c: any) => c.id) || []
    const todosClienteIds = [...new Set([...clienteIdsVinculados, ...idsClientesDireto])]

    if (todosClienteIds.length === 0) {
      setClientes([])
      setLoading(false)
      return
    }

    // Buscar todos os dados dos clientes
    const { data: clientesData } = await supabase
      .from("clientes")
      .select(`
        id,
        codigo,
        nome_razao_social,
        fantasia,
        cpf_cnpj,
        telefone,
        celular,
        email,
        endereco,
        bairro,
        cidade,
        uf,
        ativo
      `)
      .in("id", todosClienteIds)

    if (clientesData) {
      // Buscar limites de credito para cada cliente
      const { data: limites } = await supabase
        .from("limites_credito")
        .select("cliente_id, limite_total, limite_disponivel, bloqueado")
        .in("cliente_id", todosClienteIds)

      // Mapear clientes com seus limites
      const clientesComLimites = clientesData.map((cliente: any) => ({
        ...cliente,
        razao_social: cliente.nome_razao_social,
        nome_fantasia: cliente.fantasia,
        limite: limites?.find((l: any) => l.cliente_id === cliente.id) || null,
      }))

      setClientes(clientesComLimites)
    }

    setLoading(false)
  }

  const clientesFiltrados = clientes.filter(
    (cliente) =>
      cliente.razao_social?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cliente.nome_fantasia?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cliente.codigo?.toString().includes(searchTerm),
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
            <p className="text-muted-foreground">Carregando clientes...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-card border-b sticky top-0 z-10">
        <div className="p-4">
          {/* Banner quando em modo selecao de cliente para pedido */}
          {modoSelecao && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-green-600 flex-shrink-0" />
              <p className="text-sm text-green-800">
                Selecione um cliente para iniciar o pedido
              </p>
            </div>
          )}
          
          <div className="flex items-center gap-3 mb-4">
            <Button variant="ghost" size="sm" onClick={() => router.push("/app-vendas/dashboard")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold">
                {modoSelecao ? "Selecionar Cliente" : "Meus Clientes"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {clientes.length} {clientes.length === 1 ? "cliente" : "clientes"}
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome ou código..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>
      </div>

      {/* Lista de Clientes */}
      <div className="p-4 space-y-3">
        {clientesFiltrados.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">
                {searchTerm ? "Nenhum cliente encontrado" : "Você não possui clientes vinculados"}
              </p>
            </CardContent>
          </Card>
        ) : (
          clientesFiltrados.map((cliente) => (
            <Card key={cliente.id} className="overflow-hidden">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-mono text-muted-foreground">#{cliente.codigo}</span>
                      {!cliente.ativo && (
                        <Badge variant="secondary" className="text-xs">
                          Inativo
                        </Badge>
                      )}
                      {cliente.limite?.bloqueado && (
                        <Badge variant="destructive" className="text-xs">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          Bloqueado
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="text-base">{cliente.nome_fantasia || cliente.razao_social}</CardTitle>
                    {cliente.nome_fantasia && cliente.razao_social !== cliente.nome_fantasia && (
                      <p className="text-xs text-muted-foreground mt-1">{cliente.razao_social}</p>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {/* Informações de Contato */}
                {(cliente.telefone || cliente.email) && (
                  <div className="space-y-2">
                    {cliente.telefone && (
                      <div className="flex items-center gap-2 text-sm">
                        <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                        <a href={`tel:${cliente.telefone}`} className="text-primary hover:underline">
                          {cliente.telefone}
                        </a>
                      </div>
                    )}
                    {cliente.email && (
                      <div className="flex items-center gap-2 text-sm">
                        <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                        <a href={`mailto:${cliente.email}`} className="text-primary hover:underline truncate">
                          {cliente.email}
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Endereço */}
                {cliente.endereco && (
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div className="text-muted-foreground">
                      <p>{cliente.endereco}</p>
                      {cliente.bairro && <p>{cliente.bairro}</p>}
                      {(cliente.cidade || cliente.uf) && (
                        <p>
                          {cliente.cidade}
                          {cliente.cidade && cliente.uf ? " - " : ""}
                          {cliente.uf}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Limite de Crédito */}
                {cliente.limite && (
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">Limite de Crédito</span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-green-600">
                        R$ {cliente.limite.limite_disponivel?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        de R$ {cliente.limite.limite_total?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                  </div>
                )}

                {/* Ações */}
                <div className="flex gap-2 pt-2">
                  <Button
                    className="flex-1"
                    onClick={() => router.push(`/app-vendas/pedidos/novo?cliente=${cliente.id}`)}
                    disabled={!cliente.ativo || cliente.limite?.bloqueado}
                  >
                    Novo Pedido
                  </Button>
                  <Button variant="outline" onClick={() => router.push(`/app-vendas/titulos?cliente=${cliente.id}`)}>
                    Títulos
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
