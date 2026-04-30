"use client"

import { useState } from "react"
import { Building2, Key, RefreshCw, ArrowLeft } from "lucide-react"

export default function DevConfigPage() {
  const [dados, setDados] = useState<{ empresas: any[]; licencas: any[] } | null>(null)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [carregado, setCarregado] = useState(false)

  // Função para carregar dados manualmente (só quando o usuário clicar)
  async function carregarDados() {
    setLoading(true)
    setErro(null)

    try {
      // Importa o Supabase dinamicamente só quando precisar
      const { createBrowserClient } = await import("@supabase/ssr")

      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      )

      const { data: empresas, error: errEmpresas } = await supabase
        .from("empresas")
        .select("id, codigo, razao_social, fantasia, cnpj, ativo")
        .order("razao_social")

      if (errEmpresas) throw errEmpresas

      const { data: licencas, error: errLicencas } = await supabase
        .from("licencas_clientes")
        .select("*")
        .order("data_validade", { ascending: false })

      // Se der erro na licenças, não é crítico
      setDados({
        empresas: empresas || [],
        licencas: licencas || [],
      })
      setCarregado(true)
    } catch (error: any) {
      setErro(error.message || "Erro ao carregar dados")
    }

    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header simples */}
      <div className="bg-blue-600 text-white p-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Building2 className="h-8 w-8" />
            <div>
              <h1 className="text-xl font-bold">Painel do Desenvolvedor</h1>
              <p className="text-blue-200 text-sm">Configuração de Empresas e Licenças</p>
            </div>
          </div>
          <a href="/auth/login" className="flex items-center gap-2 bg-blue-700 hover:bg-blue-800 px-4 py-2 rounded">
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </a>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-4xl mx-auto p-6">
        {/* Mensagem de boas vindas se não carregou ainda */}
        {!carregado && !loading && (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <Building2 className="h-16 w-16 mx-auto text-blue-600 mb-4" />
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Bem-vindo ao Painel</h2>
            <p className="text-gray-600 mb-6">
              Clique no botão abaixo para carregar as empresas e licenças do sistema.
            </p>
            <button
              onClick={carregarDados}
              className="bg-blue-600 text-white px-8 py-3 rounded-lg text-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Carregar Dados
            </button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-lg shadow p-8 text-center">
            <RefreshCw className="h-12 w-12 mx-auto text-blue-600 animate-spin mb-4" />
            <p className="text-gray-600">Carregando dados...</p>
          </div>
        )}

        {/* Erro */}
        {erro && (
          <div className="bg-red-100 border border-red-300 text-red-800 p-4 rounded-lg mb-4">
            <strong>Erro:</strong> {erro}
            <button onClick={carregarDados} className="ml-4 underline">
              Tentar novamente
            </button>
          </div>
        )}

        {/* Dados carregados */}
        {carregado && dados && (
          <div className="space-y-6">
            {/* Estatísticas */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white rounded-lg shadow p-4 flex items-center gap-4">
                <div className="bg-blue-100 p-3 rounded-full">
                  <Building2 className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Empresas</p>
                  <p className="text-2xl font-bold">{dados.empresas.length}</p>
                </div>
              </div>
              <div className="bg-white rounded-lg shadow p-4 flex items-center gap-4">
                <div className="bg-green-100 p-3 rounded-full">
                  <Key className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Licenças</p>
                  <p className="text-2xl font-bold">{dados.licencas.length}</p>
                </div>
              </div>
            </div>

            {/* Botão atualizar */}
            <div className="flex justify-end">
              <button onClick={carregarDados} className="flex items-center gap-2 text-blue-600 hover:text-blue-800">
                <RefreshCw className="h-4 w-4" />
                Atualizar
              </button>
            </div>

            {/* Lista de Empresas */}
            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b">
                <h2 className="text-lg font-semibold text-gray-800">Empresas Cadastradas</h2>
              </div>
              <div className="p-4">
                {dados.empresas.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">Nenhuma empresa cadastrada</p>
                ) : (
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Código</th>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Nome</th>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">CNPJ</th>
                        <th className="px-4 py-2 text-center text-sm font-medium text-gray-600">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {dados.empresas.map((empresa: any) => (
                        <tr key={empresa.id} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-sm">{empresa.codigo}</td>
                          <td className="px-4 py-2 text-sm font-medium">{empresa.fantasia || empresa.razao_social}</td>
                          <td className="px-4 py-2 text-sm">{empresa.cnpj}</td>
                          <td className="px-4 py-2 text-center">
                            <span
                              className={`px-2 py-1 rounded-full text-xs ${
                                empresa.ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                              }`}
                            >
                              {empresa.ativo ? "Ativo" : "Inativo"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Lista de Licenças */}
            <div className="bg-white rounded-lg shadow">
              <div className="p-4 border-b">
                <h2 className="text-lg font-semibold text-gray-800">Licenças</h2>
              </div>
              <div className="p-4">
                {dados.licencas.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">Nenhuma licença cadastrada</p>
                ) : (
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Chave</th>
                        <th className="px-4 py-2 text-left text-sm font-medium text-gray-600">Plano</th>
                        <th className="px-4 py-2 text-center text-sm font-medium text-gray-600">Validade</th>
                        <th className="px-4 py-2 text-center text-sm font-medium text-gray-600">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {dados.licencas.map((licenca: any) => (
                        <tr key={licenca.id} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-sm font-mono text-blue-600">{licenca.chave_licenca}</td>
                          <td className="px-4 py-2 text-sm">{licenca.plano}</td>
                          <td className="px-4 py-2 text-center text-sm">
                            {new Date(licenca.data_validade).toLocaleDateString("pt-BR")}
                          </td>
                          <td className="px-4 py-2 text-center">
                            <span
                              className={`px-2 py-1 rounded-full text-xs ${
                                licenca.ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                              }`}
                            >
                              {licenca.ativo ? "Ativa" : "Inativa"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
