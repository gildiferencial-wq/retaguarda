"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  Plus,
  Search,
  Send,
  Clock,
  CheckCircle2,
  Eye,
  FileText,
  Share2,
  Trash2,
  MoreVertical,
  AlertCircle
} from "lucide-react"
import { useRouter } from "next/navigation"
import Link from "next/link"

interface Proposta {
  id: string
  numero_proposta: number
  titulo: string
  status: string
  valor_total: number
  valor_selecionado: number
  data_criacao: string
  data_envio: string | null
  data_assinatura: string | null
  data_validade: string | null
  token_acesso: string
  cliente_id: number
  clientes: {
    id: number
    nome_razao_social: string
    fantasia?: string
    telefone: string
  } | null
}

interface Representante {
  id: number
  nome: string
  empresa_id: string
}

export default function PropostasPage() {
  const [representante, setRepresentante] = useState<Representante | null>(null)
  const [propostas, setPropostas] = useState<Proposta[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [filtroStatus, setFiltroStatus] = useState<string>("todas")
  const router = useRouter()

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    const rep = JSON.parse(repData)
    setRepresentante(rep)
    carregarPropostas(rep.id)
  }, [router])

  async function carregarPropostas(representanteId: number) {
    setLoading(true)
    const supabase = createClient()

    // Carregar propostas
    const { data, error } = await supabase
      .from("propostas_representante")
      .select(`
        id,
        numero_proposta,
        titulo,
        status,
        valor_total,
        valor_selecionado,
        data_criacao,
        data_envio,
        data_assinatura,
        data_validade,
        token_acesso,
        cliente_id
      `)
      .eq("representante_id", representanteId)
      .order("data_criacao", { ascending: false })

    if (error) {
      console.log("[v0] Erro ao carregar propostas:", error)
      setLoading(false)
      return
    }

    // Carregar dados dos clientes separadamente
    if (data && data.length > 0) {
      const clienteIds = [...new Set(data.map(p => p.cliente_id).filter(Boolean))]
      
      const { data: clientesData } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, fantasia, telefone")
        .in("id", clienteIds)

      const clientesMap = new Map(clientesData?.map(c => [c.id, c]) || [])
      
      const propostasComClientes = data.map(p => ({
        ...p,
        clientes: clientesMap.get(p.cliente_id) || null
      }))
      
      setPropostas(propostasComClientes as Proposta[])
    } else {
      setPropostas([])
    }

    setLoading(false)
  }

  const getNomeCliente = (proposta: Proposta) => {
    return proposta.clientes?.fantasia || proposta.clientes?.nome_razao_social || "Cliente"
  }

  const propostasFiltradas = propostas.filter(p => {
    const nomeCliente = getNomeCliente(p)
    const matchBusca = !busca || 
      nomeCliente.toLowerCase().includes(busca.toLowerCase()) ||
      p.titulo?.toLowerCase().includes(busca.toLowerCase()) ||
      p.numero_proposta?.toString().includes(busca)
    
    const matchStatus = filtroStatus === "todas" || p.status === filtroStatus
    
    return matchBusca && matchStatus
  })

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "rascunho":
        return <Badge variant="outline" className="bg-gray-100 text-gray-700">Rascunho</Badge>
      case "enviada":
        return <Badge variant="outline" className="bg-blue-100 text-blue-700">Enviada</Badge>
      case "visualizada":
        return <Badge variant="outline" className="bg-yellow-100 text-yellow-700">Visualizada</Badge>
      case "assinada":
        return <Badge variant="outline" className="bg-green-100 text-green-700">Assinada</Badge>
      case "convertida":
        return <Badge variant="outline" className="bg-purple-100 text-purple-700">Convertida</Badge>
      case "expirada":
        return <Badge variant="outline" className="bg-red-100 text-red-700">Expirada</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const handleEnviarWhatsApp = async (proposta: Proposta) => {
    const baseUrl = window.location.origin
    const linkProposta = `${baseUrl}/proposta/${proposta.token_acesso}`
    const nomeCliente = getNomeCliente(proposta)
    
    const mensagem = `Ola ${nomeCliente}! 

Preparamos uma proposta especial para voce!

Acesse o link abaixo para visualizar os produtos, selecionar os que deseja e confirmar seu pedido:

${linkProposta}

Esta proposta foi preparada com carinho especialmente para voce. Qualquer duvida, estamos a disposicao!`

    // Abrir WhatsApp diretamente com a mensagem (um unico link)
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(mensagem)}`
    window.open(whatsappUrl, "_blank")

    // Atualizar status para enviada
    if (proposta.status === "rascunho") {
      const supabase = createClient()
      supabase
        .from("propostas_representante")
        .update({ 
          status: "enviada", 
          data_envio: new Date().toISOString() 
        })
        .eq("id", proposta.id)
        .then(() => {
          if (representante) {
            carregarPropostas(representante.id)
          }
        })
    }
  }

  const handleConverterPedido = async (proposta: Proposta) => {
    // Redirecionar para criar pedido com dados da proposta
    router.push(`/app-vendas/propostas/${proposta.id}/converter`)
  }

  if (!representante) {
    return null
  }

  return (
    <div className="h-dvh flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/app-vendas/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex-1">
              <h1 className="font-bold text-lg">Propostas</h1>
              <p className="text-xs text-muted-foreground">Gerencie suas propostas para clientes</p>
            </div>
            <Link href="/app-vendas/propostas/nova">
              <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600">
                <Plus className="h-4 w-4 mr-1" />
                Nova
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Busca e Filtros */}
      <div className="p-4 space-y-3 flex-shrink-0">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar por cliente ou numero..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="flex gap-2 overflow-x-auto pb-1">
          {["todas", "rascunho", "enviada", "assinada", "convertida"].map((status) => (
            <Button
              key={status}
              variant={filtroStatus === status ? "default" : "outline"}
              size="sm"
              onClick={() => setFiltroStatus(status)}
              className="flex-shrink-0"
            >
              {status === "todas" ? "Todas" : status.charAt(0).toUpperCase() + status.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {/* Lista de Propostas */}
      <main className="flex-1 overflow-y-auto px-4 pb-4">
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">
            Carregando propostas...
          </div>
        ) : propostasFiltradas.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground mb-4">
              {busca || filtroStatus !== "todas" 
                ? "Nenhuma proposta encontrada" 
                : "Voce ainda nao criou nenhuma proposta"}
            </p>
            <Link href="/app-vendas/propostas/nova">
              <Button className="bg-emerald-500 hover:bg-emerald-600">
                <Plus className="h-4 w-4 mr-2" />
                Criar Primeira Proposta
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {propostasFiltradas.map((proposta) => (
              <Card key={proposta.id} className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-sm text-muted-foreground">
                        #{proposta.numero_proposta}
                      </span>
                      {getStatusBadge(proposta.status)}
                    </div>
                    <p className="font-medium truncate">{getNomeCliente(proposta)}</p>
                    {proposta.titulo && (
                      <p className="text-sm text-muted-foreground truncate">{proposta.titulo}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">Total</p>
                    <p className="font-bold text-green-600">
                      R$ {proposta.valor_total?.toFixed(2).replace(".", ",")}
                    </p>
                    {proposta.valor_selecionado > 0 && proposta.valor_selecionado !== proposta.valor_total && (
                      <p className="text-xs text-blue-600">
                        Selecionado: R$ {proposta.valor_selecionado?.toFixed(2).replace(".", ",")}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                  <Clock className="h-3 w-3" />
                  <span>
                    {new Date(proposta.data_criacao).toLocaleDateString("pt-BR")}
                  </span>
                  {proposta.data_assinatura && (
                    <>
                      <span className="mx-1">•</span>
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      <span className="text-green-600">
                        Assinada em {new Date(proposta.data_assinatura).toLocaleDateString("pt-BR")}
                      </span>
                    </>
                  )}
                </div>

                {/* Acoes */}
                <div className="flex items-center gap-2">
                  <Link href={`/app-vendas/propostas/${proposta.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      <Eye className="h-4 w-4 mr-1" />
                      Ver
                    </Button>
                  </Link>
                  
                  {proposta.status !== "convertida" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEnviarWhatsApp(proposta)}
                      className="text-green-600 border-green-200 hover:bg-green-50"
                    >
                      <Share2 className="h-4 w-4 mr-1" />
                      WhatsApp
                    </Button>
                  )}

                  {proposta.status === "assinada" && (
                    <Button
                      size="sm"
                      onClick={() => handleConverterPedido(proposta)}
                      className="bg-blue-500 hover:bg-blue-600"
                    >
                      <Send className="h-4 w-4 mr-1" />
                      Enviar Pedido
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
