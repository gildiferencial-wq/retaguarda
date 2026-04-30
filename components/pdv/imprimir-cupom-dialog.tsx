"use client"

import { useEffect, useCallback } from "react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Printer, X } from "lucide-react"

interface ImprimirCupomDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  dadosVenda: {
    numero_cupom: number
    valor_total: number
    itens: any[]
    pagamentos: any[]
    operador: string
    caixa: number
    data: string
    empresa: {
      nome_fantasia: string
      cnpj: string
      endereco?: string
    }
    troco?: number
  } | null
  onPrint: () => void
  onSkip: () => void
}

export function ImprimirCupomDialog({
  open,
  onOpenChange,
  dadosVenda,
  onPrint,
  onSkip,
}: ImprimirCupomDialogProps) {
  
  // Capturar tecla S ou N
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!open) return
    
    const key = e.key.toLowerCase()
    if (key === "s") {
      e.preventDefault()
      onPrint()
    } else if (key === "n") {
      e.preventDefault()
      onSkip()
    }
  }, [open, onPrint, onSkip])

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  if (!dadosVenda) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        className="sm:max-w-sm fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        onInteractOutside={(e) => e.preventDefault()}
      >
        <div className="text-center py-8 px-4">
          <h2 className="text-xl font-bold text-gray-900 mb-4">
            Imprimir Cupom?
          </h2>
          
          <p className="text-2xl font-bold text-green-600 mb-2">
            R$ {dadosVenda.valor_total.toFixed(2).replace(".", ",")}
          </p>
          
          {dadosVenda.troco && dadosVenda.troco > 0 && (
            <p className="text-4xl font-bold text-amber-600 mb-4">
              Troco: R$ {dadosVenda.troco.toFixed(2).replace(".", ",")}
            </p>
          )}
          
          <div className="flex gap-6 justify-center mt-6">
            <div 
              className="cursor-pointer px-8 py-4 bg-green-600 hover:bg-green-700 text-white rounded-lg text-center"
              onClick={onPrint}
            >
              <span className="text-3xl font-bold">S</span>
              <p className="text-sm">Imprimir</p>
            </div>
            <div 
              className="cursor-pointer px-8 py-4 bg-gray-500 hover:bg-gray-600 text-white rounded-lg text-center"
              onClick={onSkip}
            >
              <span className="text-3xl font-bold">N</span>
              <p className="text-sm">Nao</p>
            </div>
          </div>
          
          <p className="text-xs text-gray-400 mt-4">
            Tecle S ou N
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
