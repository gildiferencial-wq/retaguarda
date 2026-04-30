"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { createBrowserClient } from "@/lib/supabase-client"
import { ArrowLeft, Save } from "lucide-react"

export default function NovoUsuarioPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [loading, setLoading] = useState(false)

  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    cpf: "",
    telefone: "",
    senha: "",
    confirmar_senha: "",
    nivel_acesso: "OPERADOR",
    modulo_vendas: false,
    modulo_caixa: false,
    modulo_produtos: false,
    modulo_relatorios: false,
    modulo_fiscal: false,
    modulo_usuarios: false,
    modulo_configuracoes: false,
    modulo_conexao_remota: false,
    perm_criar: false,
    perm_editar: false,
    perm_excluir: false,
    perm_aprovar: false,
    perm_cancelar: false,
    permissao_liberar_pedidos: false,
    acesso_fechamento_mensal: false,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (formData.senha !== formData.confirmar_senha) {
      alert("As senhas não conferem!")
      return
    }

    if (formData.senha.length < 6) {
      alert("A senha deve ter no mínimo 6 caracteres!")
      return
    }

    try {
      setLoading(true)

      // Buscar empresa_id do operador logado (do localStorage)
      let empresaId = null
      const operadorStr = localStorage.getItem("operador")
      if (operadorStr) {
        try {
          const operador = JSON.parse(operadorStr)
          empresaId = operador.empresa_id
        } catch (e) {
          // Erro silencioso
        }
      }

      if (!empresaId) {
        alert("Erro: Não foi possível identificar a empresa. Faça login novamente.")
        setLoading(false)
        return
      }

      // Chamar API para criar usuário no Supabase Auth e na tabela
      const response = await fetch("/api/auth/criar-usuario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.email,
          senha: formData.senha,
          nome: formData.nome,
          empresa_id: empresaId,
          dados_usuario: {
            cpf: formData.cpf,
            telefone: formData.telefone,
            nivel_acesso: formData.nivel_acesso,
            modulo_vendas: formData.modulo_vendas,
            modulo_caixa: formData.modulo_caixa,
            modulo_produtos: formData.modulo_produtos,
            modulo_relatorios: formData.modulo_relatorios,
            modulo_fiscal: formData.modulo_fiscal,
            modulo_usuarios: formData.modulo_usuarios,
            modulo_configuracoes: formData.modulo_configuracoes,
            modulo_conexao_remota: formData.modulo_conexao_remota,
            perm_criar: formData.perm_criar,
            perm_editar: formData.perm_editar,
            perm_excluir: formData.perm_excluir,
            perm_aprovar: formData.perm_aprovar,
            perm_cancelar: formData.perm_cancelar,
            permissao_liberar_pedidos: formData.permissao_liberar_pedidos,
            acesso_fechamento_mensal: formData.acesso_fechamento_mensal,
          }
        })
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Erro ao cadastrar usuário")
      }

      alert("Usuário cadastrado com sucesso! Agora ele pode fazer login com o email e senha cadastrados.")
      router.push("/cadastros/usuarios")
    } catch (error: any) {
      alert(`Erro ao cadastrar usuário: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50">
      {/* Header */}
      <div className="border-b bg-white px-6 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Novo Usuário do Sistema</h1>
            <p className="text-sm text-gray-600">Cadastrar novo usuário com permissões de acesso</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/cadastros/usuarios")}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        </div>
      </div>

      {/* Formulário */}
      <div className="flex-1 overflow-auto p-6">
        <form onSubmit={handleSubmit} className="mx-auto max-w-4xl space-y-6">
          {/* Dados Pessoais */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">Dados Pessoais</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="nome">Nome Completo *</Label>
                <Input
                  id="nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="cpf">CPF</Label>
                <Input
                  id="cpf"
                  value={formData.cpf}
                  onChange={(e) => setFormData({ ...formData, cpf: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="telefone">Telefone</Label>
                <Input
                  id="telefone"
                  value={formData.telefone}
                  onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                />
              </div>
            </div>
          </Card>

          {/* Credenciais */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">Credenciais de Acesso</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="senha">Senha *</Label>
                <Input
                  id="senha"
                  type="password"
                  value={formData.senha}
                  onChange={(e) => setFormData({ ...formData, senha: e.target.value })}
                  required
                  minLength={6}
                />
              </div>
              <div>
                <Label htmlFor="confirmar_senha">Confirmar Senha *</Label>
                <Input
                  id="confirmar_senha"
                  type="password"
                  value={formData.confirmar_senha}
                  onChange={(e) => setFormData({ ...formData, confirmar_senha: e.target.value })}
                  required
                  minLength={6}
                />
              </div>
              <div>
                <Label htmlFor="nivel_acesso">Nível de Acesso *</Label>
                <select
                  id="nivel_acesso"
                  value={formData.nivel_acesso}
                  onChange={(e) => setFormData({ ...formData, nivel_acesso: e.target.value })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  required
                >
                  <option value="CONSULTA">Consulta</option>
                  <option value="OPERADOR">Operador</option>
                  <option value="SUPERVISOR">Supervisor</option>
                  <option value="GERENTE">Gerente</option>
                  <option value="ADMINISTRADOR">Administrador</option>
                </select>
              </div>
            </div>
          </Card>

          {/* Permissões de Módulos */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">Acesso aos Módulos</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_vendas"
                  checked={formData.modulo_vendas}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_vendas: !!checked })}
                />
                <Label htmlFor="modulo_vendas" className="cursor-pointer font-normal">
                  Vendas (PDV)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_caixa"
                  checked={formData.modulo_caixa}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_caixa: !!checked })}
                />
                <Label htmlFor="modulo_caixa" className="cursor-pointer font-normal">
                  Caixa
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_produtos"
                  checked={formData.modulo_produtos}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_produtos: !!checked })}
                />
                <Label htmlFor="modulo_produtos" className="cursor-pointer font-normal">
                  Produtos
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_relatorios"
                  checked={formData.modulo_relatorios}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_relatorios: !!checked })}
                />
                <Label htmlFor="modulo_relatorios" className="cursor-pointer font-normal">
                  Relatórios
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_fiscal"
                  checked={formData.modulo_fiscal}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_fiscal: !!checked })}
                />
                <Label htmlFor="modulo_fiscal" className="cursor-pointer font-normal">
                  Fiscal
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_usuarios"
                  checked={formData.modulo_usuarios}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_usuarios: !!checked })}
                />
                <Label htmlFor="modulo_usuarios" className="cursor-pointer font-normal">
                  Usuários do Sistema
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_configuracoes"
                  checked={formData.modulo_configuracoes}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_configuracoes: !!checked })}
                />
                <Label htmlFor="modulo_configuracoes" className="cursor-pointer font-normal">
                  Configurações
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="modulo_conexao_remota"
                  checked={formData.modulo_conexao_remota}
                  onCheckedChange={(checked) => setFormData({ ...formData, modulo_conexao_remota: !!checked })}
                />
                <Label htmlFor="modulo_conexao_remota" className="cursor-pointer font-normal">
                  Conexão Remota
                </Label>
              </div>
            </div>
          </Card>

          {/* Permissões Específicas */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">Permissões Específicas</h2>
            <div className="grid gap-3 md:grid-cols-3">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="perm_criar"
                  checked={formData.perm_criar}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_criar: !!checked })}
                />
                <Label htmlFor="perm_criar" className="cursor-pointer font-normal">
                  Criar registros
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="perm_editar"
                  checked={formData.perm_editar}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_editar: !!checked })}
                />
                <Label htmlFor="perm_editar" className="cursor-pointer font-normal">
                  Editar registros
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="perm_excluir"
                  checked={formData.perm_excluir}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_excluir: !!checked })}
                />
                <Label htmlFor="perm_excluir" className="cursor-pointer font-normal">
                  Excluir registros
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="perm_aprovar"
                  checked={formData.perm_aprovar}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_aprovar: !!checked })}
                />
                <Label htmlFor="perm_aprovar" className="cursor-pointer font-normal">
                  Aprovar operações
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="perm_cancelar"
                  checked={formData.perm_cancelar}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_cancelar: !!checked })}
                />
                <Label htmlFor="perm_cancelar" className="cursor-pointer font-normal">
                  Cancelar operações
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="permissao_liberar_pedidos"
                  checked={formData.permissao_liberar_pedidos}
                  onCheckedChange={(checked) => setFormData({ ...formData, permissao_liberar_pedidos: !!checked })}
                />
                <Label htmlFor="permissao_liberar_pedidos" className="cursor-pointer font-normal text-green-700">
                  Liberação de Pedidos
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="acesso_fechamento_mensal"
                  checked={formData.acesso_fechamento_mensal}
                  onCheckedChange={(checked) => setFormData({ ...formData, acesso_fechamento_mensal: !!checked })}
                />
                <Label htmlFor="acesso_fechamento_mensal" className="cursor-pointer font-normal text-amber-700">
                  Acesso ao Fechamento Mensal
                </Label>
              </div>
            </div>
          </Card>

          {/* Botões */}
          <div className="flex justify-end gap-4">
            <Button type="button" variant="outline" onClick={() => router.push("/cadastros/usuarios")}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              <Save className="mr-2 h-4 w-4" />
              {loading ? "Salvando..." : "Salvar Usuário"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
