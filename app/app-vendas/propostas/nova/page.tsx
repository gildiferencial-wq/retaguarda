"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import {
  ArrowLeft,
  Search,
  Users,
  Package,
  Plus,
  Minus,
  Trash2,
  Send,
  Save,
  Share2,
  CheckCircle2,
  X
} from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"

interface Cliente {
  id: number
  nome_razao_social: string
  fantasia?: string
  telefone: string
  email: string
  endereco?: string
  bairro?: string
  cidade?: string
}

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  unidade: string
  imagem_url: string | null
}

interface ItemProposta {
  produto_id: string
  produto: Produto
  quantidade: number
  preco_unitario: number
  preco_total: number
}

interface Representante {
  id: number
  nome: string
  empresa_id: string
}

export default function NovaPropostaPage() {
  const [representante, setRepresentante] = useState<Representante | null>(null)
  const [etapa, setEtapa] = useState<"cliente" | "produtos" | "finalizar">("cliente")
  
  // Cliente
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null)
  const [buscaCliente, setBuscaCliente] = useState("")
  
  // Produtos
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [buscaProduto, setBuscaProduto] = useState("")
  const [itens, setItens] = useState<ItemProposta[]>([])
  
  // Proposta
  const [titulo, setTitulo] = useState("")
  const [mensagemPersonalizada, setMensagemPersonalizada] = useState("")
  const [validadeDias, setValidadeDias] = useState(7)
  
  const [loading, setLoading] = useState(false)
  const [salvando, setSalvando] = useState(false)
  
  // Estado para teclado numerico de quantidade
  const [dialogQuantidade, setDialogQuantidade] = useState(false)
  const [produtoParaQuantidade, setProdutoParaQuantidade] = useState<Produto | null>(null)
  const [quantidadeDigitada, setQuantidadeDigitada] = useState("")
  
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      router.push("/app-vendas/login")
      return
    }

    const rep = JSON.parse(repData)
    setRepresentante(rep)
    carregarClientes(rep)
    carregarProdutos(rep.empresa_id)
    
    // Se veio com cliente pre-selecionado
    const clienteId = searchParams.get("cliente_id")
    if (clienteId) {
      buscarClientePorId(clienteId)
    }
  }, [router, searchParams])

  async function carregarClientes(rep: Representante) {
    const supabase = createClient()
    
    // Usar a mesma logica do novo pedido:
    // 1. Buscar clientes da tabela clientes_representantes (vinculos)
    const { data: clientesRep } = await supabase
      .from("clientes_representantes")
      .select("cliente_id")
      .eq("representante_id", rep.id)
      .eq("ativo", true)

    const clienteIdsVinculados = clientesRep?.map((c: any) => c.cliente_id) || []

    // 2. Buscar clientes onde vendedor_id = rep.id
    const { data: clientesDireto } = await supabase
      .from("clientes")
      .select("id, nome_razao_social, fantasia, telefone, email, endereco, bairro, cidade")
      .eq("vendedor_id", rep.id)
      .eq("ativo", true)

    const idsClientesDireto = clientesDireto?.map((c: any) => c.id) || []
    const todosClienteIds = [...new Set([...clienteIdsVinculados, ...idsClientesDireto])]

    if (todosClienteIds.length > 0) {
      const { data: clientesData } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, fantasia, telefone, email, endereco, bairro, cidade")
        .in("id", todosClienteIds)
        .eq("ativo", true)
        .order("nome_razao_social")

      if (clientesData) {
        setClientes(clientesData)
      }
    } else {
      // Se nao tem clientes vinculados, buscar todos da empresa (fallback)
      const { data: clientesEmpresa } = await supabase
        .from("clientes")
        .select("id, nome_razao_social, fantasia, telefone, email, endereco, bairro, cidade")
        .eq("empresa_id", rep.empresa_id)
        .eq("ativo", true)
        .order("nome_razao_social")
        .limit(500)

      if (clientesEmpresa) {
        setClientes(clientesEmpresa)
      }
    }
  }

  async function buscarClientePorId(clienteId: string) {
    const supabase = createClient()
    const { data } = await supabase
      .from("clientes")
      .select("id, nome_razao_social, fantasia, telefone, email, endereco, bairro, cidade")
      .eq("id", clienteId)
      .single()
    
    if (data) {
      setClienteSelecionado(data)
      setEtapa("produtos")
    }
  }

  async function carregarProdutos(empresaId: string) {
    const supabase = createClient()
    
    // Carregar todos os produtos com paginacao de 100 em 100
    let todosProdutos: Produto[] = []
    let offset = 0
    const limite = 100
    let continuar = true

    while (continuar) {
      const { data, error } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda, unidade, imagem_url")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("descricao")
        .range(offset, offset + limite - 1)
      
      if (error || !data || data.length === 0) {
        continuar = false
      } else {
        todosProdutos = [...todosProdutos, ...data]
        offset += limite
        // Se retornou menos que o limite, chegou no fim
        if (data.length < limite) {
          continuar = false
        }
      }
    }
    
    setProdutos(todosProdutos)
  }

  const clientesFiltrados = clientes.filter(c =>
    !buscaCliente ||
    c.nome_razao_social?.toLowerCase().includes(buscaCliente.toLowerCase()) ||
    c.fantasia?.toLowerCase().includes(buscaCliente.toLowerCase()) ||
    c.telefone?.includes(buscaCliente)
  )

  const produtosFiltrados = produtos.filter(p =>
    !buscaProduto ||
    p.descricao?.toLowerCase().includes(buscaProduto.toLowerCase()) ||
    p.codigo?.toLowerCase().includes(buscaProduto.toLowerCase())
  )

  const adicionarItem = (produto: Produto) => {
    const itemExistente = itens.find(i => i.produto_id === produto.id)
    
    if (itemExistente) {
      setItens(prev => prev.map(i => 
        i.produto_id === produto.id
          ? { ...i, quantidade: i.quantidade + 1, preco_total: (i.quantidade + 1) * i.preco_unitario }
          : i
      ))
    } else {
      setItens(prev => [...prev, {
        produto_id: produto.id,
        produto,
        quantidade: 1,
        preco_unitario: produto.preco_venda,
        preco_total: produto.preco_venda
      }])
    }
  }

  const alterarQuantidade = (produtoId: string, delta: number) => {
    setItens(prev => prev.map(i => {
      if (i.produto_id === produtoId) {
        const novaQtd = Math.max(0, i.quantidade + delta)
        if (novaQtd === 0) return null as any
        return { ...i, quantidade: novaQtd, preco_total: novaQtd * i.preco_unitario }
      }
      return i
    }).filter(Boolean))
  }

  const removerItem = (produtoId: string) => {
    setItens(prev => prev.filter(i => i.produto_id !== produtoId))
  }

  // Funcoes do teclado numerico
  const abrirTecladoQuantidade = (produto: Produto) => {
    setProdutoParaQuantidade(produto)
    const itemExistente = itens.find(i => i.produto_id === produto.id)
    setQuantidadeDigitada(itemExistente ? String(itemExistente.quantidade) : "")
    setDialogQuantidade(true)
  }

  const digitarNumero = (num: string) => {
    if (quantidadeDigitada.length < 4) {
      setQuantidadeDigitada(prev => prev + num)
    }
  }

  const apagarNumero = () => {
    setQuantidadeDigitada(prev => prev.slice(0, -1))
  }

  const limparQuantidade = () => {
    setQuantidadeDigitada("")
  }

  const confirmarQuantidade = () => {
    if (!produtoParaQuantidade) return
    
    const quantidade = parseInt(quantidadeDigitada) || 0
    
    if (quantidade === 0) {
      // Remover o item se quantidade for 0
      removerItem(produtoParaQuantidade.id)
    } else {
      // Verificar se o produto ja existe
      const itemExistente = itens.find(i => i.produto_id === produtoParaQuantidade.id)
      
      if (itemExistente) {
        // Atualizar quantidade
        setItens(prev => prev.map(i => 
          i.produto_id === produtoParaQuantidade.id
            ? { ...i, quantidade, preco_total: quantidade * i.preco_unitario }
            : i
        ))
      } else {
        // Adicionar novo item
        setItens(prev => [...prev, {
          produto_id: produtoParaQuantidade.id,
          produto: produtoParaQuantidade,
          quantidade,
          preco_unitario: produtoParaQuantidade.preco_venda,
          preco_total: produtoParaQuantidade.preco_venda * quantidade
        }])
      }
    }
    
    setDialogQuantidade(false)
    setProdutoParaQuantidade(null)
    setQuantidadeDigitada("")
  }

  const totalProposta = itens.reduce((sum, i) => sum + i.preco_total, 0)

  const handleSalvar = async (enviarWhatsApp: boolean = false) => {
    if (!representante || !clienteSelecionado || itens.length === 0) {
      alert("Selecione um cliente e adicione pelo menos um produto")
      return
    }

    setSalvando(true)
    const supabase = createClient()

    try {
      // Criar proposta
      const dataValidade = new Date()
      dataValidade.setDate(dataValidade.getDate() + validadeDias)

      const { data: proposta, error: erroProposta } = await supabase
        .from("propostas_representante")
        .insert({
          empresa_id: representante.empresa_id,
          representante_id: representante.id,
          cliente_id: clienteSelecionado.id,
          titulo: titulo || `Proposta para ${clienteSelecionado.fantasia || clienteSelecionado.nome_razao_social}`,
          mensagem_personalizada: mensagemPersonalizada,
          status: enviarWhatsApp ? "enviada" : "rascunho",
          valor_total: totalProposta,
          validade_dias: validadeDias,
          data_validade: dataValidade.toISOString(),
          data_envio: enviarWhatsApp ? new Date().toISOString() : null
        })
        .select()
        .single()

      if (erroProposta) throw erroProposta

      // Inserir itens
      const itensParaInserir = itens.map((item, index) => ({
        proposta_id: proposta.id,
        produto_id: item.produto_id,
        descricao: item.produto.descricao,
        codigo: item.produto.codigo,
        unidade: item.produto.unidade,
        quantidade: item.quantidade,
        preco_unitario: item.preco_unitario,
        preco_total: item.preco_total,
        ordem: index
      }))

      const { error: erroItens } = await supabase
        .from("propostas_representante_itens")
        .insert(itensParaInserir)

      if (erroItens) throw erroItens

      if (enviarWhatsApp) {
        const baseUrl = window.location.origin
        const linkProposta = `${baseUrl}/proposta/${proposta.token_acesso}`
        const nomeCliente = clienteSelecionado.fantasia || clienteSelecionado.nome_razao_social
        
        const mensagem = `Ola ${nomeCliente}! 

${mensagemPersonalizada || "Preparamos uma proposta especial para voce!"}

Acesse o link abaixo para visualizar os produtos, selecionar os que deseja e confirmar seu pedido:

${linkProposta}

Esta proposta foi preparada com carinho especialmente para voce! 
Valida por ${validadeDias} dias.

Qualquer duvida, estamos a disposicao!`

        // Abrir WhatsApp diretamente com a mensagem (um unico link)
        const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(mensagem)}`
        window.open(whatsappUrl, "_blank")
      }

      router.push("/app-vendas/propostas")
    } catch (error) {
      console.error("Erro ao salvar proposta:", error)
      alert("Erro ao salvar proposta")
    } finally {
      setSalvando(false)
    }
  }

  if (!representante) return null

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
              <h1 className="font-bold text-lg">Nova Proposta</h1>
              <p className="text-xs text-muted-foreground">
                {etapa === "cliente" && "Selecione o cliente"}
                {etapa === "produtos" && `Cliente: ${clienteSelecionado?.fantasia || clienteSelecionado?.nome_razao_social}`}
                {etapa === "finalizar" && "Revise e envie"}
              </p>
            </div>
          </div>
        </div>

        {/* Indicador de Etapas */}
        <div className="px-4 pb-3 flex items-center gap-2">
          <div className={`flex items-center gap-1 ${etapa === "cliente" ? "text-primary" : "text-muted-foreground"}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${etapa === "cliente" ? "bg-primary text-white" : "bg-green-500 text-white"}`}>
              {etapa !== "cliente" ? <CheckCircle2 className="h-4 w-4" /> : "1"}
            </div>
            <span className="text-xs">Cliente</span>
          </div>
          <div className="flex-1 h-0.5 bg-gray-200" />
          <div className={`flex items-center gap-1 ${etapa === "produtos" ? "text-primary" : "text-muted-foreground"}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${etapa === "produtos" ? "bg-primary text-white" : etapa === "finalizar" ? "bg-green-500 text-white" : "bg-gray-200"}`}>
              {etapa === "finalizar" ? <CheckCircle2 className="h-4 w-4" /> : "2"}
            </div>
            <span className="text-xs">Produtos</span>
          </div>
          <div className="flex-1 h-0.5 bg-gray-200" />
          <div className={`flex items-center gap-1 ${etapa === "finalizar" ? "text-primary" : "text-muted-foreground"}`}>
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${etapa === "finalizar" ? "bg-primary text-white" : "bg-gray-200"}`}>
              3
            </div>
            <span className="text-xs">Enviar</span>
          </div>
        </div>
      </header>

      {/* Conteudo */}
      <main className="flex-1 overflow-y-auto p-4">
        {/* Etapa 1: Selecionar Cliente */}
        {etapa === "cliente" && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar cliente..."
                value={buscaCliente}
                onChange={(e) => setBuscaCliente(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="space-y-2">
              {clientesFiltrados.map((cliente) => (
                <Card
                  key={cliente.id}
                  className={`p-3 cursor-pointer transition-colors ${
                    clienteSelecionado?.id === cliente.id
                      ? "border-primary bg-primary/5"
                      : "hover:bg-gray-50"
                  }`}
                  onClick={() => setClienteSelecionado(cliente)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <Users className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{cliente.fantasia || cliente.nome_razao_social}</p>
                      <p className="text-sm text-muted-foreground">{cliente.telefone}</p>
                    </div>
                    {clienteSelecionado?.id === cliente.id && (
                      <CheckCircle2 className="h-5 w-5 text-primary" />
                    )}
                  </div>
                </Card>
              ))}
            </div>

            {clienteSelecionado && (
              <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t">
                <Button
                  className="w-full"
                  onClick={() => setEtapa("produtos")}
                >
                  Continuar com {clienteSelecionado.fantasia || clienteSelecionado.nome_razao_social}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Etapa 2: Adicionar Produtos */}
        {etapa === "produtos" && (
          <div className="space-y-4 pb-32">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar produto..."
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Itens Adicionados */}
            {itens.length > 0 && (
              <Card className="p-3 bg-green-50 border-green-200">
                <p className="font-medium text-green-800 mb-2">
                  Itens na Proposta ({itens.length})
                </p>
                <div className="space-y-2">
                  {itens.map((item) => (
                    <div key={item.produto_id} className="flex items-center gap-2 bg-white p-2 rounded">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.produto.descricao}</p>
                        <p className="text-xs text-muted-foreground">
                          R$ {item.preco_unitario.toFixed(2)} x {item.quantidade} = R$ {item.preco_total.toFixed(2)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => alterarQuantidade(item.produto_id, -1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <button 
                          className="w-8 text-center text-sm font-medium bg-gray-100 rounded py-1"
                          onClick={() => abrirTecladoQuantidade(item.produto)}
                        >
                          {item.quantidade}
                        </button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => alterarQuantidade(item.produto_id, 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-500"
                          onClick={() => removerItem(item.produto_id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Lista de Produtos */}
            <div className="space-y-2">
              {produtosFiltrados.slice(0, 20).map((produto) => {
                const itemAdicionado = itens.find(i => i.produto_id === produto.id)
                return (
                  <Card
                    key={produto.id}
                    className={`p-3 ${itemAdicionado ? "border-green-300 bg-green-50/50" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      {produto.imagem_url ? (
                        <div className="w-12 h-12 relative rounded overflow-hidden flex-shrink-0">
                          <Image
                            src={produto.imagem_url}
                            alt={produto.descricao}
                            fill
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="w-12 h-12 bg-gray-100 rounded flex items-center justify-center flex-shrink-0">
                          <Package className="h-5 w-5 text-gray-400" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{produto.descricao}</p>
                        <p className="text-xs text-muted-foreground">{produto.codigo}</p>
                        <p className="text-sm font-bold text-green-600">
                          R$ {produto.preco_venda?.toFixed(2).replace(".", ",")}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={itemAdicionado ? "outline" : "default"}
                        onClick={() => abrirTecladoQuantidade(produto)}
                      >
                        {itemAdicionado ? (
                          <span className="text-xs">{itemAdicionado.quantidade}</span>
                        ) : (
                          <Plus className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </Card>
                )
              })}
            </div>

            {/* Rodape Fixo */}
            {itens.length > 0 && (
              <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-medium">Total da Proposta</span>
                  <span className="text-xl font-bold text-green-600">
                    R$ {totalProposta.toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <Button
                  className="w-full"
                  onClick={() => setEtapa("finalizar")}
                >
                  Continuar ({itens.length} itens)
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Etapa 3: Finalizar */}
        {etapa === "finalizar" && (
          <div className="space-y-4 pb-32">
            <Card className="p-4">
              <h3 className="font-medium mb-3">Dados da Proposta</h3>
              
              <div className="space-y-3">
                <div>
                  <Label>Titulo (opcional)</Label>
                  <Input
                    placeholder="Ex: Proposta Especial de Verao"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                  />
                </div>

                <div>
                  <Label>Mensagem Personalizada</Label>
                  <Textarea
                    placeholder="Escreva uma mensagem especial para seu cliente..."
                    value={mensagemPersonalizada}
                    onChange={(e) => setMensagemPersonalizada(e.target.value)}
                    rows={3}
                  />
                </div>

                <div>
                  <Label>Validade (dias)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={validadeDias}
                    onChange={(e) => setValidadeDias(Number(e.target.value))}
                  />
                </div>
              </div>
            </Card>

            <Card className="p-4">
              <h3 className="font-medium mb-3">Resumo</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cliente</span>
                  <span className="font-medium">{clienteSelecionado?.fantasia || clienteSelecionado?.nome_razao_social}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Itens</span>
                  <span className="font-medium">{itens.length} produtos</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-bold text-green-600 text-lg">
                    R$ {totalProposta.toFixed(2).replace(".", ",")}
                  </span>
                </div>
              </div>
            </Card>

            {/* Lista de Itens */}
            <Card className="p-4">
              <h3 className="font-medium mb-3">Itens da Proposta</h3>
              <div className="space-y-2">
                {itens.map((item) => (
                  <div key={item.produto_id} className="flex justify-between text-sm py-1 border-b last:border-0">
                    <div className="flex-1">
                      <p className="font-medium">{item.produto.descricao}</p>
                      <p className="text-muted-foreground text-xs">
                        {item.quantidade} x R$ {item.preco_unitario.toFixed(2)}
                      </p>
                    </div>
                    <span className="font-medium">
                      R$ {item.preco_total.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Botoes */}
            <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t space-y-2">
              <Button
                className="w-full bg-green-500 hover:bg-green-600"
                onClick={() => handleSalvar(true)}
                disabled={salvando}
              >
                <Share2 className="h-4 w-4 mr-2" />
                {salvando ? "Enviando..." : "Enviar por WhatsApp"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => handleSalvar(false)}
                disabled={salvando}
              >
                <Save className="h-4 w-4 mr-2" />
                Salvar como Rascunho
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* Dialog Teclado Numerico para Quantidade */}
      <Dialog open={dialogQuantidade} onOpenChange={setDialogQuantidade}>
        <DialogContent className="w-[280px] max-w-[90vw] p-4 mx-auto rounded-xl [&>button]:hidden">
          <DialogHeader className="pb-2">
            <DialogTitle className="text-center text-sm font-medium">
              Quantidade
            </DialogTitle>
          </DialogHeader>
          
          {produtoParaQuantidade && (
            <div className="space-y-3">
              {/* Info do Produto */}
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2 text-center">
                <p className="font-medium text-xs line-clamp-2">{produtoParaQuantidade.descricao}</p>
                <p className="text-xs text-muted-foreground">
                  R$ {produtoParaQuantidade.preco_venda?.toFixed(2)} un.
                </p>
              </div>

              {/* Display da Quantidade */}
              <div className="bg-gray-100 dark:bg-gray-800 rounded-lg py-3 px-4 text-center">
                <span className={`text-3xl font-bold ${quantidadeDigitada ? "text-blue-600" : "text-gray-400"}`}>
                  {quantidadeDigitada || "Digite a qtd"}
                </span>
                <p className="text-xs text-muted-foreground mt-1">
                  Total: R$ {((parseInt(quantidadeDigitada) || 0) * (produtoParaQuantidade.preco_venda || 0)).toFixed(2)}
                </p>
              </div>

              {/* Teclado Numerico */}
              <div className="grid grid-cols-3 gap-1.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                  <Button
                    key={num}
                    variant="outline"
                    className="h-11 text-lg font-semibold"
                    onClick={() => digitarNumero(num)}
                  >
                    {num}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  className="h-11 text-sm font-medium text-red-500"
                  onClick={limparQuantidade}
                >
                  C
                </Button>
                <Button
                  variant="outline"
                  className="h-11 text-lg font-semibold"
                  onClick={() => digitarNumero("0")}
                >
                  0
                </Button>
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={apagarNumero}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Botao Confirmar */}
              <Button 
                className="w-full h-11 text-base bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                onClick={confirmarQuantidade}
                disabled={!quantidadeDigitada || parseInt(quantidadeDigitada) === 0}
              >
                Confirmar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
