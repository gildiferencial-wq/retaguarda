"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import {
  ArrowLeft,
  Send,
  CheckCircle2,
  Package,
  User,
  AlertCircle,
  Loader2,
  FileText,
  AlertTriangle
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
  cliente_id: number
  representante_id: number
  empresa_id: string
  clientes: {
    id: number
    nome_razao_social: string
    fantasia?: string
    cpf_cnpj: string
  } | null
}

interface CondicaoFaturamento {
  id: number
  codigo: number
  descricao: string
  quantidade_parcelas: number
  intervalo_dias: number
  entrada: boolean
  percentual_entrada: number
  valor_minimo: number
  ativo: boolean
}

export default function ConverterPropostaPedidoPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const propostaId = params.id as string

  const [proposta, setProposta] = useState<Proposta | null>(null)
  const [itens, setItens] = useState<ItemProposta[]>([])
  const [loading, setLoading] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [observacoes, setObservacoes] = useState("")
  
  // Estados para condição de faturamento
  const [condicoesFaturamento, setCondicoesFaturamento] = useState<CondicaoFaturamento[]>([])
  const [condicaoSelecionada, setCondicaoSelecionada] = useState<number | null>(null)
  const [dialogCondicao, setDialogCondicao] = useState(false)
  const [mensagemRepresentante, setMensagemRepresentante] = useState("")
  const [prazoPersonalizado, setPrazoPersonalizado] = useState(false)
  const [prazoPersonalizadoDias, setPrazoPersonalizadoDias] = useState("")

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    carregarProposta()
    carregarCondicoesFaturamento()
  }, [propostaId, router])

  async function carregarCondicoesFaturamento() {
    const supabase = createClient()
    const { data } = await supabase
      .from("condicoes_faturamento")
      .select("id, codigo, descricao, quantidade_parcelas, intervalo_dias, entrada, percentual_entrada, valor_minimo, ativo")
      .eq("ativo", true)
      .order("codigo")
    
    if (data) {
      setCondicoesFaturamento(data)
    }
  }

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
        cliente_id,
        representante_id,
        empresa_id
      `)
      .eq("id", propostaId)
      .single()

    if (errProposta || !propostaData) {
      toast({ title: "Erro", description: "Proposta nao encontrada", variant: "destructive" })
      router.push("/app-vendas/propostas")
      return
    }

    if (propostaData.status !== "assinada") {
      toast({ title: "Erro", description: "Apenas propostas assinadas podem ser convertidas", variant: "destructive" })
      router.push("/app-vendas/propostas")
      return
    }

    // Carregar cliente separadamente
    let clienteData = null
    if (propostaData.cliente_id) {
      const { data: cliente } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, fantasia, cpf_cnpj")
        .eq("id", propostaData.cliente_id)
        .single()
      clienteData = cliente
    }

    setProposta({
      ...propostaData,
      clientes: clienteData
    } as Proposta)

    // Carregar itens selecionados da proposta
    const { data: itensData } = await supabase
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
      .eq("selecionado", true)
      .order("id")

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

  const totalPedido = itens.reduce((acc, item) => acc + item.valor_total, 0)

  // Verificar se prazo está fora do limite
  const verificarForaLimite = (condicaoId: number | null) => {
    // Prazo personalizado sempre vai para análise se > 0
    if (prazoPersonalizado && Number(prazoPersonalizadoDias) > 0) {
      return true
    }
    if (!condicaoId) return false
    const condicao = condicoesFaturamento.find(c => c.id === condicaoId)
    if (!condicao) return false
    const valorMinimo = condicao.valor_minimo || 0
    return valorMinimo > 0 && totalPedido < valorMinimo
  }

  // Abrir dialog de condição de faturamento
  const abrirDialogCondicao = () => {
    setDialogCondicao(true)
  }

  // Prosseguir após selecionar condição
  const prosseguirComCondicao = () => {
    if (!condicaoSelecionada && !prazoPersonalizado) {
      toast({ title: "Atenção", description: "Selecione uma condição de faturamento", variant: "destructive" })
      return
    }
    
    if (prazoPersonalizado && !prazoPersonalizadoDias) {
      toast({ title: "Atenção", description: "Informe o número de dias", variant: "destructive" })
      return
    }
    
    const foraLimite = verificarForaLimite(condicaoSelecionada)
    // Justificativa opcional agora, não obrigatória
    
    setDialogCondicao(false)
    handleEnviarPedido()
  }

  const handleEnviarPedido = async () => {
    if (!proposta || itens.length === 0 || (!condicaoSelecionada && !prazoPersonalizado)) return

    setEnviando(true)

    try {
      const supabase = createClient()
      
      // Verificar se prazo está fora do limite
      const foraLimite = verificarForaLimite(condicaoSelecionada)
      const condicao = condicoesFaturamento.find(c => c.id === condicaoSelecionada)
      
      // Determinar o prazo de pagamento
      const prazoPagamento = prazoPersonalizado ? Number(prazoPersonalizadoDias) : (condicao?.intervalo_dias || 0)

      // Criar pedido na tabela pedidos_representantes
      const { data: novoPedido, error: errPedido } = await supabase
        .from("pedidos_representantes")
        .insert({
          cliente_id: proposta.cliente_id,
          representante_id: proposta.representante_id,
          empresa_id: proposta.empresa_id,
          status: foraLimite ? "AGUARDANDO_CREDITO" : "AGUARDANDO",
          status_liberacao: "pendente",
          valor_total: totalPedido,
          valor_liquido: totalPedido,
          valor_desconto: 0,
          observacao: observacoes || `Pedido gerado a partir da Proposta #${proposta.numero_proposta}${prazoPersonalizado ? ` - Prazo personalizado: ${prazoPersonalizadoDias} dias` : ""}`,
          data_pedido: new Date().toISOString(),
          condicao_faturamento_id: prazoPersonalizado ? null : condicaoSelecionada,
          prazo_pagamento: prazoPagamento,
          prazo_fora_limite: foraLimite,
          mensagem_representante: mensagemRepresentante || null,
        })
        .select("id, codigo")
        .single()

      if (errPedido || !novoPedido) {
        console.log("[v0] Erro ao criar pedido:", errPedido)
        throw new Error(errPedido?.message || "Erro ao criar pedido")
      }

      // Inserir itens do pedido
      const itensPedido = itens.map(item => ({
        pedido_id: novoPedido.id,
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        desconto_percentual: 0,
        desconto_valor: 0,
        valor_total: item.valor_total
      }))

      const { error: errItens } = await supabase
        .from("pedidos_representantes_itens")
        .insert(itensPedido)

      if (errItens) {
        console.log("[v0] Erro ao inserir itens:", errItens)
        throw new Error(errItens.message)
      }

      // Atualizar status da proposta para convertida
      await supabase
        .from("propostas_representante")
        .update({ 
          status: "convertida",
          data_conversao: new Date().toISOString()
        })
        .eq("id", proposta.id)

      toast({ 
        title: "Sucesso!", 
        description: foraLimite 
          ? `Pedido ${novoPedido.codigo || novoPedido.id} enviado para análise de crédito!`
          : `Pedido ${novoPedido.codigo || novoPedido.id} criado com sucesso!` 
      })

      // Redirecionar para lista de propostas
      router.push("/app-vendas/propostas")

    } catch (error: any) {
      console.log("[v0] Erro ao enviar pedido:", error)
      toast({ 
        title: "Erro", 
        description: error.message || "Erro ao enviar pedido", 
        variant: "destructive" 
      })
    } finally {
      setEnviando(false)
    }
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

  return (
    <div className="h-dvh flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href={`/app-vendas/propostas/${propostaId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex-1">
              <h1 className="font-bold text-lg">Enviar Pedido</h1>
              <p className="text-xs text-muted-foreground">
                Proposta #{proposta.numero_proposta}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Conteudo */}
      <main className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Info do Cliente */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <User className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium">{getNomeCliente()}</p>
              <p className="text-xs text-muted-foreground">{proposta.clientes?.cpf_cnpj}</p>
            </div>
          </div>
        </Card>

        {/* Aviso */}
        <Card className="p-4 bg-blue-50 border-blue-200">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-blue-800">Confirmacao de Pedido</p>
              <p className="text-sm text-blue-600 mt-1">
                Ao enviar, sera gerado um pedido oficial com os itens selecionados pelo cliente.
                Este pedido sera enviado para processamento.
              </p>
            </div>
          </div>
        </Card>

        {/* Lista de Itens Selecionados */}
        <div>
          <h2 className="font-medium mb-3 flex items-center gap-2">
            <Package className="h-4 w-4" />
            Itens do Pedido ({itens.length})
          </h2>
          <div className="space-y-2">
            {itens.map((item) => (
              <Card key={item.id} className="p-3 border-green-200 bg-green-50">
                <div className="flex gap-3">
                  {item.produtos?.imagens?.[0] && (
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
                      <Image
                        src={item.produtos.imagens[0]}
                        alt={item.produtos.descricao}
                        width={48}
                        height={48}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-500 flex-shrink-0" />
                      <p className="font-medium text-sm truncate">{item.produtos?.descricao}</p>
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-muted-foreground">
                        {item.quantidade}x R$ {item.preco_unitario?.toFixed(2).replace(".", ",")}
                      </span>
                      <span className="font-medium text-sm text-green-600">
                        R$ {item.valor_total?.toFixed(2).replace(".", ",")}
                      </span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Observacoes */}
        <Card className="p-4">
          <Label className="text-sm font-medium mb-2 block">
            Observacoes do Pedido (opcional)
          </Label>
          <Textarea
            placeholder="Adicione observacoes para este pedido..."
            value={observacoes}
            onChange={(e) => setObservacoes(e.target.value)}
            rows={3}
          />
        </Card>

        {/* Total */}
        <Card className="p-4 bg-gradient-to-r from-green-500 to-emerald-500 text-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-white/80">Total do Pedido</p>
              <p className="text-2xl font-bold">
                R$ {totalPedido.toFixed(2).replace(".", ",")}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-white/80">{itens.length} itens</p>
            </div>
          </div>
        </Card>
      </main>

      {/* Footer com Botao Enviar */}
      <footer className="bg-white border-t p-4 flex-shrink-0">
        <Button
          onClick={abrirDialogCondicao}
          disabled={enviando || itens.length === 0}
          className="w-full bg-blue-500 hover:bg-blue-600 h-12 text-base"
        >
          {enviando ? (
            <>
              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
              Enviando Pedido...
            </>
          ) : (
            <>
              <Send className="h-5 w-5 mr-2" />
              Enviar Pedido
            </>
          )}
        </Button>
      </footer>

      {/* Dialog para Selecionar Condição de Faturamento */}
      <Dialog open={dialogCondicao} onOpenChange={setDialogCondicao}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              Condicao de Faturamento
            </DialogTitle>
            <p className="text-sm text-muted-foreground">Selecione a forma de pagamento para este pedido</p>
          </DialogHeader>
          
          <div className="space-y-2 max-h-[300px] overflow-auto">
            {condicoesFaturamento.map((condicao) => {
              const valorMinimo = condicao.valor_minimo || 0
              const foraLimite = valorMinimo > 0 && totalPedido < valorMinimo
              const selecionada = !prazoPersonalizado && condicaoSelecionada === condicao.id
              
              return (
                <div
                  key={condicao.id}
                  onClick={() => {
                    setCondicaoSelecionada(condicao.id)
                    setPrazoPersonalizado(false)
                  }}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    selecionada 
                      ? foraLimite 
                        ? "border-red-500 bg-red-50" 
                        : "border-blue-500 bg-blue-50"
                      : foraLimite
                        ? "border-red-200 bg-red-50/50 hover:border-red-300"
                        : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <p className={`font-semibold ${foraLimite ? "text-red-700" : ""}`}>
                        {condicao.descricao}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {condicao.quantidade_parcelas}x {condicao.entrada ? `com entrada de ${condicao.percentual_entrada}%` : "sem entrada"}
                        {condicao.intervalo_dias > 0 && ` - intervalo de ${condicao.intervalo_dias} dias`}
                      </p>
                    </div>
                    {foraLimite && (
                      <Badge variant="destructive" className="text-[10px]">
                        Min: R$ {valorMinimo.toFixed(2)}
                      </Badge>
                    )}
                  </div>
                  {foraLimite && selecionada && (
                    <p className="text-xs text-red-600 mt-2">
                      Sera analisado pelo setor de credito.
                    </p>
                  )}
                </div>
              )
            })}
            
            {/* Opção de Prazo Personalizado (X dias) */}
            <div
              onClick={() => {
                setPrazoPersonalizado(true)
                setCondicaoSelecionada(null)
              }}
              className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                prazoPersonalizado 
                  ? "border-blue-500 bg-blue-50" 
                  : "border-gray-200 hover:border-gray-300"
              }`}
            >
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-semibold">Prazo Personalizado</p>
                  <p className="text-xs text-muted-foreground">Informe o numero de dias</p>
                </div>
                <Badge variant="outline" className="text-xs">
                  Dias
                </Badge>
              </div>
              {prazoPersonalizado && (
                <div className="mt-3" onClick={(e) => e.stopPropagation()}>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Digite os dias (ex: 7, 15, 45)"
                    value={prazoPersonalizadoDias}
                    onChange={(e) => setPrazoPersonalizadoDias(e.target.value)}
                    className="h-10"
                  />
                  <p className="text-xs text-orange-600 mt-1">
                    Prazo personalizado sera analisado pelo credito
                  </p>
                </div>
              )}
            </div>
          </div>
          
          {/* Campo de mensagem quando prazo está fora do limite */}
          {(condicaoSelecionada && verificarForaLimite(condicaoSelecionada)) || (prazoPersonalizado && prazoPersonalizadoDias) ? (
            <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <Label className="text-xs font-semibold text-yellow-800">
                  Justificativa para o Setor de Credito (opcional)
                </Label>
              </div>
              <Textarea
                className="text-sm"
                placeholder="Informe o motivo para solicitar este prazo..."
                value={mensagemRepresentante}
                onChange={(e) => setMensagemRepresentante(e.target.value)}
                rows={2}
              />
              <p className="text-xs text-yellow-700 mt-1">
                Este pedido sera enviado para analise do setor de credito.
              </p>
            </div>
          ) : null}

          <DialogFooter className="gap-2 mt-4">
            <Button variant="outline" onClick={() => setDialogCondicao(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={prosseguirComCondicao}
              disabled={(!condicaoSelecionada && !prazoPersonalizado) || (prazoPersonalizado && !prazoPersonalizadoDias) || enviando}
              className={verificarForaLimite(condicaoSelecionada) || (prazoPersonalizado && prazoPersonalizadoDias) ? "bg-orange-600 hover:bg-orange-700" : ""}
            >
              {enviando ? "Enviando..." : (verificarForaLimite(condicaoSelecionada) || (prazoPersonalizado && prazoPersonalizadoDias) ? "Enviar p/ Analise" : "Confirmar e Enviar")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
