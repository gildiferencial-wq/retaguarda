"use client"

import React from "react"
import { TableRow, TableCell } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Pencil } from "lucide-react"

interface Movimento {
  id: string
  tipo: string
  categoria: string
  valor: number
  origem: string
  destino: string
  descricao: string
  observacao: string
  documento: string
  data_movimento: string
  hora_movimento: string
  conferido: boolean
  local_cobranca_id?: string
}

interface Props {
  movimentos: Movimento[]
  isAdmin?: boolean
  onEditarLocal?: (movimento: Movimento) => void
}

// Componente para renderizar movimentos agrupados por forma de pagamento
export default function MovimentosAgrupados({ movimentos, isAdmin = false, onEditarLocal }: Props) {
  // Extrair forma de pagamento da descrição
  const extrairFormaPagamento = (descricao: string) => {
    if (!descricao) return "Outros"
    if (descricao.includes("PIX")) return "PIX"
    if (descricao.includes("Cartão de Crédito") || descricao.includes("Cartao de Credito")) return "Cartão de Crédito"
    if (descricao.includes("Cartão de Débito") || descricao.includes("Cartao de Debito")) return "Cartão de Débito"
    if (descricao.includes("Dinheiro")) return "Dinheiro"
    if (descricao.includes("Boleto")) return "Boleto"
    if (descricao.includes("Transferência") || descricao.includes("Transferencia") || descricao.includes("TED") || descricao.includes("DOC")) return "Transferência"
    return "Outros"
  }
  
  // Ordenar movimentos por forma de pagamento
  const movimentosOrdenados = [...movimentos].sort((a, b) => {
    const formaA = extrairFormaPagamento(a.descricao)
    const formaB = extrairFormaPagamento(b.descricao)
    if (formaA !== formaB) return formaA.localeCompare(formaB)
    return (a.hora_movimento || "").localeCompare(b.hora_movimento || "")
  })
  
  // Agrupar por forma de pagamento
  const grupos: Record<string, Movimento[]> = {}
  movimentosOrdenados.forEach(mov => {
    const forma = extrairFormaPagamento(mov.descricao)
    if (!grupos[forma]) grupos[forma] = []
    grupos[forma].push(mov)
  })
  
  return (
    <>
      {Object.entries(grupos).map(([forma, movs]) => {
        const subtotalEntradas = movs.filter(m => m.tipo === "entrada").reduce((acc, m) => acc + Number(m.valor), 0)
        const subtotalSaidas = movs.filter(m => m.tipo === "saida").reduce((acc, m) => acc + Number(m.valor), 0)
        const subtotal = subtotalEntradas - subtotalSaidas
        
        return (
          <React.Fragment key={forma}>
            {/* Header do grupo */}
            <TableRow className="bg-gray-100">
              <TableCell colSpan={isAdmin && onEditarLocal ? 7 : 6} className="font-bold text-gray-700 py-2">
                {forma} ({movs.length} {movs.length === 1 ? "movimento" : "movimentos"})
              </TableCell>
            </TableRow>
            
            {/* Movimentos do grupo */}
            {movs.map((mov) => (
              <TableRow key={mov.id}>
                <TableCell className="font-mono text-sm">
                  {mov.hora_movimento?.slice(0, 5)}
                </TableCell>
                <TableCell>
                  <Badge variant={mov.tipo === "entrada" ? "default" : "destructive"} className={mov.tipo === "entrada" ? "bg-green-500" : ""}>
                    {mov.tipo === "entrada" ? "Entrada" : "Saída"}
                  </Badge>
                </TableCell>
                <TableCell className="capitalize">{mov.categoria?.replace(/_/g, " ")}</TableCell>
                <TableCell>{mov.descricao || "-"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {mov.origem && <span>De: {mov.origem}</span>}
                  {mov.origem && mov.destino && " → "}
                  {mov.destino && <span>Para: {mov.destino}</span>}
                </TableCell>
                <TableCell className={`text-right font-medium ${mov.tipo === "entrada" ? "text-green-600" : "text-red-600"}`}>
                  {mov.tipo === "entrada" ? "+" : "-"} R$ {Number(mov.valor).toFixed(2)}
                </TableCell>
                {isAdmin && onEditarLocal && (
                  <TableCell className="text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-blue-600 hover:text-blue-800 hover:bg-blue-50"
                      onClick={() => onEditarLocal(mov)}
                      title="Alterar Local de Cobranca"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            
            {/* Subtotal do grupo */}
            <TableRow className="bg-blue-50 border-t-2 border-blue-200">
              <TableCell colSpan={isAdmin && onEditarLocal ? 5 : 4} className="text-right font-semibold text-blue-700">
                Subtotal {forma}:
              </TableCell>
              <TableCell className="text-right text-sm">
                <span className="text-green-600">+R$ {subtotalEntradas.toFixed(2)}</span>
                {subtotalSaidas > 0 && <span className="text-red-600 ml-2">-R$ {subtotalSaidas.toFixed(2)}</span>}
              </TableCell>
              <TableCell className={`text-right font-bold ${subtotal >= 0 ? "text-blue-700" : "text-red-600"}`}>
                R$ {subtotal.toFixed(2)}
              </TableCell>
            </TableRow>
          </React.Fragment>
        )
      })}
    </>
  )
}
