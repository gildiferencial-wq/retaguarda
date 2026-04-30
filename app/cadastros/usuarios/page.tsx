"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { createBrowserClient } from "@/lib/supabase-client"
import { Plus, Pencil, Trash2, Lock, Unlock, Search } from "lucide-react"

interface Usuario {
  id: string
  nome: string
  email: string
  nivel_acesso: string
  ativo: boolean
  bloqueado: boolean
  ultimo_login: string
  modulo_vendas: boolean
  modulo_caixa: boolean
  modulo_produtos: boolean
  modulo_relatorios: boolean
  modulo_fiscal: boolean
  modulo_usuarios: boolean
  modulo_configuracoes: boolean
  modulo_conexao_remota: boolean
}

export default function UsuariosPage() {
  const router = useRouter()
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [filtro, setFiltro] = useState("")
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const supabase = createBrowserClient()

  useEffect(() => {
    // Buscar empresa_id do operador logado
    const operadorStr = localStorage.getItem("operador")
    if (operadorStr) {
      try {
        const operador = JSON.parse(operadorStr)
        setEmpresaId(operador.empresa_id)
      } catch (e) {
        // Erro silencioso
      }
    }
  }, [])

  useEffect(() => {
    if (empresaId) {
      carregarUsuarios()
    }
  }, [empresaId])

  const carregarUsuarios = async () => {
    if (!empresaId) return
    
    try {
      setLoading(true)
      
      const { data, error } = await supabase
        .from("usuarios_sistema")
        .select("*")
        .eq("empresa_id", empresaId)
        .order("nome")

      if (error) throw error
      setUsuarios(data || [])
    } catch (error) {
      console.error("Erro ao carregar usuários:", error)
      alert("Erro ao carregar usuários")
    } finally {
      setLoading(false)
    }
  }

  const toggleStatus = async (id: string, ativo: boolean) => {
    try {
      const { error } = await supabase
        .from("usuarios_sistema")
        .update({ ativo: !ativo, updated_at: new Date().toISOString() })
        .eq("id", id)

      if (error) throw error
      await carregarUsuarios()
    } catch (error) {
      console.error("[v0] Erro ao alterar status:", error)
      alert("Erro ao alterar status do usuário")
    }
  }

  const toggleBloqueio = async (id: string, bloqueado: boolean) => {
    try {
      const { error } = await supabase
        .from("usuarios_sistema")
        .update({
          bloqueado: !bloqueado,
          data_bloqueio: !bloqueado ? new Date().toISOString() : null,
          motivo_bloqueio: !bloqueado ? "Bloqueado manualmente" : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error
      await carregarUsuarios()
    } catch (error) {
      console.error("[v0] Erro ao bloquear/desbloquear:", error)
      alert("Erro ao alterar bloqueio do usuário")
    }
  }

  const excluirUsuario = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir este usuário?")) return

    try {
      const { error } = await supabase.from("usuarios_sistema").delete().eq("id", id)

      if (error) throw error
      await carregarUsuarios()
    } catch (error) {
      console.error("[v0] Erro ao excluir usuário:", error)
      alert("Erro ao excluir usuário")
    }
  }

  const usuariosFiltrados = usuarios.filter(
    (u) => u.nome.toLowerCase().includes(filtro.toLowerCase()) || u.email.toLowerCase().includes(filtro.toLowerCase()),
  )

  const getNivelAcessoCor = (nivel: string) => {
    switch (nivel) {
      case "ADMINISTRADOR":
        return "bg-red-100 text-red-800"
      case "GERENTE":
        return "bg-purple-100 text-purple-800"
      case "SUPERVISOR":
        return "bg-blue-100 text-blue-800"
      case "OPERADOR":
        return "bg-green-100 text-green-800"
      case "CONSULTA":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Header */}
      <div className="border-b bg-white px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Usuários do Sistema</h1>
            <p className="text-sm text-gray-600">Gerenciamento de usuários e permissões de acesso</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Voltar
            </Button>
            <Button onClick={() => router.push("/cadastros/usuarios/novo")}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Usuário
            </Button>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="border-b bg-white px-6 py-4">
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input
              placeholder="Buscar por nome ou email..."
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
      </div>

      {/* Tabela */}
      <div className="flex-1 overflow-auto px-6 py-4">
        <div className="rounded-lg border bg-white shadow-sm">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Nome</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Email</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Nível</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Módulos</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Último Acesso</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-900">Ações</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Carregando...
                  </td>
                </tr>
              ) : usuariosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Nenhum usuário encontrado
                  </td>
                </tr>
              ) : (
                usuariosFiltrados.map((usuario) => {
                  const modulosAtivos = [
                    usuario.modulo_vendas && "Vendas",
                    usuario.modulo_caixa && "Caixa",
                    usuario.modulo_produtos && "Produtos",
                    usuario.modulo_relatorios && "Relatórios",
                    usuario.modulo_fiscal && "Fiscal",
                    usuario.modulo_usuarios && "Usuários",
                    usuario.modulo_configuracoes && "Config",
                    usuario.modulo_conexao_remota && "Remoto",
                  ]
                    .filter(Boolean)
                    .join(", ")

                  return (
                    <tr key={usuario.id} className="border-b hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">{usuario.nome}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{usuario.email}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-1 text-xs font-medium ${getNivelAcessoCor(usuario.nivel_acesso)}`}
                        >
                          {usuario.nivel_acesso}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600">{modulosAtivos || "Nenhum"}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {usuario.ultimo_login
                          ? new Date(usuario.ultimo_login).toLocaleString("pt-BR")
                          : "Nunca acessou"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-medium ${
                              usuario.ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                            }`}
                          >
                            {usuario.ativo ? "Ativo" : "Inativo"}
                          </span>
                          {usuario.bloqueado && (
                            <span className="rounded-full bg-orange-100 px-2 py-1 text-xs font-medium text-orange-800">
                              Bloqueado
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-center gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => router.push(`/cadastros/usuarios/${usuario.id}/editar`)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => toggleBloqueio(usuario.id, usuario.bloqueado)}
                          >
                            {usuario.bloqueado ? (
                              <Unlock className="h-4 w-4 text-green-600" />
                            ) : (
                              <Lock className="h-4 w-4 text-orange-600" />
                            )}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => excluirUsuario(usuario.id)}>
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer */}
      <div className="border-t bg-white px-6 py-3">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>{usuariosFiltrados.length} usuário(s) encontrado(s)</span>
          <span>Sistema de Gestão - Versão 2.09.13</span>
        </div>
      </div>
    </div>
  )
}
