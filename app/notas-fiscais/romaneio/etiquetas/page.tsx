"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Loader2, Printer, ArrowLeft } from "lucide-react"
import Link from "next/link"

interface Pedido {
  id: number
  numero_pedido: number
  clientes: {
    nome_razao_social: string
    codigo: number
    endereco_entrega: string
    bairro_entrega: string
    cidade_entrega: string
    uf_entrega: string
    cep_entrega: string
    telefone: string
  } | null
}

interface PedidoItem {
  id: number
  quantidade: number
  produtos: {
    codigo: string
    descricao: string
    codigo_barras?: string
  }
}

function EtiquetasContent() {
  const searchParams = useSearchParams()
  const tipo = searchParams.get("tipo") || "endereco"
  const pedidosIds = searchParams.get("pedidos")?.split(",").map(Number) || []
  
  const [loading, setLoading] = useState(true)
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [itens, setItens] = useState<PedidoItem[]>([])

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    if (pedidosIds.length === 0) {
      setLoading(false)
      return
    }

    const supabase = createClient()
    
    // Buscar pedidos
    const { data: pedidosData } = await supabase
      .from("pedidos")
      .select(`
        id,
        numero_pedido,
        clientes (
          nome_razao_social,
          codigo,
          endereco_entrega,
          bairro_entrega,
          cidade_entrega,
          uf_entrega,
          cep_entrega,
          telefone
        )
      `)
      .in("id", pedidosIds)
    
    if (pedidosData) {
      setPedidos(pedidosData as Pedido[])
    }

    // Buscar itens se for etiqueta de produto
    if (tipo === "produto") {
      const { data: itensData } = await supabase
        .from("pedido_itens")
        .select(`
          id,
          quantidade,
          produtos (
            codigo,
            descricao,
            codigo_barras
          )
        `)
        .in("pedido_id", pedidosIds)
      
      if (itensData) {
        setItens(itensData as PedidoItem[])
      }
    }

    setLoading(false)
  }

  function imprimir() {
    window.print()
  }

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div>
      {/* Header - não aparece na impressão */}
      <div className="print:hidden p-4 border-b bg-background flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/notas-fiscais/romaneio">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold">
              Etiquetas de {tipo === "endereco" ? "Entrega" : tipo === "produto" ? "Produto" : "Volume"}
            </h1>
            <p className="text-sm text-muted-foreground">{pedidos.length} pedido(s)</p>
          </div>
        </div>
        <Button onClick={imprimir}>
          <Printer className="mr-2 h-4 w-4" />
          Imprimir
        </Button>
      </div>

      {/* Área de Impressão */}
      <div className="p-4">
        {/* ETIQUETA DE ENDEREÇO/ENTREGA */}
        {tipo === "endereco" && (
          <div className="grid grid-cols-2 gap-4 print:grid-cols-2 print:gap-2">
            {pedidos.map((pedido) => (
              <div 
                key={pedido.id}
                className="border-2 border-black p-4 rounded print:break-inside-avoid print:page-break-inside-avoid"
                style={{ minHeight: "200px" }}
              >
                <div className="text-center border-b border-black pb-2 mb-2">
                  <div className="text-xl font-bold">PEDIDO #{pedido.numero_pedido}</div>
                </div>
                
                <div className="space-y-1">
                  <div className="font-bold text-lg">{pedido.clientes?.nome_razao_social}</div>
                  <div className="text-sm">Cód. Cliente: {pedido.clientes?.codigo}</div>
                  
                  <div className="mt-3 pt-2 border-t border-dashed">
                    <div className="font-medium">{pedido.clientes?.endereco_entrega}</div>
                    <div>{pedido.clientes?.bairro_entrega}</div>
                    <div className="font-bold">
                      {pedido.clientes?.cidade_entrega} - {pedido.clientes?.uf_entrega}
                    </div>
                    <div className="text-lg font-bold mt-1">CEP: {pedido.clientes?.cep_entrega}</div>
                  </div>
                  
                  {pedido.clientes?.telefone && (
                    <div className="mt-2 pt-2 border-t border-dashed">
                      <div className="text-sm">Tel: {pedido.clientes?.telefone}</div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ETIQUETA DE PRODUTO */}
        {tipo === "produto" && (
          <div className="grid grid-cols-3 gap-3 print:grid-cols-3 print:gap-2">
            {itens.map((item, index) => (
              <div 
                key={`${item.id}-${index}`}
                className="border-2 border-black p-3 rounded print:break-inside-avoid"
                style={{ minHeight: "120px" }}
              >
                <div className="text-center">
                  {/* Código de barras simulado */}
                  {item.produtos.codigo_barras ? (
                    <div className="mb-2">
                      <div className="font-mono text-xs tracking-widest bg-black text-white px-2 py-1">
                        {item.produtos.codigo_barras}
                      </div>
                      <div className="flex justify-center my-1">
                        {/* Simulação visual de código de barras */}
                        <div className="flex gap-px">
                          {Array.from({ length: 30 }).map((_, i) => (
                            <div 
                              key={i} 
                              className="bg-black" 
                              style={{ 
                                width: Math.random() > 0.5 ? "2px" : "1px",
                                height: "40px"
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="font-mono text-lg font-bold mb-2">
                      {item.produtos.codigo}
                    </div>
                  )}
                  
                  <div className="text-sm font-medium leading-tight">
                    {item.produtos.descricao}
                  </div>
                  
                  <div className="mt-2 text-2xl font-bold">
                    QTD: {item.quantidade}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ETIQUETA DE VOLUME */}
        {tipo === "volume" && (
          <div className="grid grid-cols-2 gap-4 print:grid-cols-2 print:gap-2">
            {pedidos.map((pedido) => (
              // Gerar 3 volumes por pedido como exemplo
              [1, 2, 3].map((volume) => (
                <div 
                  key={`${pedido.id}-${volume}`}
                  className="border-2 border-black p-4 rounded print:break-inside-avoid"
                  style={{ minHeight: "180px" }}
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="text-sm font-bold">PEDIDO #{pedido.numero_pedido}</div>
                    <div className="text-3xl font-bold border-2 border-black px-3 py-1">
                      {volume}/3
                    </div>
                  </div>
                  
                  <div className="space-y-1">
                    <div className="font-bold">{pedido.clientes?.nome_razao_social}</div>
                    <div className="text-sm">{pedido.clientes?.cidade_entrega} - {pedido.clientes?.uf_entrega}</div>
                    <div className="font-bold">CEP: {pedido.clientes?.cep_entrega}</div>
                  </div>
                  
                  <div className="mt-4 pt-2 border-t border-dashed text-center">
                    <div className="text-xs text-muted-foreground">VOLUME</div>
                    <div className="text-4xl font-black">{volume}</div>
                  </div>
                </div>
              ))
            ))}
          </div>
        )}
      </div>

      {/* Estilos de impressão */}
      <style jsx global>{`
        @media print {
          body {
            margin: 0;
            padding: 0;
          }
          .print\\:hidden {
            display: none !important;
          }
          @page {
            margin: 10mm;
          }
        }
      `}</style>
    </div>
  )
}

export default function EtiquetasPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    }>
      <EtiquetasContent />
    </Suspense>
  )
}
