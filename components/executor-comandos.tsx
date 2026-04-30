"use client"

import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Terminal, AlertCircle } from "lucide-react"

interface ExecutorComandosProps {
  terminalId: number
  nomeTerminal: string
}

export default function ExecutorComandos({ terminalId, nomeTerminal }: ExecutorComandosProps) {
  const [comandoAtual, setComandoAtual] = useState<string | null>(null)
  const [executando, setExecutando] = useState(false)

  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    )

    const buscarComandosPendentes = async () => {
      try {
        const { data: solicitacoes } = await supabase
          .from("solicitacoes_conexao")
          .select("status")
          .eq("terminal_id", terminalId)
          .eq("status", "APROVADO")
          .limit(1)

        // Se não houver solicitação aprovada, não buscar comandos
        if (!solicitacoes || solicitacoes.length === 0) {
          return
        }

        const { data: comandos, error } = await supabase
          .from("comandos_remotos")
          .select("*")
          .eq("terminal_id", terminalId)
          .eq("status", "PENDENTE")
          .order("created_at", { ascending: true })
          .limit(1)

        if (error) {
          console.error("[v0] Erro ao buscar comandos:", error)
          return
        }

        if (comandos && comandos.length > 0) {
          const comando = comandos[0]
          console.log("[v0] Comando recebido:", comando)
          setComandoAtual(comando.comando)
          await executarComando(comando)
        }
      } catch (error) {
        console.error("[v0] Erro no polling:", error)
      }
    }

    const executarComando = async (comando: any) => {
      setExecutando(true)

      await supabase
        .from("comandos_remotos")
        .update({ status: "EXECUTANDO", data_execucao: new Date().toISOString() })
        .eq("id", comando.id)

      await new Promise((resolve) => setTimeout(resolve, 2000))

      let resposta = ""
      const status = "CONCLUIDO"

      switch (comando.tipo) {
        case "status":
          resposta = `Terminal: ${nomeTerminal}\nStatus: Online\nCPU: 45%\nMemória: 60%\nDisco: 120GB livre`
          break
        case "reiniciar_pdv":
          resposta = "PDV reiniciado com sucesso. Sistema pronto para uso."
          break
        case "desligar":
          resposta = "Comando de desligamento enviado. Sistema será encerrado em 30 segundos."
          break
        default:
          resposta = `Comando executado: ${comando.comando}\nResultado: Sucesso`
      }

      await supabase
        .from("comandos_remotos")
        .update({
          status,
          resposta,
          data_execucao: new Date().toISOString(),
        })
        .eq("id", comando.id)

      setExecutando(false)
      setComandoAtual(null)
    }

    const intervalId = setInterval(buscarComandosPendentes, 5000)
    buscarComandosPendentes()

    return () => clearInterval(intervalId)
  }, [terminalId, nomeTerminal])

  if (!comandoAtual && !executando) {
    return null
  }

  return (
    <div className="fixed top-4 left-4 z-50 bg-white rounded-lg shadow-2xl p-4 max-w-sm animate-in slide-in-from-left">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          {executando ? (
            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
              <Terminal className="h-5 w-5 text-blue-600 animate-pulse" />
            </div>
          ) : (
            <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-gray-900">
            {executando ? "Executando Comando" : "Comando Recebido"}
          </h3>
          <p className="text-sm text-gray-600 mt-1 font-mono break-all">{comandoAtual}</p>
          {executando && (
            <div className="mt-2 flex items-center gap-2">
              <div className="w-full bg-gray-200 rounded-full h-1.5">
                <div className="bg-blue-600 h-1.5 rounded-full animate-pulse" style={{ width: "60%" }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
