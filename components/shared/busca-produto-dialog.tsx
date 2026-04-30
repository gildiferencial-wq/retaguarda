"use client"

import React from "react"
import { createClient as createBrowserClient } from "@/lib/supabase/client" // Import createBrowserClient here
import { useState, useEffect, useRef, useCallback } from "react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Search, X, Package, ShoppingCart, Plus, Minus, Loader2 } from "lucide-react"
import { createClient } from "@/lib/supabase/client" // Declare createClient here

export type Produto = {
  id: string
  codigo: string
  codigo_barras?: string
  descricao: string
  preco_venda: number
  preco_custo?: number
  preco_oferta?: number
  data_inicio_oferta?: string | null
  data_fim_oferta?: string | null
  estoque_atual?: number
  unidade?: string
  empresa_id?: string
  filial_id?: string
}

export type BuscaProdutoDialogProps = {
  open: boolean
  onClose: () => void
  onSelectProduto: (produto: Produto, quantidade: number) => void
  empresaId?: string
  filialId?: string
  titulo?: string
  usarPrecoCusto?: boolean
  mostrarEstoque?: boolean
  mostrarQuantidade?: boolean
  manterAbertoAposSelecao?: boolean
}

export function BuscaProdutoDialog({
  open,
  onClose,
  onSelectProduto,
  empresaId,
  filialId,
  titulo = "Buscar Produto",
  usarPrecoCusto = false,
  mostrarEstoque = true,
  mostrarQuantidade = true,
  manterAbertoAposSelecao = false,
}: BuscaProdutoDialogProps) {
  const [busca, setBusca] = useState("")
  const [todosProdutos, setTodosProdutos] = useState<Produto[]>([]) // Todos os produtos carregados
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([]) // Produtos filtrados para exibir
  const [totalCadastrados, setTotalCadastrados] = useState(0)
  const [loading, setLoading] = useState(false)
  const [indiceFocado, setIndiceFocado] = useState(-1)
  const [produtoSelecionado, setProdutoSelecionado] = useState<Produto | null>(null)
  const [quantidade, setQuantidade] = useState(1)
  const [buscando, setBuscando] = useState(false)
  const [ofertaEncontrada, setOfertaEncontrada] = useState<{preco: number, tabela: string} | null>(null)
  const [mostrarDialogOferta, setMostrarDialogOferta] = useState(false)
  
  const inputRef = useRef<HTMLInputElement>(null)
  const inputQtdRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)

  // Carregar todos os produtos ao abrir
  useEffect(() => {
    if (open && empresaId) {
      const carregarDados = async () => {
        setLoading(true)
        setBuscando(true) // Set buscando to true before loading data
        try {
          const supabase = createClient()
          
          const { count } = await supabase
            .from("produtos")
            .select("*", { count: "exact", head: true })
            .eq("empresa_id", empresaId)
            .eq("ativo", true)
          
          setTotalCadastrados(count || 0)

          // Carregar TODOS os produtos para permitir busca completa no cadastro
          // Usar paginação para carregar todos os produtos
          let todosProdutosCarregados: Produto[] = []
          let offset = 0
          const pageSize = 1000
          let hasMore = true
          
          while (hasMore) {
            const { data } = await supabase
              .from("produtos")
              .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, preco_oferta, estoque_atual, unidade, empresa_id")
              .eq("empresa_id", empresaId)
              .eq("ativo", true)
              .order("codigo", { ascending: true })
              .range(offset, offset + pageSize - 1)
            
            if (data && data.length > 0) {
              todosProdutosCarregados = [...todosProdutosCarregados, ...data]
              offset += pageSize
              hasMore = data.length === pageSize
            } else {
              hasMore = false
            }
          }

          setTodosProdutos(todosProdutosCarregados)
          setProdutosFiltrados(todosProdutosCarregados.slice(0, 100))
        } catch (err) {
          console.error("Erro ao carregar produtos:", err)
        } finally {
          setLoading(false)
          setBuscando(false) // Set buscando to false after loading data
        }
      }
      carregarDados()
      setTimeout(() => inputRef.current?.focus(), 100)
    } else if (!open) {
      setBusca("")
      setProdutoSelecionado(null)
      setQuantidade(1)
      setIndiceFocado(-1)
      setTodosProdutos([])
      setProdutosFiltrados([])
    }
  }, [open, empresaId])

  // Filtrar produtos LOCALMENTE enquanto digita (igual ao pedido de venda)
  useEffect(() => {
    if (busca.length >= 1) {
      const termo = busca.toLowerCase().trim()
      
      // Primeiro buscar correspondência EXATA (código ou código de barras)
      const exatos = todosProdutos.filter(
        (p) =>
          p.codigo?.toLowerCase() === termo ||
          p.codigo_barras?.toLowerCase() === termo
      )
      
      // Se encontrou exato, retornar apenas ele
      if (exatos.length > 0) {
        setProdutosFiltrados(exatos)
        setIndiceFocado(0)
        return
      }
      
      // Caso contrário, fazer busca parcial
      const filtrados = todosProdutos.filter(
        (p) =>
          p.codigo?.toLowerCase().includes(termo) ||
          p.codigo_barras?.toLowerCase().includes(termo) ||
          p.descricao?.toLowerCase().includes(termo)
      )
      // Ordenar por código em ordem crescente
      filtrados.sort((a, b) => {
        const codigoA = parseInt(a.codigo || "0", 10) || 0
        const codigoB = parseInt(b.codigo || "0", 10) || 0
        return codigoA - codigoB
      })
      setProdutosFiltrados(filtrados.slice(0, 100))
      setIndiceFocado(-1)
    } else {
      setProdutosFiltrados(todosProdutos.slice(0, 100))
      setIndiceFocado(-1)
    }
  }, [busca, todosProdutos])

  // Scroll para item focado
  useEffect(() => {
    if (indiceFocado >= 0 && listaRef.current) {
      const item = listaRef.current.children[indiceFocado] as HTMLElement
      if (item) {
        item.scrollIntoView({ block: "nearest", behavior: "smooth" })
      }
    }
  }, [indiceFocado])

  // Retorna o preco do produto (oferta se existir, senao preco_venda)
  function getPreco(produto: Produto): number {
    if (usarPrecoCusto && produto.preco_custo) {
      return produto.preco_custo
    }
    // Se tem preco_oferta maior que zero, usa o preco de oferta
    if (produto.preco_oferta && produto.preco_oferta > 0) {
      return produto.preco_oferta
    }
    return produto.preco_venda || 0
  }
  
  // Verifica se o produto tem oferta ativa (preco_oferta > 0)
  function isOfertaAtiva(produto: Produto): boolean {
    return !!(produto.preco_oferta && produto.preco_oferta > 0)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setIndiceFocado((prev) => Math.min(prev + 1, produtosFiltrados.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setIndiceFocado((prev) => Math.max(prev - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (indiceFocado >= 0 && produtosFiltrados[indiceFocado]) {
        selecionarProduto(produtosFiltrados[indiceFocado])
      }
    } else if (e.key === "Escape") {
      onClose()
    }
  }

  // Verifica se existe oferta ativa para o produto
  async function verificarOferta(produto: Produto): Promise<{preco: number, tabela: string} | null> {
    try {
      const supabase = createClient()
      const hoje = new Date().toISOString().split('T')[0]
      
      // Buscar ofertas ativas para este produto
      const { data: ofertas } = await supabase
        .from("tabelas_precos_itens")
        .select(`
          preco_oferta,
          tabela_preco_id,
          tabelas_precos!inner(nome, data_inicio, data_fim, ativo, usar_periodo)
        `)
        .eq("produto_id", produto.id)
        .gt("preco_oferta", 0)
      
      if (!ofertas || ofertas.length === 0) return null
      
      // Filtrar ofertas ativas (verificar período se usar_periodo for true)
      for (const oferta of ofertas) {
        const tabela = oferta.tabelas_precos as any
        if (!tabela?.ativo) continue
        
        if (tabela.usar_periodo) {
          const inicioOk = !tabela.data_inicio || tabela.data_inicio <= hoje
          const fimOk = !tabela.data_fim || tabela.data_fim >= hoje
          if (inicioOk && fimOk && oferta.preco_oferta > 0) {
            return { preco: oferta.preco_oferta, tabela: tabela.nome }
          }
        } else {
          // Se não usa período, a oferta está sempre ativa
          if (oferta.preco_oferta > 0) {
            return { preco: oferta.preco_oferta, tabela: tabela.nome }
          }
        }
      }
      return null
    } catch (error) {
      console.error("Erro ao verificar oferta:", error)
      return null
    }
  }

  async function selecionarProduto(produto: Produto) {
    // Verificar se existe oferta para este produto
    const oferta = await verificarOferta(produto)
    
    if (oferta && oferta.preco < (produto.preco_venda || 0)) {
      // Tem oferta com preço menor - perguntar ao usuário
      setOfertaEncontrada(oferta)
      setProdutoSelecionado(produto)
      setMostrarDialogOferta(true)
    } else {
      // Não tem oferta ou preço da oferta é maior - seguir fluxo normal
      if (mostrarQuantidade) {
        setProdutoSelecionado(produto)
        // Para unidade FR (fração), começar com quantidade padrão menor
        const isFracao = produto.unidade?.toUpperCase() === "FR"
        setQuantidade(isFracao ? 0.001 : 1)
        setTimeout(() => {
          inputQtdRef.current?.focus()
          inputQtdRef.current?.select()
        }, 100)
      } else {
        onSelectProduto(produto, 1)
        onClose()
      }
    }
  }
  
  // Usuário escolheu usar preço de oferta
  function usarPrecoOferta() {
    if (produtoSelecionado && ofertaEncontrada) {
      const produtoComOferta = { 
        ...produtoSelecionado, 
        preco_venda: ofertaEncontrada.preco,
        descricao: `${produtoSelecionado.descricao} (OFERTA)`
      }
      setMostrarDialogOferta(false)
      setOfertaEncontrada(null)
      
      if (mostrarQuantidade) {
        setProdutoSelecionado(produtoComOferta)
        // Para unidade FR (fração), começar com quantidade padrão menor
        const isFracao = produtoComOferta.unidade?.toUpperCase() === "FR"
        setQuantidade(isFracao ? 0.001 : 1)
        setTimeout(() => {
          inputQtdRef.current?.focus()
          inputQtdRef.current?.select()
        }, 100)
      } else {
        onSelectProduto(produtoComOferta, 1)
        onClose()
      }
    }
  }
  
  // Usuário escolheu usar preço normal
  function usarPrecoNormal() {
    setMostrarDialogOferta(false)
    setOfertaEncontrada(null)
    
    if (produtoSelecionado) {
      if (mostrarQuantidade) {
        // Para unidade FR (fração), começar com quantidade padrão menor
        const isFracao = produtoSelecionado.unidade?.toUpperCase() === "FR"
        setQuantidade(isFracao ? 0.001 : 1)
        setTimeout(() => {
          inputQtdRef.current?.focus()
          inputQtdRef.current?.select()
        }, 100)
      } else {
        onSelectProduto(produtoSelecionado, 1)
        onClose()
      }
    }
  }

  function handleQuantidadeKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault()
      confirmarSelecao()
    } else if (e.key === "Escape") {
      setProdutoSelecionado(null)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }

  function confirmarSelecao() {
    // Para unidade FR (fração), aceitar valores maiores que 0 (ex: 0.001)
    const minQtd = produtoSelecionado?.unidade?.toUpperCase() === "FR" ? 0.001 : 1
    if (produtoSelecionado && quantidade >= minQtd) {
      onSelectProduto(produtoSelecionado, quantidade)
      setProdutoSelecionado(null)
      setBusca("")
      setQuantidade(1)
      if (!manterAbertoAposSelecao) {
        onClose()
      } else {
        // Mantém o dialog aberto e foca no campo de busca
        setTimeout(() => inputRef.current?.focus(), 100)
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl h-[85vh] flex flex-col p-0 gap-0">
        {/* Header */}
        <div className="bg-slate-800 text-white px-4 py-3 flex items-center justify-between rounded-t-lg">
          <div>
            <h2 className="font-bold text-lg">{titulo}</h2>
            <p className="text-sm text-slate-300">
              Total cadastrado: {totalCadastrados.toLocaleString("pt-BR")} produtos
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-white hover:bg-slate-700">
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Busca */}
        <div className="p-4 bg-white border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              ref={inputRef}
              placeholder="Digite para buscar em todos os produtos... (setas navegar, Enter selecionar)"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={handleKeyDown}
              className="pl-10 pr-10 h-12 text-lg border-2 border-blue-500 focus:border-blue-600"
              autoFocus
            />
          </div>
          <p className="text-sm text-slate-500 mt-2">
            {loading ? "Carregando..." : (
              busca 
                ? `${produtosFiltrados.length} produto(s) encontrado(s) ${produtosFiltrados.length === 100 ? "(mostrando primeiros 100 - refine a busca)" : ""}` 
                : `Digite para buscar nos ${totalCadastrados.toLocaleString("pt-BR")} produtos cadastrados`
            )}
          </p>
        </div>

        {/* Lista de produtos */}
        <div ref={listaRef} className="flex-1 overflow-auto bg-white">
          {produtosFiltrados.map((produto, index) => (
            <div
              key={produto.id}
              onClick={() => selecionarProduto(produto)}
              className={`border-b cursor-pointer p-4 hover:bg-slate-50 transition-colors ${
                indiceFocado === index ? "bg-blue-100 border-l-4 border-l-blue-600" : ""
              } ${produtoSelecionado?.id === produto.id ? "bg-blue-50" : ""}`}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <p className="font-semibold text-slate-900">{produto.descricao}</p>
                  <p className="text-sm text-slate-500">Cód: {produto.codigo}{produto.codigo_barras ? ` | EAN: ${produto.codigo_barras}` : ""}</p>
                </div>
                <div className="text-right">
                  {isOfertaAtiva(produto) && (
                    <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full mb-1 inline-block">OFERTA</span>
                  )}
                  <p className={`font-bold text-lg ${isOfertaAtiva(produto) ? "text-red-600" : "text-emerald-600"}`}>
                    R$ {getPreco(produto).toFixed(2)}
                  </p>
                  {mostrarEstoque && (
                    <p className="text-xs text-slate-500">Est: {produto.estoque_atual || 0}</p>
                  )}
                </div>
              </div>
            </div>
          ))}
          {produtosFiltrados.length === 0 && !loading && (
            <div className="p-8 text-center text-slate-500">
              <Package className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>Nenhum produto encontrado</p>
            </div>
          )}
        </div>

        {/* Painel de quantidade (quando produto selecionado) */}
        {produtoSelecionado && mostrarQuantidade && (
          <div className="bg-white border-t p-4 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <div className="flex-1">
                <p className="text-sm text-slate-500">Cód: {produtoSelecionado.codigo}{produtoSelecionado.codigo_barras ? ` | EAN: ${produtoSelecionado.codigo_barras}` : ""}</p>
                <p className="font-semibold">{produtoSelecionado.descricao}</p>
                <p className="text-lg font-bold text-emerald-600">
                  R$ {getPreco(produtoSelecionado).toFixed(2)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setProdutoSelecionado(null)
                  setTimeout(() => inputRef.current?.focus(), 100)
                }}
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center border rounded-lg">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    // Para unidade FR (fração), permitir decrementar em 0.001
                    const isFracao = produtoSelecionado?.unidade?.toUpperCase() === "FR"
                    const minVal = isFracao ? 0.001 : 1
                    const step = isFracao ? 0.001 : 1
                    setQuantidade(Math.max(minVal, quantidade - step))
                  }}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  ref={inputQtdRef}
                  type="number"
                  value={quantidade}
                  onChange={(e) => {
                    // Para unidade FR (fração), permitir valores menores que 1
                    const isFracao = produtoSelecionado?.unidade?.toUpperCase() === "FR"
                    const minVal = isFracao ? 0.001 : 1
                    setQuantidade(Math.max(minVal, Number(e.target.value)))
                  }}
                  onKeyDown={handleQuantidadeKeyDown}
                  className="w-20 text-center border-0 text-lg font-bold"
                  min={produtoSelecionado?.unidade?.toUpperCase() === "FR" ? 0.001 : 1}
                  step={produtoSelecionado?.unidade?.toUpperCase() === "FR" ? 0.001 : 1}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    // Para unidade FR (fração), incrementar em 0.001
                    const isFracao = produtoSelecionado?.unidade?.toUpperCase() === "FR"
                    const step = isFracao ? 0.001 : 1
                    setQuantidade(quantidade + step)
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <Button
                onClick={confirmarSelecao}
                className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <ShoppingCart className="h-5 w-5 mr-2" />
                Adicionar - R$ {(quantidade * getPreco(produtoSelecionado)).toFixed(2)}
              </Button>
            </div>
          </div>
        )}

        {/* Rodape */}
        <div className="bg-slate-100 p-3 text-center text-sm text-slate-500 rounded-b-lg">
          Use as <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-xs">setas</kbd> para navegar, 
          <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-xs ml-1">Enter</kbd> para selecionar,
          <kbd className="px-1.5 py-0.5 bg-slate-200 rounded text-xs ml-1">Esc</kbd> para fechar
        </div>
      </DialogContent>

      {/* Dialog de confirmação de oferta */}
      {mostrarDialogOferta && produtoSelecionado && ofertaEncontrada && (
        <Dialog open={mostrarDialogOferta} onOpenChange={(v) => !v && setMostrarDialogOferta(false)}>
          <DialogContent className="max-w-md">
            <div className="text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center">
                <Package className="h-8 w-8 text-amber-600" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">Oferta Encontrada!</h3>
              <p className="text-slate-600">
                O produto <strong>{produtoSelecionado.descricao}</strong> está em oferta na tabela <strong>{ofertaEncontrada.tabela}</strong>.
              </p>
              <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Preço Normal:</span>
                  <span className="font-semibold text-slate-700">R$ {(produtoSelecionado.preco_venda || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-600 font-medium">Preço Oferta:</span>
                  <span className="font-bold text-amber-600 text-lg">R$ {ofertaEncontrada.preco.toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span className="text-emerald-600 font-medium">Economia:</span>
                  <span className="font-bold text-emerald-600">
                    R$ {((produtoSelecionado.preco_venda || 0) - ofertaEncontrada.preco).toFixed(2)}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-500">Deseja usar o preço de oferta?</p>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1 bg-transparent"
                  onClick={usarPrecoNormal}
                >
                  Preço Normal
                </Button>
                <Button
                  className="flex-1 bg-amber-500 hover:bg-amber-600 text-white"
                  onClick={usarPrecoOferta}
                >
                  Usar Oferta
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Dialog>
  )
}
