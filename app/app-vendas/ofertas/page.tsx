"use client"

import { useEffect, useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, TrendingUp, Package, ChevronLeft, ChevronRight } from "lucide-react"
import Link from "next/link"

interface ComposicaoItem {
  quantidade: number
  produto_id: string
  produtos: {
    id: string
    codigo: string
    descricao: string
    imagens: string[] | null
    imagem_url: string | null
  }
}

interface Composicao {
  id: number
  codigo: string
  nome: string
  descricao: string
  imagem_principal: string | null
  valor_total_original: number
  desconto_percentual: number
  valor_final: number
  destaque: boolean
  composicoes_itens: ComposicaoItem[]
}

export default function OfertasPage() {
  const [composicoes, setComposicoes] = useState<Composicao[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCombo, setSelectedCombo] = useState<Composicao | null>(null)
  const carouselRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadComposicoes()
  }, [])

  async function loadComposicoes() {
    const supabase = createClient()

    const repData = localStorage.getItem("representante_app")
    if (!repData) {
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from("composicoes")
      .select(`
        *,
        composicoes_itens(
          quantidade,
          produto_id,
          produtos(id, codigo, descricao, imagens, imagem_url)
        )
      `)
      .eq("ativa", true)
      .order("destaque", { ascending: false })
      .order("created_at", { ascending: false })

    if (data) {
      setComposicoes(data as any)
      // Seleciona o primeiro combo como padrao
      if (data.length > 0) {
        setSelectedCombo(data[0] as any)
      }
    }

    setLoading(false)
  }

  function scrollCarousel(direction: "left" | "right") {
    if (carouselRef.current) {
      const scrollAmount = 280
      carouselRef.current.scrollBy({
        left: direction === "left" ? -scrollAmount : scrollAmount,
        behavior: "smooth"
      })
    }
  }

  function selectComboByIndex(index: number) {
    if (composicoes[index]) {
      setSelectedCombo(composicoes[index])
    }
  }

  if (loading) {
    return (
      <div className="h-dvh flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="h-dvh flex flex-col bg-gray-50 overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b flex-shrink-0">
        <div className="px-4 py-3">
          <div className="flex items-center gap-3">
            <Link href="/app-vendas/dashboard">
              <Button variant="ghost" size="icon" className="shrink-0">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-lg font-bold">Ofertas e Combos</h1>
              <p className="text-xs text-muted-foreground">Promocoes especiais para seus clientes</p>
            </div>
          </div>
        </div>
      </header>

      {/* Conteudo Principal */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {composicoes.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-4">
            <div className="text-center">
              <TrendingUp className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg text-muted-foreground">Nenhuma oferta disponivel no momento</p>
            </div>
          </div>
        ) : (
          <>
            {/* Carrossel Horizontal de Combos */}
            <div className="flex-shrink-0 bg-white border-b py-4">
              <div className="px-4 mb-2">
                <h2 className="text-sm font-semibold text-muted-foreground">Selecione um combo:</h2>
              </div>
              
              <div className="relative">
                {/* Botao Esquerda */}
                <button 
                  onClick={() => scrollCarousel("left")}
                  className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50 border"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                {/* Carrossel */}
                <div 
                  ref={carouselRef}
                  className="flex gap-4 overflow-x-auto scrollbar-hide px-14 snap-x snap-mandatory"
                  style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
                >
                  {composicoes.map((combo, index) => {
                    const isSelected = selectedCombo?.id === combo.id
                    const imagem = combo.imagem_principal || combo.composicoes_itens[0]?.produtos?.imagens?.[0] || combo.composicoes_itens[0]?.produtos?.imagem_url
                    
                    return (
                      <div 
                        key={combo.id}
                        onClick={() => setSelectedCombo(combo)}
                        className={`flex-shrink-0 w-[200px] snap-center cursor-pointer transition-all ${
                          isSelected ? "scale-105" : "opacity-70 hover:opacity-100"
                        }`}
                      >
                        <div className={`relative rounded-xl overflow-hidden shadow-md ${
                          isSelected ? "ring-2 ring-primary ring-offset-2" : ""
                        }`}>
                          {/* Imagem do Combo */}
                          <div className="relative h-[140px]">
                            {imagem ? (
                              <img 
                                src={imagem} 
                                alt={combo.nome}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-purple-100 to-purple-200 flex items-center justify-center">
                                <Package className="h-12 w-12 text-purple-400" />
                              </div>
                            )}
                            
                            {/* Tarja com nome do combo */}
                            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                              <p className="text-white font-bold text-sm truncate">{combo.nome}</p>
                              {combo.destaque && (
                                <Badge className="bg-orange-500 text-white text-[10px] mt-1">
                                  Destaque
                                </Badge>
                              )}
                            </div>

                            {/* Badge de desconto */}
                            {combo.desconto_percentual > 0 && (
                              <div className="absolute top-2 right-2">
                                <Badge className="bg-green-500 text-white font-bold">
                                  -{combo.desconto_percentual}%
                                </Badge>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Botao Direita */}
                <button 
                  onClick={() => scrollCarousel("right")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 bg-white shadow-lg rounded-full flex items-center justify-center hover:bg-gray-50 border"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Detalhes do Combo Selecionado */}
            {selectedCombo && (
              <div className="flex-1 overflow-auto p-4">
                <Card className="overflow-hidden">
                  {selectedCombo.destaque && (
                    <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white py-2 px-4 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4" />
                      <span className="font-semibold text-sm">Oferta em Destaque</span>
                    </div>
                  )}

                  <div className="p-4">
                    <div className="mb-4">
                      <Badge variant="outline" className="mb-2">
                        {selectedCombo.codigo}
                      </Badge>
                      <h3 className="text-xl font-bold">{selectedCombo.nome}</h3>
                      {selectedCombo.descricao && (
                        <p className="text-sm text-muted-foreground mt-1">{selectedCombo.descricao}</p>
                      )}
                    </div>

                    {/* Produtos inclusos */}
                    <div className="mb-4">
                      <p className="text-sm font-semibold mb-3">Produtos inclusos:</p>
                      <div className="grid grid-cols-2 gap-3">
                        {selectedCombo.composicoes_itens.map((item, idx) => {
                          const imagem = item.produtos?.imagens?.[0] || item.produtos?.imagem_url

                          return (
                            <div key={idx} className="border rounded-lg overflow-hidden bg-white">
                              <div className="relative h-24">
                                {imagem ? (
                                  <img
                                    src={imagem}
                                    alt={item.produtos?.descricao}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
                                    <Package className="h-8 w-8 text-gray-400" />
                                  </div>
                                )}
                                {/* Tarja com nome do produto */}
                                <div className="absolute bottom-0 left-0 right-0 bg-black/70 px-2 py-1">
                                  <p className="text-white text-[10px] font-medium truncate">
                                    {item.produtos?.descricao}
                                  </p>
                                </div>
                              </div>
                              <div className="p-2 text-center">
                                <p className="text-xs text-muted-foreground">Qtd: {item.quantidade}</p>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Precos */}
                    <div className="border-t pt-4">
                      <div className="flex items-baseline gap-2 mb-1">
                        <span className="text-sm text-muted-foreground line-through">
                          R$ {selectedCombo.valor_total_original?.toFixed(2) || "0.00"}
                        </span>
                        {selectedCombo.desconto_percentual > 0 && (
                          <Badge className="bg-green-500">-{selectedCombo.desconto_percentual}%</Badge>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-2xl font-bold text-primary">
                            R$ {selectedCombo.valor_final?.toFixed(2) || "0.00"}
                          </p>
                          {selectedCombo.valor_total_original > selectedCombo.valor_final && (
                            <p className="text-sm text-green-600">
                              Economize R$ {(selectedCombo.valor_total_original - selectedCombo.valor_final).toFixed(2)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
