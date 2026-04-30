"use client"

import React from "react"

import { useState, useRef, useEffect } from "react"
import {
  ShoppingCart, Plus, Minus, Trash2, MapPin, Phone, User, Send,
  Package, Store, X, Loader2, ChevronLeft, ChevronRight, LogOut
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { NotificationBell } from "@/components/loja/notification-bell"

interface Filial {
  id: string
  nome: string
  endereco?: string
  telefone?: string
}

interface Produto {
  id: string
  codigo?: string
  descricao: string
  preco_venda: number
  preco_oferta?: number | null
  preco_original?: number | null
  imagem_url?: string | null
  unidade?: string
}

interface ItemCarrinho {
  produto: Produto
  quantidade: number
}

interface LojaData {
  empresa: any
  filiais: Filial[]
  produtos: Produto[]
  categorias?: any[]
}

// Formatar telefone celular brasileiro: (XX) XXXXX-XXXX
function formatarTelefone(valor: string): string {
  const nums = valor.replace(/\D/g, "").slice(0, 11)
  if (nums.length <= 2) return nums.length > 0 ? `(${nums}` : ""
  if (nums.length <= 7) return `(${nums.slice(0, 2)}) ${nums.slice(2)}`
  return `(${nums.slice(0, 2)}) ${nums.slice(2, 7)}-${nums.slice(7)}`
}

export function LojaClient({ slug, initialData }: { slug: string; initialData: LojaData | null }) {
  const [empresa] = useState<any>(initialData?.empresa || null)
  const [filiais] = useState<Filial[]>(initialData?.filiais || [])
  const [produtos] = useState<Produto[]>(initialData?.produtos || [])
  const loading = false
  const error: string | null = initialData ? null : "Erro ao carregar dados da loja"

  const hasBanner = !!(empresa?.banner_url)
  const [showBanner, setShowBanner] = useState(hasBanner)

  // PWA install prompt
  const [installPrompt, setInstallPrompt] = useState<any>(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)

  // Registrar service worker e capturar install prompt
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {})
    }

    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e)
      // Mostrar banner de instalacao apos 3 segundos
      const alreadyInstalled = localStorage.getItem("loja-pwa-installed")
      const alreadyDismissed = localStorage.getItem("loja-pwa-dismissed")
      if (!alreadyInstalled && !alreadyDismissed) {
        setTimeout(() => setShowInstallBanner(true), 3000)
      }
    }
    window.addEventListener("beforeinstallprompt", handler)

    // Se ja esta instalado como PWA
    if (window.matchMedia("(display-mode: standalone)").matches) {
      localStorage.setItem("loja-pwa-installed", "true")
    }

    return () => window.removeEventListener("beforeinstallprompt", handler)
  }, [])

  const handleInstallApp = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    if (outcome === "accepted") {
      localStorage.setItem("loja-pwa-installed", "true")
    }
    setInstallPrompt(null)
    setShowInstallBanner(false)
  }

  const dismissInstall = () => {
    localStorage.setItem("loja-pwa-dismissed", "true")
    setShowInstallBanner(false)
  }

  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([])
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [etapa, setEtapa] = useState<"catalogo" | "checkout-resumo" | "checkout-filial" | "checkout-dados" | "confirmacao">("catalogo")
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [clienteNome, setClienteNome] = useState("")
  const [clienteTelefone, setClienteTelefone] = useState("")
  const [observacoes, setObservacoes] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [pedidoEnviado, setPedidoEnviado] = useState<{ numero: number } | null>(null)
  const [busca, setBusca] = useState("")

  // Modal de quantidade ao adicionar
  const [modalQuantidade, setModalQuantidade] = useState(false)
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState<Produto | null>(null)
  const [quantidadeModal, setQuantidadeModal] = useState(1)

  // Swipe de produtos
  const [produtoAtual, setProdutoAtual] = useState(0)
  const touchStartX = useRef(0)
  const touchEndX = useRef(0)

  const produtosFiltrados = produtos.filter(p =>
    p.descricao.toLowerCase().includes(busca.toLowerCase()) ||
    (p.codigo && p.codigo.toLowerCase().includes(busca.toLowerCase()))
  )

  // Reset indice quando busca muda
  useEffect(() => {
    setProdutoAtual(0)
  }, [busca])

  const precoEfetivo = (p: Produto) => p.preco_oferta ?? p.preco_venda

  // Abrir modal de quantidade antes de adicionar
  const abrirModalQuantidade = (produto: Produto) => {
    setProdutoParaAdicionar(produto)
    setQuantidadeModal(1)
    setModalQuantidade(true)
  }

  // Confirmar adicao ao carrinho com quantidade
  const confirmarAdicaoCarrinho = () => {
    if (!produtoParaAdicionar || quantidadeModal < 1) return
    setCarrinho(prev => {
      const existente = prev.find(item => item.produto.id === produtoParaAdicionar.id)
      if (existente) {
        return prev.map(item =>
          item.produto.id === produtoParaAdicionar.id
            ? { ...item, quantidade: item.quantidade + quantidadeModal }
            : item
        )
      }
      return [...prev, { produto: produtoParaAdicionar, quantidade: quantidadeModal }]
    })
    setModalQuantidade(false)
    setProdutoParaAdicionar(null)
  }

  const adicionarAoCarrinho = (produto: Produto) => {
    abrirModalQuantidade(produto)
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
    (acc, item) => acc + precoEfetivo(item.produto) * item.quantidade,
    0
  )

  const totalItens = carrinho.reduce((acc, item) => acc + item.quantidade, 0)

  const enviarPedido = async () => {
    if (!empresa || !filialSelecionada || !clienteNome || !clienteTelefone) {
      alert("Por favor, preencha todos os campos obrigatorios")
      return
    }

    setEnviando(true)
    try {
      const response = await fetch("/api/store/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresa.id,
          filial_id: filialSelecionada,
          cliente_nome: clienteNome,
          cliente_telefone: clienteTelefone,
          observacoes,
          itens: carrinho.map(item => ({
            produto_id: item.produto.id,
            quantidade: item.quantidade,
            preco_unitario: precoEfetivo(item.produto),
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
    } catch {
      alert("Erro ao enviar pedido. Tente novamente.")
    } finally {
      setEnviando(false)
    }
  }

  const formatarMoeda = (valor: number) => {
    return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
  }

  const handleSairApp = () => {
    if (confirm("Deseja sair do aplicativo?")) {
      window.close()
      // Fallback se window.close nao funcionar
      window.location.href = "about:blank"
    }
  }

  // Swipe handlers - apenas na area da imagem, nao no card inteiro
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.targetTouches[0].clientX
    touchEndX.current = e.targetTouches[0].clientX
  }
  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX
  }
  const handleTouchEnd = () => {
    const diff = touchStartX.current - touchEndX.current
    // Threshold maior para evitar swipes acidentais
    if (Math.abs(diff) > 80) {
      if (diff > 0 && produtoAtual < produtosFiltrados.length - 1) {
        setProdutoAtual(prev => prev + 1)
      } else if (diff < 0 && produtoAtual > 0) {
        setProdutoAtual(prev => prev - 1)
      }
    }
    // Resetar valores
    touchStartX.current = 0
    touchEndX.current = 0
  }

  // Header unico da loja (compacto, sem duplicidade)
  const LojaHeader = ({ showSair = true }: { showSair?: boolean }) => (
    <div className="flex items-center justify-between px-3 py-2 bg-white border-b flex-shrink-0 z-30">
      <div className="flex items-center gap-2 min-w-0">
        {empresa?.logo_url && (
          <img src={empresa.logo_url || "/placeholder.svg"} alt={empresa.nome} className="w-8 h-8 rounded-full object-cover border flex-shrink-0" />
        )}
        <h1 className="font-bold text-sm leading-tight truncate">{empresa?.nome || "Loja"}</h1>
      </div>
      <div className="flex items-center gap-0.5 flex-shrink-0">
        {empresa?.id && <NotificationBell empresaId={empresa.id} slug={slug} />}
        {showSair && (
          <button
            onClick={handleSairApp}
            className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-red-500 transition-colors px-2 py-1.5 rounded-lg hover:bg-red-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair</span>
          </button>
        )}
      </div>
    </div>
  )

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-3 text-muted-foreground">Carregando produtos...</span>
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className="text-center py-12 bg-background rounded-lg mx-4 mt-6">
        <Package className="h-12 w-12 mx-auto text-red-400 mb-4" />
        <h3 className="text-lg font-medium text-foreground">Erro ao carregar</h3>
        <p className="text-muted-foreground mt-1">{error}</p>
        <Button onClick={() => window.location.reload()} className="mt-4">Tentar Novamente</Button>
      </div>
    )
  }

  // Tela de banner promocional
  if (showBanner && empresa?.banner_url) {
    return (
      <div className="h-dvh flex flex-col bg-black overflow-hidden">
        {/* Header com sair */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            {empresa.logo_url && (
              <img src={empresa.logo_url || "/placeholder.svg"} alt={empresa.nome} className="w-10 h-10 rounded-full object-cover border-2 border-white/30" />
            )}
            <h1 className="text-white font-bold text-lg">{empresa.nome}</h1>
          </div>
          <button
            onClick={handleSairApp}
            className="flex items-center gap-1.5 text-xs text-white/60 hover:text-red-400 transition-colors px-3 py-2 rounded-lg hover:bg-white/10"
          >
            <LogOut className="h-4 w-4" />
            <span>Sair</span>
          </button>
        </div>

        {/* Banner centralizado */}
        <div
          className="flex-1 flex flex-col items-center justify-center cursor-pointer px-4"
          onClick={() => setShowBanner(false)}
        >
          <div className="w-full max-w-2xl">
            <img
              src={empresa.banner_url || "/placeholder.svg"}
              alt="Promocoes"
              className="w-full rounded-2xl shadow-2xl object-contain max-h-[60vh]"
            />
          </div>

          {empresa.mensagem_marketing && (
            <p className="text-white text-lg text-center mt-6 px-8 max-w-2xl font-medium">
              {empresa.mensagem_marketing}
            </p>
          )}

          <button
            onClick={(e) => { e.stopPropagation(); setShowBanner(false) }}
            className="mt-8 bg-white text-black font-bold text-lg px-10 py-4 rounded-full shadow-lg hover:bg-gray-100 transition-all hover:scale-105 active:scale-95"
          >
            Ver Produtos
          </button>

          <p className="text-white/40 text-sm mt-4 animate-pulse">
            Toque em qualquer lugar para entrar na loja
          </p>
        </div>
      </div>
    )
  }

  // Tela de confirmacao
  if (etapa === "confirmacao" && pedidoEnviado) {
    const isPWA = typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches
    const canInstallNative = installPrompt && !isPWA
    const isIOS = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent)
    const showInstallCard = !isPWA && !localStorage.getItem("loja-pwa-dismissed")
    return (
      <div className="h-dvh bg-background flex flex-col overflow-hidden">
        <LojaHeader showSair={true} />
        <div className="flex-1 flex flex-col items-center justify-center px-5 text-center overflow-y-auto">
          <div className="bg-green-100 rounded-full w-14 h-14 flex items-center justify-center mb-3 flex-shrink-0">
            <Package className="h-7 w-7 text-green-600" />
          </div>
          <h2 className="text-lg font-bold text-foreground mb-1">Pedido Enviado!</h2>
          <p className="text-sm text-muted-foreground mb-2">
            {"Seu pedido #"}{pedidoEnviado.numero}{" foi recebido com sucesso."}
          </p>
          <div className="bg-muted rounded-lg p-2.5 mb-3 w-full max-w-sm">
            <p className="text-xs text-muted-foreground">
              Aguarde a confirmacao da loja. Voce sera notificado quando seu pedido estiver pronto.
            </p>
          </div>

          {/* Convite para instalar o App - sempre visivel se nao instalado */}
          {showInstallCard && (
            <div className="bg-green-50 border-2 border-green-200 rounded-xl p-4 mb-3 w-full max-w-sm flex-shrink-0">
              <div className="flex items-center gap-3 mb-3">
                <div className="bg-green-600 rounded-lg p-2 flex-shrink-0">
                  <Package className="h-5 w-5 text-white" />
                </div>
                <div className="text-left">
                  <p className="font-bold text-sm text-green-800">Instalar o aplicativo?</p>
                  <p className="text-xs text-green-600">Acesse mais rapido e receba notificacoes</p>
                </div>
              </div>

              {canInstallNative ? (
                <div className="flex gap-2">
                  <button
                    onClick={handleInstallApp}
                    className="flex-1 bg-green-600 text-white font-bold text-sm py-2.5 rounded-lg hover:bg-green-700 transition-colors"
                  >
                    Sim, instalar
                  </button>
                  <button
                    onClick={dismissInstall}
                    className="flex-1 bg-gray-200 text-gray-700 font-medium text-sm py-2.5 rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Agora nao
                  </button>
                </div>
              ) : isIOS ? (
                <div className="space-y-2">
                  <p className="text-xs text-green-700 font-medium">Para instalar no iPhone:</p>
                  <div className="flex items-center gap-2 bg-white rounded-lg p-2">
                    <span className="text-lg">1.</span>
                    <p className="text-xs text-gray-700">{"Toque no botao Compartilhar "}<span className="inline-block align-middle">{"(o quadrado com seta para cima)"}</span></p>
                  </div>
                  <div className="flex items-center gap-2 bg-white rounded-lg p-2">
                    <span className="text-lg">2.</span>
                    <p className="text-xs text-gray-700">{"Selecione \"Adicionar a Tela de Inicio\""}</p>
                  </div>
                  <button
                    onClick={dismissInstall}
                    className="w-full bg-gray-200 text-gray-600 font-medium text-xs py-2 rounded-lg mt-1"
                  >
                    Fechar
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-green-700 font-medium">Para instalar:</p>
                  <div className="flex items-center gap-2 bg-white rounded-lg p-2">
                    <p className="text-xs text-gray-700">{"Abra o menu do navegador (3 pontos) e selecione \"Instalar aplicativo\" ou \"Adicionar a tela inicial\""}</p>
                  </div>
                  <button
                    onClick={dismissInstall}
                    className="w-full bg-gray-200 text-gray-600 font-medium text-xs py-2 rounded-lg mt-1"
                  >
                    Fechar
                  </button>
                </div>
              )}
            </div>
          )}

          <Button
            onClick={() => {
              setEtapa("catalogo")
              setPedidoEnviado(null)
              setClienteNome("")
              setClienteTelefone("")
              setObservacoes("")
              setFilialSelecionada("")
            }}
            className="w-full max-w-sm flex-shrink-0"
          >
            Fazer Novo Pedido
          </Button>
        </div>
      </div>
    )
  }

  // ============================================
  // CHECKOUT - Etapa 1: Resumo do Pedido
  // ============================================
  if (etapa === "checkout-resumo") {
    return (
      <div className="h-dvh bg-background flex flex-col overflow-hidden">
        <LojaHeader showSair={false} />

        <div className="flex-1 flex flex-col items-center justify-center px-4 py-6">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-bold text-center mb-6">Resumo do Pedido</h2>

            <Card className="shadow-lg border-2">
              <CardContent className="p-6">
                <div className="space-y-4">
                  {carrinho.map(item => (
                    <div key={item.produto.id} className="flex justify-between items-center py-3 border-b last:border-b-0">
                      <div className="flex-1">
                        <p className="font-medium">{item.quantidade}x {item.produto.descricao}</p>
                      </div>
                      <p className="font-bold text-green-700 ml-4 whitespace-nowrap">
                        {formatarMoeda(precoEfetivo(item.produto) * item.quantidade)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="border-t-2 mt-4 pt-4 flex justify-between items-center">
                  <span className="text-lg font-bold">Total</span>
                  <span className="text-2xl font-bold text-green-600">{formatarMoeda(totalCarrinho)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Navegacao */}
            <div className="flex items-center justify-between mt-8">
              <Button variant="outline" onClick={() => setEtapa("catalogo")} className="gap-2">
                <ChevronLeft className="h-4 w-4" />
                Voltar
              </Button>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                <div className="w-2.5 h-2.5 rounded-full bg-muted" />
                <div className="w-2.5 h-2.5 rounded-full bg-muted" />
              </div>
              <Button onClick={() => setEtapa("checkout-filial")} className="gap-2">
                Continuar
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-center text-xs text-muted-foreground mt-3 flex items-center justify-center gap-1">
              Deslize para continuar <ChevronRight className="h-3 w-3" />
            </p>
          </div>
        </div>
      </div>
    )
  }

  // ============================================
  // CHECKOUT - Etapa 2: Onde deseja retirar?
  // ============================================
  if (etapa === "checkout-filial") {
    return (
      <div className="h-dvh bg-background flex flex-col overflow-hidden">
        <LojaHeader showSair={false} />

        <div className="flex-1 flex flex-col items-center justify-center px-4 py-6">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-bold text-center mb-2">Onde deseja retirar?</h2>
            <p className="text-center text-muted-foreground mb-6">Selecione a unidade para retirada</p>

            <div className="space-y-3">
              {filiais.map(filial => (
                <button
                  key={filial.id}
                  onClick={() => {
                    setFilialSelecionada(filial.id)
                    setEtapa("checkout-dados")
                  }}
                  className={`w-full text-left p-5 border-2 rounded-xl transition-all ${
                    filialSelecionada === filial.id
                      ? "border-primary bg-primary/5 shadow-md"
                      : "border-border hover:border-primary/50 hover:shadow-sm bg-background"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className="bg-primary/10 rounded-full p-3 flex-shrink-0">
                      <Store className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-lg">{filial.nome}</p>
                      {filial.endereco && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                          <MapPin className="h-3.5 w-3.5 flex-shrink-0" />{filial.endereco}
                        </p>
                      )}
                      {filial.telefone && (
                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Phone className="h-3.5 w-3.5 flex-shrink-0" />{filial.telefone}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-1" />
                  </div>
                </button>
              ))}
            </div>

            {/* Navegacao */}
            <div className="flex items-center justify-between mt-8">
              <Button variant="outline" onClick={() => setEtapa("checkout-resumo")} className="gap-2">
                <ChevronLeft className="h-4 w-4" />
                Voltar
              </Button>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-muted" />
                <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                <div className="w-2.5 h-2.5 rounded-full bg-muted" />
              </div>
              <div className="w-24" />
            </div>
            <p className="text-center text-xs text-muted-foreground mt-3">
              Toque na unidade para continuar
            </p>
          </div>
        </div>
      </div>
    )
  }

  // ============================================
  // CHECKOUT - Etapa 3: Dados pessoais
  // ============================================
  if (etapa === "checkout-dados") {
    const filialNome = filiais.find(f => f.id === filialSelecionada)?.nome || ""
    return (
      <div className="h-dvh bg-background flex flex-col overflow-hidden">
        <LojaHeader showSair={false} />

        <div className="flex-1 flex flex-col items-center justify-center px-4 py-6">
          <div className="w-full max-w-md">
            <h2 className="text-2xl font-bold text-center mb-2">Seus Dados</h2>
            <p className="text-center text-muted-foreground mb-6">
              Retirada em: <span className="font-semibold text-foreground">{filialNome}</span>
            </p>

            <Card className="shadow-lg border-2">
              <CardContent className="p-6 space-y-5">
                <div>
                  <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    Nome Completo *
                  </label>
                  <Input
                    placeholder="Digite seu nome"
                    value={clienteNome}
                    onChange={e => setClienteNome(e.target.value)}
                    className="h-12 text-base"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2 flex items-center gap-2">
                    <Phone className="h-4 w-4 text-primary" />
                    {"Telefone / WhatsApp *"}
                  </label>
                  <Input
                    placeholder="(00) 00000-0000"
                    value={clienteTelefone}
                    onChange={e => setClienteTelefone(formatarTelefone(e.target.value))}
                    className="h-12 text-base"
                    inputMode="numeric"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold mb-2">Observacoes (opcional)</label>
                  <Textarea
                    placeholder="Alguma observacao sobre o pedido?"
                    value={observacoes}
                    onChange={e => setObservacoes(e.target.value)}
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Botao enviar */}
            <Button
              onClick={enviarPedido}
              disabled={enviando || !clienteNome || clienteTelefone.replace(/\D/g, "").length < 10}
              className="w-full h-14 text-lg mt-6 gap-2"
            >
              {enviando ? (
                <><Loader2 className="h-5 w-5 animate-spin" />Enviando...</>
              ) : (
                <><Send className="h-5 w-5" />Enviar Pedido</>
              )}
            </Button>

            {/* Navegacao */}
            <div className="flex items-center justify-between mt-6">
              <Button variant="outline" onClick={() => setEtapa("checkout-filial")} className="gap-2">
                <ChevronLeft className="h-4 w-4" />
                Voltar
              </Button>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-muted" />
                <div className="w-2.5 h-2.5 rounded-full bg-muted" />
                <div className="w-2.5 h-2.5 rounded-full bg-primary" />
              </div>
              <div className="w-24" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ============================================
  // CATALOGO DE PRODUTOS - Card por Card com Swipe
  // ============================================
  const produtoAtualObj = produtosFiltrados[produtoAtual]
  const itemNoCarrinhoAtual = produtoAtualObj ? carrinho.find(i => i.produto.id === produtoAtualObj.id) : null

  return (
    <div className="h-dvh bg-background flex flex-col overflow-hidden">
      <LojaHeader />

      {/* Busca compacta */}
      <div className="px-3 py-2 bg-background border-b flex-shrink-0">
        <Input
          placeholder="Buscar produtos..."
          value={busca}
          onChange={e => setBusca(e.target.value)}
          className="h-9 text-sm"
        />
      </div>

      {/* Sem produtos */}
      {produtosFiltrados.length === 0 && (
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="text-center">
            <Package className="h-12 w-12 mx-auto text-muted-foreground/40 mb-3" />
            <h3 className="text-base font-medium text-foreground">Nenhum produto encontrado</h3>
            <p className="text-muted-foreground text-sm mt-1">Tente outra busca.</p>
          </div>
        </div>
      )}

      {/* Card do produto atual - preenche todo espaco disponivel */}
      {produtosFiltrados.length > 0 && produtoAtualObj && (
        <div
          className="flex-1 flex flex-col px-3 py-1 overflow-hidden"
          style={{ minHeight: 0 }}
        >
          <Card className="w-full max-w-sm mx-auto shadow-lg border overflow-hidden flex-1 flex flex-col" style={{ minHeight: 0 }}>
            {/* Imagem flexivel - swipe apenas aqui */}
            <div
              className="relative bg-muted flex items-center justify-center flex-1 overflow-hidden"
              style={{ minHeight: "80px" }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              {produtoAtualObj.imagem_url ? (
                <img
                  src={produtoAtualObj.imagem_url || "/placeholder.svg"}
                  alt={produtoAtualObj.descricao}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Package className="h-12 w-12 text-muted-foreground/30" />
              )}
              {produtoAtualObj.preco_oferta != null && produtoAtualObj.preco_oferta < produtoAtualObj.preco_venda && (
                <span className="absolute top-1.5 left-1.5 bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow">
                  OFERTA
                </span>
              )}
              <span className="absolute top-1.5 right-1.5 bg-black/50 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                {produtoAtual + 1}/{produtosFiltrados.length}
              </span>
            </div>

            {/* Info compacta */}
            <CardContent className="p-2.5 flex-shrink-0">
              <h3 className="font-bold text-sm leading-tight mb-1 line-clamp-1">{produtoAtualObj.descricao}</h3>

              <div className="flex items-end justify-between mb-1.5">
                <div>
                  {produtoAtualObj.preco_oferta != null && produtoAtualObj.preco_oferta < produtoAtualObj.preco_venda ? (
                    <>
                      <p className="text-[10px] text-muted-foreground line-through">{formatarMoeda(produtoAtualObj.preco_venda)}</p>
                      <p className="text-xl font-bold text-red-600">{formatarMoeda(produtoAtualObj.preco_oferta)}</p>
                    </>
                  ) : (
                    <p className="text-xl font-bold text-green-600">{formatarMoeda(produtoAtualObj.preco_venda)}</p>
                  )}
                </div>
                {produtoAtualObj.unidade && (
                  <span className="text-[10px] text-muted-foreground">Un: {produtoAtualObj.unidade}</span>
                )}
              </div>

              {/* Controles */}
              {itemNoCarrinhoAtual ? (
                <div className="flex items-center justify-between bg-muted rounded-lg p-1.5">
                  <button
                    onClick={() => alterarQuantidade(produtoAtualObj.id, -1)}
                    className="p-2 bg-background rounded-md shadow-sm"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="font-bold text-lg">{itemNoCarrinhoAtual.quantidade}</span>
                  <button
                    onClick={() => alterarQuantidade(produtoAtualObj.id, 1)}
                    className="p-2 bg-background rounded-md shadow-sm"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <Button onClick={() => adicionarAoCarrinho(produtoAtualObj)} className="w-full h-9 text-sm gap-1.5">
                  <Plus className="h-4 w-4" />
                  Adicionar ao Carrinho
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Setas de navegacao - grandes e visiveis */}
          <div className="flex items-center justify-between w-full max-w-sm mx-auto py-2 flex-shrink-0">
            <button
              onClick={() => setProdutoAtual(prev => Math.max(0, prev - 1))}
              disabled={produtoAtual === 0}
              className="w-14 h-14 flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg disabled:opacity-20 disabled:bg-muted disabled:text-muted-foreground active:scale-95 transition-all"
            >
              <ChevronLeft className="h-8 w-8" />
            </button>
            <div className="flex items-center gap-1.5">
              {produtosFiltrados.slice(
                Math.max(0, produtoAtual - 2),
                Math.min(produtosFiltrados.length, produtoAtual + 3)
              ).map((_, i) => {
                const realIndex = Math.max(0, produtoAtual - 2) + i
                return (
                  <div
                    key={realIndex}
                    className={`rounded-full transition-all ${
                      realIndex === produtoAtual ? "w-3 h-3 bg-primary" : "w-2 h-2 bg-muted-foreground/30"
                    }`}
                  />
                )
              })}
            </div>
            <button
              onClick={() => setProdutoAtual(prev => Math.min(produtosFiltrados.length - 1, prev + 1))}
              disabled={produtoAtual >= produtosFiltrados.length - 1}
              className="w-14 h-14 flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg disabled:opacity-20 disabled:bg-muted disabled:text-muted-foreground active:scale-95 transition-all"
            >
              <ChevronRight className="h-8 w-8" />
            </button>
          </div>
        </div>
      )}

      {/* Rodape fixo */}
      <div className="bg-background border-t flex-shrink-0">
        {/* Botao do carrinho - sempre visivel quando tem itens */}
        {carrinho.length > 0 && (
          <div className="px-3 py-2 border-b">
            <Button
              onClick={() => setCarrinhoAberto(true)}
              className="w-full h-11 text-sm gap-2 justify-between"
            >
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4" />
                <span>Carrinho</span>
                <span className="bg-white/20 px-1.5 py-0.5 rounded-full text-xs">{totalItens}</span>
              </div>
              <span className="font-bold">{formatarMoeda(totalCarrinho)}</span>
            </Button>
          </div>
        )}
        {/* Info da loja */}
        <div className="px-3 py-1.5 flex items-center justify-between text-[10px] text-muted-foreground">
          <span>{empresa?.nome || "Loja Online"}</span>
          <span>{produtos.length} produtos</span>
        </div>
      </div>

      {/* Modal de quantidade ao adicionar */}
      {modalQuantidade && produtoParaAdicionar && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => setModalQuantidade(false)} />
          <div className="relative bg-background rounded-t-2xl sm:rounded-2xl w-full max-w-sm mx-auto shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-200">
            {/* Imagem do produto */}
            <div className="relative bg-muted h-32 flex items-center justify-center">
              {produtoParaAdicionar.imagem_url ? (
                <img
                  src={produtoParaAdicionar.imagem_url}
                  alt={produtoParaAdicionar.descricao}
                  className="w-full h-full object-contain"
                />
              ) : (
                <Package className="h-10 w-10 text-muted-foreground/30" />
              )}
              <button
                onClick={() => setModalQuantidade(false)}
                className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              <h3 className="font-bold text-base leading-tight mb-1">{produtoParaAdicionar.descricao}</h3>
              <p className="text-xl font-bold text-green-600 mb-5">
                {formatarMoeda(precoEfetivo(produtoParaAdicionar))}
                {produtoParaAdicionar.unidade && (
                  <span className="text-xs text-muted-foreground font-normal ml-2">/ {produtoParaAdicionar.unidade}</span>
                )}
              </p>

              {/* Seletor de quantidade grande */}
              <div className="flex items-center justify-center gap-6 mb-5">
                <button
                  onClick={() => setQuantidadeModal(prev => Math.max(1, prev - 1))}
                  className="w-14 h-14 flex items-center justify-center rounded-full bg-muted text-foreground shadow-sm active:scale-95 transition-all"
                >
                  <Minus className="h-6 w-6" />
                </button>
                <span className="text-4xl font-bold w-16 text-center">{quantidadeModal}</span>
                <button
                  onClick={() => setQuantidadeModal(prev => prev + 1)}
                  className="w-14 h-14 flex items-center justify-center rounded-full bg-muted text-foreground shadow-sm active:scale-95 transition-all"
                >
                  <Plus className="h-6 w-6" />
                </button>
              </div>

              {/* Total e botao confirmar */}
              <div className="bg-green-50 rounded-xl p-3 mb-4 flex items-center justify-between">
                <span className="text-sm text-green-700 font-medium">Total:</span>
                <span className="text-xl font-bold text-green-700">
                  {formatarMoeda(precoEfetivo(produtoParaAdicionar) * quantidadeModal)}
                </span>
              </div>

              <Button
                onClick={confirmarAdicaoCarrinho}
                className="w-full h-12 text-base font-bold gap-2"
              >
                <ShoppingCart className="h-5 w-5" />
                Confirmar
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer do carrinho */}
      {carrinhoAberto && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50" onClick={() => setCarrinhoAberto(false)} />
          <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-background shadow-xl flex flex-col">
            <div className="p-3 border-b flex items-center justify-between flex-shrink-0">
              <h2 className="font-bold text-base">{"Carrinho ("}{totalItens}{")"}</h2>
              <button onClick={() => setCarrinhoAberto(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              {carrinho.map(item => (
                <div key={item.produto.id} className="flex gap-3 py-2.5 border-b">
                  <div className="w-14 h-14 bg-muted rounded flex-shrink-0 flex items-center justify-center overflow-hidden">
                    {item.produto.imagem_url ? (
                      <img src={item.produto.imagem_url || "/placeholder.svg"} alt={item.produto.descricao} className="w-full h-full object-cover rounded" />
                    ) : (
                      <Package className="h-5 w-5 text-muted-foreground/40" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{item.produto.descricao}</p>
                    <p className="text-green-600 font-bold text-sm">{formatarMoeda(precoEfetivo(item.produto) * item.quantidade)}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <button onClick={() => alterarQuantidade(item.produto.id, -1)} className="p-1 bg-muted rounded"><Minus className="h-3 w-3" /></button>
                      <span className="text-sm font-medium w-5 text-center">{item.quantidade}</span>
                      <button onClick={() => alterarQuantidade(item.produto.id, 1)} className="p-1 bg-muted rounded"><Plus className="h-3 w-3" /></button>
                      <button onClick={() => removerDoCarrinho(item.produto.id)} className="p-1 text-red-500 ml-auto"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3 border-t bg-muted/50 flex-shrink-0">
              <div className="flex justify-between mb-3">
                <span className="font-medium text-sm">Total</span>
                <span className="font-bold text-lg text-green-600">{formatarMoeda(totalCarrinho)}</span>
              </div>
              <Button onClick={() => { setCarrinhoAberto(false); setEtapa("checkout-resumo") }} className="w-full h-11 text-sm">
                Finalizar Pedido
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
