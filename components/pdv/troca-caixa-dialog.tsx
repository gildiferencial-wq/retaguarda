"use client"

import React from "react"

import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Trash2, Package, AlertTriangle, CheckCircle } from "lucide-react"
import { beepSucesso, beepErro } from "@/hooks/use-beep"
import { getDataBrasil } from "@/lib/utils"

interface ProdutoTroca {
  id: string
  codigo: string
  descricao: string
  preco: number
  quantidade: number
  emOrdem: boolean // true = perfeita ordem (volta estoque), false = danificado
}

interface TrocaCaixaDialogProps {
  open: boolean
  onClose: () => void
  empresaId: string
  filialId?: string
  operadorId?: string
  onAplicarDesconto: (valorDesconto: number, produtosTroca: ProdutoTroca[]) => void
}

export function TrocaCaixaDialog({
  open,
  onClose,
  empresaId,
  filialId,
  operadorId,
  onAplicarDesconto,
}: TrocaCaixaDialogProps) {
  const [codigoBarras, setCodigoBarras] = useState("")
  const [produtosTroca, setProdutosTroca] = useState<ProdutoTroca[]>([])
  const [produtoEncontrado, setProdutoEncontrado] = useState<any>(null)
  const [showPerguntaOrdem, setShowPerguntaOrdem] = useState(false)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  const valorTotalTroca = produtosTroca.reduce((acc, p) => acc + (p.preco * p.quantidade), 0)

  useEffect(() => {
    if (open && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!open) return

      // ESC - Fechar
      if (e.key === "Escape") {
        e.preventDefault()
        if (showPerguntaOrdem) {
          setShowPerguntaOrdem(false)
          setProdutoEncontrado(null)
        } else {
          onClose()
        }
        return
      }

      // Se está na pergunta de ordem
      if (showPerguntaOrdem && produtoEncontrado) {
        if (e.key.toUpperCase() === "S") {
          e.preventDefault()
          confirmarProduto(true) // Sim, em ordem
          return
        }
        if (e.key.toUpperCase() === "N") {
          e.preventDefault()
          confirmarProduto(false) // Não, danificado
          return
        }
      }

      // F - Finalizar e aplicar desconto
      if (e.key.toUpperCase() === "F" && !showPerguntaOrdem && produtosTroca.length > 0) {
        e.preventDefault()
        finalizarTroca()
        return
      }
    }

    window.addEventListener("keydown", handleKeyDown, true)
    return () => window.removeEventListener("keydown", handleKeyDown, true)
  }, [open, showPerguntaOrdem, produtoEncontrado, produtosTroca])

  const buscarProduto = async () => {
    if (!codigoBarras.trim()) return

    setLoading(true)
    const termoBusca = codigoBarras.trim()
    
    try {
      // Primeiro: Buscar por código de barras ou código interno (busca exata)
      let { data: produto, error } = await supabase
        .from("produtos")
        .select("id, codigo, descricao, preco_venda, codigo_barras")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`codigo_barras.eq.${termoBusca},codigo.eq.${termoBusca}`)
        .maybeSingle()
      
      // Se não encontrou, tentar busca parcial pelo código
      if (!produto && !error) {
        const { data: produtos } = await supabase
          .from("produtos")
          .select("id, codigo, descricao, preco_venda, codigo_barras")
          .eq("empresa_id", empresaId)
          .eq("ativo", true)
          .or(`codigo_barras.ilike.%${termoBusca}%,codigo.ilike.%${termoBusca}%`)
          .limit(1)
        
        if (produtos && produtos.length > 0) {
          produto = produtos[0]
        }
      }

      if (error) throw error

      if (!produto) {
        beepErro() // Bip de erro
        alert("Produto não encontrado!")
        setCodigoBarras("")
        inputRef.current?.focus()
        return
      }

      // Verificar se já está na lista
      const jaExiste = produtosTroca.find(p => p.id === produto.id)
      if (jaExiste) {
        beepErro()
        alert("Este produto já está na lista de troca!")
        setCodigoBarras("")
        inputRef.current?.focus()
        return
      }

      // Buscar preço de oferta se existir
      let precoFinal = produto.preco_venda
      const hoje = getDataBrasil().split("T")[0]
      
      const { data: ofertaData } = await supabase
        .from("tabelas_precos_itens")
        .select(`
          preco,
          preco_oferta,
          tabelas_precos!inner (
            id,
            pdv_caixa,
            ativo,
            usar_periodo,
            data_inicio,
            data_fim
          )
        `)
        .eq("produto_id", produto.id)
        .eq("tabelas_precos.pdv_caixa", true)
        .eq("tabelas_precos.ativo", true)
      
      if (ofertaData && ofertaData.length > 0) {
        for (const oferta of ofertaData) {
          const tabela = oferta.tabelas_precos as any
          let vigente = false
          
          if (!tabela.usar_periodo) {
            vigente = true
          } else {
            const dataInicio = tabela.data_inicio
            const dataFim = tabela.data_fim
            if (dataInicio && dataFim) {
              vigente = hoje >= dataInicio && hoje <= dataFim
            } else if (dataInicio && !dataFim) {
              vigente = hoje >= dataInicio
            } else if (!dataInicio && dataFim) {
              vigente = hoje <= dataFim
            }
          }
          
          const precoOferta = oferta.preco || oferta.preco_oferta || 0
          if (vigente && precoOferta > 0) {
            precoFinal = precoOferta
            break
          }
        }
      }

      beepSucesso() // Bip de sucesso
      setProdutoEncontrado({ ...produto, preco_final: precoFinal })
      setShowPerguntaOrdem(true)
    } catch (err) {
      console.error("[v0] Erro ao buscar produto:", err)
      beepErro()
      alert("Erro ao buscar produto")
    } finally {
      setLoading(false)
    }
  }

  const confirmarProduto = async (emOrdem: boolean) => {
    if (!produtoEncontrado) return

    // Usar preço de oferta se disponível, senão usa preço de venda
    const precoAplicar = produtoEncontrado.preco_final || produtoEncontrado.preco_venda

    const novoProduto: ProdutoTroca = {
      id: produtoEncontrado.id,
      codigo: produtoEncontrado.codigo || produtoEncontrado.codigo_barras,
      descricao: produtoEncontrado.descricao,
      preco: precoAplicar,
      quantidade: 1,
      emOrdem: emOrdem,
    }

    setProdutosTroca([...produtosTroca, novoProduto])

    if (emOrdem && filialId) {
      // Em ordem: fazer entrada no estoque via API (registra estoque_filiais + estoque_historico + produtos.estoque_atual)
      try {
        await fetch("/api/estoque/movimentar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            produto_id: produtoEncontrado.id,
            quantidade: 1,
            filial_id: filialId,
            tipo: "TROCA_ENTRADA",
            observacao: `Troca de mercadoria - Em perfeita ordem para revenda`,
          }),
        })
      } catch (_err) {
        void _err // Nao bloquear a troca se falhar a entrada de estoque
      }
    } else if (!emOrdem) {
      // Danificado: gravar na tabela produtos_avariados para tratamento posterior
      try {
        await supabase.from("produtos_avariados").insert({
          empresa_id: empresaId,
          filial_id: filialId || null,
          produto_id: produtoEncontrado.id,
          codigo: produtoEncontrado.codigo || produtoEncontrado.codigo_barras,
          descricao: produtoEncontrado.descricao,
          quantidade: 1,
          preco_unitario: precoAplicar,
          motivo: "TROCA_DANIFICADO",
          observacao: "Produto recebido em troca - Nao esta em condicao de revenda",
          operador: operadorId || null,
          status: "PENDENTE",
        })
      } catch (_err) {
        void _err // Nao bloquear a troca se falhar o registro
      }
    }

    // Limpar e voltar para input
    setProdutoEncontrado(null)
    setShowPerguntaOrdem(false)
    setCodigoBarras("")
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  const removerProduto = (index: number) => {
    setProdutosTroca(produtosTroca.filter((_, i) => i !== index))
  }

  const alterarQuantidade = (index: number, novaQtd: number) => {
    if (novaQtd <= 0) return
    const novos = [...produtosTroca]
    novos[index].quantidade = novaQtd
    setProdutosTroca(novos)
  }

  const finalizarTroca = () => {
    if (produtosTroca.length === 0) {
      alert("Adicione pelo menos um produto para troca")
      return
    }

    // Aplicar o valor total como desconto
    onAplicarDesconto(valorTotalTroca, produtosTroca)
    
    // Limpar e fechar
    setProdutosTroca([])
    setCodigoBarras("")
    onClose()
  }

  const handleKeyDownInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault()
      buscarProduto()
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl !bg-white dark:!bg-slate-900 border-2 border-orange-500 shadow-2xl [&]:bg-white">
        <DialogHeader className="bg-gradient-to-r from-orange-500 to-orange-600 -mx-6 -mt-6 px-6 py-4 rounded-t-lg">
          <DialogTitle className="flex items-center gap-2 text-white">
            <Package className="h-5 w-5" />
            Troca de Produtos (Alt+T)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Pergunta sobre condição do produto */}
          {showPerguntaOrdem && produtoEncontrado ? (
            <div className="p-6 bg-muted rounded-lg text-center space-y-4">
              <div className="text-lg font-medium">
                {produtoEncontrado.descricao}
              </div>
              <div className="text-2xl font-bold text-primary">
                R$ {(produtoEncontrado.preco_final || produtoEncontrado.preco_venda).toFixed(2).replace(".", ",")}
                {produtoEncontrado.preco_final && produtoEncontrado.preco_final < produtoEncontrado.preco_venda && (
                  <span className="ml-2 text-sm text-green-600 font-normal">(OFERTA)</span>
                )}
              </div>
              <div className="text-lg mt-4">
                O produto está em perfeita ordem para revenda?
              </div>
              <div className="flex justify-center gap-4 mt-4">
                <Button
                  size="lg"
                  variant="default"
                  className="bg-green-600 hover:bg-green-700"
                  onClick={() => confirmarProduto(true)}
                >
                  <CheckCircle className="h-5 w-5 mr-2" />
                  (S) Sim - Volta ao Estoque
                </Button>
                <Button
                  size="lg"
                  variant="destructive"
                  onClick={() => confirmarProduto(false)}
                >
                  <AlertTriangle className="h-5 w-5 mr-2" />
                  (N) Não - Danificado
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Input de código de barras */}
              <div className="flex gap-2">
                <div className="flex-1">
                  <Label htmlFor="codigo">Digite o código de barras</Label>
                  <Input
                    ref={inputRef}
                    id="codigo"
                    value={codigoBarras}
                    onChange={(e) => setCodigoBarras(e.target.value)}
                    onKeyDown={handleKeyDownInput}
                    placeholder="Código de barras ou código interno"
                    autoFocus
                  />
                </div>
                <Button 
                  onClick={buscarProduto} 
                  disabled={loading || !codigoBarras.trim()}
                  className="mt-6"
                >
                  Buscar
                </Button>
              </div>

              {/* Lista de produtos para troca */}
              {produtosTroca.length > 0 && (
                <div className="border rounded-lg overflow-hidden max-h-[200px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[70px]">Código</TableHead>
                        <TableHead className="w-[180px]">Descrição</TableHead>
                        <TableHead className="text-center w-[60px]">Qtd</TableHead>
                        <TableHead className="text-right w-[80px]">Preço</TableHead>
                        <TableHead className="text-center w-[100px]">Condição</TableHead>
                        <TableHead className="w-[40px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {produtosTroca.map((produto, index) => (
                        <TableRow key={index}>
                          <TableCell className="font-mono text-sm">{produto.codigo}</TableCell>
                          <TableCell className="max-w-[180px] truncate" title={produto.descricao}>{produto.descricao}</TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min="1"
                              value={produto.quantidade}
                              onChange={(e) => alterarQuantidade(index, parseInt(e.target.value) || 1)}
                              className="w-14 text-center h-7 text-sm"
                            />
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            R$ {(produto.preco * produto.quantidade).toFixed(2).replace(".", ",")}
                          </TableCell>
                          <TableCell className="text-center">
                            {produto.emOrdem ? (
                              <Badge variant="default" className="bg-green-600 text-xs px-1.5">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Ordem
                              </Badge>
                            ) : (
                              <Badge variant="destructive" className="text-xs px-1.5">
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                Danificado
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => removerProduto(index)}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Total e botões - sempre visível */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t bg-white dark:bg-slate-900">
                <div className="text-base sm:text-lg whitespace-nowrap">
                  Total da Troca: 
                  <span className="font-bold text-primary ml-2">
                    R$ {valorTotalTroca.toFixed(2).replace(".", ",")}
                  </span>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <Button variant="outline" onClick={onClose} size="sm">
                    (ESC) Cancelar
                  </Button>
                  <Button 
                    onClick={finalizarTroca}
                    disabled={produtosTroca.length === 0}
                    className="bg-green-600 hover:bg-green-700"
                    size="sm"
                  >
                    (F) Aplicar como Desconto
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
