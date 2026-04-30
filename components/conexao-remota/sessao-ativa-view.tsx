"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createBrowserClient } from "@/lib/supabase/client"
import { MessageSquare, Monitor, MousePointer, Pencil, PhoneOff, Send, Eye, Hand } from "lucide-react"

interface Props {
  sessao: any
  operador: any
  onFinalizarSessao: () => void
}

export default function SessaoAtivaView({ sessao, operador, onFinalizarSessao }: Props) {
  const supabase = createBrowserClient()
  const [mensagens, setMensagens] = useState<any[]>([])
  const [novaMensagem, setNovaMensagem] = useState("")
  const [modoControle, setModoControle] = useState(false)
  const [showChat, setShowChat] = useState(true)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    carregarMensagens()

    // Simular recebimento de mensagens
    const interval = setInterval(carregarMensagens, 3000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [mensagens])

  const carregarMensagens = async () => {
    const { data } = await supabase
      .from("conexoes_remotas_chat")
      .select("*")
      .eq("conexao_id", sessao.id)
      .order("data_envio", { ascending: true })

    if (data) setMensagens(data)
  }

  const enviarMensagem = async () => {
    if (!novaMensagem.trim()) return

    await supabase.from("conexoes_remotas_chat").insert({
      conexao_id: sessao.id,
      remetente_id: operador.id,
      remetente_nome: operador.nome,
      mensagem: novaMensagem,
    })

    setNovaMensagem("")
    carregarMensagens()
  }

  const finalizarConexao = async () => {
    if (!confirm("Deseja realmente finalizar a conexão remota?")) return

    const duracao = Math.floor((Date.now() - new Date(sessao.data_inicio || sessao.data_solicitacao).getTime()) / 1000)

    await supabase
      .from("conexoes_remotas")
      .update({
        status: "FINALIZADA",
        data_fim: new Date().toISOString(),
        duracao_segundos: duracao,
      })
      .eq("id", sessao.id)

    onFinalizarSessao()
  }

  return (
    <div className="flex h-screen flex-col bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-700 bg-slate-800 px-4 py-3">
        <div className="flex items-center gap-4">
          <Monitor className="h-5 w-5 text-green-400" />
          <div>
            <h2 className="font-semibold text-white">Sessão Remota Ativa</h2>
            <p className="text-sm text-slate-400">
              Cliente: {sessao.cliente_nome || "Aguardando..."} | Código: {sessao.codigo_acesso}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={modoControle ? "default" : "outline"}
            onClick={() => setModoControle(!modoControle)}
            className={modoControle ? "bg-blue-600" : ""}
          >
            {modoControle ? <Hand className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
            {modoControle ? "Controlando" : "Apenas Visualizando"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowChat(!showChat)}>
            <MessageSquare className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="destructive" onClick={finalizarConexao}>
            <PhoneOff className="mr-2 h-4 w-4" />
            Finalizar
          </Button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Tela Compartilhada */}
        <div className="flex-1 bg-slate-800 p-4">
          <div className="flex h-full items-center justify-center rounded-lg border-2 border-dashed border-slate-600 bg-slate-900">
            <div className="text-center">
              <Monitor className="mx-auto mb-4 h-16 w-16 text-slate-600" />
              <p className="text-lg font-medium text-slate-400">Tela do Cliente Será Exibida Aqui</p>
              <p className="mt-2 text-sm text-slate-500">Sistema de compartilhamento de tela via WebRTC</p>
              <div className="mt-4 rounded-lg bg-slate-800 p-4 text-left">
                <p className="mb-2 text-sm font-semibold text-slate-300">Funcionalidades:</p>
                <ul className="space-y-1 text-sm text-slate-400">
                  <li className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-green-400" />
                    Visualização em tempo real do sistema POS
                  </li>
                  <li className="flex items-center gap-2">
                    <MousePointer className="h-4 w-4 text-blue-400" />
                    Controle remoto de mouse e teclado (com permissão)
                  </li>
                  <li className="flex items-center gap-2">
                    <Pencil className="h-4 w-4 text-yellow-400" />
                    Ferramentas de anotação na tela
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Chat Lateral */}
        {showChat && (
          <div className="flex w-80 flex-col border-l border-slate-700 bg-slate-800">
            <div className="border-b border-slate-700 px-4 py-3">
              <h3 className="font-semibold text-white">Chat</h3>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {mensagens.map((msg) => {
                const isMinha = msg.remetente_id === operador.id
                return (
                  <div key={msg.id} className={`flex ${isMinha ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[80%] rounded-lg px-3 py-2 ${isMinha ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-100"}`}
                    >
                      <p className="mb-1 text-xs font-semibold">{msg.remetente_nome}</p>
                      <p className="text-sm">{msg.mensagem}</p>
                      <p className="mt-1 text-xs opacity-70">
                        {new Date(msg.data_envio).toLocaleTimeString("pt-BR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                )
              })}
              <div ref={chatEndRef} />
            </div>

            <div className="border-t border-slate-700 p-4">
              <div className="flex gap-2">
                <Input
                  value={novaMensagem}
                  onChange={(e) => setNovaMensagem(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && enviarMensagem()}
                  placeholder="Digite sua mensagem..."
                  className="flex-1 bg-slate-700 text-white"
                />
                <Button onClick={enviarMensagem} size="sm">
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Banner de Aviso (para o cliente) */}
      <div className="border-t border-yellow-600 bg-yellow-500/20 px-4 py-2">
        <p className="text-center text-sm font-medium text-yellow-300">
          ⚠️ ATENÇÃO: Suporte remoto ativo - {operador.nome} está conectado ao seu sistema
        </p>
      </div>
    </div>
  )
}
