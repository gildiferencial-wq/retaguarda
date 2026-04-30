"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Shield, Check, X, Monitor } from "lucide-react"

export default function SuporteRemotoPage() {
  const [codigoAcesso, setCodigoAcesso] = useState<string>("")
  const [senhaAutorizacao, setSenhaAutorizacao] = useState<string>("")
  const [nomeCliente, setNomeCliente] = useState<string>("")
  const [empresaCliente, setEmpresaCliente] = useState<string>("")
  const [telefoneCliente, setTelefoneCliente] = useState<string>("")
  const [dadosPreenchidos, setDadosPreenchidos] = useState(false)
  const [conexaoAceita, setConexaoAceita] = useState(false)
  const [conexaoRecusada, setConexaoRecusada] = useState(false)
  const [aguardandoSuporte, setAguardandoSuporte] = useState(false)

  useEffect(() => {
    const codigo = Math.floor(100000 + Math.random() * 900000).toString()
    const senha = Math.floor(1000 + Math.random() * 9000).toString()
    setCodigoAcesso(codigo)
    setSenhaAutorizacao(senha)
    console.log("[v0] Código de acesso gerado:", codigo)
    console.log("[v0] Senha de autorização gerada:", senha)
  }, [])

  const validarDados = () => {
    if (!nomeCliente.trim() || !empresaCliente.trim() || !telefoneCliente.trim()) {
      alert("Por favor, preencha todos os campos")
      return false
    }
    return true
  }

  const confirmarDados = () => {
    if (validarDados()) {
      setDadosPreenchidos(true)
    }
  }

  const aceitarConexao = async () => {
    try {
      console.log("[v0] Registrando autorização de conexão")

      const response = await fetch("/api/conexao-remota/registrar-sessao", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          codigo_acesso: codigoAcesso,
          senha_autorizacao: senhaAutorizacao,
          nome_cliente: nomeCliente,
          empresa_cliente: empresaCliente,
          telefone_cliente: telefoneCliente,
          status: "AGUARDANDO",
          cliente_autorizou: true,
          data_autorizacao: new Date().toISOString(),
          ip_cliente: window.location.hostname,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        console.error("[v0] Erro ao registrar sessão:", error)
        alert("Erro ao registrar autorização. Tente novamente.")
        return
      }

      const data = await response.json()
      console.log("[v0] Sessão registrada:", data)
      setConexaoAceita(true)
      setAguardandoSuporte(true)

      const mensagem = `Olá! Preciso de suporte técnico.\n\n*Código:* ${codigoAcesso}\n*Senha:* ${senhaAutorizacao}\n\nDados:\n- Nome: ${nomeCliente}\n- Empresa: ${empresaCliente}\n- Telefone: ${telefoneCliente}`
      const urlWhatsApp = `https://wa.me/?text=${encodeURIComponent(mensagem)}`

      if (confirm("Deseja enviar o código e senha via WhatsApp?")) {
        window.open(urlWhatsApp, "_blank")
      }
    } catch (err) {
      console.error("[v0] Erro ao aceitar conexão:", err)
      alert("Erro ao aceitar conexão. Tente novamente.")
    }
  }

  const recusarConexao = () => {
    setConexaoRecusada(true)
    console.log("[v0] Conexão recusada pelo cliente")
  }

  const copiarCodigo = () => {
    const texto = `Código: ${codigoAcesso}\nSenha: ${senhaAutorizacao}`
    navigator.clipboard.writeText(texto)
    alert("Código e senha copiados para a área de transferência!")
  }

  if (conexaoRecusada) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 text-center">
          <X className="w-16 h-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-red-700 mb-2">Conexão Recusada</h1>
          <p className="text-gray-600 mb-6">Você optou por não autorizar a conexão remota.</p>
          <Button onClick={() => window.location.reload()} className="w-full" variant="outline">
            Tentar Novamente
          </Button>
        </Card>
      </div>
    )
  }

  if (aguardandoSuporte) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md p-8 text-center">
          <div className="relative">
            <Monitor className="w-16 h-16 text-green-500 mx-auto mb-4 animate-pulse" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-20 h-20 bg-green-200 rounded-full animate-ping opacity-20" />
          </div>

          <h1 className="text-2xl font-bold text-green-700 mb-2">Conexão Autorizada!</h1>
          <p className="text-gray-600 mb-6">Aguardando técnico de suporte conectar...</p>

          <div className="bg-white rounded-lg p-6 mb-6 border-2 border-green-200">
            <p className="text-sm text-gray-500 mb-4">Forneça estes dados ao técnico:</p>

            <div className="mb-4">
              <p className="text-xs text-gray-500 mb-1">Código de Acesso:</p>
              <span className="text-3xl font-bold text-green-600 tracking-wider block">{codigoAcesso}</span>
            </div>

            <div className="mb-4">
              <p className="text-xs text-gray-500 mb-1">Senha de Autorização:</p>
              <span className="text-3xl font-bold text-blue-600 tracking-wider block">{senhaAutorizacao}</span>
            </div>

            <Button onClick={copiarCodigo} size="sm" variant="outline" className="w-full bg-transparent">
              📋 Copiar Código e Senha
            </Button>
          </div>

          <div className="bg-blue-50 rounded-lg p-4 mb-6 text-left">
            <p className="text-xs font-semibold text-blue-700 mb-2">📋 Seus dados:</p>
            <p className="text-sm text-gray-700">
              <strong>Nome:</strong> {nomeCliente}
            </p>
            <p className="text-sm text-gray-700">
              <strong>Empresa:</strong> {empresaCliente}
            </p>
            <p className="text-sm text-gray-700">
              <strong>Telefone:</strong> {telefoneCliente}
            </p>
          </div>

          <p className="text-xs text-gray-500">⚠️ Não feche esta janela até que o suporte se conecte</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-8">
        <div className="text-center mb-8">
          <Shield className="w-16 h-16 text-blue-600 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-800 mb-2">Suporte Remoto</h1>
          <p className="text-sm text-gray-600">Sistema de Conexão Segura</p>
        </div>

        {!dadosPreenchidos ? (
          <>
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seu Nome Completo *</label>
                <input
                  type="text"
                  value={nomeCliente}
                  onChange={(e) => setNomeCliente(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Digite seu nome"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome da Empresa *</label>
                <input
                  type="text"
                  value={empresaCliente}
                  onChange={(e) => setEmpresaCliente(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Digite o nome da empresa"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Telefone/WhatsApp *</label>
                <input
                  type="tel"
                  value={telefoneCliente}
                  onChange={(e) => setTelefoneCliente(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="(00) 00000-0000"
                />
              </div>
            </div>

            <Button onClick={confirmarDados} className="w-full bg-blue-600 hover:bg-blue-700">
              Continuar
            </Button>
          </>
        ) : (
          <>
            <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg p-6 mb-6">
              <div className="text-center mb-4">
                <p className="text-white text-sm mb-2">Código de Acesso:</p>
                <div className="bg-white rounded-md py-3 px-4 mb-4">
                  <span className="text-3xl font-bold text-gray-800 tracking-wider">{codigoAcesso}</span>
                </div>

                <p className="text-white text-sm mb-2">Senha de Autorização:</p>
                <div className="bg-white rounded-md py-3 px-4">
                  <span className="text-3xl font-bold text-blue-600 tracking-wider">{senhaAutorizacao}</span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-xs font-semibold text-gray-600 mb-2">Seus dados:</p>
              <p className="text-sm text-gray-700">
                <strong>Nome:</strong> {nomeCliente}
              </p>
              <p className="text-sm text-gray-700">
                <strong>Empresa:</strong> {empresaCliente}
              </p>
              <p className="text-sm text-gray-700">
                <strong>Telefone:</strong> {telefoneCliente}
              </p>
            </div>

            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
              <p className="text-sm text-yellow-800">
                <strong>⚠️ Atenção:</strong> Ao aceitar, você autoriza o técnico de suporte a acessar remotamente este
                dispositivo para fins de suporte técnico. Esta ação será registrada.
              </p>
            </div>

            <div className="space-y-3">
              <Button onClick={aceitarConexao} className="w-full bg-green-600 hover:bg-green-700 text-white">
                <Check className="w-5 h-5 mr-2" />
                Aceitar Conexão
              </Button>

              <Button
                onClick={recusarConexao}
                variant="outline"
                className="w-full border-red-300 text-red-600 hover:bg-red-50 bg-transparent"
              >
                <X className="w-5 h-5 mr-2" />
                Recusar
              </Button>
            </div>

            <p className="text-xs text-gray-500 text-center mt-4">🔒 Conexão segura e criptografada</p>
          </>
        )}
      </Card>
    </div>
  )
}
