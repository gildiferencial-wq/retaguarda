"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Percent, DollarSign, Check } from "lucide-react"

interface DescontoCupomDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  totalCupom: number
  onAplicarDesconto: (valorDesconto: number, percentualDesconto: number) => void
}

export function DescontoCupomDialog({
  open,
  onOpenChange,
  totalCupom,
  onAplicarDesconto
}: DescontoCupomDialogProps) {
  const [percentual, setPercentual] = useState("")
  const [valorDesconto, setValorDesconto] = useState("")
  const [valorFinal, setValorFinal] = useState(totalCupom)

  useEffect(() => {
    if (open) {
      setPercentual("")
      setValorDesconto("")
      setValorFinal(totalCupom)
    }
  }, [open, totalCupom])

  function handlePercentualChange(value: string) {
    setPercentual(value)
    const perc = parseFloat(value.replace(",", ".")) || 0
    if (perc >= 0 && perc <= 100) {
      const desconto = (totalCupom * perc) / 100
      setValorDesconto(desconto.toFixed(2).replace(".", ","))
      setValorFinal(totalCupom - desconto)
    }
  }

  function handleValorChange(value: string) {
    setValorDesconto(value)
    const valor = parseFloat(value.replace(",", ".")) || 0
    if (valor >= 0 && valor <= totalCupom) {
      const perc = (valor / totalCupom) * 100
      setPercentual(perc.toFixed(2).replace(".", ","))
      setValorFinal(totalCupom - valor)
    }
  }

  function handleAplicar() {
    const valor = parseFloat(valorDesconto.replace(",", ".")) || 0
    const perc = parseFloat(percentual.replace(",", ".")) || 0
    
    if (valor > 0 && valor <= totalCupom) {
      onAplicarDesconto(valor, perc)
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5" />
            F3 - Desconto no Cupom
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Valor Original */}
          <Card className="bg-muted">
            <CardContent className="p-4">
              <div className="text-center">
                <p className="text-sm text-muted-foreground">Valor do Cupom</p>
                <p className="text-2xl font-bold">
                  R$ {totalCupom.toFixed(2).replace(".", ",")}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Campos de Desconto */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="percentual" className="flex items-center gap-1">
                <Percent className="h-4 w-4" />
                Desconto (%)
              </Label>
              <Input
                id="percentual"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={percentual}
                onChange={(e) => handlePercentualChange(e.target.value)}
                className="text-center text-lg"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="valor" className="flex items-center gap-1">
                <DollarSign className="h-4 w-4" />
                Desconto (R$)
              </Label>
              <Input
                id="valor"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={valorDesconto}
                onChange={(e) => handleValorChange(e.target.value)}
                className="text-center text-lg"
              />
            </div>
          </div>

          {/* Resumo */}
          <div className="grid grid-cols-3 gap-2">
            <Card className="bg-background border">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-muted-foreground">Subtotal</p>
                <p className="font-semibold">
                  R$ {totalCupom.toFixed(2).replace(".", ",")}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-red-50 border-red-200">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-red-600">Desconto</p>
                <p className="font-semibold text-red-600">
                  - R$ {(parseFloat(valorDesconto.replace(",", ".")) || 0).toFixed(2).replace(".", ",")}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-green-50 border-green-200">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-green-600">A Pagar</p>
                <p className="font-bold text-green-600 text-lg">
                  R$ {valorFinal.toFixed(2).replace(".", ",")}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Botao Aplicar */}
          <Button 
            onClick={handleAplicar} 
            className="w-full"
            disabled={!valorDesconto || parseFloat(valorDesconto.replace(",", ".")) <= 0}
          >
            <Check className="mr-2 h-4 w-4" />
            Aplicar Desconto
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
