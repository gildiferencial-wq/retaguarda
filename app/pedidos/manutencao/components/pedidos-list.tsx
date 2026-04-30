"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Card } from "@/components/ui/card"

interface Pedido {
  id: string
  numero_pedido?: string
  codigo?: string
  data_pedido: string
  prev_entrega?: string
  previsao_entrega?: string
  valor_total?: number
  valor_liquido?: number
  quantidade_itens?: number
  situacao?: string
  origem?: string
  clientes?: { nome_razao_social: string }
  representantes?: { nome: string }
}

interface PedidosListProps {
  pedidos: Pedido[]
  pedidoSelecionadoId?: string
}

export function PedidosList({ pedidos, pedidoSelecionadoId }: PedidosListProps) {
  useBlockBrowserKeys()
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const selectedRowRef = useRef<HTMLTableRowElement>(null)

  // Encontrar índice do pedido selecionado
  const selectedIndex = pedidos.findIndex(p => p.id.toString() === pedidoSelecionadoId)

  // Navegar com setas
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault()
        
        let newIndex = selectedIndex
        if (e.key === "ArrowDown" && selectedIndex < pedidos.length - 1) {
          newIndex = selectedIndex + 1
        } else if (e.key === "ArrowUp" && selectedIndex > 0) {
          newIndex = selectedIndex - 1
        }

        if (newIndex !== selectedIndex && pedidos[newIndex]) {
          router.push(`/pedidos/manutencao?pedidoSelecionado=${pedidos[newIndex].id}`)
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [selectedIndex, pedidos, router])

  // Scroll para o item selecionado
  useEffect(() => {
    if (selectedRowRef.current) {
      selectedRowRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" })
    }
  }, [pedidoSelecionadoId])

  const handleRowClick = (pedidoId: string) => {
    router.push(`/pedidos/manutencao?pedidoSelecionado=${pedidoId}`)
  }

  return (
    <Card className="flex-shrink-0 border-blue-200 shadow-md" style={{ height: '35%' }}>
      <div ref={containerRef} className="h-full overflow-auto" tabIndex={0}>
        <table className="w-full">
          <thead className="sticky top-0 z-10 border-b-2 border-blue-300 bg-blue-100">
            <tr>
              <th className="px-3 py-2 text-left text-xs font-bold text-slate-900">Pedido</th>
              <th className="px-3 py-2 text-left text-xs font-bold text-slate-900">Cliente</th>
              <th className="px-3 py-2 text-left text-xs font-bold text-slate-900">Dt Pedido</th>
              <th className="px-3 py-2 text-left text-xs font-bold text-slate-900">Prev. Entrega</th>
              <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Valor Pedido</th>
              <th className="px-3 py-2 text-right text-xs font-bold text-slate-900">Qtde Itens</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {pedidos.map((pedido, index) => {
              const isSelected = pedido.id.toString() === pedidoSelecionadoId
              return (
                <tr
                  key={pedido.id}
                  ref={isSelected ? selectedRowRef : null}
                  onClick={() => handleRowClick(pedido.id.toString())}
                  className={`cursor-pointer transition-colors ${
                    isSelected 
                      ? "bg-blue-600 text-white hover:bg-blue-700" 
                      : index % 2 === 0 
                        ? "bg-white hover:bg-blue-50" 
                        : "bg-slate-50 hover:bg-blue-50"
                  }`}
                >
                  <td className={`px-3 py-2 text-xs font-medium ${isSelected ? "text-white" : "text-slate-900"}`}>
                    {pedido.numero_pedido || pedido.codigo}
                  </td>
                  <td className={`px-3 py-2 text-xs ${isSelected ? "text-white" : "text-slate-700"}`}>
                    {pedido.clientes?.nome_razao_social || "-"}
                  </td>
                  <td className={`px-3 py-2 text-xs ${isSelected ? "text-white" : "text-slate-600"}`}>
                    {new Date(pedido.data_pedido).toLocaleDateString("pt-BR")}
                  </td>
                  <td className={`px-3 py-2 text-xs ${isSelected ? "text-white" : "text-slate-600"}`}>
                    {pedido.prev_entrega || pedido.previsao_entrega 
                      ? new Date(pedido.prev_entrega || pedido.previsao_entrega!).toLocaleDateString("pt-BR") 
                      : "-"}
                  </td>
                  <td className={`px-3 py-2 text-right text-xs font-medium ${isSelected ? "text-white" : "text-slate-900"}`}>
                    {(pedido.valor_total || pedido.valor_liquido)?.toFixed(2) || "0.00"}
                  </td>
                  <td className={`px-3 py-2 text-right text-xs ${isSelected ? "text-white" : "text-slate-600"}`}>
                    {pedido.quantidade_itens || 0}
                  </td>
                </tr>
              )
            })}
            {pedidos.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-500">
                  Nenhum pedido encontrado
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
