"use client"

import React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Landmark, Building2, CreditCard, Percent, FileText, Wallet } from "lucide-react"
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

interface Filial {
  id: string
  nome: string
  codigo: string
}

export default function NovoLocalCobrancaPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialId, setFilialId] = useState<string>("")
  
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
    saldo_atual: 0,
    saldo_inicial: 0,
    data_saldo_inicial: "",
    valor_limite_credito: 0,
    conta_fluxo_caixa: "",
    ativo: true,
    compartilhado: true,
    gera_conta_receber_pagar: false,
  })

  useEffect(() => {
    async function carregarDados() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      let empresaIdLocal: string | null = null

      // Tentar buscar de company_users primeiro
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", userData.user.id)
        .single()

      if (companyUser?.empresa_id) {
        empresaIdLocal = companyUser.empresa_id
      } else {
        // Fallback para operadores
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("auth_user_id", userData.user.id)
          .single()

        if (operador?.empresa_id) {
          empresaIdLocal = operador.empresa_id
        }
      }
      
      if (!empresaIdLocal) return
      setEmpresaId(empresaIdLocal)
      
      // Buscar filiais da empresa - usando apenas campos que existem na tabela
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, nome, codigo")
        .eq("empresa_id", empresaIdLocal)
        .eq("ativa", true)
        .order("codigo")
      
      if (filiaisData && filiaisData.length > 0) {
        setFiliais(filiaisData)
        setFilialId(filiaisData[0].id)
      }
    }
    carregarDados()
  }, [])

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
    
    if (!empresaId) {
      alert("Erro: Empresa não identificada. Faça login novamente.")
      return
    }
    
    if (!formData.nome.trim()) {
      alert("Informe o nome/descricao do local de cobranca")
      return
    }
    
    if (!filialId) {
      alert("Selecione a filial")
      return
    }

    setLoading(true)
    const supabase = createClient()

    // Mapear nome para descricao se necessario e montar payload
    const payload = {
      empresa_id: empresaId,
      filial_id: filialId, // Identificacao da filial
      codigo: formData.codigo || null,
      nome: formData.nome, // Campo principal
      numero_banco: formData.numero_banco || null,
      nome_banco: formData.nome_banco || null,
      agencia: formData.agencia || null,
      conta_corrente: formData.conta_corrente || null,
      digito_conta: formData.digito_conta || null,
      carteira: formData.carteira || null,
      codigo_carteira: formData.codigo_carteira || null,
      nome_cedente: formData.nome_cedente || null,
      codigo_cedente: formData.codigo_cedente || null,
      cnpj_cedente: formData.cnpj_cedente || null,
      convenio: formData.convenio || null,
      codigo_transmissao: formData.codigo_transmissao || null,
      complemento: formData.complemento || null,
      impressao_boletos: formData.impressao_boletos || null,
      imprimir_boletos_empresa: formData.imprimir_boletos_empresa,
      modalidade: formData.modalidade || null,
      layout_arquivo_remessa: formData.layout_arquivo_remessa || null,
      taxa_juros: formData.taxa_juros || 0,
      taxa_mora: formData.taxa_mora || 0,
      dias_protesto: formData.dias_protesto || 0,
      nosso_numero_bancario: formData.nosso_numero_bancario || null,
      mensagens_instrucoes: formData.mensagens_instrucoes || null,
      texto_email_vencimento: formData.texto_email_vencimento || null,
      texto_mensagem_boleto: formData.texto_mensagem_boleto || null,
      saldo_atual: formData.saldo_atual || 0,
      saldo_inicial: formData.saldo_inicial || 0,
      data_saldo_inicial: formData.data_saldo_inicial || null,
      valor_limite_credito: formData.valor_limite_credito || 0,
      conta_fluxo_caixa: formData.conta_fluxo_caixa || null,
      ativo: formData.ativo,
      compartilhado: formData.compartilhado,
      gera_conta_receber_pagar: formData.gera_conta_receber_pagar,
    }
    
    const { error } = await supabase.from("locais_cobranca").insert(payload)

    if (error) {
      console.error("[v0] Erro ao salvar local de cobranca:", error)
      alert(`Erro ao salvar: ${error.message}`)
      setLoading(false)
      return
    }

    router.push("/cadastros/locais-cobranca")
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
            <h1 className="text-2xl font-bold">Novo Local de Cobrança</h1>
            <p className="text-sm text-muted-foreground">Cadastre uma nova conta bancária ou portador</p>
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
          <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="filial">Filial *</Label>
              <Select value={filialId} onValueChange={setFilialId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a filial" />
                </SelectTrigger>
                <SelectContent>
                  {filiais.map((filial) => (
                    <SelectItem key={filial.id} value={filial.id}>
                      {filial.codigo} - {filial.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="codigo">Codigo</Label>
              <Input
                id="codigo"
                value={formData.codigo}
                onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                placeholder="001"
              />
            </div>
            <div className="md:col-span-2">
              <Label htmlFor="nome">Descricao/Nome *</Label>
              <Input
                id="nome"
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                placeholder="Ex: TESOURARIA, BANCO BRASIL, etc."
                required
              />
            </div>
            <div className="md:col-span-4 flex items-center space-x-2 pt-2">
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
            <div className="md:col-span-4 flex items-center space-x-2 pt-2">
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
            <p className="md:col-span-4 text-xs text-muted-foreground bg-amber-50 dark:bg-amber-950 p-2 rounded border border-amber-200 dark:border-amber-800">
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

        {/* Saldos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Saldos e Limites
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="saldo_atual">Saldo Atual</Label>
                <Input
                  id="saldo_atual"
                  type="number"
                  step="0.01"
                  value={formData.saldo_atual}
                  onChange={(e) => setFormData({ ...formData, saldo_atual: parseFloat(e.target.value) || 0 })}
                />
              </div>
              <div>
                <Label htmlFor="data_saldo_inicial">Data Saldo Inicial</Label>
                <Input
                  id="data_saldo_inicial"
                  type="date"
                  value={formData.data_saldo_inicial}
                  onChange={(e) => setFormData({ ...formData, data_saldo_inicial: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="saldo_inicial">Valor Saldo Inicial</Label>
                <Input
                  id="saldo_inicial"
                  type="number"
                  step="0.01"
                  value={formData.saldo_inicial}
                  onChange={(e) => setFormData({ ...formData, saldo_inicial: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="valor_limite_credito">Valor Limite de Crédito</Label>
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
          </CardContent>
        </Card>

        {/* Botões */}
        <div className="flex justify-end gap-4">
          <Link href="/financeiro/locais-cobranca">
            <Button type="button" variant="outline">Cancelar</Button>
          </Link>
          <Button type="submit" disabled={loading}>
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  )
}
