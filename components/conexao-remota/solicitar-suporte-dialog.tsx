"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { createBrowserClient } from "@/lib/supabase/client"
import { X, Copy, Check, Shield } from "lucide-react"

interface Props {
  operador: any
  onClose: () => void
  onSucesso: () => void
}

export default function SolicitarSuporteDialog({ operador, onClose, onSucesso }: Props) {
  const supabase = createBrowserClient()
  const [codigoGerado, setCodigoGerado] = useState("")
  const [senhaAcesso, setSenhaAcesso] = useState("")
  const [copiado, setCopiado] = useState(false)
  const [motivo, setMotivo] = useState("")
  const [nomeCliente, setNomeCliente] = useState("")

  const gerarCodigo = () => {
    return Math.floor(100000 + Math.random() * 900000).toString()
  }

  const gerarSenha = () => {
    return Math.floor(1000 + Math.random() * 9000).toString()
  }

  const handleGerarCodigo = async () => {
    if (!motivo.trim() || !nomeCliente.trim()) {
      alert("Por favor, preencha todos os campos")
      return
    }

    const codigo = gerarCodigo()
    const senha = gerarSenha()

    const { data, error } = await supabase
      .from("conexoes_remotas")
      .insert({
        empresa_id: operador.empresa_id,
        cliente_operador_id: operador.id,
        cliente_nome: nomeCliente,
        codigo_acesso: codigo,
        senha_acesso: senha,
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
    setSenhaAcesso(senha)
  }

  const copiarCredenciais = () => {
    navigator.clipboard.writeText(`Código: ${codigoGerado}\nSenha: ${senhaAcesso}`)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800">Solicitar Suporte Remoto</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 rounded-lg bg-blue-50 p-3">
          <p className="text-sm text-blue-800">
            <strong>Cliente:</strong> Use este formulário para gerar um código de acesso e compartilhar com o suporte
            técnico.
          </p>
        </div>

        {!codigoGerado ? (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Seu Nome/Empresa</label>
              <Input
                value={nomeCliente}
                onChange={(e) => setNomeCliente(e.target.value)}
                placeholder="Digite seu nome ou nome da empresa"
                className="w-full"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Motivo da Solicitação</label>
              <Textarea
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Ex: Erro no sistema, dúvida sobre configuração, instalação..."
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
            <div className="rounded-lg bg-gradient-to-br from-blue-50 to-blue-100 p-6 text-center">
              <div className="mb-4 flex justify-center">
                <Shield className="h-12 w-12 text-blue-600" />
              </div>

              <div className="mb-3">
                <p className="mb-1 text-xs text-slate-600">Código de Acesso:</p>
                <p className="text-4xl font-bold tracking-wider text-blue-600">{codigoGerado}</p>
              </div>

              <div className="mb-4">
                <p className="mb-1 text-xs text-slate-600">Senha de Autorização:</p>
                <p className="text-2xl font-bold tracking-wider text-green-600">{senhaAcesso}</p>
              </div>

              <button
                onClick={copiarCredenciais}
                className="flex items-center justify-center gap-2 rounded bg-white px-4 py-2 text-sm font-medium text-blue-600 shadow hover:bg-blue-50 mx-auto"
              >
                {copiado ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar Credenciais
                  </>
                )}
              </button>
            </div>

            <div className="rounded-lg border-2 border-yellow-200 bg-yellow-50 p-4">
              <p className="text-sm font-semibold text-yellow-800 mb-2">⚠️ Instruções:</p>
              <ol className="text-xs text-yellow-700 space-y-1 list-decimal list-inside">
                <li>Compartilhe estas credenciais com o técnico de suporte</li>
                <li>O técnico precisará do código E da senha para conectar</li>
                <li>Aguarde o técnico solicitar a conexão</li>
                <li>Autorize o acesso quando solicitado</li>
              </ol>
            </div>

            <div className="flex gap-2">
              <Button onClick={onSucesso} className="flex-1">
                Concluir
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
