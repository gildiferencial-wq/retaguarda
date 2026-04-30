"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Mail } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { CorreioDrawer } from "./correio-drawer"

interface CorreioBadgeProps {
  operadorId: string
  empresaId: string
  className?: string
}

export function CorreioBadge({ operadorId, empresaId, className }: CorreioBadgeProps) {
  const [open, setOpen] = useState(false)
  const [naoLidas, setNaoLidas] = useState(0)
  const [conversaAbrir, setConversaAbrir] = useState<string | undefined>()
  
  const supabase = createClient()

  // Carregar contagem de notificações não lidas
  const carregarNotificacoes = useCallback(async () => {
    if (!operadorId || operadorId === "undefined" || operadorId === "null") return

    try {
      const res = await fetch(`/api/correio/notificacoes?operador_id=${operadorId}`)
      if (!res.ok) {
        setNaoLidas(0)
        return
      }
      const data = await res.json()
      if (Array.isArray(data)) {
        setNaoLidas(data.length)
      } else {
        setNaoLidas(0)
      }
    } catch (error) {
      // Silencia erro para não travar a UI
      setNaoLidas(0)
    }
  }, [operadorId])

  // Carregar ao montar
  useEffect(() => {
    carregarNotificacoes()
  }, [carregarNotificacoes])

  // Realtime para novas notificações
  useEffect(() => {
    if (!operadorId) return

    const channel = supabase
      .channel(`correio-notif-${operadorId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "correio_notificacoes",
          filter: `operador_id=eq.${operadorId}`
        },
        (payload) => {
          setNaoLidas(prev => prev + 1)
          
          // Mostrar notificação do sistema se permitido
          if (Notification.permission === "granted") {
            new Notification(payload.new.titulo || "Nova mensagem", {
              body: payload.new.conteudo,
              icon: "/icons/mail.png"
            })
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [operadorId, supabase])

  // Resetar contagem ao abrir drawer
  useEffect(() => {
    if (open && naoLidas > 0) {
      // Marcar notificações como lidas
      fetch("/api/correio/notificacoes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operador_id: operadorId,
          marcar_todas: true
        })
      }).then(() => {
        setNaoLidas(0)
      })
    }
  }, [open, naoLidas, operadorId])

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className={className}
        onClick={() => setOpen(true)}
      >
        <div className="relative">
          <Mail 
            className={`h-5 w-5 transition-all ${
              naoLidas > 0 
                ? "text-primary animate-pulse" 
                : ""
            }`} 
          />
          {naoLidas > 0 && (
            <>
              {/* Efeito de brilho pulsante */}
              <span className="absolute -inset-1 rounded-full bg-primary/20 animate-ping" />
              <Badge 
                variant="destructive" 
                className="absolute -top-2 -right-2 h-5 min-w-5 flex items-center justify-center p-0 text-[10px] animate-bounce"
              >
                {naoLidas > 99 ? "99+" : naoLidas}
              </Badge>
            </>
          )}
        </div>
      </Button>

      <CorreioDrawer
        open={open}
        onOpenChange={setOpen}
        operadorId={operadorId}
        empresaId={empresaId}
        conversaInicial={conversaAbrir}
      />
    </>
  )
}
