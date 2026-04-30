"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  ArrowLeft,
  Send,
  Clock,
  CheckCircle2,
  Share2,
  Package,
  User,
  Calendar,
  FileText
} from "lucide-react"
import { useRouter, useParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"

interface ItemProposta {
  id: string
  produto_id: number
  quantidade: number
  preco_unitario: number
  valor_total: number
  selecionado: boolean
  produtos: {
    id: number
    codigo: string
    descricao: string
    imagens: string[] | null
  }
}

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
  observacoes: string | null
  token_acesso: string
  cliente_id: number
  clientes: {
    id: number
    nome_razao_social: string
    fantasia?: string
    telefone: string
    cpf_cnpj: string
  } | null
}

export default function VerPropostaPage() {
  const params = useParams()
  const router = useRouter()
  const propostaId = params.id as string

  const [proposta, setProposta] = useState<Proposta | null>(null)
  const [itens, setItens] = useState<ItemProposta[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    carregarProposta()
  }, [propostaId, router])

  async function carregarProposta() {
    setLoading(true)
    const supabase = createClient()

    // Carregar proposta
    const { data: propostaData, error: errProposta } = await supabase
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
        observacoes,
        token_acesso,
        cliente_id
      `)
      .eq("id", propostaId)
      .single()

    if (errProposta || !propostaData) {
      console.log("[v0] Erro ao carregar proposta:", errProposta)
      router.push("/app-vendas/propostas")
      return
    }

    // Carregar cliente separadamente
    let clienteData = null
    if (propostaData.cliente_id) {
      const { data: cliente } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, fantasia, telefone, cpf_cnpj")
        .eq("id", propostaData.cliente_id)
        .single()
      clienteData = cliente
    }

    setProposta({
      ...propostaData,
      clientes: clienteData
    } as Proposta)

    // Carregar itens da proposta
    const { data: itensData, error: errItens } = await supabase
      .from("propostas_representante_itens")
      .select(`
        id,
        produto_id,
        quantidade,
        preco_unitario,
        preco_total,
        selecionado
      `)
      .eq("proposta_id", propostaId)
      .order("id")

    if (errItens) {
      console.log("[v0] Erro ao carregar itens:", errItens)
    }

    // Carregar dados dos produtos separadamente
    if (itensData && itensData.length > 0) {
      const produtoIds = itensData.map(i => i.produto_id).filter(Boolean)
      
      const { data: produtosData } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, imagens")
        .in("id", produtoIds)
      
      const produtosMap = new Map(produtosData?.map(p => [p.id, p]) || [])
      
      const itensComProdutos = itensData.map(item => ({
        ...item,
        valor_total: item.preco_total,
        produtos: produtosMap.get(item.produto_id) || null
      }))
      
      setItens(itensComProdutos as ItemProposta[])
    }

    setLoading(false)
  }

  const getNomeCliente = () => {
    return proposta?.clientes?.fantasia || proposta?.clientes?.nome_razao_social || "Cliente"
  }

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

  const handleEnviarWhatsApp = async () => {
    if (!proposta) return

    const baseUrl = window.location.origin
    const linkProposta = `${baseUrl}/proposta/${proposta.token_acesso}`
    const nomeCliente = getNomeCliente()
    
    const mensagem = `Ola ${nomeCliente}! 

Preparamos uma proposta especial para voce!

Acesse o link abaixo para visualizar os produtos, selecionar os que deseja e confirmar seu pedido:

${linkProposta}

Esta proposta foi preparada com carinho especialmente para voce. Qualquer duvida, estamos a disposicao!`

    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(mensagem)}`
    window.open(whatsappUrl, "_blank")

    // Atualizar status para enviada se estava em rascunho
    if (proposta.status === "rascunho") {
      const supabase = createClient()
      await supabase
        .from("propostas_representante")
        .update({ 
          status: "enviada", 
          data_envio: new Date().toISOString() 
        })
        .eq("id", proposta.id)
      
      carregarProposta()
    }
  }

  const handleConverterPedido = () => {
    router.push(`/app-vendas/propostas/${propostaId}/converter`)
  }

  if (loading) {
    return (
      <div className="h-dvh flex items-center justify-center bg-gray-50">
        <p className="text-muted-foreground">Carregando proposta...</p>
      </div>
    )
  }

  if (!proposta) {
    return null
  }

  const itensSelecionados = itens.filter(i => i.selecionado)
  const totalSelecionado = itensSelecionados.reduce((acc, item) => acc + item.valor_total, 0)

  return (
    <div className="h-dvh flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/app-vendas/propostas">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-lg">Proposta #{proposta.numero_proposta}</h1>
                {getStatusBadge(proposta.status)}
              </div>
              <p className="text-xs text-muted-foreground">{getNomeCliente()}</p>
            </div>
          </div>
        </div>
      </header>

      {/* Conteudo */}
      <main className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Info do Cliente */}
        <Card className="p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <User className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium">{getNomeCliente()}</p>
              <p className="text-xs text-muted-foreground">{proposta.clientes?.cpf_cnpj}</p>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span>Criada: {new Date(proposta.data_criacao).toLocaleDateString("pt-BR")}</span>
            </div>
            {proposta.data_envio && (
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-blue-500" />
                <span>Enviada: {new Date(proposta.data_envio).toLocaleDateString("pt-BR")}</span>
              </div>
            )}
            {proposta.data_assinatura && (
              <div className="flex items-center gap-2 col-span-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span className="text-green-600">
                  Assinada em {new Date(proposta.data_assinatura).toLocaleDateString("pt-BR")}
                </span>
              </div>
            )}
          </div>
        </Card>

        {/* Resumo de Valores */}
        <Card className="p-4 bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Valor Total</p>
              <p className="text-xl font-bold text-green-600">
                R$ {proposta.valor_total?.toFixed(2).replace(".", ",")}
              </p>
            </div>
            {proposta.valor_selecionado > 0 && proposta.valor_selecionado !== proposta.valor_total && (
              <div>
                <p className="text-sm text-muted-foreground">Selecionado</p>
                <p className="text-xl font-bold text-blue-600">
                  R$ {proposta.valor_selecionado?.toFixed(2).replace(".", ",")}
                </p>
              </div>
            )}
          </div>
        </Card>

        {/* Observacoes */}
        {proposta.observacoes && (
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium text-sm">Observacoes</span>
            </div>
            <p className="text-sm text-muted-foreground">{proposta.observacoes}</p>
          </Card>
        )}

        {/* Lista de Itens */}
        <div>
          <h2 className="font-medium mb-3 flex items-center gap-2">
            <Package className="h-4 w-4" />
            Itens da Proposta ({itens.length})
          </h2>
          <div className="space-y-2">
            {itens.map((item) => (
              <Card 
                key={item.id} 
                className={`p-3 ${item.selecionado ? 'border-green-300 bg-green-50' : ''}`}
              >
                <div className="flex gap-3">
                  {item.produtos?.imagens?.[0] && (
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                      <Image
                        src={item.produtos.imagens[0]}
                        alt={item.produtos.descricao}
                        width={56}
                        height={56}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-sm truncate">{item.produtos?.descricao}</p>
                        <p className="text-xs text-muted-foreground">Cod: {item.produtos?.codigo}</p>
                      </div>
                      {item.selecionado && (
                        <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-muted-foreground">
                        {item.quantidade}x R$ {item.preco_unitario?.toFixed(2).replace(".", ",")}
                      </span>
                      <span className="font-medium text-sm">
                        R$ {item.valor_total?.toFixed(2).replace(".", ",")}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </main>

      {/* Footer com Acoes */}
      <footer className="bg-white border-t p-4 flex-shrink-0">
        <div className="flex gap-3">
          {proposta.status !== "convertida" && (
            <Button
              variant="outline"
              onClick={handleEnviarWhatsApp}
              className="flex-1 text-green-600 border-green-200 hover:bg-green-50"
            >
              <Share2 className="h-4 w-4 mr-2" />
              WhatsApp
            </Button>
          )}

          {proposta.status === "assinada" && (
            <Button
              onClick={handleConverterPedido}
              className="flex-1 bg-blue-500 hover:bg-blue-600"
            >
              <Send className="h-4 w-4 mr-2" />
              Enviar Pedido
            </Button>
          )}
        </div>
      </footer>
    </div>
  )
}
