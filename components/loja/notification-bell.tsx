"use client"

import { useState, useEffect, useCallback } from "react"
import { Bell, X, Megaphone } from "lucide-react"

interface Notificacao {
  id: string
  titulo: string
  mensagem: string
  imagem_url: string | null
  created_at: string
}

export function NotificationBell({ empresaId, slug }: { empresaId: string; slug: string }) {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [showPanel, setShowPanel] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [pushPermission, setPushPermission] = useState<string>("default")

  const fetchNotificacoes = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications/list?empresa_id=${empresaId}`)
      const data = await res.json()
      if (data.notificacoes) {
        setNotificacoes(data.notificacoes)
        // Contar nao lidas baseado no localStorage
        const lastRead = localStorage.getItem(`notif-last-read-${empresaId}`)
        const lastReadDate = lastRead ? new Date(lastRead) : new Date(0)
        const unread = data.notificacoes.filter(
          (n: Notificacao) => new Date(n.created_at) > lastReadDate
        ).length
        setUnreadCount(unread)
      }
    } catch {
      // silenciar erros
    }
  }, [empresaId])

  useEffect(() => {
    fetchNotificacoes()
    const interval = setInterval(fetchNotificacoes, 30000) // Atualizar a cada 30s
    return () => clearInterval(interval)
  }, [fetchNotificacoes])

  // Verificar permissao de notificacao
  useEffect(() => {
    if ("Notification" in window) {
      setPushPermission(Notification.permission)
    }
  }, [])

  const subscribeToPush = async () => {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return

      const permission = await Notification.requestPermission()
      setPushPermission(permission)

      if (permission !== "granted") return

      const registration = await navigator.serviceWorker.ready
      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

      if (!vapidKey) return

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      })

      await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          empresa_id: empresaId,
          slug,
        }),
      })
    } catch {
      // silenciar
    }
  }

  const handleOpenPanel = () => {
    setShowPanel(true)
    // Marcar como lidas
    localStorage.setItem(`notif-last-read-${empresaId}`, new Date().toISOString())
    setUnreadCount(0)
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMin = Math.floor(diffMs / 60000)
    const diffHrs = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMin < 1) return "Agora"
    if (diffMin < 60) return `${diffMin} min atras`
    if (diffHrs < 24) return `${diffHrs}h atras`
    if (diffDays < 7) return `${diffDays}d atras`
    return date.toLocaleDateString("pt-BR")
  }

  return (
    <>
      {/* Botao do sino */}
      <button
        onClick={handleOpenPanel}
        className="relative p-2 rounded-full hover:bg-gray-100 transition-colors"
        aria-label="Notificacoes"
      >
        <Bell className="h-5 w-5 text-gray-700" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Painel de notificacoes */}
      {showPanel && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowPanel(false)} />
          <div className="relative w-full max-w-sm bg-white h-full shadow-xl flex flex-col animate-in slide-in-from-right">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50">
              <h2 className="font-bold text-lg text-gray-900">Notificacoes</h2>
              <button onClick={() => setShowPanel(false)} className="p-1 rounded-full hover:bg-gray-200">
                <X className="h-5 w-5 text-gray-600" />
              </button>
            </div>

            {/* Ativar notificacoes push */}
            {pushPermission !== "granted" && "Notification" in window && (
              <div className="mx-4 mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-800 font-medium mb-2">Ative as notificacoes para receber ofertas</p>
                <button
                  onClick={subscribeToPush}
                  className="w-full bg-blue-600 text-white font-medium text-sm px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Ativar Notificacoes
                </button>
              </div>
            )}

            {/* Lista de notificacoes */}
            <div className="flex-1 overflow-y-auto">
              {notificacoes.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                  <Bell className="h-12 w-12 mb-3 opacity-30" />
                  <p className="text-sm">Nenhuma notificacao ainda</p>
                </div>
              ) : (
                <div className="divide-y">
                  {notificacoes.map((notif) => (
                    <div key={notif.id} className="px-4 py-3 hover:bg-gray-50 transition-colors">
                      <div className="flex gap-3">
                        <div className="flex-shrink-0 mt-0.5">
                          <div className="bg-green-100 rounded-full p-2">
                            <Megaphone className="h-4 w-4 text-green-600" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-gray-900">{notif.titulo}</p>
                          {notif.mensagem && (
                            <p className="text-sm text-gray-600 mt-0.5 line-clamp-2">{notif.mensagem}</p>
                          )}
                          {notif.imagem_url && (
                            <img
                              src={notif.imagem_url || "/placeholder.svg"}
                              alt=""
                              className="mt-2 w-full h-32 object-cover rounded-lg"
                            />
                          )}
                          <p className="text-xs text-gray-400 mt-1">{formatDate(notif.created_at)}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
