"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, MessageSquare, Send } from "lucide-react"
import Link from "next/link"

interface Notificacao {
  id: number
  tipo: string
  titulo: string
  mensagem: string
  lida: boolean
  created_at: string
  link_relacionado: string | null
}

export default function MensagensPage() {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [respostas, setRespostas] = useState<Record<number, string>>({})
  const [representanteId, setRepresentanteId] = useState<number | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [novaMensagem, setNovaMensagem] = useState("")
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    const repData = localStorage.getItem("representante_app")
    if (repData) {
      const rep = JSON.parse(repData)
      setRepresentanteId(rep.id)
      setEmpresaId(rep.empresa_id)
      loadNotificacoes(rep.id)
    }
  }, [])

  async function loadNotificacoes(repId: number) {
    const supabase = createClient()

    const { data } = await supabase
      .from("notificacoes_representantes")
      .select("*")
      .eq("representante_id", repId)
      .order("created_at", { ascending: false })

    if (data) {
      setNotificacoes(data)
    }
  }

  async function marcarComoLida(id: number) {
    const supabase = createClient()

    await supabase
      .from("notificacoes_representantes")
      .update({ lida: true, data_leitura: new Date().toISOString() })
      .eq("id", id)

    setNotificacoes((prev) => prev.map((n) => (n.id === id ? { ...n, lida: true } : n)))
  }

  async function enviarResposta(notificacaoId: number) {
    const resposta = respostas[notificacaoId]
    if (!resposta || !representanteId) return

    const supabase = createClient()

    await supabase.from("notificacoes_representantes").insert({
      representante_id: representanteId,
      tipo: "RESPOSTA",
      titulo: "Resposta do Representante",
      mensagem: resposta,
      lida: false,
    })

    setRespostas((prev) => ({ ...prev, [notificacaoId]: "" }))
    alert("Resposta enviada com sucesso!")
  }

  async function enviarNovaMensagem() {
    if (!novaMensagem.trim() || !representanteId || !empresaId) return

    setEnviando(true)
    const supabase = createClient()

    try {
      // Buscar nome do representante
      const { data: repInfo } = await supabase
        .from("representantes")
        .select("nome")
        .eq("id", representanteId)
        .single()

      // Gravar na tabela mensagens_representantes para aparecer na administração
      const { error: msgError } = await supabase.from("mensagens_representantes").insert({
        representante_id: representanteId,
        tipo: "MENSAGEM",
        mensagem: novaMensagem,
        status: "PENDENTE",
        data_envio: new Date().toISOString(),
      })

      if (msgError) throw msgError

      // Criar notificação para o representante como confirmação
      await supabase.from("notificacoes_representantes").insert({
        representante_id: representanteId,
        tipo: "ENVIADA",
        titulo: "Mensagem Enviada",
        mensagem: novaMensagem,
        lida: true,
      })

      setNovaMensagem("")
      alert("Mensagem enviada para a administração! Acesse Vendas > App Representante para ver no painel.")
      loadNotificacoes(representanteId)
    } catch {
      alert("Erro ao enviar mensagem")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border-b shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4 h-16">
            <Link href="/app-vendas/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold">Mensagens</h1>
              <p className="text-sm text-muted-foreground">Comunicação com o administrativo</p>
            </div>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Card para Nova Mensagem */}
        <Card className="mb-6">
          <div className="p-6">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Send className="h-5 w-5 text-blue-600" />
              Enviar Mensagem para Administração
            </h3>
            <Textarea
              placeholder="Digite sua mensagem para o administrativo..."
              value={novaMensagem}
              onChange={(e) => setNovaMensagem(e.target.value)}
              rows={3}
              className="mb-3"
            />
            <Button
              onClick={enviarNovaMensagem}
              disabled={!novaMensagem.trim() || enviando}
              className="w-full sm:w-auto"
            >
              {enviando ? (
                "Enviando..."
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Enviar Mensagem
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Lista de Mensagens */}
        <h3 className="font-semibold mb-4">Histórico de Mensagens</h3>
        <div className="space-y-4">
          {notificacoes.map((notif) => (
            <Card key={notif.id} className={notif.lida ? "" : "border-blue-500 border-2"}>
              <div className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5 text-blue-600" />
                    <h3 className="font-semibold">{notif.titulo}</h3>
                  </div>
                  {!notif.lida && <Badge className="bg-blue-500">Nova</Badge>}
                </div>

                <p className="text-sm text-muted-foreground mb-4">{notif.mensagem}</p>

                <div className="text-xs text-muted-foreground mb-4">
                  {new Date(notif.created_at).toLocaleString("pt-BR")}
                </div>

                {!notif.lida && (
                  <Button variant="outline" size="sm" onClick={() => marcarComoLida(notif.id)} className="mb-4">
                    Marcar como lida
                  </Button>
                )}

                {/* Campo de resposta */}
                <div className="border-t pt-4">
                  <p className="text-sm font-semibold mb-2">Responder:</p>
                  <div className="flex gap-2">
                    <Textarea
                      placeholder="Digite sua resposta..."
                      value={respostas[notif.id] || ""}
                      onChange={(e) => setRespostas((prev) => ({ ...prev, [notif.id]: e.target.value }))}
                      rows={2}
                    />
                    <Button onClick={() => enviarResposta(notif.id)} disabled={!respostas[notif.id]} className="gap-2">
                      <Send className="h-4 w-4" />
                      Enviar
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {notificacoes.length === 0 && (
          <div className="text-center py-12">
            <MessageSquare className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg text-muted-foreground">Nenhuma mensagem</p>
          </div>
        )}
      </div>
    </div>
  )
}
