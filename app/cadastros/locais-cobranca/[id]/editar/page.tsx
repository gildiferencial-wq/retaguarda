"use client"

import React from "react"

import { useState, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Landmark, Building2, CreditCard, Percent, FileText, Wallet, Loader2, Trash2, Pencil, Plus, Save } from "lucide-react"
import Link from "next/link"

const BANCOS = [
  { codigo: "001", nome: "Banco do Brasil" },
  { codigo: "033", nome: "Santander" },
  { codigo: "104", nome: "Caixa Econômica Federal" },
  { codigo: "237", nome: "Bradesco" },
  { codigo: "341", nome: "Itaú" },
  { codigo: "389", nome: "Banco Mercantil" },
  { codigo: "422", nome: "Safra" },
  { codigo: "745", nome: "Citibank" },
  { codigo: "748", nome: "Sicredi" },
  { codigo: "756", nome: "Sicoob" },
]

export default function EditarLocalCobrancaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [filiais, setFiliais] = useState<{ id: string; codigo: string; nome: string }[]>([])
  const [saldosFiliais, setSaldosFiliais] = useState<any[]>([])
  const [savingSaldo, setSavingSaldo] = useState(false)
  const [editingSaldoId, setEditingSaldoId] = useState<string | null>(null)
  const [saldoForm, setSaldoForm] = useState({
    filial_id: "",
    saldo_atual: 0,
    saldo_inicial: 0,
    data_saldo_inicial: "",
  })
  
  const [formData, setFormData] = useState({
    codigo: "",
    nome: "",
    numero_banco: "",
    nome_banco: "",
    agencia: "",
    conta_corrente: "",
    digito_conta: "",
    carteira: "",
    codigo_carteira: "",
    nome_cedente: "",
    codigo_cedente: "",
    cnpj_cedente: "",
    convenio: "",
    codigo_transmissao: "",
    complemento: "",
    impressao_boletos: "",
    imprimir_boletos_empresa: false,
    modalidade: "",
    layout_arquivo_remessa: "",
    taxa_juros: 0,
    taxa_mora: 0,
    dias_protesto: 0,
    nosso_numero_bancario: "",
    mensagens_instrucoes: "",
    texto_email_vencimento: "",
    texto_mensagem_boleto: "",
    valor_limite_credito: 0,
    conta_fluxo_caixa: "",
    ativo: true,
    compartilhado: true,
    gera_conta_receber_pagar: false,
  })

  useEffect(() => {
    async function carregarDados() {
      const supabase = createClient()
      
      // Buscar empresa_id do usuario
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        // Buscar empresa_id via company_users ou operadores (mesmo padrao das outras paginas)
        let empresaId = ""
        const { data: companyUser } = await supabase
          .from("company_users")
          .select("empresa_id")
          .eq("user_id", user.id)
          .single()
        
        if (companyUser?.empresa_id) {
          empresaId = companyUser.empresa_id
        } else {
          const { data: operador } = await supabase
            .from("operadores")
            .select("empresa_id")
            .eq("auth_user_id", user.id)
            .single()
          if (operador?.empresa_id) {
            empresaId = operador.empresa_id
          }
        }
        
        if (empresaId) {
          const { data: filiaisData } = await supabase
            .from("filiais")
            .select("id, codigo, nome")
            .eq("empresa_id", empresaId)
            .eq("ativa", true)
            .order("codigo")
          
          if (filiaisData) setFiliais(filiaisData)
        }
      }

      const { data, error } = await supabase
        .from("locais_cobranca")
        .select("*")
        .eq("id", id)
        .single()

      if (!error && data) {
        setFormData({
          codigo: data.codigo || "",
          nome: data.nome || "",
          numero_banco: data.numero_banco || "",
          nome_banco: data.nome_banco || "",
          agencia: data.agencia || "",
          conta_corrente: data.conta_corrente || "",
          digito_conta: data.digito_conta || "",
          carteira: data.carteira || "",
          codigo_carteira: data.codigo_carteira || "",
          nome_cedente: data.nome_cedente || "",
          codigo_cedente: data.codigo_cedente || "",
          cnpj_cedente: data.cnpj_cedente || "",
          convenio: data.convenio || "",
          codigo_transmissao: data.codigo_transmissao || "",
          complemento: data.complemento || "",
          impressao_boletos: data.impressao_boletos || "",
          imprimir_boletos_empresa: data.imprimir_boletos_empresa || false,
          modalidade: data.modalidade || "",
          layout_arquivo_remessa: data.layout_arquivo_remessa || "",
          taxa_juros: data.taxa_juros || 0,
          taxa_mora: data.taxa_mora || 0,
          dias_protesto: data.dias_protesto || 0,
          nosso_numero_bancario: data.nosso_numero_bancario || "",
          mensagens_instrucoes: data.mensagens_instrucoes || "",
          texto_email_vencimento: data.texto_email_vencimento || "",
          texto_mensagem_boleto: data.texto_mensagem_boleto || "",
          valor_limite_credito: data.valor_limite_credito || 0,
          conta_fluxo_caixa: data.conta_fluxo_caixa || "",
          ativo: data.ativo !== false,
          compartilhado: data.compartilhado !== false,
          gera_conta_receber_pagar: data.gera_conta_receber_pagar || false,
        })
      }
      // Carregar saldos por filial
      const { data: saldosData } = await supabase
        .from("saldos_local_cobranca")
        .select("*")
        .eq("local_cobranca_id", id)
        .order("created_at", { ascending: true })
      
      if (saldosData) setSaldosFiliais(saldosData)

      setLoading(false)
    }
    carregarDados()
  }, [id])

  function handleBancoChange(codigo: string) {
    const banco = BANCOS.find(b => b.codigo === codigo)
    setFormData({
      ...formData,
      numero_banco: codigo,
      nome_banco: banco?.nome || ""
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const supabase = createClient()

    const { error } = await supabase
      .from("locais_cobranca")
      .update({
        ...formData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)

    if (error) {
      console.error("[v0] Erro ao salvar:", error)
      setSaving(false)
      return
    }

    router.push("/cadastros/locais-cobranca")
  }

  async function handleSalvarSaldo() {
    if (!saldoForm.filial_id && !saldoForm.data_saldo_inicial) return
    setSavingSaldo(true)
    const supabase = createClient()

    if (editingSaldoId) {
      // Atualizar saldo existente
      const { error } = await supabase
        .from("saldos_local_cobranca")
        .update({
          filial_id: saldoForm.filial_id || null,
          saldo_atual: saldoForm.saldo_atual,
          saldo_inicial: saldoForm.saldo_inicial,
          data_saldo_inicial: saldoForm.data_saldo_inicial || null,
        })
        .eq("id", editingSaldoId)
      
      if (!error) {
        setSaldosFiliais(prev => prev.map(s => s.id === editingSaldoId ? { ...s, ...saldoForm, filial_id: saldoForm.filial_id || null } : s))
        setEditingSaldoId(null)
      }
    } else {
      // Verificar se ja existe saldo para esta filial
      const filialParaBuscar = saldoForm.filial_id || null
      const jaExiste = saldosFiliais.find(s => {
        const sFilial = s.filial_id || null
        return sFilial === filialParaBuscar
      })
      if (jaExiste) {
        alert("Ja existe um saldo cadastrado para esta filial. Edite o existente.")
        setSavingSaldo(false)
        return
      }

      // Inserir novo saldo
      const insertData = {
        local_cobranca_id: id,
        filial_id: saldoForm.filial_id || null,
        saldo_atual: Number(saldoForm.saldo_atual) || 0,
        saldo_inicial: Number(saldoForm.saldo_inicial) || 0,
        data_saldo_inicial: saldoForm.data_saldo_inicial || null,
      }
      const { data: novo, error } = await supabase
        .from("saldos_local_cobranca")
        .insert(insertData)
        .select()
        .single()
      
      if (error) {
        alert("Erro ao salvar saldo: " + error.message)
      } else if (novo) {
        setSaldosFiliais(prev => [...prev, novo])
      }
    }

    setSaldoForm({ filial_id: "", saldo_atual: 0, saldo_inicial: 0, data_saldo_inicial: "" })
    setSavingSaldo(false)
  }

  async function handleExcluirSaldo(saldoId: string) {
    if (!confirm("Deseja excluir este saldo?")) return
    const supabase = createClient()
    const { error } = await supabase.from("saldos_local_cobranca").delete().eq("id", saldoId)
    if (!error) {
      setSaldosFiliais(prev => prev.filter(s => s.id !== saldoId))
    }
  }

  function handleEditarSaldo(saldo: any) {
    setEditingSaldoId(saldo.id)
    setSaldoForm({
      filial_id: saldo.filial_id || "",
      saldo_atual: saldo.saldo_atual || 0,
      saldo_inicial: saldo.saldo_inicial || 0,
      data_saldo_inicial: saldo.data_saldo_inicial || "",
    })
  }

  function getFilialNome(filialId: string | null) {
    if (!filialId) return "Geral (Todas)"
    const f = filiais.find(f => f.id === filialId)
    return f ? `${f.codigo} - ${f.nome}` : filialId
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/cadastros/locais-cobranca">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
            <Landmark className="h-6 w-6 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Editar Local de Cobrança</h1>
            <p className="text-sm text-muted-foreground">Altere os dados da conta bancária ou portador</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identificação */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Identificação
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="codigo">Código</Label>
              <Input
                id="codigo"
                value={formData.codigo}
                onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                placeholder="001"
              />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="nome">Descrição/Nome *</Label>
              <Input
                id="nome"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Ex: TESOURARIA, BANCO BRASIL, etc."
                required
              />
            </div>
            <div className="md:col-span-3 flex items-center space-x-2 pt-2">
              <Checkbox
                id="compartilhado"
                checked={formData.compartilhado}
                onCheckedChange={(checked) => 
                  setFormData({ ...formData, compartilhado: checked as boolean })
                }
              />
              <Label htmlFor="compartilhado" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Compartilhado entre filiais (todas as filiais podem usar este local de cobrança)
              </Label>
            </div>
            <div className="md:col-span-3 flex items-center space-x-2 pt-2">
              <Checkbox
                id="gera_conta_receber_pagar"
                checked={formData.gera_conta_receber_pagar}
                onCheckedChange={(checked) => 
                  setFormData({ ...formData, gera_conta_receber_pagar: checked as boolean })
                }
              />
              <Label htmlFor="gera_conta_receber_pagar" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                Gera contas a receber/pagar (ao usar forma de pagamento vinculada, gera automaticamente título financeiro)
              </Label>
            </div>
            <p className="md:col-span-3 text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950 p-2 rounded border border-amber-200 dark:border-amber-800">
              Se marcado: PDV e Vendas Externas geram Contas a Receber. Compras geram Contas a Pagar.
            </p>
          </CardContent>
        </Card>

        {/* Dados Bancários */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Dados Bancários
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <Label htmlFor="banco">Banco</Label>
                <Select value={formData.numero_banco} onValueChange={handleBancoChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o banco" />
                  </SelectTrigger>
                  <SelectContent>
                    {BANCOS.map((banco) => (
                      <SelectItem key={banco.codigo} value={banco.codigo}>
                        {banco.codigo} - {banco.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="agencia">Agência</Label>
                <Input
                  id="agencia"
                  value={formData.agencia}
                  onChange={(e) => setFormData({ ...formData, agencia: e.target.value })}
                  placeholder="0000"
                />
              </div>
              <div>
                <Label htmlFor="conta_corrente">Conta Corrente</Label>
                <Input
                  id="conta_corrente"
                  value={formData.conta_corrente}
                  onChange={(e) => setFormData({ ...formData, conta_corrente: e.target.value })}
                  placeholder="00000000"
                />
              </div>
              <div>
                <Label htmlFor="digito_conta">Dígito</Label>
                <Input
                  id="digito_conta"
                  value={formData.digito_conta}
                  onChange={(e) => setFormData({ ...formData, digito_conta: e.target.value })}
                  placeholder="0"
                  maxLength={5}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="carteira">Carteira (Cobrança)</Label>
                <Input
                  id="carteira"
                  value={formData.carteira}
                  onChange={(e) => setFormData({ ...formData, carteira: e.target.value })}
                  placeholder="17"
                />
              </div>
              <div>
                <Label htmlFor="codigo_carteira">Código da Carteira</Label>
                <Input
                  id="codigo_carteira"
                  value={formData.codigo_carteira}
                  onChange={(e) => setFormData({ ...formData, codigo_carteira: e.target.value })}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Dados do Cedente */}
        <Card>
          <CardHeader>
            <CardTitle>Dados do Cedente</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="nome_cedente">Nome do Cedente</Label>
                <Input
                  id="nome_cedente"
                  value={formData.nome_cedente}
                  onChange={(e) => setFormData({ ...formData, nome_cedente: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="cnpj_cedente">CNPJ do Cedente</Label>
                <Input
                  id="cnpj_cedente"
                  value={formData.cnpj_cedente}
                  onChange={(e) => setFormData({ ...formData, cnpj_cedente: e.target.value })}
                  placeholder="00.000.000/0000-00"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="codigo_cedente">Código do Cedente</Label>
                <Input
                  id="codigo_cedente"
                  value={formData.codigo_cedente}
                  onChange={(e) => setFormData({ ...formData, codigo_cedente: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="convenio">Convênio</Label>
                <Input
                  id="convenio"
                  value={formData.convenio}
                  onChange={(e) => setFormData({ ...formData, convenio: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="codigo_transmissao">Cód. Transmissão</Label>
                <Input
                  id="codigo_transmissao"
                  value={formData.codigo_transmissao}
                  onChange={(e) => setFormData({ ...formData, codigo_transmissao: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="complemento">Complemento</Label>
              <Input
                id="complemento"
                value={formData.complemento}
                onChange={(e) => setFormData({ ...formData, complemento: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Configurações de Boleto */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Configurações de Boleto
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="impressao_boletos">Impressão dos Boletos</Label>
                <Select 
                  value={formData.impressao_boletos} 
                  onValueChange={(v) => setFormData({ ...formData, impressao_boletos: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="laser">Laser</SelectItem>
                    <SelectItem value="matricial">Matricial</SelectItem>
                    <SelectItem value="grafica">Gráfica</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="modalidade">Modalidade</Label>
                <Select 
                  value={formData.modalidade} 
                  onValueChange={(v) => setFormData({ ...formData, modalidade: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="simples">Simples</SelectItem>
                    <SelectItem value="vinculada">Vinculada</SelectItem>
                    <SelectItem value="caucionada">Caucionada</SelectItem>
                    <SelectItem value="descontada">Descontada</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="layout_arquivo_remessa">Layout Arquivo Remessa</Label>
                <Select 
                  value={formData.layout_arquivo_remessa} 
                  onValueChange={(v) => setFormData({ ...formData, layout_arquivo_remessa: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cnab240">CNAB 240</SelectItem>
                    <SelectItem value="cnab400">CNAB 400</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="nosso_numero_bancario">Nosso Número Bancário</Label>
              <Input
                id="nosso_numero_bancario"
                value={formData.nosso_numero_bancario}
                onChange={(e) => setFormData({ ...formData, nosso_numero_bancario: e.target.value })}
              />
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="imprimir_boletos_empresa"
                checked={formData.imprimir_boletos_empresa}
                onCheckedChange={(checked) => 
                  setFormData({ ...formData, imprimir_boletos_empresa: checked as boolean })
                }
              />
              <Label htmlFor="imprimir_boletos_empresa">Imprimir Boletos na Empresa</Label>
            </div>
          </CardContent>
        </Card>

        {/* Taxas e Juros */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Percent className="h-5 w-5" />
              Taxas e Juros
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="taxa_juros">Taxa de Juros (%)</Label>
              <Input
                id="taxa_juros"
                type="number"
                step="0.01"
                value={formData.taxa_juros}
                onChange={(e) => setFormData({ ...formData, taxa_juros: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div>
              <Label htmlFor="taxa_mora">Taxa de Mora (%)</Label>
              <Input
                id="taxa_mora"
                type="number"
                step="0.01"
                value={formData.taxa_mora}
                onChange={(e) => setFormData({ ...formData, taxa_mora: parseFloat(e.target.value) || 0 })}
              />
            </div>
            <div>
              <Label htmlFor="dias_protesto">Nº Dias Protesto</Label>
              <Input
                id="dias_protesto"
                type="number"
                value={formData.dias_protesto}
                onChange={(e) => setFormData({ ...formData, dias_protesto: parseInt(e.target.value) || 0 })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Mensagens */}
        <Card>
          <CardHeader>
            <CardTitle>Mensagens / Instruções</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="mensagens_instrucoes">Mensagens / Instruções do Boleto</Label>
              <Textarea
                id="mensagens_instrucoes"
                value={formData.mensagens_instrucoes}
                onChange={(e) => setFormData({ ...formData, mensagens_instrucoes: e.target.value })}
                rows={4}
                placeholder="Instruções que aparecerão no boleto..."
              />
            </div>
            <div>
              <Label htmlFor="texto_email_vencimento">Texto para email de aviso de vencimentos</Label>
              <Textarea
                id="texto_email_vencimento"
                value={formData.texto_email_vencimento}
                onChange={(e) => setFormData({ ...formData, texto_email_vencimento: e.target.value })}
                rows={3}
              />
            </div>
            <div>
              <Label htmlFor="texto_mensagem_boleto">Texto para Mensagem padrão no boleto</Label>
              <Textarea
                id="texto_mensagem_boleto"
                value={formData.texto_mensagem_boleto}
                onChange={(e) => setFormData({ ...formData, texto_mensagem_boleto: e.target.value })}
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Saldos por Filial */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Saldos e Limites
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Formulario de saldo por filial */}
            <div className="rounded-lg border bg-muted/30 p-4 space-y-4">
              <p className="text-sm font-medium">{editingSaldoId ? "Editar Saldo da Filial" : "Adicionar Saldo por Filial"}</p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <Label>Filial</Label>
                  <Select 
                    value={saldoForm.filial_id || "none"} 
                    onValueChange={(v) => setSaldoForm({ ...saldoForm, filial_id: v === "none" ? "" : v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione a filial" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Geral (Todas)</SelectItem>
                      {filiais.map((f) => (
                        <SelectItem key={f.id} value={f.id}>
                          {f.codigo} - {f.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Valor Saldo Inicial</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={saldoForm.saldo_inicial}
                    onChange={(e) => setSaldoForm({ ...saldoForm, saldo_inicial: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <Label>Data Saldo Inicial</Label>
                  <Input
                    type="date"
                    value={saldoForm.data_saldo_inicial}
                    onChange={(e) => setSaldoForm({ ...saldoForm, data_saldo_inicial: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Saldo Atual</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={saldoForm.saldo_atual}
                    onChange={(e) => setSaldoForm({ ...saldoForm, saldo_atual: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  type="button" 
                  size="sm" 
                  onClick={handleSalvarSaldo} 
                  disabled={savingSaldo}
                >
                  <Save className="h-4 w-4 mr-1" />
                  {savingSaldo ? "Salvando..." : editingSaldoId ? "Atualizar Saldo" : "Salvar Saldo"}
                </Button>
                {editingSaldoId && (
                  <Button 
                    type="button" 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      setEditingSaldoId(null)
                      setSaldoForm({ filial_id: "", saldo_atual: 0, saldo_inicial: 0, data_saldo_inicial: "" })
                    }}
                  >
                    Cancelar
                  </Button>
                )}
              </div>
            </div>

            {/* Lista de saldos salvos */}
            {saldosFiliais.length > 0 && (
              <div className="rounded-lg border">
                <div className="p-3 border-b bg-muted/40">
                  <p className="text-sm font-medium">Saldos Cadastrados ({saldosFiliais.length})</p>
                </div>
                <div className="divide-y">
                  {saldosFiliais.map((saldo) => (
                    <div key={saldo.id} className="flex items-center justify-between p-3 hover:bg-muted/20">
                      <div className="flex-1 grid grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-muted-foreground">Filial:</span>{" "}
                          <span className="font-medium">{getFilialNome(saldo.filial_id)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Saldo Inicial:</span>{" "}
                          <span className="font-medium">R$ {Number(saldo.saldo_inicial || 0).toFixed(2)}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Data Inicio:</span>{" "}
                          <span className="font-medium">
                            {saldo.data_saldo_inicial ? new Date(saldo.data_saldo_inicial + "T12:00:00").toLocaleDateString("pt-BR") : "-"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Saldo Atual:</span>{" "}
                          <span className={`font-bold ${Number(saldo.saldo_atual) >= 0 ? "text-green-600" : "text-red-600"}`}>
                            R$ {Number(saldo.saldo_atual || 0).toFixed(2)}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-1 ml-2">
                        <Button type="button" size="icon" variant="ghost" onClick={() => handleEditarSaldo(saldo)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button type="button" size="icon" variant="ghost" className="text-red-500 hover:text-red-700" onClick={() => handleExcluirSaldo(saldo.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="valor_limite_credito">Valor Limite de Credito</Label>
                <Input
                  id="valor_limite_credito"
                  type="number"
                  step="0.01"
                  value={formData.valor_limite_credito}
                  onChange={(e) => setFormData({ ...formData, valor_limite_credito: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label htmlFor="conta_fluxo_caixa">Conta Fluxo de Caixa</Label>
                <Input
                  id="conta_fluxo_caixa"
                  value={formData.conta_fluxo_caixa}
                  onChange={(e) => setFormData({ ...formData, conta_fluxo_caixa: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="ativo"
                checked={formData.ativo}
                onCheckedChange={(checked) => 
                  setFormData({ ...formData, ativo: checked as boolean })
                }
              />
              <Label htmlFor="ativo">Ativo</Label>
            </div>
          </CardContent>
        </Card>

        {/* Botões */}
        <div className="flex justify-end gap-4">
        <Link href="/cadastros/locais-cobranca">
            <Button type="button" variant="outline">Cancelar</Button>
          </Link>
          <Button type="submit" disabled={saving}>
            {saving ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </div>
      </form>
    </div>
  )
}
