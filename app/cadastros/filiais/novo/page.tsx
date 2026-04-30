"use client"

import React from "react"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import { ArrowLeft, Building2, Save, MapPin, Clock, Users, Settings } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"

export default function NovaFilialPage() {
  const router = useRouter()
  const { toast } = useToast()
  const supabase = createBrowserClient()

  const [saving, setSaving] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    codigo: "",
    nome: "",
    cnpj: "",
    inscricao_estadual: "",
    cep: "",
    logradouro: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
    telefone: "",
    email: "",
    gerente: "",
    lider_loja: "",
    horario_atendimento: "",
    politica_desconto: "",
    desconto_maximo: 0,
    parcelas_maximas: 12,
    vendas_app: true,
    vendas_internas: true,
    vendas_pdv: true,
    vendas_online: false,
    tesouraria: true,
    ativa: true,
  })

  useEffect(() => {
    const carregarEmpresa = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        // Buscar empresa via company_users (vinculo correto)
        const { data: companyUser } = await supabase
          .from("company_users")
          .select("empresa_id")
          .eq("user_id", user.id)
          .maybeSingle()
        
        if (companyUser?.empresa_id) {
          setEmpresaId(companyUser.empresa_id)
        } else {
          toast({
            title: "Erro",
            description: "Usuario nao esta vinculado a nenhuma empresa",
            variant: "destructive",
          })
        }
      }
    }
    carregarEmpresa()
  }, [supabase, toast])

  const buscarCep = async (cep: string) => {
    const cepLimpo = cep.replace(/\D/g, "")
    if (cepLimpo.length !== 8) return

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`)
      const data = await response.json()
      if (!data.erro) {
        setFormData((prev) => ({
          ...prev,
          logradouro: data.logradouro || "",
          bairro: data.bairro || "",
          cidade: data.localidade || "",
          uf: data.uf || "",
        }))
      }
    } catch (error) {
      console.error("Erro ao buscar CEP:", error)
    }
  }

  const formatarCnpj = (value: string) => {
    const nums = value.replace(/\D/g, "")
    return nums
      .replace(/^(\d{2})(\d)/, "$1.$2")
      .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1/$2")
      .replace(/(\d{4})(\d)/, "$1-$2")
      .slice(0, 18)
  }

  const formatarTelefone = (value: string) => {
    const nums = value.replace(/\D/g, "")
    if (nums.length <= 10) {
      return nums.replace(/^(\d{2})(\d{4})(\d{4})$/, "($1) $2-$3")
    }
    return nums.replace(/^(\d{2})(\d{5})(\d{4})$/, "($1) $2-$3").slice(0, 15)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)

    try {
      if (!formData.nome) {
        throw new Error("Nome da filial é obrigatório")
      }

      const { error } = await supabase.from("filiais").insert({
        empresa_id: empresaId,
        ...formData,
      })

      if (error) throw error

      toast({
        title: "Filial cadastrada",
        description: "A filial foi cadastrada com sucesso.",
      })

      router.push("/cadastros/filiais")
    } catch (error: any) {
      toast({
        title: "Erro ao salvar",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-5xl">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/cadastros/filiais">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div className="bg-purple-500 p-2 rounded-lg">
            <Building2 className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Nova Filial</h1>
            <p className="text-muted-foreground">Cadastre uma nova filial da empresa</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Dados Básicos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Dados Básicos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label>Código</Label>
                <Input
                  value={formData.codigo}
                  onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                  placeholder="FIL001"
                />
              </div>
              <div className="md:col-span-2">
                <Label>Nome da Filial *</Label>
                <Input
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Nome da filial"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>CNPJ</Label>
                <Input
                  value={formData.cnpj}
                  onChange={(e) => setFormData({ ...formData, cnpj: formatarCnpj(e.target.value) })}
                  placeholder="00.000.000/0000-00"
                />
              </div>
              <div>
                <Label>Inscrição Estadual</Label>
                <Input
                  value={formData.inscricao_estadual}
                  onChange={(e) => setFormData({ ...formData, inscricao_estadual: e.target.value })}
                  placeholder="Inscrição estadual"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Endereço */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Endereço
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>CEP</Label>
                <Input
                  value={formData.cep}
                  onChange={(e) => {
                    const cep = e.target.value.replace(/\D/g, "").slice(0, 8)
                    setFormData({ ...formData, cep })
                    if (cep.length === 8) buscarCep(cep)
                  }}
                  placeholder="00000-000"
                />
              </div>
              <div className="md:col-span-2">
                <Label>Logradouro</Label>
                <Input
                  value={formData.logradouro}
                  onChange={(e) => setFormData({ ...formData, logradouro: e.target.value })}
                  placeholder="Rua, Avenida..."
                />
              </div>
              <div>
                <Label>Número</Label>
                <Input
                  value={formData.numero}
                  onChange={(e) => setFormData({ ...formData, numero: e.target.value })}
                  placeholder="Nº"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label>Complemento</Label>
                <Input
                  value={formData.complemento}
                  onChange={(e) => setFormData({ ...formData, complemento: e.target.value })}
                  placeholder="Sala, Andar..."
                />
              </div>
              <div>
                <Label>Bairro</Label>
                <Input
                  value={formData.bairro}
                  onChange={(e) => setFormData({ ...formData, bairro: e.target.value })}
                  placeholder="Bairro"
                />
              </div>
              <div>
                <Label>Cidade</Label>
                <Input
                  value={formData.cidade}
                  onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                  placeholder="Cidade"
                />
              </div>
              <div>
                <Label>UF</Label>
                <Input
                  value={formData.uf}
                  onChange={(e) => setFormData({ ...formData, uf: e.target.value.toUpperCase().slice(0, 2) })}
                  placeholder="UF"
                  maxLength={2}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Telefone</Label>
                <Input
                  value={formData.telefone}
                  onChange={(e) => setFormData({ ...formData, telefone: formatarTelefone(e.target.value) })}
                  placeholder="(00) 00000-0000"
                />
              </div>
              <div>
                <Label>E-mail</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@filial.com"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Responsáveis e Horário */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Responsáveis e Horário
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Gerente</Label>
                <Input
                  value={formData.gerente}
                  onChange={(e) => setFormData({ ...formData, gerente: e.target.value })}
                  placeholder="Nome do gerente"
                />
              </div>
              <div>
                <Label>Líder de Loja</Label>
                <Input
                  value={formData.lider_loja}
                  onChange={(e) => setFormData({ ...formData, lider_loja: e.target.value })}
                  placeholder="Nome do líder"
                />
              </div>
            </div>
            <div>
              <Label>Horário de Atendimento</Label>
              <Textarea
                value={formData.horario_atendimento}
                onChange={(e) => setFormData({ ...formData, horario_atendimento: e.target.value })}
                placeholder="Ex: Segunda a Sexta: 08:00 às 18:00&#10;Sábado: 08:00 às 12:00"
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Configurações */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Configurações
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label>Política de Desconto</Label>
              <Textarea
                value={formData.politica_desconto}
                onChange={(e) => setFormData({ ...formData, politica_desconto: e.target.value })}
                placeholder="Descreva a política de desconto desta filial..."
                rows={3}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Desconto Máximo (%)</Label>
                <Input
                  type="number"
                  value={formData.desconto_maximo}
                  onChange={(e) => setFormData({ ...formData, desconto_maximo: Number(e.target.value) })}
                  min={0}
                  max={100}
                />
              </div>
              <div>
                <Label>Número Máximo de Parcelas</Label>
                <Input
                  type="number"
                  value={formData.parcelas_maximas}
                  onChange={(e) => setFormData({ ...formData, parcelas_maximas: Number(e.target.value) })}
                  min={1}
                  max={48}
                />
              </div>
            </div>

            <div className="pt-4 border-t">
              <Label className="text-base font-semibold mb-4 block">Módulos Habilitados</Label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="vendas_app"
                    checked={formData.vendas_app}
                    onCheckedChange={(checked) => setFormData({ ...formData, vendas_app: !!checked })}
                  />
                  <label htmlFor="vendas_app" className="text-sm font-medium cursor-pointer">
                    Vendas App
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="vendas_internas"
                    checked={formData.vendas_internas}
                    onCheckedChange={(checked) => setFormData({ ...formData, vendas_internas: !!checked })}
                  />
                  <label htmlFor="vendas_internas" className="text-sm font-medium cursor-pointer">
                    Vendas Internas
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="vendas_pdv"
                    checked={formData.vendas_pdv}
                    onCheckedChange={(checked) => setFormData({ ...formData, vendas_pdv: !!checked })}
                  />
                  <label htmlFor="vendas_pdv" className="text-sm font-medium cursor-pointer">
                    Vendas PDV
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="vendas_online"
                    checked={formData.vendas_online}
                    onCheckedChange={(checked) => setFormData({ ...formData, vendas_online: !!checked })}
                  />
                  <label htmlFor="vendas_online" className="text-sm font-medium cursor-pointer">
                    Vendas Online
                  </label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="tesouraria"
                    checked={formData.tesouraria}
                    onCheckedChange={(checked) => setFormData({ ...formData, tesouraria: !!checked })}
                  />
                  <label htmlFor="tesouraria" className="text-sm font-medium cursor-pointer">
                    Tesouraria
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t flex items-center justify-between">
              <div>
                <Label className="text-base">Filial Ativa</Label>
                <p className="text-sm text-muted-foreground">Filiais inativas não aparecem nas operações</p>
              </div>
              <Switch
                checked={formData.ativa}
                onCheckedChange={(checked) => setFormData({ ...formData, ativa: checked })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Botões */}
        <div className="flex justify-end gap-4">
          <Link href="/cadastros/filiais">
            <Button type="button" variant="outline">
              Cancelar
            </Button>
          </Link>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Salvando..." : "Salvar Filial"}
          </Button>
        </div>
      </form>
    </div>
  )
}
