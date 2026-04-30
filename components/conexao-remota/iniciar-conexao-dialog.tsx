"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase/client"
import { X, Copy, Check } from "lucide-react"

interface Props {
  operador: any
  onClose: () => void
  onSucesso: (sessao: any) => void
}

export default function IniciarConexaoDialog({ operador, onClose, onSucesso }: Props) {
  const supabase = createBrowserClient()
  const [codigoGerado, setCodigoGerado] = useState("")
  const [copiado, setCopiado] = useState(false)
  const [motivo, setMotivo] = useState("")
  const [aguardando, setAguardando] = useState(false)

  const gerarCodigo = () => {
    return Math.floor(100000 + Math.random() * 900000).toString()
  }

  const handleGerarCodigo = async () => {
    if (!motivo.trim()) {
      alert("Por favor, informe o motivo da conexão")
      return
    }

    const codigo = gerarCodigo()

    const { data, error } = await supabase
      .from("conexoes_remotas")
      .insert({
        empresa_id: operador.empresa_id,
        suporte_operador_id: operador.id,
        suporte_nome: operador.nome,
        codigo_acesso: codigo,
        motivo,
        status: "AGUARDANDO",
      })
      .select()
      .single()

    if (error) {
      console.error("Erro ao criar sessão:", error)
      alert("Erro ao gerar código de acesso")
      return
    }

    setCodigoGerado(codigo)
    setAguardando(true)

    // Simular espera por conexão do cliente
    setTimeout(() => {
      onSucesso(data)
    }, 3000)
  }

  const copiarCodigo = () => {
    navigator.clipboard.writeText(codigoGerado)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800">Iniciar Conexão Remota</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!codigoGerado ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Motivo da Conexão</label>
              <Textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex: Configuração inicial, suporte técnico, treinamento..."
                rows={3}
                className="w-full"
              />
            </div>

            <Button onClick={handleGerarCodigo} className="w-full">
              Gerar Código de Acesso
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg bg-blue-50 p-4 text-center">
              <p className="mb-2 text-sm text-slate-600">Código de Acesso:</p>
              <div className="mb-3 flex items-center justify-center gap-2">
                <span className="text-4xl font-bold tracking-wider text-blue-600">{codigoGerado}</span>
                <button onClick={copiarCodigo} className="rounded p-2 hover:bg-blue-100" title="Copiar código">
                  {copiado ? <Check className="h-5 w-5 text-green-600" /> : <Copy className="h-5 w-5 text-blue-600" />}
                </button>
              </div>
              <p className="text-xs text-slate-500">Compartilhe este código com o cliente</p>
            </div>

            {aguardando && (
              <div className="rounded-lg border-2 border-yellow-200 bg-yellow-50 p-4 text-center">
                <div className="mb-2 flex justify-center">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-yellow-200 border-t-yellow-600"></div>
                </div>
                <p className="text-sm font-medium text-yellow-800">Aguardando cliente conectar...</p>
              </div>
            )}

            <div className="flex gap-2">
              <Button onClick={onClose} variant="outline" className="flex-1 bg-transparent">
                Cancelar
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
