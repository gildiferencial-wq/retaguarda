"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function TrocaDialog({
  open,
  onClose,
  empresaId,
  caixaId,
  operadorId,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  empresaId: string
  caixaId: string
  operadorId: string
  onSuccess: () => void
}) {
  const [numeroVenda, setNumeroVenda] = useState("")
  const [venda, setVenda] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const buscarVenda = async () => {
    if (!numeroVenda) return

    setLoading(true)
    const supabase = createClient()

    try {
      const { data, error } = await supabase
        .from("vendas")
        .select("*, vendas_itens(*)")
        .eq("numero_venda", numeroVenda)
        .eq("empresa_id", empresaId)
        .single()

      if (error || !data) {
        alert("Venda não encontrada!")
        return
      }

      setVenda(data)
    } catch (err) {
      console.error("[v0] Erro ao buscar venda:", err)
      alert("Erro ao buscar venda")
    } finally {
      setLoading(false)
    }
  }

  const gerarVale = async () => {
    const supabase = createClient()

    try {
      // Criar vale de troca
      const { data: vale, error } = await supabase
        .from("vales_troca")
        .insert({
          venda_original_id: venda.id,
          empresa_id: empresaId,
          valor: venda.valor_total,
          operador_id: operadorId,
          status: "ATIVO",
        })
        .select()
        .single()

      if (error) throw error

      alert(`Vale de troca gerado! Código: ${vale.codigo}`)
      onSuccess()
    } catch (err) {
      console.error("[v0] Erro ao gerar vale:", err)
      alert("Erro ao gerar vale de troca")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Geração de Troca</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <Label>Número da Venda / Cupom</Label>
              <Input
                value={numeroVenda}
                onChange={(e) => setNumeroVenda(e.target.value)}
                placeholder="Digite o número da venda"
                onKeyDown={(e) => e.key === "Enter" && buscarVenda()}
              />
            </div>
            <Button onClick={buscarVenda} disabled={loading} className="mt-6">
              Buscar
            </Button>
          </div>

          {venda && (
            <div className="border rounded-lg p-4 space-y-4">
              <div>
                <h3 className="font-bold text-lg">Venda #{venda.numero_venda}</h3>
                <p className="text-sm text-gray-600">Data: {new Date(venda.created_at).toLocaleDateString("pt-BR")}</p>
              </div>

              <div className="border-t pt-4">
                <p className="font-bold mb-2">Itens:</p>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {venda.vendas_itens.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>{item.descricao_produto}</span>
                      <span>R$ {item.preco_final.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t pt-4 flex justify-between items-center">
                <span className="text-lg font-bold">Total:</span>
                <span className="text-2xl font-bold text-green-600">R$ {venda.valor_total.toFixed(2)}</span>
              </div>

              <Button onClick={gerarVale} className="w-full" size="lg">
                Gerar Vale de Troca
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
