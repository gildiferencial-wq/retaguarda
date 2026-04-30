"use client"

import type React from "react"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export function SangriaDialog({
  open,
  onClose,
  caixaId,
  operadorId,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  caixaId: string
  operadorId: string
  onSuccess: () => void
}) {
  const [valor, setValor] = useState("")
  const [motivo, setMotivo] = useState("")
  const [destino, setDestino] = useState("TESOURARIA")
  const [loading, setLoading] = useState(false)

  const handleSangria = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!valor || Number.parseFloat(valor) <= 0) {
      alert("Informe um valor válido")
      return
    }

    setLoading(true)
    const supabase = createClient()

    try {
      const { error } = await supabase.from("sangrias").insert({
        caixa_id: caixaId,
        operador_id: operadorId,
        valor: Number.parseFloat(valor),
        motivo: motivo || "Sangria de caixa",
        destino,
      })

      if (error) throw error

      alert("Sangria realizada com sucesso!")
      setValor("")
      setMotivo("")
      onSuccess()
    } catch (err) {
      console.error("[v0] Erro ao realizar sangria:", err)
      alert("Erro ao realizar sangria")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Realizar Sangria</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSangria} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="valor">Valor (R$) *</Label>
            <Input
              id="valor"
              type="number"
              step="0.01"
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0,00"
              className="text-lg"
            />
            <p className="text-sm text-gray-500">Valor que será retirado do caixa</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="destino">Destino</Label>
            <Select value={destino} onValueChange={setDestino}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TESOURARIA">Tesouraria</SelectItem>
                <SelectItem value="BANCO">Banco</SelectItem>
                <SelectItem value="COFRE">Cofre</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="motivo">Motivo</Label>
            <Textarea
              id="motivo"
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Motivo da sangria..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Realizando..." : "Confirmar Sangria"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
