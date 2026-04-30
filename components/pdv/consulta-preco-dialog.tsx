"use client"

import type React from "react"

import { Button } from "@/components/ui/button"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Search } from "lucide-react"

export function ConsultaPrecoDialog({
  open,
  onClose,
  empresaId,
  onAdicionarProduto,
}: {
  open: boolean
  onClose: () => void
  empresaId: string
  onAdicionarProduto?: (produto: any, quantidade: number) => void
}) {
  const [termoBusca, setTermoBusca] = useState("")
  const [produtos, setProdutos] = useState<any[]>([])
  const [produtoSelecionado, setProdutoSelecionado] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [indiceNavegacao, setIndiceNavegacao] = useState(0)

  const buscarProdutos = async () => {
    if (!termoBusca.trim()) return

    setLoading(true)
    const supabase = createClient()

    try {
      // Primeiro verificar se eh busca exata (codigo/codigo_barras)
      const termoBuscaLimpo = termoBusca.trim()
      
      // Buscar sem limite para permitir pesquisa em todo o cadastro
      // Ordenar por descricao para facilitar navegacao
      const { data, error } = await supabase
        .from("produtos")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("disponivel_pdv", true)
        .eq("ativo", true)
        .or(`codigo.eq.${termoBuscaLimpo},codigo_barras.eq.${termoBuscaLimpo},descricao.ilike.%${termoBuscaLimpo}%`)
        .order("descricao", { ascending: true })
        .limit(500) // Limite maior para cobrir a maioria dos casos

      if (error || !data || data.length === 0) {
        alert("Nenhum produto encontrado!")
        setProdutos([])
        setProdutoSelecionado(null)
        return
      }

      setProdutos(data)
      setProdutoSelecionado(data[0])
      setIndiceNavegacao(0)
    } catch (err) {
      console.error("[v0] Erro ao buscar produtos:", err)
      alert("Erro ao buscar produtos")
    } finally {
      setLoading(false)
    }
  }

  const handleAdicionarProduto = () => {
    if (!produtoSelecionado) return

    if (onAdicionarProduto) {
      onAdicionarProduto(produtoSelecionado, 1)
      handleClose()
    }
  }

  const handleClose = () => {
    setTermoBusca("")
    setProdutos([])
    setProdutoSelecionado(null)
    setIndiceNavegacao(0)
    onClose()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      handleClose()
    } else if (e.key === "Enter" && produtoSelecionado) {
      e.preventDefault()
      handleAdicionarProduto()
    } else if (e.key === "ArrowDown" && produtos.length > 0) {
      e.preventDefault()
      const novoIndice = indiceNavegacao < produtos.length - 1 ? indiceNavegacao + 1 : indiceNavegacao
      setIndiceNavegacao(novoIndice)
      setProdutoSelecionado(produtos[novoIndice])
    } else if (e.key === "ArrowUp" && produtos.length > 0) {
      e.preventDefault()
      const novoIndice = indiceNavegacao > 0 ? indiceNavegacao - 1 : indiceNavegacao
      setIndiceNavegacao(novoIndice)
      setProdutoSelecionado(produtos[novoIndice])
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[85vh] overflow-hidden flex flex-col" onKeyDown={handleKeyDown}>
        <DialogHeader>
          <DialogTitle>Consulta de Produtos (F4)</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          <div className="flex gap-2">
            <div className="flex-1">
              <Label className="text-[#003366] font-semibold">Código ou Descrição do Produto</Label>
              <Input
                value={termoBusca}
                onChange={(e) => setTermoBusca(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && buscarProdutos()}
                placeholder="Digite código, código de barras ou parte da descrição"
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
                      <th className="px-3 py-2 text-left text-sm font-semibold w-24">Código</th>
                      <th className="px-3 py-2 text-left text-sm font-semibold">Descrição</th>
                      <th className="px-3 py-2 text-right text-sm font-semibold w-28">Preço</th>
                      <th className="px-3 py-2 text-center text-sm font-semibold w-20">Estoque</th>
                      <th className="px-3 py-2 text-center text-sm font-semibold w-16">Un.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {produtos.map((prod, index) => (
                      <tr
                        key={prod.id}
                        onClick={() => {
                          setProdutoSelecionado(prod)
                          setIndiceNavegacao(index)
                        }}
                        className={`cursor-pointer border-b hover:bg-blue-50 ${
                          index === indiceNavegacao ? "bg-blue-100 border-l-4 border-l-blue-600 font-semibold" : ""
                        }`}
                      >
                        <td className="px-3 py-2 text-sm">{prod.codigo}</td>
                        <td className="px-3 py-2 text-sm">{prod.descricao}</td>
                        <td className="px-3 py-2 text-sm text-right font-semibold text-green-700">
                          R${" "}
                          {(prod.preco_oferta && prod.preco_oferta < prod.preco_venda
                            ? prod.preco_oferta
                            : prod.preco_venda
                          ).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-sm text-center">{prod.estoque_atual.toFixed(3)}</td>
                        <td className="px-3 py-2 text-sm text-center">{prod.unidade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center border-t pt-3">
            <p className="text-sm text-gray-600">
              Enter: Buscar | Setas: Navegar | ENTER: Vender | ESC: Fechar
              {produtos.length > 0 && (
                <span className="ml-2 font-semibold text-blue-600">
                  | Encontrados: {produtos.length} produto(s)
                  {produtos.length === 500 && " (limite de exibicao - refine sua busca)"}
                </span>
              )}
            </p>
            <Button variant="outline" onClick={handleClose}>
              Fechar (ESC)
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
