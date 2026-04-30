"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Save } from "lucide-react"
import Link from "next/link"
import { toast } from "sonner"

interface OperadorFormProps {
  empresa?: any
  operador?: any
  filiais?: any[]
  fornecedores?: any[]
  clientes?: any[]
  usuariosSistema?: any[]
}

export function OperadorForm({ empresa, operador, filiais = [], fornecedores = [], clientes = [], usuariosSistema = [] }: OperadorFormProps) {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [loading, setLoading] = useState(false)

  const [formData, setFormData] = useState({
    filial_id: operador?.filial_id || "",
    codigo: operador?.codigo || "",
    nome: operador?.nome || "",
    cpf: operador?.cpf || "",
    email: operador?.email || "",
    senha: "",
    nivel: operador?.nivel || "OPERADOR", // Novo campo nivel
    nivel_acesso: operador?.nivel_acesso || "OPERADOR", // Manter para compatibilidade
    senha_pdv: operador?.senha_pdv || "",
    limite_desconto_percentual: operador?.limite_desconto_percentual || 5.0,
    perm_abertura_caixa: operador?.perm_abertura_caixa || false,
    perm_fechamento_caixa: operador?.perm_fechamento_caixa || false,
    perm_sangria: operador?.perm_sangria || false,
    perm_cancelamento_item: operador?.perm_cancelamento_item || false,
    perm_cancelamento_cupom: operador?.perm_cancelamento_cupom || false,
    perm_desconto: operador?.perm_desconto || false,
    perm_consulta_preco: operador?.perm_consulta_preco || true,
    perm_edicao_cadastros: operador?.perm_edicao_cadastros || false,
    perm_relatorios: operador?.perm_relatorios || false,
    ativo: operador?.ativo ?? true,
    fornecedor_id: operador?.fornecedor_id || "",
    cliente_id: operador?.cliente_id || "",
    usuario_email: operador?.usuario_email || "",
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      if (operador) {
        // Editar operador existente
        // Montar objeto de update
        const updateData: any = {
          codigo: formData.codigo,
          nome: formData.nome,
          cpf: formData.cpf,
          nivel: formData.nivel, // Novo campo
          nivel_acesso: formData.nivel, // Manter sincronizado
          filial_id: formData.filial_id || null,
          limite_desconto_percentual: formData.limite_desconto_percentual,
          perm_abertura_caixa: formData.perm_abertura_caixa,
          perm_fechamento_caixa: formData.perm_fechamento_caixa,
          perm_sangria: formData.perm_sangria,
          perm_cancelamento_item: formData.perm_cancelamento_item,
          perm_cancelamento_cupom: formData.perm_cancelamento_cupom,
          perm_desconto: formData.perm_desconto,
          perm_consulta_preco: formData.perm_consulta_preco,
          perm_edicao_cadastros: formData.perm_edicao_cadastros,
          perm_relatorios: formData.perm_relatorios,
          ativo: formData.ativo,
          fornecedor_id: formData.fornecedor_id || null,
          cliente_id: formData.cliente_id || null,
          usuario_email: formData.usuario_email || null,
        }
        
        // Sempre salvar a senha_pdv (se estiver preenchida)
        updateData.senha_pdv = formData.senha_pdv.trim() || null

        const { error } = await supabase
          .from("operadores")
          .update(updateData)
          .eq("id", operador.id)

        if (error) throw error

        toast.success("Operador atualizado com sucesso!")
        router.push("/cadastros/operadores")
      } else {
        // Validar campos obrigatórios
        if (!formData.codigo?.trim()) {
          toast.error("Código é obrigatório")
          setLoading(false)
          return
        }
        if (!formData.nome?.trim()) {
          toast.error("Nome é obrigatório")
          setLoading(false)
          return
        }
        // E-mail não é obrigatório para operadores (usam senha_pdv)
        if (!formData.nivel) {
          toast.error("Nível é obrigatório")
          setLoading(false)
          return
        }
        
        if (!empresa?.id) {
          toast.error("Empresa não identificada. Faça login novamente.")
          setLoading(false)
          return
        }
        
        // Criar operador via API route
        const response = await fetch("/api/operadores/criar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: formData.email || `${formData.codigo.trim()}@operador.local`,
            senha: formData.senha || "123456",
            nome: formData.nome.trim(),
            empresa_id: empresa.id,
            filial_id: formData.filial_id || null,
            codigo: formData.codigo.trim(),
            cpf: formData.cpf,
            senha_pdv: formData.senha_pdv || "123456",
            nivel: formData.nivel,
            limite_desconto_percentual: formData.limite_desconto_percentual,
            perm_abertura_caixa: formData.perm_abertura_caixa,
            perm_fechamento_caixa: formData.perm_fechamento_caixa,
            perm_sangria: formData.perm_sangria,
            perm_cancelamento_item: formData.perm_cancelamento_item,
            perm_cancelamento_cupom: formData.perm_cancelamento_cupom,
            perm_desconto: formData.perm_desconto,
            perm_consulta_preco: formData.perm_consulta_preco,
            perm_edicao_cadastros: formData.perm_edicao_cadastros,
            perm_relatorios: formData.perm_relatorios,
            ativo: formData.ativo,
            fornecedor_id: formData.fornecedor_id || null,
            cliente_id: formData.cliente_id || null,
            usuario_email: formData.usuario_email || null,
          }),
        })
        
        const result = await response.json()
        console.log("[v0] Resposta API:", response.status, JSON.stringify(result))
        
        if (!response.ok) {
          console.error("[v0] Erro da API:", JSON.stringify(result))
          toast.error(result.error || "Erro ao criar operador")
          setLoading(false)
          return
        }

        toast.success("Operador criado com sucesso!")
        router.push("/cadastros/operadores")
      }
    } catch (error: any) {
      console.error("Erro ao salvar operador:", error)
      if (error.message?.includes("operadores_codigo_key")) {
        toast.error("Este código já está em uso. Escolha outro código.")
      } else if (error.message?.includes("invalid") && error.message?.includes("Email")) {
        toast.error("E-mail inválido. Verifique se digitou corretamente.")
      } else {
        toast.error(error.message || "Erro ao salvar operador")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/cadastros/operadores">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{operador ? "Editar Operador" : "Novo Operador"}</h1>
            <p className="text-muted-foreground">Preencha as informações do usuário e suas permissões</p>
          </div>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Dados Básicos */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Dados Básicos</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="codigo">Código *</Label>
                <Input
                  id="codigo"
                  value={formData.codigo}
                  onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nome">Nome Completo *</Label>
                <Input
                  id="nome"
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="cpf">CPF</Label>
                <Input
                  id="cpf"
                  value={formData.cpf}
                  onChange={(e) => setFormData({ ...formData, cpf: e.target.value })}
                  placeholder="000.000.000-00"
                />
              </div>

              {!operador && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="email">E-mail *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>

                  <div className="space-y-2">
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
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="nivel">Nivel *</Label>
                <Select
                  value={formData.nivel}
                  onValueChange={(value) => setFormData({ ...formData, nivel: value, nivel_acesso: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="OPERADOR">Operador</SelectItem>
                    <SelectItem value="SUPERVISOR">Supervisor</SelectItem>
                    <SelectItem value="GERENTE">Gerente</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Supervisor e Gerente podem assumir caixas de outros operadores
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="filial_id">Filial *</Label>
                <Select
                  value={formData.filial_id}
                  onValueChange={(value) => setFormData({ ...formData, filial_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a filial" />
                  </SelectTrigger>
                  <SelectContent>
                    {filiais.length === 0 ? (
                      <SelectItem value="sem-filiais" disabled>
                        Nenhuma filial cadastrada
                      </SelectItem>
                    ) : (
                      filiais.map((filial) => (
                        <SelectItem key={filial.id} value={filial.id}>
                          {filial.codigo} - {filial.nome}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Filial padrao onde o operador vai trabalhar
                </p>
              </div>

              {/* Senha PDV - sempre visível para edição */}
              <div className="space-y-2">
                <Label htmlFor="senha_pdv">Senha do PDV</Label>
                <Input
                  id="senha_pdv"
                  type="text"
                  value={formData.senha_pdv}
                  onChange={(e) => setFormData({ ...formData, senha_pdv: e.target.value })}
                  placeholder={operador ? "Deixe vazio para manter a atual" : "Digite a senha"}
                />
                <p className="text-xs text-muted-foreground">
                  Senha simples para acesso ao PDV (apenas numeros recomendado)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="limite_desconto">Limite de Desconto (%)</Label>
                <Input
                  id="limite_desconto"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.limite_desconto_percentual}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      limite_desconto_percentual: Number.parseFloat(e.target.value),
                    })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Percentual máximo de desconto que o operador pode aplicar sem autorização
                </p>
              </div>

              {/* Vincular Email do Usuário - Para Correio Interno */}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="usuario_email">Email do Usuário (Correio Interno)</Label>
                <Select
                  value={formData.usuario_email || "none"}
                  onValueChange={(value) => setFormData({ ...formData, usuario_email: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o email do usuário" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum (não recebe mensagens)</SelectItem>
                    {usuariosSistema.map((usuario) => (
                      <SelectItem key={usuario.id} value={usuario.email}>
                        {usuario.nome} ({usuario.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Vincule este operador a um usuário do sistema para receber mensagens do Correio Interno no PDV
                </p>
              </div>
            </div>
          </Card>

          {/* Vínculos Financeiros */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Vínculos Financeiros</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Vincule o operador a um fornecedor e/ou cliente para integração com o financeiro (romaneios, contas a pagar/receber).
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="fornecedor_id">Fornecedor Vinculado</Label>
                <Select
                  value={formData.fornecedor_id?.toString() || "none"}
                  onValueChange={(value) => setFormData({ ...formData, fornecedor_id: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um fornecedor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {fornecedores.map((fornecedor) => (
                      <SelectItem key={fornecedor.id} value={fornecedor.id.toString()}>
                        {fornecedor.razao_social || fornecedor.nome_fantasia}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Para gerar Contas a Pagar em romaneios de produção
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cliente_id">Cliente Vinculado</Label>
                <Select
                  value={formData.cliente_id?.toString() || "none"}
                  onValueChange={(value) => setFormData({ ...formData, cliente_id: value === "none" ? "" : value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhum</SelectItem>
                    {clientes.map((cliente) => (
                      <SelectItem key={cliente.id} value={cliente.id.toString()}>
                        {cliente.nome_razao_social || cliente.fantasia}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Para gerar Contas a Receber (faltas no caixa, devoluções)
                </p>
              </div>
            </div>
          </Card>

          {/* Permissões */}
          <Card className="p-6">
            <h2 className="mb-4 text-lg font-semibold">Permissões</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="perm_abertura_caixa">Abertura de Caixa</Label>
                <Switch
                  id="perm_abertura_caixa"
                  checked={formData.perm_abertura_caixa}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_abertura_caixa: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_fechamento_caixa">Fechamento de Caixa</Label>
                <Switch
                  id="perm_fechamento_caixa"
                  checked={formData.perm_fechamento_caixa}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      perm_fechamento_caixa: checked,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_sangria">Sangria</Label>
                <Switch
                  id="perm_sangria"
                  checked={formData.perm_sangria}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_sangria: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_cancelamento_item">Cancelamento de Item</Label>
                <Switch
                  id="perm_cancelamento_item"
                  checked={formData.perm_cancelamento_item}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      perm_cancelamento_item: checked,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_cancelamento_cupom">Cancelamento de Cupom</Label>
                <Switch
                  id="perm_cancelamento_cupom"
                  checked={formData.perm_cancelamento_cupom}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      perm_cancelamento_cupom: checked,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_desconto">Desconto</Label>
                <Switch
                  id="perm_desconto"
                  checked={formData.perm_desconto}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_desconto: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_consulta_preco">Consulta de Preço</Label>
                <Switch
                  id="perm_consulta_preco"
                  checked={formData.perm_consulta_preco}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_consulta_preco: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_edicao_cadastros">Edição de Cadastros</Label>
                <Switch
                  id="perm_edicao_cadastros"
                  checked={formData.perm_edicao_cadastros}
                  onCheckedChange={(checked) =>
                    setFormData({
                      ...formData,
                      perm_edicao_cadastros: checked,
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="perm_relatorios">Relatórios</Label>
                <Switch
                  id="perm_relatorios"
                  checked={formData.perm_relatorios}
                  onCheckedChange={(checked) => setFormData({ ...formData, perm_relatorios: checked })}
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="ativo">Ativo</Label>
                <Switch
                  id="ativo"
                  checked={formData.ativo}
                  onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                />
              </div>
            </div>
          </Card>

          {/* Ações */}
          <div className="flex justify-end gap-4">
            <Link href="/cadastros/operadores">
              <Button variant="outline" type="button">
                Cancelar
              </Button>
            </Link>
            <Button type="submit" disabled={loading}>
              <Save className="mr-2 h-4 w-4" />
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default OperadorForm
