"use client"

import { useState } from "react"
import { ShoppingCart, Plus, Minus, Trash2, MapPin, Phone, User, Send, Package, Store, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

interface Filial {
  id: string
  codigo: string
  nome: string
  endereco?: string
  telefone?: string
}

interface Produto {
  id: string
  codigo: string
  descricao: string
  preco_venda: number
  imagem_url?: string
  unidade?: string
}

interface ItemCarrinho {
  produto: Produto
  quantidade: number
}

interface StoreContentProps {
  empresaId: string
  empresaNome: string
  filiais: Filial[]
  produtos: Produto[]
  slug: string
}

export function StoreContent({ empresaId, empresaNome, filiais, produtos, slug }: StoreContentProps) {
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([])
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [etapa, setEtapa] = useState<"catalogo" | "checkout" | "confirmacao">("catalogo")
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [clienteNome, setClienteNome] = useState("")
  const [clienteTelefone, setClienteTelefone] = useState("")
  const [observacoes, setObservacoes] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [pedidoEnviado, setPedidoEnviado] = useState<{ numero: number } | null>(null)
  const [busca, setBusca] = useState("")

  const produtosFiltrados = produtos.filter(p => 
    p.descricao.toLowerCase().includes(busca.toLowerCase()) ||
    p.codigo.toLowerCase().includes(busca.toLowerCase())
  )

  const adicionarAoCarrinho = (produto: Produto) => {
    setCarrinho(prev => {
      const existente = prev.find(item => item.produto.id === produto.id)
      if (existente) {
        return prev.map(item =>
          item.produto.id === produto.id
            ? { ...item, quantidade: item.quantidade + 1 }
            : item
        )
      }
      return [...prev, { produto, quantidade: 1 }]
    })
  }

  const removerDoCarrinho = (produtoId: string) => {
    setCarrinho(prev => prev.filter(item => item.produto.id !== produtoId))
  }

  const alterarQuantidade = (produtoId: string, delta: number) => {
    setCarrinho(prev =>
      prev
        .map(item =>
          item.produto.id === produtoId
            ? { ...item, quantidade: Math.max(0, item.quantidade + delta) }
            : item
        )
        .filter(item => item.quantidade > 0)
    )
  }

  const totalCarrinho = carrinho.reduce(
    (acc, item) => acc + item.produto.preco_venda * item.quantidade,
    0
  )

  const totalItens = carrinho.reduce((acc, item) => acc + item.quantidade, 0)

  const enviarPedido = async () => {
    if (!filialSelecionada || !clienteNome || !clienteTelefone) {
      alert("Por favor, preencha todos os campos obrigatórios")
      return
    }

    setEnviando(true)
    try {
      const response = await fetch("/api/store/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaId,
          filial_id: filialSelecionada,
          cliente_nome: clienteNome,
          cliente_telefone: clienteTelefone,
          observacoes,
          itens: carrinho.map(item => ({
            produto_id: item.produto.id,
            quantidade: item.quantidade,
            preco_unitario: item.produto.preco_venda,
          })),
        }),
      })

      const data = await response.json()

      if (data.success) {
        setPedidoEnviado({ numero: data.numero_pedido })
        setEtapa("confirmacao")
        setCarrinho([])
      } else {
        alert("Erro ao enviar pedido: " + (data.error || "Tente novamente"))
      }
    } catch (error) {
      alert("Erro ao enviar pedido. Tente novamente.")
    } finally {
      setEnviando(false)
    }
  }

  const formatarMoeda = (valor: number) => {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  // Tela de confirmação
  if (etapa === "confirmacao" && pedidoEnviado) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center">
        <div className="bg-green-100 rounded-full w-20 h-20 mx-auto flex items-center justify-center mb-6">
          <Package className="h-10 w-10 text-green-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Pedido Enviado!</h2>
        <p className="text-gray-600 mb-4">
          Seu pedido #{pedidoEnviado.numero} foi recebido com sucesso.
        </p>
        <div className="bg-gray-100 rounded-lg p-4 mb-6">
          <p className="text-sm text-gray-600">
            Aguarde a confirmação da loja. Você será notificado quando seu pedido estiver pronto para retirada.
          </p>
        </div>
        <Button
          onClick={() => {
            setEtapa("catalogo")
            setPedidoEnviado(null)
            setClienteNome("")
            setClienteTelefone("")
            setObservacoes("")
            setFilialSelecionada("")
          }}
          className="w-full"
        >
          Fazer Novo Pedido
        </Button>
      </div>
    )
  }

  // Tela de checkout
  if (etapa === "checkout") {
    return (
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center gap-2 mb-6">
          <button
            onClick={() => setEtapa("catalogo")}
            className="text-gray-500 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
          <h2 className="text-xl font-bold">Finalizar Pedido</h2>
        </div>

        {/* Resumo do pedido */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <h3 className="font-semibold mb-3">Resumo do Pedido</h3>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {carrinho.map(item => (
                <div key={item.produto.id} className="flex justify-between text-sm">
                  <span>{item.quantidade}x {item.produto.descricao}</span>
                  <span>{formatarMoeda(item.produto.preco_venda * item.quantidade)}</span>
                </div>
              ))}
            </div>
            <div className="border-t mt-3 pt-3 flex justify-between font-bold">
              <span>Total</span>
              <span className="text-green-600">{formatarMoeda(totalCarrinho)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Seleção de filial */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Store className="h-4 w-4" />
              Onde deseja retirar?
            </h3>
            <div className="space-y-2">
              {filiais.map(filial => (
                <label
                  key={filial.id}
                  className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors ${
                    filialSelecionada === filial.id
                      ? "border-primary bg-primary/5"
                      : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="filial"
                    value={filial.id}
                    checked={filialSelecionada === filial.id}
                    onChange={e => setFilialSelecionada(e.target.value)}
                    className="mt-1"
                  />
                  <div>
                    <p className="font-medium">{filial.codigo} - {filial.nome}</p>
                    {filial.endereco && (
                      <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                        <MapPin className="h-3 w-3" />
                        {filial.endereco}
                      </p>
                    )}
                    {filial.telefone && (
                      <p className="text-sm text-gray-500 flex items-center gap-1">
                        <Phone className="h-3 w-3" />
                        {filial.telefone}
                      </p>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Dados do cliente */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <User className="h-4 w-4" />
              Seus Dados
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nome *</label>
                <Input
                  placeholder="Seu nome completo"
                  value={clienteNome}
                  onChange={e => setClienteNome(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Telefone/WhatsApp *</label>
                <Input
                  placeholder="(00) 00000-0000"
                  value={clienteTelefone}
                  onChange={e => setClienteTelefone(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Observações</label>
                <Textarea
                  placeholder="Alguma observação sobre o pedido?"
                  value={observacoes}
                  onChange={e => setObservacoes(e.target.value)}
                  rows={3}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Botão enviar */}
        <Button
          onClick={enviarPedido}
          disabled={enviando || !filialSelecionada || !clienteNome || !clienteTelefone}
          className="w-full h-12 text-lg"
        >
          {enviando ? (
            "Enviando..."
          ) : (
            <>
              <Send className="h-5 w-5 mr-2" />
              Enviar Pedido
            </>
          )}
        </Button>
      </div>
    )
  }

  // Catálogo de produtos
  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Busca */}
      <div className="mb-6">
        <Input
          placeholder="Buscar produtos..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          className="max-w-md"
        />
      </div>

      {/* Aviso se não houver produtos */}
      {produtos.length === 0 && (
        <div className="text-center py-12 bg-white rounded-lg">
          <Package className="h-12 w-12 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900">Nenhum produto disponível</h3>
          <p className="text-gray-500 mt-1">
            Esta loja ainda não possui produtos disponíveis para venda online.
          </p>
        </div>
      )}

      {/* Grid de produtos */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {produtosFiltrados.map(produto => {
          const itemNoCarrinho = carrinho.find(i => i.produto.id === produto.id)
          return (
            <Card key={produto.id} className="overflow-hidden">
              <div className="aspect-square bg-gray-100 flex items-center justify-center">
                {produto.imagem_url ? (
                  <img
                    src={produto.imagem_url || "/placeholder.svg"}
                    alt={produto.descricao}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Package className="h-12 w-12 text-gray-300" />
                )}
              </div>
              <CardContent className="p-3">
                <p className="text-xs text-gray-500">{produto.codigo}</p>
                <h3 className="font-medium text-sm line-clamp-2 h-10">{produto.descricao}</h3>
                <p className="text-lg font-bold text-green-600 mt-1">
                  {formatarMoeda(produto.preco_venda)}
                </p>
                {produto.unidade && (
                  <p className="text-xs text-gray-500">/{produto.unidade}</p>
                )}

                {itemNoCarrinho ? (
                  <div className="flex items-center justify-between mt-3 bg-gray-100 rounded-lg p-1">
                    <button
                      onClick={() => alterarQuantidade(produto.id, -1)}
                      className="p-2 hover:bg-gray-200 rounded"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="font-bold">{itemNoCarrinho.quantidade}</span>
                    <button
                      onClick={() => alterarQuantidade(produto.id, 1)}
                      className="p-2 hover:bg-gray-200 rounded"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <Button
                    onClick={() => adicionarAoCarrinho(produto)}
                    className="w-full mt-3"
                    size="sm"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Adicionar
                  </Button>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Carrinho flutuante */}
      {carrinho.length > 0 && (
        <>
          {/* Botão do carrinho */}
          <button
            onClick={() => setCarrinhoAberto(true)}
            className="fixed bottom-6 right-6 bg-primary text-white rounded-full p-4 shadow-lg hover:bg-primary/90 transition-colors z-40"
          >
            <ShoppingCart className="h-6 w-6" />
            <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center">
              {totalItens}
            </span>
          </button>

          {/* Sidebar do carrinho */}
          {carrinhoAberto && (
            <div className="fixed inset-0 z-50">
              <div
                className="absolute inset-0 bg-black/50"
                onClick={() => setCarrinhoAberto(false)}
              />
              <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-white shadow-xl flex flex-col">
                <div className="p-4 border-b flex items-center justify-between">
                  <h2 className="font-bold text-lg">Carrinho ({totalItens} itens)</h2>
                  <button onClick={() => setCarrinhoAberto(false)}>
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  {carrinho.map(item => (
                    <div
                      key={item.produto.id}
                      className="flex gap-3 py-3 border-b"
                    >
                      <div className="w-16 h-16 bg-gray-100 rounded flex-shrink-0 flex items-center justify-center">
                        {item.produto.imagem_url ? (
                          <img
                            src={item.produto.imagem_url || "/placeholder.svg"}
                            alt={item.produto.descricao}
                            className="w-full h-full object-cover rounded"
                          />
                        ) : (
                          <Package className="h-6 w-6 text-gray-300" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium text-sm line-clamp-2">
                          {item.produto.descricao}
                        </p>
                        <p className="text-green-600 font-bold">
                          {formatarMoeda(item.produto.preco_venda * item.quantidade)}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <button
                            onClick={() => alterarQuantidade(item.produto.id, -1)}
                            className="p-1 bg-gray-100 rounded"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="text-sm font-medium w-6 text-center">
                            {item.quantidade}
                          </span>
                          <button
                            onClick={() => alterarQuantidade(item.produto.id, 1)}
                            className="p-1 bg-gray-100 rounded"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => removerDoCarrinho(item.produto.id)}
                            className="p-1 text-red-500 ml-auto"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-4 border-t bg-gray-50">
                  <div className="flex justify-between mb-4">
                    <span className="font-medium">Total</span>
                    <span className="font-bold text-xl text-green-600">
                      {formatarMoeda(totalCarrinho)}
                    </span>
                  </div>
                  <Button
                    onClick={() => {
                      setCarrinhoAberto(false)
                      setEtapa("checkout")
                    }}
                    className="w-full h-12"
                  >
                    Finalizar Pedido
                  </Button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
