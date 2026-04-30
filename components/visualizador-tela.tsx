"use client"

import type React from "react"

import { useEffect, useState, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { Monitor, RefreshCw, Mouse, Keyboard } from "lucide-react"

interface VisualizadorTelaProps {
  terminalId: number
  terminalNome: string
  terminalIp: string
}

export function VisualizadorTela({ terminalId, terminalNome, terminalIp }: VisualizadorTelaProps) {
  const [frameAtual, setFrameAtual] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null)
  const [dimensoes, setDimensoes] = useState<{ largura: number; altura: number } | null>(null)
  const [controleAtivo, setControleAtivo] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const supabase = createClient()

    const buscarFrameAtual = async () => {
      const { data, error } = await supabase
        .from("frames_tela")
        .select("*")
        .eq("terminal_id", terminalId)
        .order("timestamp", { ascending: false })
        .limit(1)
        .single()

      if (data && !error) {
        setFrameAtual(data.frame_data)
        setUltimaAtualizacao(new Date(data.timestamp))
        setDimensoes({ largura: data.largura, altura: data.altura })
        setCarregando(false)
      } else if (error && error.code !== "PGRST116") {
        console.error("[v0] Erro ao buscar frame:", error)
      }
    }

    // Buscar frame inicial
    buscarFrameAtual()

    // Atualizar a cada 2 segundos
    const interval = setInterval(buscarFrameAtual, 2000)

    return () => clearInterval(interval)
  }, [terminalId])

  const enviarComandoMouse = async (tipo: string, x: number, y: number, botao?: string) => {
    const supabase = createClient()

    await supabase.from("comandos_remotos").insert({
      terminal_id: terminalId,
      comando: JSON.stringify({ tipo, x, y, botao }),
      tipo: "mouse",
      usuario_origem: "Sistema Web",
    })
  }

  const enviarComandoTeclado = async (tecla: string, modificadores?: string[]) => {
    const supabase = createClient()

    await supabase.from("comandos_remotos").insert({
      terminal_id: terminalId,
      comando: JSON.stringify({ tipo: "keypress", tecla, modificadores }),
      tipo: "keyboard",
      usuario_origem: "Sistema Web",
    })
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!controleAtivo || !imageRef.current || !dimensoes) return

    const rect = imageRef.current.getBoundingClientRect()
    const x = Math.round(((e.clientX - rect.left) / rect.width) * dimensoes.largura)
    const y = Math.round(((e.clientY - rect.top) / rect.height) * dimensoes.altura)

    enviarComandoMouse("mousemove", x, y)
  }

  const handleMouseClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!controleAtivo || !imageRef.current || !dimensoes) return
    e.preventDefault()

    const rect = imageRef.current.getBoundingClientRect()
    const x = Math.round(((e.clientX - rect.left) / rect.width) * dimensoes.largura)
    const y = Math.round(((e.clientY - rect.top) / rect.height) * dimensoes.altura)

    const botao = e.button === 0 ? "left" : e.button === 2 ? "right" : "middle"
    enviarComandoMouse("mouseclick", x, y, botao)
  }

  useEffect(() => {
    if (!controleAtivo) return

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault()
      const modificadores: string[] = []
      if (e.ctrlKey) modificadores.push("ctrl")
      if (e.shiftKey) modificadores.push("shift")
      if (e.altKey) modificadores.push("alt")

      enviarComandoTeclado(e.key, modificadores)
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [controleAtivo])

  const formatarTempo = (data: Date) => {
    const diff = Date.now() - data.getTime()
    const segundos = Math.floor(diff / 1000)

    if (segundos < 5) return "Agora"
    if (segundos < 60) return `${segundos}s atrás`
    const minutos = Math.floor(segundos / 60)
    return `${minutos}m atrás`
  }

  return (
    <div className="fixed inset-0 bg-gray-900 flex flex-col">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Monitor className="h-5 w-5 text-blue-400" />
            <div>
              <h2 className="text-white font-semibold">Tela Remota - {terminalNome}</h2>
              <p className="text-sm text-gray-400">IP: {terminalIp}</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => setControleAtivo(!controleAtivo)}
              className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                controleAtivo ? "bg-green-600 hover:bg-green-700" : "bg-gray-700 hover:bg-gray-600"
              }`}
            >
              {controleAtivo ? (
                <>
                  <Mouse className="h-4 w-4" />
                  <Keyboard className="h-4 w-4" />
                  <span className="text-sm">Controle Ativo</span>
                </>
              ) : (
                <>
                  <Mouse className="h-4 w-4" />
                  <span className="text-sm">Ativar Controle</span>
                </>
              )}
            </button>

            {ultimaAtualizacao && (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <RefreshCw className="h-4 w-4" />
                {formatarTempo(ultimaAtualizacao)}
              </div>
            )}

            {dimensoes && (
              <div className="text-sm text-gray-400">
                {dimensoes.largura} × {dimensoes.altura}
              </div>
            )}

            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-sm text-green-400">Streaming</span>
            </div>
          </div>
        </div>
      </div>

      {/* Área de visualização */}
      <div className="flex-1 overflow-auto bg-gray-800 p-6">
        <div className="max-w-full mx-auto">
          {carregando ? (
            <div className="flex flex-col items-center justify-center h-96 text-gray-400">
              <Monitor className="h-16 w-16 mb-4 animate-pulse" />
              <p className="text-lg">Aguardando compartilhamento de tela...</p>
              <p className="text-sm text-gray-500 mt-2">O terminal remoto precisa iniciar o compartilhamento</p>
            </div>
          ) : frameAtual ? (
            <div className="bg-black rounded-lg overflow-hidden shadow-2xl">
              <img
                ref={imageRef}
                src={frameAtual || "/placeholder.svg"}
                alt="Tela remota"
                className={`w-full h-auto ${controleAtivo ? "cursor-none" : "cursor-default"}`}
                style={{ maxWidth: "100%", height: "auto" }}
                onMouseMove={handleMouseMove}
                onClick={handleMouseClick}
                onContextMenu={(e) => {
                  e.preventDefault()
                  handleMouseClick(e as any)
                }}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-96 text-gray-400">
              <Monitor className="h-16 w-16 mb-4" />
              <p className="text-lg">Nenhum frame recebido ainda</p>
              <p className="text-sm text-gray-500 mt-2">Aguardando o terminal compartilhar a tela</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer com informações */}
      <div className="bg-gray-800 border-t border-gray-700 px-6 py-3">
        <div className="flex items-center justify-between text-xs text-gray-400">
          <div>Atualização automática a cada 2 segundos • Qualidade: JPEG 70%</div>
          <div>
            {controleAtivo
              ? "Controle ativo: Clique e digite para interagir com a máquina remota"
              : "Clique em 'Ativar Controle' para interagir com a máquina remota"}
          </div>
        </div>
      </div>
    </div>
  )
}
