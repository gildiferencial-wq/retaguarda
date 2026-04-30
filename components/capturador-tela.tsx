"use client"

import { useEffect, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Monitor, MonitorOff } from "lucide-react"

interface CapturadorTelaProps {
  terminalId: number
}

export function CapturadorTela({ terminalId }: CapturadorTelaProps) {
  const [capturando, setCapturando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)

  const iniciarCaptura = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { mediaSource: "screen" },
        audio: false,
      })

      streamRef.current = stream
      setCapturando(true)
      setErro(null)

      // Criar vídeo oculto para processar stream
      const video = document.createElement("video")
      video.srcObject = stream
      video.play()
      videoRef.current = video

      // Criar canvas para capturar frames
      const canvas = document.createElement("canvas")
      canvasRef.current = canvas

      // Aguardar vídeo carregar
      video.onloadedmetadata = () => {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight

        intervalRef.current = setInterval(() => {
          enviarFrame(video, canvas)
        }, 2000)
      }

      // Detectar quando usuário para compartilhamento
      stream.getVideoTracks()[0].onended = () => {
        pararCaptura()
      }
    } catch (err) {
      console.error("[v0] Erro ao capturar tela:", err)
      setErro("Erro ao capturar tela. Certifique-se de permitir o compartilhamento.")
    }
  }

  const enviarFrame = async (video: HTMLVideoElement, canvas: HTMLCanvasElement) => {
    try {
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      // Desenhar frame atual no canvas
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      // Converter para base64 (comprimido)
      const frameData = canvas.toDataURL("image/jpeg", 0.7)

      // Enviar para banco de dados
      const supabase = createClient()
      const { error } = await supabase.from("frames_tela").insert({
        terminal_id: terminalId,
        frame_data: frameData,
        largura: canvas.width,
        altura: canvas.height,
      })

      if (error) {
        console.error("[v0] Erro ao enviar frame:", error)
      }
    } catch (err) {
      console.error("[v0] Erro ao processar frame:", err)
    }
  }

  const pararCaptura = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }

    setCapturando(false)
  }

  useEffect(() => {
    return () => {
      pararCaptura()
    }
  }, [])

  return (
    <div className="flex items-center gap-2">
      {!capturando ? (
        <button
          onClick={iniciarCaptura}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
        >
          <Monitor className="w-4 h-4" />
          Compartilhar Tela
        </button>
      ) : (
        <button
          onClick={pararCaptura}
          className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
        >
          <MonitorOff className="w-4 h-4" />
          Parar Compartilhamento
        </button>
      )}

      {erro && <span className="text-sm text-red-500">{erro}</span>}

      {capturando && (
        <span className="text-sm text-green-500 flex items-center gap-1">
          <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
          Compartilhando
        </span>
      )}
    </div>
  )
}
