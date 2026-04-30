"use client"

import { useState, useEffect } from "react"
import { Monitor, Wifi, TerminalIcon, Power, RefreshCw } from "lucide-react"
import { VisualizadorTela } from "@/components/visualizador-tela"

interface Terminal {
  id: number
  nome_terminal: string
  ip_terminal: string
  status: string
  ultima_atividade: string
}

export default function ControleTerminalClient({
  terminal,
  usuarioOrigem,
}: {
  terminal: Terminal
  usuarioOrigem: string
}) {
  const [comandos, setComandos] = useState<Array<{ tipo: string; texto: string; timestamp: Date }>>([])
  const [comandoAtual, setComandoAtual] = useState("")
  const [conectado, setConectado] = useState(true)
  const [mostrarTela, setMostrarTela] = useState(false)

  useEffect(() => {
    // Adicionar mensagem de conexão estabelecida
    setComandos([
      {
        tipo: "sistema",
        texto: `Conexão estabelecida com ${terminal.nome_terminal} por ${usuarioOrigem}`,
        timestamp: new Date(),
      },
      {
        tipo: "sistema",
        texto: `IP: ${terminal.ip_terminal} | Status: ${terminal.status}`,
        timestamp: new Date(),
      },
    ])
  }, [terminal, usuarioOrigem])

  const enviarComando = async () => {
    if (!comandoAtual.trim()) return

    // Adicionar comando ao histórico
    setComandos((prev) => [
      ...prev,
      {
        tipo: "comando",
        texto: `> ${comandoAtual}`,
        timestamp: new Date(),
      },
    ])

    try {
      const response = await fetch(`/api/terminais/${terminal.id}/comando`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comando: comandoAtual }),
      })

      const result = await response.json()

      setComandos((prev) => [
        ...prev,
        {
          tipo: "resposta",
          texto: result.output || "Comando executado com sucesso",
          timestamp: new Date(),
        },
      ])
    } catch (error) {
      setComandos((prev) => [
        ...prev,
        {
          tipo: "erro",
          texto: "Erro ao executar comando",
          timestamp: new Date(),
        },
      ])
    }

    setComandoAtual("")
  }

  const desconectar = () => {
    if (confirm("Deseja desconectar deste terminal?")) {
      window.close()
    }
  }

  const verTela = () => {
    setMostrarTela(true)
  }

  const executarAcao = async (acao: string) => {
    setComandos((prev) => [
      ...prev,
      {
        tipo: "sistema",
        texto: `Executando: ${acao}`,
        timestamp: new Date(),
      },
    ])

    try {
      const response = await fetch(`/api/terminais/${terminal.id}/comando`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comando: acao }),
      })

      const result = await response.json()

      setComandos((prev) => [
        ...prev,
        {
          tipo: "resposta",
          texto: result.output || "Ação executada",
          timestamp: new Date(),
        },
      ])
    } catch (error) {
      setComandos((prev) => [
        ...prev,
        {
          tipo: "erro",
          texto: `Erro ao executar ${acao}`,
          timestamp: new Date(),
        },
      ])
    }
  }

  if (mostrarTela) {
    return (
      <VisualizadorTela
        terminalId={terminal.id}
        terminalNome={terminal.nome_terminal}
        terminalIp={terminal.ip_terminal}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Monitor className="h-6 w-6 text-blue-400" />
            <div>
              <h1 className="text-lg font-bold">{terminal.nome_terminal}</h1>
              <p className="text-sm text-gray-400">Controlado por: {usuarioOrigem}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-green-900/30 border border-green-600 rounded-lg">
              <Wifi className="h-4 w-4 text-green-400" />
              <span className="text-sm text-green-400">Conectado</span>
            </div>
            <button
              onClick={desconectar}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors flex items-center gap-2"
            >
              <Power className="h-4 w-4" />
              Desconectar
            </button>
          </div>
        </div>
      </div>

      {/* Console / Terminal */}
      <div className="p-4 h-[calc(100vh-80px)] flex flex-col">
        <div className="bg-black rounded-lg border border-gray-700 flex-1 flex flex-col overflow-hidden">
          {/* Histórico de comandos */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-sm">
            {comandos.map((cmd, idx) => (
              <div
                key={idx}
                className={`${
                  cmd.tipo === "comando"
                    ? "text-cyan-400"
                    : cmd.tipo === "erro"
                      ? "text-red-400"
                      : cmd.tipo === "sistema"
                        ? "text-yellow-400"
                        : "text-gray-300"
                }`}
              >
                <span className="text-gray-500 text-xs">[{cmd.timestamp.toLocaleTimeString()}]</span> {cmd.texto}
              </div>
            ))}
          </div>

          {/* Input de comando */}
          <div className="border-t border-gray-700 p-3 flex gap-2">
            <span className="text-cyan-400 font-mono">&gt;</span>
            <input
              type="text"
              value={comandoAtual}
              onChange={(e) => setComandoAtual(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && enviarComando()}
              placeholder="Digite um comando..."
              className="flex-1 bg-transparent border-none outline-none text-white font-mono"
            />
            <button
              onClick={enviarComando}
              className="px-4 py-1 bg-blue-600 hover:bg-blue-700 rounded transition-colors text-sm"
            >
              Enviar
            </button>
          </div>
        </div>

        {/* Ações rápidas */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          <button
            onClick={() => executarAcao("STATUS")}
            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors text-sm flex items-center justify-center gap-2"
          >
            <TerminalIcon className="h-4 w-4" />
            Status
          </button>
          <button
            onClick={() => executarAcao("REINICIAR_PDV")}
            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors text-sm flex items-center justify-center gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Reiniciar PDV
          </button>
          <button
            onClick={verTela}
            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors text-sm flex items-center justify-center gap-2"
          >
            <Monitor className="h-4 w-4" />
            Ver Tela
          </button>
          <button
            onClick={() => {
              if (confirm("Deseja realmente desligar o terminal remoto?")) {
                executarAcao("DESLIGAR")
              }
            }}
            className="px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors text-sm flex items-center justify-center gap-2"
          >
            <Power className="h-4 w-4" />
            Desligar
          </button>
        </div>
      </div>
    </div>
  )
}
