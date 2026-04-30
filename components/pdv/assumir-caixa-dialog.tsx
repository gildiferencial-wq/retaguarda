"use client"

import React from "react"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"
import { AlertCircle } from "lucide-react"

interface AssumirCaixaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  caixaAberto: {
    id: string
    numero: number
    operador_atual_id: string
    operador_nome?: string
  }
  empresaId: string
  onSuccess: (operador: any) => void
}

export function AssumirCaixaDialog({
  open,
  onOpenChange,
  caixaAberto,
  empresaId,
  onSuccess,
}: AssumirCaixaDialogProps) {
  const supabase = createClient()
  const [codigo, setCodigo] = useState("")
  const [senha, setSenha] = useState("")
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState("")

  const handleLogin = async () => {
    if (!codigo.trim() || !senha.trim()) {
      setErro("Informe o usuario e a senha")
      return
    }

    setLoading(true)
    setErro("")

    try {
      // Buscar operador pelo codigo ou nome
      const { data: operador, error } = await supabase
        .from("operadores")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`codigo.eq.${codigo},nome.ilike.%${codigo}%`)
        .single()

      if (error || !operador) {
        setErro("Usuario nao encontrado")
        setLoading(false)
        return
      }

      // Verificar senha do PDV
      if (operador.senha_pdv !== senha) {
        setErro("Senha incorreta")
        setLoading(false)
        return
      }

      // Verificar se e o mesmo operador que abriu o caixa
      if (operador.id === caixaAberto.operador_atual_id) {
        // Mesmo operador - pode continuar
        onSuccess(operador)
        onOpenChange(false)
        return
      }

      // Operador diferente - verificar nivel
      if (operador.nivel === "OPERADOR") {
        // Operador comum nao pode assumir caixa de outro
        setErro("Para abrir um novo caixa, e necessario encerrar o caixa aberto. Apenas Supervisor ou Gerente podem assumir.")
        setLoading(false)
        return
      }

      // Supervisor ou Gerente - pode assumir o caixa
      // Atualizar o operador_atual_id do caixa
      const { error: updateError } = await supabase
        .from("caixas")
        .update({ operador_atual_id: operador.id })
        .eq("id", caixaAberto.id)

      if (updateError) {
        setErro("Erro ao assumir caixa: " + updateError.message)
        setLoading(false)
        return
      }

      onSuccess(operador)
      onOpenChange(false)
    } catch (err: any) {
      setErro("Erro ao verificar credenciais")
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleLogin()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-center text-xl font-bold" style={{ color: "#006699" }}>
            Caixa {caixaAberto.numero} Aberto
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <p className="text-center text-sm text-muted-foreground">
            Digite suas credenciais para continuar:
          </p>

          {erro && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-red-700">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span className="text-sm">{erro}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="codigo">Usuario:</Label>
            <Input
              id="codigo"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Codigo ou nome do operador"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="senha">Senha:</Label>
            <Input
              id="senha"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Senha do PDV"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              className="flex-1 bg-transparent"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button
              className="flex-1"
              onClick={handleLogin}
              disabled={loading}
              style={{ backgroundColor: "#006699" }}
            >
              {loading ? "Verificando..." : "Entrar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
