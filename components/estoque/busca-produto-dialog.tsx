"use client"

import type React from "react"
import { Button } from "@/components/ui/button"
import { useState, useRef, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Search, Package } from "lucide-react"

export function BuscaProdutoDialog({
  open,
  onClose,
  empresaId,
  onSelecionarProduto,
  onSelectProduto,
  mostrarQuantidade = true,
  manterAbertoAposSelecao = false,
}: {
  open: boolean
  onClose: () => void
  empresaId: string
  onSelecionarProduto?: (produto: any, quantidade?: number) => void
  onSelectProduto?: (produto: any, quantidade?: number) => void
  mostrarQuantidade?: boolean
  manterAbertoAposSelecao?: boolean
}) {
  const [termoBusca, setTermoBusca] = useState("")
  const [produtos, setProdutos] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [indiceNavegacao, setIndiceNavegacao] = useState(0)
  
  // Combinar as duas props de callback (para compatibilidade)
  const handleSelectProduto = (produto: any, qtd?: number) => {
    if (onSelecionarProduto) onSelecionarProduto(produto, qtd)
    if (onSelectProduto) onSelectProduto(produto, qtd)
  }
  
  // Estado para dialog de quantidade
  const [dialogQuantidadeAberto, setDialogQuantidadeAberto] = useState(false)
  const [produtoSelecionado, setProdutoSelecionado] = useState<any>(null)
  const [quantidade, setQuantidade] = useState("1")
  const inputQuantidadeRef = useRef<HTMLInputElement>(null)
  const inputBuscaRef = useRef<HTMLInputElement>(null)

  const buscarProdutos = async () => {
    if (!termoBusca.trim()) return
    setLoading(true)
    const supabase = createClient()

    try {
      const termo = termoBusca.trim()
      const { data, error } = await supabase
        .from("produtos")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%,descricao.ilike.%${termo}%`)
        .order("codigo", { ascending: true })
        .limit(500)

      if (error || !data || data.length === 0) {
        alert("Nenhum produto encontrado!")
        setProdutos([])
        return
      }

      setProdutos(data)
      setIndiceNavegacao(0)
    } catch (err) {
      alert("Erro ao buscar produtos")
    } finally {
      setLoading(false)
    }
  }

  // Focar no input de quantidade quando abrir o dialog - com delay maior para garantir
  useEffect(() => {
    if (dialogQuantidadeAberto && inputQuantidadeRef.current) {
      // Usar requestAnimationFrame para garantir que o DOM está pronto
      requestAnimationFrame(() => {
        setTimeout(() => {
          if (inputQuantidadeRef.current) {
            inputQuantidadeRef.current.focus()
            inputQuantidadeRef.current.select()
          }
        }, 150)
      })
    }
  }, [dialogQuantidadeAberto])

  const selecionarAtual = () => {
    if (produtos.length > 0) {
      const produto = produtos[indiceNavegacao]
      if (mostrarQuantidade) {
        // Abrir dialog de quantidade
        setProdutoSelecionado(produto)
        setQuantidade("1")
        setDialogQuantidadeAberto(true)
      } else {
        // Selecionar direto sem quantidade
        handleSelectProduto(produto)
        if (!manterAbertoAposSelecao) {
          handleClose()
        }
      }
    }
  }

  const confirmarQuantidade = () => {
    if (produtoSelecionado) {
      const qtd = Number(quantidade) || 1
      handleSelectProduto(produtoSelecionado, qtd)
      setDialogQuantidadeAberto(false)
      setProdutoSelecionado(null)
      setQuantidade("1")
      
      if (manterAbertoAposSelecao) {
        // Limpar busca e focar no input para proxima busca
        setTermoBusca("")
        setProdutos([])
        setIndiceNavegacao(0)
        setTimeout(() => inputBuscaRef.current?.focus(), 100)
      } else {
        handleClose()
      }
    }
  }

  const handleClose = () => {
    setTermoBusca("")
    setProdutos([])
    setIndiceNavegacao(0)
    setDialogQuantidadeAberto(false)
    setProdutoSelecionado(null)
    onClose()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      handleClose()
    } else if (e.key === "Enter" && produtos.length > 0) {
      e.preventDefault()
      selecionarAtual()
    } else if (e.key === "ArrowDown" && produtos.length > 0) {
      e.preventDefault()
      setIndiceNavegacao((i) => Math.min(i + 1, produtos.length - 1))
    } else if (e.key === "ArrowUp" && produtos.length > 0) {
      e.preventDefault()
      setIndiceNavegacao((i) => Math.max(i - 1, 0))
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[85vh] overflow-hidden flex flex-col" onKeyDown={handleKeyDown}>
        <DialogHeader>
          <DialogTitle>Consulta de Produtos (F2)</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-foreground font-semibold">Codigo, Codigo de Barras ou Descricao</Label>
              <Input
                ref={inputBuscaRef}
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    e.stopPropagation()
                    if (produtos.length > 0) {
                      // Se ja tem produtos listados, selecionar o atual
                      selecionarAtual()
                    } else {
                      // Se nao tem produtos, fazer busca
                      buscarProdutos()
                    }
                  } else if (e.key === "ArrowDown" && produtos.length > 0) {
                    e.preventDefault()
                    setIndiceNavegacao((i) => Math.min(i + 1, produtos.length - 1))
                  } else if (e.key === "ArrowUp" && produtos.length > 0) {
                    e.preventDefault()
                    setIndiceNavegacao((i) => Math.max(i - 1, 0))
                  }
                }}
                placeholder="Digite para buscar..."
                autoFocus
                className="text-lg"
              />
            </div>
            <Button onClick={buscarProdutos} disabled={loading} className="mt-6 bg-blue-600 hover:bg-blue-700">
              <Search className="h-4 w-4 mr-2" />
              Buscar
            </Button>
          </div>

          {produtos.length > 0 && (
            <div className="border rounded-lg overflow-hidden flex-1 flex flex-col">
              <div className="overflow-y-auto flex-1">
                <table className="w-full">
                  <thead className="bg-blue-600 text-white sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2 text-left text-sm font-semibold w-24">Codigo</th>
                      <th className="px-3 py-2 text-left text-sm font-semibold w-32">Cod. Barras</th>
                      <th className="px-3 py-2 text-left text-sm font-semibold">Descricao</th>
                      <th className="px-3 py-2 text-center text-sm font-semibold w-16">Un.</th>
                      <th className="px-3 py-2 text-right text-sm font-semibold w-24">Estoque</th>
                      <th className="px-3 py-2 text-right text-sm font-semibold w-24">P. Custo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {produtos.map((prod, index) => (
                      <tr
                        key={prod.id}
                        onClick={() => {
                          setIndiceNavegacao(index)
                          if (mostrarQuantidade) {
                            setProdutoSelecionado(prod)
                            setQuantidade("1")
                            setDialogQuantidadeAberto(true)
                          } else {
                            handleSelectProduto(prod)
                            if (!manterAbertoAposSelecao) handleClose()
                          }
                        }}
                        onDoubleClick={() => {
                          if (mostrarQuantidade) {
                            setProdutoSelecionado(prod)
                            setQuantidade("1")
                            setDialogQuantidadeAberto(true)
                          } else {
                            handleSelectProduto(prod)
                            if (!manterAbertoAposSelecao) handleClose()
                          }
                        }}
                        className={`cursor-pointer border-b hover:bg-blue-50 ${
                          index === indiceNavegacao ? "bg-blue-100 border-l-4 border-l-blue-600 font-semibold" : ""
                        }`}
                      >
                        <td className="px-3 py-2 text-sm">{prod.codigo}</td>
                        <td className="px-3 py-2 text-sm">{prod.codigo_barras}</td>
                        <td className="px-3 py-2 text-sm">{prod.descricao}</td>
                        <td className="px-3 py-2 text-sm text-center">{prod.unidade_medida || "UN"}</td>
                        <td className="px-3 py-2 text-sm text-right">{Number(prod.estoque_atual || 0).toFixed(2)}</td>
                        <td className="px-3 py-2 text-sm text-right">R$ {Number(prod.preco_custo || 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center border-t pt-3">
            <p className="text-sm text-muted-foreground">
              Enter: Buscar/Selecionar | Setas: Navegar | Click: Selecionar | ESC: Fechar
              {produtos.length > 0 && (
                <span className="ml-2 font-semibold text-blue-600">
                  | {produtos.length} produto(s) encontrado(s)
                </span>
              )}
            </p>
            <Button variant="outline" onClick={handleClose}>
              Fechar (ESC)
            </Button>
          </div>
        </div>
      </DialogContent>

      {/* Dialog de Quantidade */}
      <Dialog open={dialogQuantidadeAberto} onOpenChange={(open) => {
        if (!open) {
          setDialogQuantidadeAberto(false)
          setProdutoSelecionado(null)
        }
      }}>
        <DialogContent className="max-w-md" onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault()
            confirmarQuantidade()
          } else if (e.key === "Escape") {
            setDialogQuantidadeAberto(false)
            setProdutoSelecionado(null)
          }
        }}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-5 w-5 text-blue-600" />
              Informe a Quantidade
            </DialogTitle>
            <DialogDescription>
              Digite a quantidade e pressione Enter para confirmar
            </DialogDescription>
          </DialogHeader>
          
          {produtoSelecionado && (
            <div className="space-y-4">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="font-semibold text-sm">{produtoSelecionado.descricao}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Codigo: {produtoSelecionado.codigo} | EAN: {produtoSelecionado.codigo_barras || "-"}
                </p>
                <p className="text-xs text-muted-foreground">
                  Estoque: {Number(produtoSelecionado.estoque_atual || 0).toFixed(2)} | 
                  Preco: R$ {Number(produtoSelecionado.preco_custo || 0).toFixed(2)}
                </p>
              </div>
              
              <div>
                <Label className="text-sm font-medium">Quantidade</Label>
                <Input
                  ref={inputQuantidadeRef}
                  type="number"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  min={0.001}
                  step={1}
                  className="mt-1 text-2xl font-bold text-center h-14"
                  autoFocus
                />
              </div>
            </div>
          )}
          
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => {
              setDialogQuantidadeAberto(false)
              setProdutoSelecionado(null)
            }}>
              Cancelar
            </Button>
            <Button onClick={confirmarQuantidade} className="bg-blue-600 hover:bg-blue-700">
              Confirmar (Enter)
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
