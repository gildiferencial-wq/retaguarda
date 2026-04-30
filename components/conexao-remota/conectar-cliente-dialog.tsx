"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createBrowserClient } from "@/lib/supabase/client"
import { X, Link2, Lock, AlertCircle } from "lucide-react"

interface Props {
  operador: any
  onClose: () => void
  onSucesso: (sessao: any) => void
}

export default function ConectarClienteDialog({ operador, onClose, onSucesso }: Props) {
  const supabase = createBrowserClient()
  const [codigoAcesso, setCodigoAcesso] = useState("")
  const [senhaAcesso, setSenhaAcesso] = useState("")
  const [conectando, setConectando] = useState(false)
  const [erro, setErro] = useState("")

  const handleConectar = async () => {
    if (!codigoAcesso.trim() || !senhaAcesso.trim()) {
      setErro("Preencha o código e a senha")
      return
    }

    setConectando(true)
    setErro("")

    // Buscar sessão pelo código e senha
    const { data: sessao, error } = await supabase
      .from("conexoes_remotas")
      .select("*")
      .eq("codigo_acesso", codigoAcesso)
      .eq("senha_acesso", senhaAcesso)
      .eq("status", "AGUARDANDO")
      .single()

    if (error || !sessao) {
      setErro("Código ou senha inválidos, ou sessão já encerrada")
      setConectando(false)
      return
    }

    // Atualizar sessão para ATIVA
    const { data: sessaoAtualizada, error: erroUpdate } = await supabase
      .from("conexoes_remotas")
      .update({
        suporte_operador_id: operador.id,
        suporte_nome: operador.nome,
        status: "ATIVA",
        data_conexao: new Date().toISOString(),
      })
      .eq("id", sessao.id)
      .select()
      .single()

    if (erroUpdate) {
      setErro("Erro ao conectar")
      setConectando(false)
      return
    }

    onSucesso(sessaoAtualizada)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800">Conectar ao Cliente</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 rounded-lg bg-green-50 p-3">
          <p className="text-sm text-green-800">
            <strong>Suporte:</strong> Digite o código e senha fornecidos pelo cliente para estabelecer a conexão.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-700">
              <Link2 className="h-4 w-4" />
              Código de Acesso (6 dígitos)
            </label>
            <Input
              value={codigoAcesso}
              onChange={(e) => setCodigoAcesso(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              maxLength={6}
              className="w-full text-center text-2xl font-mono tracking-wider"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-700">
              <Lock className="h-4 w-4" />
              Senha de Autorização (4 dígitos)
            </label>
            <Input
              type="password"
              value={senhaAcesso}
              onChange={(e) => setSenhaAcesso(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="0000"
              maxLength={4}
              className="w-full text-center text-xl font-mono tracking-wider"
            />
          </div>

          {erro && (
            <div className="rounded-lg border-2 border-red-200 bg-red-50 p-3 flex items-start gap-2">
              <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{erro}</p>
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={onClose} variant="outline" className="flex-1 bg-transparent">
              Cancelar
            </Button>
            <Button
              onClick={handleConectar}
              className="flex-1 bg-green-600 hover:bg-green-700"
              disabled={conectando || codigoAcesso.length !== 6 || senhaAcesso.length !== 4}
            >
              {conectando ? "Conectando..." : "Conectar"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
