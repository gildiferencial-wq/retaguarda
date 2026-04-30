"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Lock, Unlock } from "lucide-react"

export function TravarCaixaDialog({
  open,
  onClose,
  caixa,
  operador,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  caixa: any
  operador: any
  onSuccess: (caixa: any) => void
}) {
  const [senhaDesbloqueio, setSenhaDesbloqueio] = useState("")
  const [loading, setLoading] = useState(false)

  const travarCaixa = async () => {
    setLoading(true)
    const supabase = createClient()

    try {
      const { data, error } = await supabase
        .from("caixas")
        .update({
          travado: true,
          operador_travou_id: operador.id,
          data_hora_travamento: new Date().toISOString(),
        })
        .eq("id", caixa.id)
        .select()
        .single()

      if (error) throw error

      onSuccess(data)
      alert("Caixa travado! Apenas supervisores podem destravar.")
    } catch (err) {
      console.error("[v0] Erro ao travar caixa:", err)
      alert("Erro ao travar caixa")
    } finally {
      setLoading(false)
    }
  }

  const destravarCaixa = async () => {
    if (!senhaDesbloqueio) {
      alert("Digite a senha de desbloqueio")
      return
    }

    setLoading(true)
    const supabase = createClient()

    try {
      // Validar senha do supervisor
      const { data: supervisor, error: erroAuth } = await supabase
        .from("operadores")
        .select("*")
        .gte("nivel_acesso", "SUPERVISOR")
        .eq("senha", senhaDesbloqueio)
        .single()

      if (erroAuth || !supervisor) {
        alert("Senha inválida! Apenas supervisores podem destravar.")
        return
      }

      const { data, error } = await supabase
        .from("caixas")
        .update({
          travado: false,
          operador_destravou_id: supervisor.id,
          data_hora_destravamento: new Date().toISOString(),
        })
        .eq("id", caixa.id)
        .select()
        .single()

      if (error) throw error

      onSuccess(data)
      alert("Caixa destravado!")
    } catch (err) {
      console.error("[v0] Erro ao destravar caixa:", err)
      alert("Erro ao destravar caixa")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{caixa?.travado ? "Destravar Caixa" : "Travar Caixa"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {caixa?.travado ? (
            <>
              <div className="rounded-lg bg-orange-50 p-4 text-center">
                <Lock className="h-12 w-12 mx-auto text-orange-600 mb-2" />
                <p className="font-bold">Caixa Travado</p>
                <p className="text-sm text-gray-600">Digite a senha de supervisor para destravar</p>
              </div>

              <div>
                <Label>Senha de Supervisor</Label>
                <Input
                  type="password"
                  value={senhaDesbloqueio}
                  onChange={(e) => setSenhaDesbloqueio(e.target.value)}
                  placeholder="Digite a senha"
                  autoFocus
                />
              </div>

              <Button onClick={destravarCaixa} disabled={loading} className="w-full">
                <Unlock className="h-4 w-4 mr-2" />
                Destravar Caixa
              </Button>
            </>
          ) : (
            <>
              <div className="rounded-lg bg-blue-50 p-4 text-center">
                <Unlock className="h-12 w-12 mx-auto text-blue-600 mb-2" />
                <p className="font-bold">Caixa Desbloqueado</p>
                <p className="text-sm text-gray-600">
                  Travar o caixa o torna inoperante até que um supervisor o destrave
                </p>
              </div>

              <Button onClick={travarCaixa} disabled={loading} className="w-full" variant="destructive">
                <Lock className="h-4 w-4 mr-2" />
                Travar Caixa
              </Button>
            </>
          )}

          <Button onClick={onClose} variant="outline" className="w-full bg-transparent">
            Cancelar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
