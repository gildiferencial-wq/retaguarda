"use client"

import { useEffect, useState, Suspense } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Loader2, Printer, ArrowLeft } from "lucide-react"
import Link from "next/link"

interface Romaneio {
  id: number
  numero_romaneio: number
  motorista_nome: string | null
  total_paradas: number
  peso_total: number
  valor_total: number
  data_romaneio: string
  created_at?: string
}

interface RomaneioPedido {
  id: number
  pedido_id: number
  cliente_nome: string
  cliente_endereco: string
  cliente_cidade: string
  cliente_cep: string
  peso_kg: number
  valor_total: number
  ordem_entrega: number
  pedidos: {
    numero_pedido: number
  }
}

interface ProdutoAgrupado {
  produto_id: string
  codigo: string
  descricao: string
  quantidade_total: number
  peso_total: number
  pedidos: number[]
}

interface ItemPedido {
  pedido_id: number
  numero_pedido: number
  cliente_nome: string
  produto_codigo: string
  produto_descricao: string
  quantidade: number
  endereco_produto?: string
}

function ImprimirRomaneioContent() {
  const params = useParams()
  const searchParams = useSearchParams()
  const numeroRomaneio = params.numero as string
  const tipoSeparacao = searchParams.get("tipo") || "por_pedido"
  
  const [loading, setLoading] = useState(true)
  const [romaneio, setRomaneio] = useState<Romaneio | null>(null)
  const [pedidos, setPedidos] = useState<RomaneioPedido[]>([])
  const [produtosAgrupados, setProdutosAgrupados] = useState<ProdutoAgrupado[]>([])
  const [itensPorPedido, setItensPorPedido] = useState<Map<number, ItemPedido[]>>(new Map())

  useEffect(() => {
    loadData()
  }, [numeroRomaneio])

  async function loadData() {
    const supabase = createClient()
    
    // Buscar romaneio
    const { data: romaneioData } = await supabase
      .from("romaneios")
      .select("*")
      .eq("numero_romaneio", parseInt(numeroRomaneio))
      .single()
    
    if (romaneioData) {
      setRomaneio(romaneioData)
      
      // Buscar pedidos do romaneio
      const { data: pedidosData } = await supabase
        .from("romaneios_pedidos")
        .select(`
          *,
          pedidos (numero_pedido)
        `)
        .eq("romaneio_id", romaneioData.id)
        .order("ordem_entrega")
      
      if (pedidosData) {
        setPedidos(pedidosData as RomaneioPedido[])
        
        // Se for separação por produto, agrupar produtos
        if (tipoSeparacao === "por_produto") {
          const produtosMap = new Map<string, ProdutoAgrupado>()
          
          for (const pedido of pedidosData) {
            const { data: itens } = await supabase
              .from("pedido_itens")
              .select(`
                quantidade,
                produtos (id, codigo, descricao, peso_kg)
              `)
              .eq("pedido_id", pedido.pedido_id)
            
            if (itens) {
              for (const item of itens as any[]) {
                const key = item.produtos.id
                if (produtosMap.has(key)) {
                  const existing = produtosMap.get(key)!
                  existing.quantidade_total += item.quantidade
                  existing.peso_total += item.quantidade * (item.produtos.peso_kg || 0)
                  if (!existing.pedidos.includes(pedido.pedidos.numero_pedido)) {
                    existing.pedidos.push(pedido.pedidos.numero_pedido)
                  }
                } else {
                  produtosMap.set(key, {
                    produto_id: item.produtos.id,
                    codigo: item.produtos.codigo,
                    descricao: item.produtos.descricao,
                    quantidade_total: item.quantidade,
                    peso_total: item.quantidade * (item.produtos.peso_kg || 0),
                    pedidos: [pedido.pedidos.numero_pedido]
                  })
                }
              }
            }
          }
          
          setProdutosAgrupados(Array.from(produtosMap.values()).sort((a, b) => 
            a.descricao.localeCompare(b.descricao)
          ))
        }
        
        // Se for separação por pedido, buscar itens de cada pedido
        if (tipoSeparacao === "por_pedido" || tipoSeparacao === "por_endereco") {
          const itensMap = new Map<number, ItemPedido[]>()
          
          for (const pedido of pedidosData) {
            const { data: itens } = await supabase
              .from("pedido_itens")
              .select(`
                quantidade,
                produtos (codigo, descricao, endereco)
              `)
              .eq("pedido_id", pedido.pedido_id)
            
            if (itens) {
              itensMap.set(pedido.pedido_id, (itens as any[]).map(item => ({
                pedido_id: pedido.pedido_id,
                numero_pedido: pedido.pedidos.numero_pedido,
                cliente_nome: pedido.cliente_nome,
                produto_codigo: item.produtos.codigo,
                produto_descricao: item.produtos.descricao,
                quantidade: item.quantidade,
                endereco_produto: item.produtos.endereco
              })))
            }
          }
          
          setItensPorPedido(itensMap)
        }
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

  if (!romaneio) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p>Romaneio não encontrado</p>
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
            <h1 className="text-xl font-bold">Romaneio #{romaneio.numero_romaneio}</h1>
            <p className="text-sm text-muted-foreground">
              Tipo: {tipoSeparacao === "por_pedido" ? "Por Pedido" : tipoSeparacao === "por_produto" ? "Por Produto" : "Por Endereço"}
            </p>
          </div>
        </div>
        <Button onClick={imprimir}>
          <Printer className="mr-2 h-4 w-4" />
          Imprimir
        </Button>
      </div>

      {/* PÁGINA 1 - RESUMO DOS PEDIDOS (sempre aparece primeiro) */}
      <div className="p-6 print:p-4">
        <div className="border-2 border-black p-4 mb-6">
          <div className="text-center border-b-2 border-black pb-3 mb-3">
            <h1 className="text-2xl font-bold">ROMANEIO DE ENTREGA #{romaneio.numero_romaneio}</h1>
            <p className="text-sm">Data: {new Date((romaneio.data_romaneio || romaneio.created_at || new Date().toISOString())).toLocaleDateString("pt-BR")}</p>
            {romaneio.motorista_nome && (
              <p className="font-medium">Motorista: {romaneio.motorista_nome}</p>
            )}
          </div>
          
          <div className="grid grid-cols-3 gap-4 text-center mb-4">
            <div className="border p-2">
              <div className="text-sm text-gray-600">Paradas</div>
              <div className="text-2xl font-bold">{romaneio.total_paradas}</div>
            </div>
            <div className="border p-2">
              <div className="text-sm text-gray-600">Peso Total</div>
              <div className="text-2xl font-bold">{romaneio.peso_total?.toFixed(2)} kg</div>
            </div>
            <div className="border p-2">
              <div className="text-sm text-gray-600">Valor Total</div>
              <div className="text-2xl font-bold">R$ {romaneio.valor_total?.toFixed(2)}</div>
            </div>
          </div>
        </div>

        {/* Tabela de Resumo - Pedidos ordenados alfabeticamente */}
        <h2 className="text-lg font-bold mb-2 border-b pb-1">RESUMO DOS PEDIDOS</h2>
        <table className="w-full border-collapse border border-black text-sm mb-6">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-black p-2 text-left">Ordem</th>
              <th className="border border-black p-2 text-left">Pedido</th>
              <th className="border border-black p-2 text-left">Cliente</th>
              <th className="border border-black p-2 text-left">Cidade</th>
              <th className="border border-black p-2 text-left">CEP</th>
              <th className="border border-black p-2 text-right">Peso</th>
              <th className="border border-black p-2 text-right">Valor</th>
              <th className="border border-black p-2 text-center">Entregue</th>
            </tr>
          </thead>
          <tbody>
            {[...pedidos].sort((a, b) => a.cliente_nome.localeCompare(b.cliente_nome)).map((pedido, index) => (
              <tr key={pedido.id}>
                <td className="border border-black p-2">{index + 1}</td>
                <td className="border border-black p-2 font-medium">#{pedido.pedidos.numero_pedido}</td>
                <td className="border border-black p-2">{pedido.cliente_nome}</td>
                <td className="border border-black p-2">{pedido.cliente_cidade}</td>
                <td className="border border-black p-2 font-mono">{pedido.cliente_cep}</td>
                <td className="border border-black p-2 text-right">{pedido.peso_kg?.toFixed(2)} kg</td>
                <td className="border border-black p-2 text-right">R$ {pedido.valor_total?.toFixed(2)}</td>
                <td className="border border-black p-2 text-center">
                  <div className="w-6 h-6 border-2 border-black mx-auto"></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-8 pt-4 border-t-2 border-black">
          <div className="grid grid-cols-2 gap-8">
            <div>
              <p className="text-sm mb-8">Assinatura do Motorista:</p>
              <div className="border-b border-black"></div>
            </div>
            <div>
              <p className="text-sm mb-8">Data/Hora Saída:</p>
              <div className="border-b border-black"></div>
            </div>
          </div>
        </div>
      </div>

      {/* PÁGINAS SEGUINTES - Conforme tipo de separação */}
      
      {/* POR PEDIDO - Uma página por pedido */}
      {tipoSeparacao === "por_pedido" && pedidos.map((pedido) => (
        <div key={pedido.id} className="p-6 print:p-4 print:break-before-page">
          <div className="border-2 border-black p-4">
            <div className="flex justify-between items-start border-b-2 border-black pb-3 mb-3">
              <div>
                <h2 className="text-xl font-bold">PEDIDO #{pedido.pedidos.numero_pedido}</h2>
                <p className="font-medium">{pedido.cliente_nome}</p>
                <p className="text-sm">{pedido.cliente_endereco}</p>
                <p className="text-sm">{pedido.cliente_cidade} - CEP: {pedido.cliente_cep}</p>
              </div>
              <div className="text-right">
                <p className="text-sm">Romaneio #{romaneio.numero_romaneio}</p>
                <p className="text-2xl font-bold">Ordem: {pedido.ordem_entrega}</p>
              </div>
            </div>

            <h3 className="font-bold mb-2">PRODUTOS:</h3>
            <table className="w-full border-collapse border border-black text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 text-left">Código</th>
                  <th className="border border-black p-2 text-left">Descrição</th>
                  <th className="border border-black p-2 text-center">Qtde</th>
                  <th className="border border-black p-2 text-center">Conferido</th>
                </tr>
              </thead>
              <tbody>
                {itensPorPedido.get(pedido.pedido_id)?.map((item, idx) => (
                  <tr key={idx}>
                    <td className="border border-black p-2 font-mono">{item.produto_codigo}</td>
                    <td className="border border-black p-2">{item.produto_descricao}</td>
                    <td className="border border-black p-2 text-center font-bold text-lg">{item.quantidade}</td>
                    <td className="border border-black p-2 text-center">
                      <div className="w-6 h-6 border-2 border-black mx-auto"></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 pt-2 border-t text-right">
              <p className="font-bold">Valor: R$ {pedido.valor_total?.toFixed(2)}</p>
              <p>Peso: {pedido.peso_kg?.toFixed(2)} kg</p>
            </div>
          </div>
        </div>
      ))}

      {/* POR PRODUTO - Produtos agrupados */}
      {tipoSeparacao === "por_produto" && (
        <div className="p-6 print:p-4 print:break-before-page">
          <div className="border-2 border-black p-4">
            <h2 className="text-xl font-bold border-b-2 border-black pb-2 mb-3">
              LISTA DE PRODUTOS - SEPARAÇÃO AGRUPADA
            </h2>
            
            <table className="w-full border-collapse border border-black text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-black p-2 text-left">Código</th>
                  <th className="border border-black p-2 text-left">Descrição</th>
                  <th className="border border-black p-2 text-center">Qtde Total</th>
                  <th className="border border-black p-2 text-center">Peso</th>
                  <th className="border border-black p-2 text-left">Pedidos</th>
                  <th className="border border-black p-2 text-center">Conferido</th>
                </tr>
              </thead>
              <tbody>
                {produtosAgrupados.map((produto, idx) => (
                  <tr key={idx}>
                    <td className="border border-black p-2 font-mono">{produto.codigo}</td>
                    <td className="border border-black p-2">{produto.descricao}</td>
                    <td className="border border-black p-2 text-center font-bold text-lg">{produto.quantidade_total}</td>
                    <td className="border border-black p-2 text-center">{produto.peso_total.toFixed(2)} kg</td>
                    <td className="border border-black p-2 text-xs">
                      {produto.pedidos.map(p => `#${p}`).join(", ")}
                    </td>
                    <td className="border border-black p-2 text-center">
                      <div className="w-6 h-6 border-2 border-black mx-auto"></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* POR ENDEREÇO - Agrupado por localização */}
      {tipoSeparacao === "por_endereco" && (
        <div className="p-6 print:p-4 print:break-before-page">
          <div className="border-2 border-black p-4">
            <h2 className="text-xl font-bold border-b-2 border-black pb-2 mb-3">
              LISTA DE PRODUTOS - SEPARAÇÃO POR ENDEREÇO
            </h2>
            
            {/* Agrupar por endereço do produto */}
            {(() => {
              const porEndereco = new Map<string, ItemPedido[]>()
              itensPorPedido.forEach((itens) => {
                itens.forEach(item => {
                  const endereco = item.endereco_produto || "SEM ENDEREÇO"
                  if (!porEndereco.has(endereco)) {
                    porEndereco.set(endereco, [])
                  }
                  porEndereco.get(endereco)!.push(item)
                })
              })
              
              return Array.from(porEndereco.entries()).sort().map(([endereco, itens]) => (
                <div key={endereco} className="mb-6">
                  <h3 className="font-bold bg-gray-200 p-2 mb-2">{endereco}</h3>
                  <table className="w-full border-collapse border border-black text-sm">
                    <thead>
                      <tr className="bg-gray-100">
                        <th className="border border-black p-2 text-left">Código</th>
                        <th className="border border-black p-2 text-left">Descrição</th>
                        <th className="border border-black p-2 text-center">Qtde</th>
                        <th className="border border-black p-2 text-left">Pedido</th>
                        <th className="border border-black p-2 text-center">OK</th>
                      </tr>
                    </thead>
                    <tbody>
                      {itens.map((item, idx) => (
                        <tr key={idx}>
                          <td className="border border-black p-2 font-mono">{item.produto_codigo}</td>
                          <td className="border border-black p-2">{item.produto_descricao}</td>
                          <td className="border border-black p-2 text-center font-bold">{item.quantidade}</td>
                          <td className="border border-black p-2">#{item.numero_pedido}</td>
                          <td className="border border-black p-2 text-center">
                            <div className="w-5 h-5 border-2 border-black mx-auto"></div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))
            })()}
          </div>
        </div>
      )}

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
            size: A4;
          }
        }
      `}</style>
    </div>
  )
}

export default function ImprimirRomaneioPage() {
  return (
    <Suspense fallback={
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    }>
      <ImprimirRomaneioContent />
    </Suspense>
  )
}
