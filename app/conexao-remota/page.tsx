"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Monitor, Users, Clock, CheckCircle, XCircle, Play, Video, Link2, Send } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { createBrowserClient } from "@/lib/supabase/client"
import SolicitarSuporteDialog from "@/components/conexao-remota/solicitar-suporte-dialog"
import ConectarClienteDialog from "@/components/conexao-remota/conectar-cliente-dialog"
import SessaoAtivaView from "@/components/conexao-remota/sessao-ativa-view"
import GerarLinkSuporteDialog from "@/components/conexao-remota/gerar-link-suporte"

export default function ConexaoRemotaPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [operador, setOperador] = useState<any>(null)
  const [sessoes, setSessoes] = useState<any[]>([])
  const [showSolicitarDialog, setShowSolicitarDialog] = useState(false)
  const [showConectarDialog, setShowConectarDialog] = useState(false)
  const [sessaoAtiva, setSessaoAtiva] = useState<any>(null)
  const [showGerarLinkDialog, setShowGerarLinkDialog] = useState(false)

  useEffect(() => {
    carregarDados()
  }, [])

  const carregarDados = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      router.push("/auth/login")
      return
    }

    const { data: op } = await supabase.from("operadores").select("*").eq("id", user.id).single()

    if (!op || op.nivel_acesso !== "GERENTE") {
      alert("Acesso negado! Apenas administradores podem acessar esta área.")
      router.push("/dashboard")
      return
    }

    setOperador(op)

    const { data: sessions } = await supabase
      .from("conexoes_remotas")
      .select("*")
      .order("data_solicitacao", { ascending: false })
      .limit(20)

    setSessoes(sessions || [])
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "ATIVA":
        return "text-green-600 bg-green-100"
      case "AGUARDANDO":
        return "text-yellow-600 bg-yellow-100"
      case "FINALIZADA":
        return "text-gray-600 bg-gray-100"
      case "REJEITADA":
        return "text-red-600 bg-red-100"
      default:
        return "text-gray-600 bg-gray-100"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "ATIVA":
        return <Play className="h-4 w-4" />
      case "AGUARDANDO":
        return <Clock className="h-4 w-4" />
      case "FINALIZADA":
        return <CheckCircle className="h-4 w-4" />
      case "REJEITADA":
        return <XCircle className="h-4 w-4" />
      default:
        return <Clock className="h-4 w-4" />
    }
  }

  if (sessaoAtiva) {
    return (
      <SessaoAtivaView
        sessao={sessaoAtiva}
        operador={operador}
        onFinalizarSessao={() => {
          setSessaoAtiva(null)
          carregarDados()
        }}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-800">
              <Monitor className="h-8 w-8 text-blue-600" />
              Conexão Remota
            </h1>
            <p className="mt-1 text-slate-600">Sistema de suporte remoto integrado</p>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => router.push("/dashboard")} variant="outline">
              Voltar ao Dashboard
            </Button>
            <Button
              onClick={() => setShowGerarLinkDialog(true)}
              variant="outline"
              className="border-green-600 text-green-600 hover:bg-green-50"
            >
              <Send className="mr-2 h-4 w-4" />
              Enviar Link ao Cliente
            </Button>
            <Button
              onClick={() => setShowSolicitarDialog(true)}
              variant="outline"
              className="border-blue-600 text-blue-600 hover:bg-blue-50"
            >
              <Video className="mr-2 h-4 w-4" />
              Solicitar Suporte (Cliente)
            </Button>
            <Button onClick={() => setShowConectarDialog(true)} className="bg-blue-600 hover:bg-blue-700">
              <Link2 className="mr-2 h-4 w-4" />
              Conectar ao Cliente (Suporte)
            </Button>
          </div>
        </div>

        {/* Info Card */}
        <Card className="mb-6 border-l-4 border-l-green-500 bg-green-50">
          <div className="p-4">
            <h3 className="font-semibold text-green-800 mb-2">💡 Novo: Suporte para clientes sem o sistema</h3>
            <p className="text-sm text-green-700">
              Agora você pode enviar um link via WhatsApp para clientes que não têm o sistema instalado. O cliente abre
              o link no navegador, gera um código de acesso e autoriza a conexão. Sem necessidade de instalação!
            </p>
          </div>
        </Card>

        {/* Stats Cards */}
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Sessões Ativas</p>
                <p className="text-2xl font-bold text-green-600">
                  {sessoes.filter((s) => s.status === "ATIVA").length}
                </p>
              </div>
              <Play className="h-8 w-8 text-green-600" />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Aguardando</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {sessoes.filter((s) => s.status === "AGUARDANDO").length}
                </p>
              </div>
              <Clock className="h-8 w-8 text-yellow-600" />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Hoje</p>
                <p className="text-2xl font-bold text-blue-600">
                  {
                    sessoes.filter((s) => {
                      const hoje = new Date().toDateString()
                      return new Date(s.data_solicitacao).toDateString() === hoje
                    }).length
                  }
                </p>
              </div>
              <Users className="h-8 w-8 text-blue-600" />
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600">Total</p>
                <p className="text-2xl font-bold text-slate-600">{sessoes.length}</p>
              </div>
              <Monitor className="h-8 w-8 text-slate-600" />
            </div>
          </Card>
        </div>

        {/* Tabela de Sessões */}
        <Card className="overflow-hidden">
          <div className="border-b bg-slate-50 px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-800">Histórico de Conexões</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Código</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Cliente</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Suporte</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Data/Hora</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Duração</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Status</th>
                  <th className="px-6 py-3 text-left text-sm font-semibold text-slate-600">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {sessoes.map((sessao) => (
                  <tr key={sessao.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4">
                      <span className="rounded bg-slate-100 px-2 py-1 font-mono text-sm font-bold">
                        {sessao.codigo_acesso}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">{sessao.cliente_nome || "—"}</td>
                    <td className="px-6 py-4 text-sm">{sessao.suporte_nome || "—"}</td>
                    <td className="px-6 py-4 text-sm">{new Date(sessao.data_solicitacao).toLocaleString("pt-BR")}</td>
                    <td className="px-6 py-4 text-sm">
                      {sessao.duracao_segundos ? `${Math.floor(sessao.duracao_segundos / 60)}min` : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(sessao.status)}`}
                      >
                        {getStatusIcon(sessao.status)}
                        {sessao.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {sessao.status === "ATIVA" && (
                        <Button
                          size="sm"
                          onClick={() => setSessaoAtiva(sessao)}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          Entrar
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Dialogs */}
      {showGerarLinkDialog && (
        <GerarLinkSuporteDialog open={showGerarLinkDialog} onClose={() => setShowGerarLinkDialog(false)} />
      )}

      {showSolicitarDialog && (
        <SolicitarSuporteDialog
          operador={operador}
          onClose={() => setShowSolicitarDialog(false)}
          onSucesso={() => {
            setShowSolicitarDialog(false)
            carregarDados()
          }}
        />
      )}

      {showConectarDialog && (
        <ConectarClienteDialog
          operador={operador}
          onClose={() => setShowConectarDialog(false)}
          onSucesso={(sessao) => {
            setShowConectarDialog(false)
            setSessaoAtiva(sessao)
          }}
        />
      )}
    </div>
  )
}
