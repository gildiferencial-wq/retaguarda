"use client"

import { useState } from "react"
import {
  Monitor,
  Wifi,
  WifiOff,
  Server,
  RefreshCw,
  X,
  Clock,
  AlertCircle,
  MessageCircle,
  Plug,
  Copy,
} from "lucide-react"
import { enviarConviteWhatsApp, aprovarSolicitacao, rejeitarSolicitacao } from "@/app/actions/conexao-remota"

interface Terminal {
  id: number
  nome_terminal: string
  ip_terminal: string
  status: string
  ultima_atividade: string
}

interface Solicitacao {
  id: number
  nome_terminal: string
  ip_terminal: string
  codigo_acesso: string
  created_at: string
}

interface Convite {
  id: number
  codigo_convite: string
  nome_terminal: string
  telefone: string
  status: string
  created_at: string
}

export default function ConexaoRemotaClient({
  terminais,
  solicitacoes,
  convites,
  userEmail = "",
}: {
  terminais: Terminal[]
  solicitacoes: Solicitacao[]
  convites: Convite[]
  userEmail?: string
}) {
  const [showConviteModal, setShowConviteModal] = useState(false)
  const [showConectarModal, setShowConectarModal] = useState(false)
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [loading, setLoading] = useState(false)
  const [nomeTerminal, setNomeTerminal] = useState("")
  const [telefone, setTelefone] = useState("")
  const [mensagem, setMensagem] = useState("")
  const [codigoConexao, setCodigoConexao] = useState("")
  const [senhaConexao, setSenhaConexao] = useState("")
  const [nomeUsuario, setNomeUsuario] = useState(userEmail)
  const [modoConexao, setModoConexao] = useState<"foreground" | "background">("foreground")
  const [copiedLink, setCopiedLink] = useState(false)

  const handleEnviarConvite = async () => {
    if (!nomeTerminal || !telefone) {
      alert("Preencha todos os campos obrigatórios")
      return
    }

    setLoading(true)
    try {
      const result = await enviarConviteWhatsApp(nomeTerminal, telefone, mensagem)
      if (result.success) {
        alert(`Convite enviado com sucesso via WhatsApp!\nCódigo: ${result.codigo}`)
        setShowConviteModal(false)
        setNomeTerminal("")
        setTelefone("")
        setMensagem("")
        window.location.reload()
      } else {
        alert("Erro ao enviar convite: " + result.error)
      }
    } catch (error) {
      alert("Erro ao enviar convite")
    } finally {
      setLoading(false)
    }
  }

  const handleAprovar = async (solicitacaoId: number) => {
    if (!confirm("Deseja aprovar esta solicitação de conexão?")) return

    setLoading(true)
    try {
      const result = await aprovarSolicitacao(solicitacaoId)
      if (result.success) {
        alert("Solicitação aprovada com sucesso!")
        window.location.reload()
      } else {
        alert("Erro ao aprovar solicitação: " + result.error)
      }
    } catch (error) {
      alert("Erro ao aprovar solicitação")
    } finally {
      setLoading(false)
    }
  }

  const handleRejeitar = async (solicitacaoId: number) => {
    const motivo = prompt("Digite o motivo da rejeição (opcional):")
    if (motivo === null) return

    setLoading(true)
    try {
      const result = await rejeitarSolicitacao(solicitacaoId, motivo)
      if (result.success) {
        alert("Solicitação rejeitada!")
        window.location.reload()
      } else {
        alert("Erro ao rejeitar solicitação: " + result.error)
      }
    } catch (error) {
      alert("Erro ao rejeitar solicitação")
    } finally {
      setLoading(false)
    }
  }

  const handleConectar = async () => {
    if (!codigoConexao || !senhaConexao || !nomeUsuario) {
      alert("Preencha todos os campos")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/conexao-remota/validar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: codigoConexao,
          senha: senhaConexao,
          usuario_origem: nomeUsuario,
        }),
      })

      const result = await response.json()

      if (!result.success) {
        alert(result.error || "Código ou senha inválidos")
        setLoading(false)
        return
      }

      const urlControle = `/configuracoes/conexao-remota/controlar/${result.terminalId}?usuario=${encodeURIComponent(nomeUsuario)}`

      if (modoConexao === "background") {
        window.open(urlControle, "_blank", "width=800,height=600,menubar=no,toolbar=no,location=no")
        alert("Conexão estabelecida em segundo plano! O destino pode continuar trabalhando.")
      } else {
        window.location.href = urlControle
      }

      setShowConectarModal(false)
      setCodigoConexao("")
      setSenhaConexao("")
    } catch (error) {
      alert("Erro ao conectar: " + error)
    } finally {
      setLoading(false)
    }
  }

  const handleCopyLink = () => {
    const link = typeof window !== "undefined" ? `${window.location.origin}/conectar-terminal` : ""
    navigator.clipboard.writeText(link)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2000)
  }

  const handleEnviarLinkWhatsApp = () => {
    const link = typeof window !== "undefined" ? `${window.location.origin}/conectar-terminal` : ""
    const mensagemWhats = `Acesse este link para conectar seu terminal ao sistema:\n\n${link}`
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(mensagemWhats)}`
    window.open(whatsappUrl, "_blank")
    setShowLinkModal(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Monitor className="h-8 w-8 text-blue-600" />
                <h1 className="text-3xl font-bold text-gray-900">Conexão Remota</h1>
              </div>
              <p className="text-gray-600">Gerencie terminais e computadores conectados ao sistema</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowConectarModal(true)}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:opacity-50"
              >
                <Plug className="h-5 w-5" />
                Conectar a Terminal
              </button>
              <button
                onClick={() => setShowLinkModal(true)}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium disabled:opacity-50"
              >
                <MessageCircle className="h-5 w-5" />
                Enviar Link WhatsApp
              </button>
              <button
                onClick={() => setShowConviteModal(true)}
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium disabled:opacity-50"
              >
                <MessageCircle className="h-5 w-5" />
                Enviar Convite
              </button>
            </div>
          </div>
        </div>

        {/* Solicitações Pendentes */}
        {solicitacoes.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-6 w-6 text-yellow-600" />
              <h2 className="text-xl font-semibold text-yellow-900">Solicitações Pendentes ({solicitacoes.length})</h2>
            </div>
            <div className="space-y-3">
              {solicitacoes.map((sol) => (
                <div key={sol.id} className="bg-white rounded-lg p-4 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">{sol.nome_terminal}</p>
                    <p className="text-sm text-gray-600">IP: {sol.ip_terminal}</p>
                    <p className="text-xs text-gray-500">{new Date(sol.created_at).toLocaleString("pt-BR")}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleAprovar(sol.id)}
                      disabled={loading}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                    >
                      Aprovar
                    </button>
                    <button
                      onClick={() => handleRejeitar(sol.id)}
                      disabled={loading}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                    >
                      Rejeitar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Status do Servidor */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Status do Servidor</h2>
            <div className="flex items-center gap-2">
              <Wifi className="h-5 w-5 text-green-600" />
              <span className="text-green-600 font-medium">Online</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Server className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-600">Servidor Principal</span>
              </div>
              <p className="text-xl font-bold text-gray-900 break-all">azzzhpvvrnlpxkqhyiyt.supabase.co</p>
            </div>

            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <Monitor className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-600">Terminais Online</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{terminais.length}</p>
            </div>

            <div className="border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <RefreshCw className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-gray-600">Última Atualização</span>
              </div>
              <p className="text-lg font-bold text-gray-900">{new Date().toLocaleTimeString("pt-BR")}</p>
            </div>
          </div>
        </div>

        {/* Terminais Online */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Terminais Online</h2>
            <a
              href="/configuracoes/conexao-remota"
              className="inline-flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Atualizar
            </a>
          </div>

          {terminais.length === 0 ? (
            <div className="text-center py-12">
              <WifiOff className="h-16 w-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-2">Nenhum terminal online no momento</p>
              <p className="text-sm text-gray-400">
                Os terminais aparecerão aqui quando estiverem online e disponíveis para conexão
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Terminal</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">IP</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Status</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Última Atividade</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {terminais.map((terminal) => (
                    <tr key={terminal.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4 font-medium text-gray-900">{terminal.nome_terminal}</td>
                      <td className="py-3 px-4 text-gray-600">{terminal.ip_terminal}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                            terminal.status === "ONLINE" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {terminal.status === "ONLINE" ? (
                            <Wifi className="h-3 w-3" />
                          ) : (
                            <WifiOff className="h-3 w-3" />
                          )}
                          {terminal.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-gray-600 text-sm">
                        {new Date(terminal.ultima_atividade).toLocaleString("pt-BR")}
                      </td>
                      <td className="py-3 px-4">
                        <a
                          href={`/configuracoes/conexao-remota/controlar/${terminal.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          <Plug className="h-3 w-3" />
                          Conectar
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Link para Módulo de Recepção */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-semibold text-blue-900 mb-2 flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Módulo de Recepção para Terminais Remotos
          </h3>
          <p className="text-sm text-blue-800 mb-3">
            Os terminais remotos devem acessar este link para solicitar conexão:
          </p>
          <div className="bg-white rounded border border-blue-200 p-3 flex items-center gap-2">
            <a
              href="/conectar-terminal"
              target="_blank"
              className="text-blue-600 hover:text-blue-800 font-mono text-sm underline flex-1"
              rel="noreferrer"
            >
              {typeof window !== "undefined" ? window.location.origin : ""}/conectar-terminal
            </a>
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors text-sm font-medium flex items-center gap-1"
            >
              <Copy className="h-4 w-4" />
              {copiedLink ? "Copiado!" : "Copiar"}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Enviar Convite WhatsApp */}
      {showConviteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-6 w-6 text-purple-600" />
                <h3 className="text-xl font-semibold text-gray-900">Enviar Convite via WhatsApp</h3>
              </div>
              <button
                onClick={() => setShowConviteModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4">
                Um código de acesso será gerado e enviado automaticamente via WhatsApp
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nome do Terminal *</label>
                  <input
                    type="text"
                    value={nomeTerminal}
                    onChange={(e) => setNomeTerminal(e.target.value)}
                    placeholder="Ex: Caixa 01"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Telefone (WhatsApp) *</label>
                  <input
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="(11) 98765-4321"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mensagem Personalizada</label>
                  <textarea
                    rows={3}
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    placeholder="Adicione uma mensagem ao convite (opcional)"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => setShowConviteModal(false)}
                disabled={loading}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleEnviarConvite}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50"
              >
                {loading ? "Enviando..." : "Enviar WhatsApp"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showConectarModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <Plug className="h-6 w-6 text-blue-600" />
                <h3 className="text-xl font-semibold text-gray-900">Conectar a Terminal Remoto</h3>
              </div>
              <button
                onClick={() => setShowConectarModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4">Digite o código e senha fornecidos pelo terminal de destino</p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Seu Nome (Usuário) *</label>
                  <input
                    type="text"
                    value={nomeUsuario}
                    onChange={(e) => setNomeUsuario(e.target.value)}
                    placeholder="Ex: João Silva"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Código de Acesso *</label>
                  <input
                    type="text"
                    value={codigoConexao}
                    onChange={(e) => setCodigoConexao(e.target.value.toUpperCase())}
                    placeholder="Ex: ABC123"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Senha *</label>
                  <input
                    type="password"
                    value={senhaConexao}
                    onChange={(e) => setSenhaConexao(e.target.value)}
                    placeholder="Digite a senha"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Modo de Conexão</label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="modo"
                        value="foreground"
                        checked={modoConexao === "foreground"}
                        onChange={(e) => setModoConexao(e.target.value as any)}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <span className="font-medium text-gray-900">Primeiro Plano</span>
                        <p className="text-sm text-gray-600">
                          Abre em nova aba principal (interrompe trabalho do destino)
                        </p>
                      </div>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="modo"
                        value="background"
                        checked={modoConexao === "background"}
                        onChange={(e) => setModoConexao(e.target.value as any)}
                        className="text-blue-600 focus:ring-blue-500"
                      />
                      <div>
                        <span className="font-medium text-gray-900">Segundo Plano</span>
                        <p className="text-sm text-gray-600">
                          Abre em janela pequena (destino pode continuar trabalhando)
                        </p>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => setShowConectarModal(false)}
                disabled={loading}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={handleConectar}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {loading ? "Conectando..." : "Conectar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showLinkModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-6 w-6 text-green-600" />
                <h3 className="text-xl font-semibold text-gray-900">Enviar Link via WhatsApp</h3>
              </div>
              <button
                onClick={() => setShowLinkModal(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            <div className="p-6">
              <p className="text-sm text-gray-600 mb-4">
                Envie o link do módulo de recepção para o terminal destino via WhatsApp
              </p>
              <div className="bg-gray-50 rounded-lg p-4 mb-4 border border-gray-200">
                <p className="text-xs text-gray-600 mb-2">Link que será enviado:</p>
                <p className="font-mono text-sm text-gray-900 break-all">
                  {typeof window !== "undefined" ? window.location.origin : ""}/conectar-terminal
                </p>
              </div>
              <p className="text-xs text-gray-500">
                O destinatário poderá acessar este link para gerar código e senha de conexão
              </p>
            </div>
            <div className="flex gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => setShowLinkModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleEnviarLinkWhatsApp}
                className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle className="h-4 w-4" />
                Enviar WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
