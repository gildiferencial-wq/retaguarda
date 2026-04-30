"use client"

import { useState, useEffect } from "react"
import { Monitor, Check, Copy, X, Wifi, AlertCircle } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase/client"
import ExecutorComandos from "@/components/executor-comandos"
import { CapturadorTela } from "@/components/capturador-tela"

export default function ConectarTerminalPage() {
  const [codigoGerado, setCodigoGerado] = useState("")
  const [senhaGerada, setSenhaGerada] = useState("")
  const [nomeTerminal, setNomeTerminal] = useState("")
  const [copiado, setCopiado] = useState<"codigo" | "senha" | null>(null)
  const [fechando, setFechando] = useState(false)
  const [terminalId, setTerminalId] = useState<number | null>(null)

  const [solicitacoesPendentes, setSolicitacoesPendentes] = useState<any[]>([])
  const [compartilhandoTela, setCompartilhandoTela] = useState(false)

  useEffect(() => {
    const inicializarTerminal = async () => {
      const codigo = Math.random().toString(36).substring(2, 10).toUpperCase()
      const senha = Math.floor(100000 + Math.random() * 900000).toString()

      setCodigoGerado(codigo)
      setSenhaGerada(senha)

      const nomeComputador = localStorage.getItem("nomeTerminal") || `Terminal ${Math.floor(Math.random() * 100)}`
      setNomeTerminal(nomeComputador)

      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      let ipTerminal = "Desconhecido"
      try {
        const ipResponse = await fetch("https://api.ipify.org?format=json")
        const ipData = await ipResponse.json()
        ipTerminal = ipData.ip
      } catch (e) {
        console.error("[v0] Erro ao obter IP:", e)
      }

      const { data, error } = await supabase
        .from("terminais_conectados")
        .insert({
          nome_terminal: nomeComputador,
          ip_terminal: ipTerminal,
          sessao_id: codigo,
          senha_acesso: senha,
          status: "ONLINE",
          ultima_atividade: new Date().toISOString(),
          permissoes: ["visualizar", "comandos"],
        })
        .select()
        .single()

      if (error) {
        console.error("[v0] Erro ao salvar terminal:", error)
      } else {
        console.log("[v0] Terminal registrado no banco:", data)
        setTerminalId(data.id)
      }

      const intervalId = setInterval(async () => {
        const { error } = await supabase
          .from("terminais_conectados")
          .update({ ultima_atividade: new Date().toISOString() })
          .eq("sessao_id", codigo)

        if (error) {
          console.error("[v0] Erro ao atualizar atividade:", error)
        }
      }, 10000)

      const buscarSolicitacoes = async () => {
        if (!data?.id) return

        const { data: solicitacoes, error: solError } = await supabase
          .from("solicitacoes_conexao")
          .select("*")
          .eq("terminal_id", data.id)
          .eq("status", "AGUARDANDO")
          .is("senha_acesso", null)

        if (!solError && solicitacoes && solicitacoes.length > 0) {
          setSolicitacoesPendentes(solicitacoes)
        }
      }

      const solicitacoesInterval = setInterval(buscarSolicitacoes, 3000)

      const handleBeforeUnload = async () => {
        await supabase
          .from("terminais_conectados")
          .update({
            status: "OFFLINE",
            data_desconexao: new Date().toISOString(),
          })
          .eq("sessao_id", codigo)
      }

      window.addEventListener("beforeunload", handleBeforeUnload)

      return () => {
        clearInterval(intervalId)
        clearInterval(solicitacoesInterval)
        window.removeEventListener("beforeunload", handleBeforeUnload)
      }
    }

    inicializarTerminal()
  }, [])

  const copiarParaClipboard = (texto: string, tipo: "codigo" | "senha") => {
    navigator.clipboard.writeText(texto)
    setCopiado(tipo)
    setTimeout(() => setCopiado(null), 2000)
  }

  const aprovarConexao = async (solicitacaoId: number) => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    await supabase
      .from("solicitacoes_conexao")
      .update({
        status: "APROVADO",
        data_aprovacao: new Date().toISOString(),
      })
      .eq("id", solicitacaoId)

    setSolicitacoesPendentes((prev) => prev.filter((s) => s.id !== solicitacaoId))
    alert("Conexão aprovada! O usuário agora pode controlar este terminal.")
  }

  const rejeitarConexao = async (solicitacaoId: number) => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    await supabase
      .from("solicitacoes_conexao")
      .update({
        status: "REJEITADO",
        motivo_rejeicao: "Conexão recusada pelo usuário destino",
      })
      .eq("id", solicitacaoId)

    setSolicitacoesPendentes((prev) => prev.filter((s) => s.id !== solicitacaoId))
  }

  const handleFechar = async () => {
    setFechando(true)

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    await supabase
      .from("terminais_conectados")
      .update({
        status: "OFFLINE",
        data_desconexao: new Date().toISOString(),
      })
      .eq("sessao_id", codigoGerado)

    setTimeout(() => {
      window.close()
    }, 1000)
  }

  if (fechando) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-600 to-gray-700 flex items-center justify-center p-4">
        <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
            <X className="h-8 w-8 text-gray-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Desconectando...</h1>
          <p className="text-gray-600">Terminal ficará offline.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-600 to-purple-700 flex items-center justify-center p-4">
      {terminalId && <ExecutorComandos terminalId={terminalId} nomeTerminal={nomeTerminal} />}

      {solicitacoesPendentes.length > 0 && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-6">
            <div className="flex items-start gap-3 mb-4">
              <div className="flex-shrink-0 w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                <AlertCircle className="h-6 w-6 text-orange-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-gray-900">Solicitação de Conexão</h3>
                <p className="text-sm text-gray-600 mt-1">
                  {solicitacoesPendentes[0].nome_terminal} está solicitando acesso remoto a este terminal
                </p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 mb-4">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="text-gray-600">Nome:</div>
                <div className="font-medium">{solicitacoesPendentes[0].nome_terminal}</div>
                <div className="text-gray-600">IP:</div>
                <div className="font-medium">{solicitacoesPendentes[0].ip_terminal || "Não disponível"}</div>
                <div className="text-gray-600">Horário:</div>
                <div className="font-medium">{new Date(solicitacoesPendentes[0].created_at).toLocaleTimeString()}</div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => rejeitarConexao(solicitacoesPendentes[0].id)}
                className="flex-1 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium"
              >
                Recusar
              </button>
              <button
                onClick={() => aprovarConexao(solicitacoesPendentes[0].id)}
                className="flex-1 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium flex items-center justify-center gap-2"
              >
                <Check className="h-5 w-5" />
                Aceitar Conexão
              </button>
            </div>

            <p className="text-xs text-center text-gray-500 mt-4">
              Ao aceitar, você permite controle remoto deste terminal
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-2xl max-w-md w-full p-8 relative">
        <div className="absolute top-4 right-4 flex items-center gap-4">
          <div className="flex items-center gap-2 bg-green-100 px-3 py-1.5 rounded-full">
            <div className="relative">
              <Wifi className="h-4 w-4 text-green-600" />
              <div className="absolute -top-1 -right-1 w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            </div>
            <span className="text-xs font-semibold text-green-700">Online</span>
          </div>

          <button
            onClick={handleFechar}
            className="p-2 hover:bg-red-100 rounded-full transition-colors group"
            title="Fechar terminal"
          >
            <X className="h-5 w-5 text-gray-400 group-hover:text-red-600" />
          </button>
        </div>

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
            <Monitor className="h-8 w-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Terminal de Destino</h1>
          <p className="text-gray-600">Compartilhe os dados abaixo ou aceite a conexão diretamente</p>
        </div>

        <div className="mb-6 p-4 bg-gray-50 rounded-lg text-center">
          <p className="text-sm text-gray-600 mb-1">Nome deste Terminal</p>
          <p className="text-lg font-bold text-gray-900">{nomeTerminal}</p>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">Código de Acesso</label>
          <div className="relative">
            <div className="w-full px-4 py-4 bg-blue-50 border-2 border-blue-200 rounded-lg text-center text-2xl font-mono tracking-widest font-bold text-blue-900">
              {codigoGerado}
            </div>
            <button
              onClick={() => copiarParaClipboard(codigoGerado, "codigo")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:bg-blue-100 rounded transition-colors"
              title="Copiar código"
            >
              {copiado === "codigo" ? (
                <Check className="h-5 w-5 text-green-600" />
              ) : (
                <Copy className="h-5 w-5 text-blue-600" />
              )}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">Compartilhe este código via WhatsApp</p>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">Senha de Acesso</label>
          <div className="relative">
            <div className="w-full px-4 py-4 bg-purple-50 border-2 border-purple-200 rounded-lg text-center text-2xl font-mono tracking-widest font-bold text-purple-900">
              {senhaGerada}
            </div>
            <button
              onClick={() => copiarParaClipboard(senhaGerada, "senha")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:bg-purple-100 rounded transition-colors"
              title="Copiar senha"
            >
              {copiado === "senha" ? (
                <Check className="h-5 w-5 text-green-600" />
              ) : (
                <Copy className="h-5 w-5 text-purple-600" />
              )}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">Ou compartilhe a senha para acesso direto</p>
        </div>

        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-xs text-blue-800 text-center">
            <strong>Aguardando conexão...</strong>
            <br />
            Você será notificado quando alguém solicitar acesso sem senha.
          </p>
        </div>

        {terminalId && (
          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-sm font-medium text-gray-700 mb-3 text-center">Permitir visualização da tela</p>
            <div className="flex justify-center">
              <CapturadorTela terminalId={terminalId} />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
