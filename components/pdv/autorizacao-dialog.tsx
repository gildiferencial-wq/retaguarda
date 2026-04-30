"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function AutorizacaoDialog({
  open,
  onClose,
  onSuccess,
  acao,
}: {
  open: boolean
  onClose: () => void
  onSuccess: (supervisor: any) => void
  acao: string
}) {
  const [senha, setSenha] = useState("")
  const [loading, setLoading] = useState(false)

  const validarSenha = async () => {
    if (!senha) return

    setLoading(true)
    const supabase = createClient()

    try {
      const { data: supervisor, error } = await supabase
        .from("operadores")
        .select("*")
        .gte("nivel_acesso", "SUPERVISOR")
        .eq("senha", senha)
        .single()

      if (error || !supervisor) {
        alert("Senha inválida!")
        return
      }

      onSuccess(supervisor)
    } catch (err) {
      console.error("[v0] Erro ao validar senha:", err)
      alert("Erro ao validar autorização")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Autorização Necessária</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-yellow-50 p-4">
            <p className="text-sm">A ação "{acao}" requer autorização de supervisor ou gerente.</p>
          </div>

          <div>
            <Label>Senha do Supervisor</Label>
            <Input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && validarSenha()}
              placeholder="Digite a senha"
              autoFocus
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={validarSenha} disabled={loading || !senha}>
              Autorizar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
