"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase-client"
import Link from "next/link"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "sonner"
import { Loader2 } from "lucide-react"

// Funções de formatação
function formatCPF(value: string): string {
  const numbers = value.replace(/\D/g, "").slice(0, 11)
  if (numbers.length <= 3) return numbers
  if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`
  if (numbers.length <= 9) return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`
  return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9)}`
}

function formatCNPJ(value: string): string {
  const numbers = value.replace(/\D/g, "").slice(0, 14)
  if (numbers.length <= 2) return numbers
  if (numbers.length <= 5) return `${numbers.slice(0, 2)}.${numbers.slice(2)}`
  if (numbers.length <= 8) return `${numbers.slice(0, 2)}.${numbers.slice(2, 5)}.${numbers.slice(5)}`
  if (numbers.length <= 12) return `${numbers.slice(0, 2)}.${numbers.slice(2, 5)}.${numbers.slice(5, 8)}/${numbers.slice(8)}`
  return `${numbers.slice(0, 2)}.${numbers.slice(2, 5)}.${numbers.slice(5, 8)}/${numbers.slice(8, 12)}-${numbers.slice(12)}`
}

function formatCEP(value: string): string {
  const numbers = value.replace(/\D/g, "").slice(0, 8)
  if (numbers.length <= 5) return numbers
  return `${numbers.slice(0, 5)}-${numbers.slice(5)}`
}

function formatPhone(value: string): string {
  const numbers = value.replace(/\D/g, "").slice(0, 11)
  if (numbers.length <= 2) return numbers
  if (numbers.length <= 6) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`
  if (numbers.length <= 10) return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 6)}-${numbers.slice(6)}`
  return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`
}

export default function NovoClientePage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [loading, setLoading] = useState(false)
  const [buscandoCep, setBuscandoCep] = useState(false)
  
  const [cfops, setCfops] = useState<any[]>([])
  const [csts, setCsts] = useState<any[]>([])
  const [condicoes, setCondicoes] = useState<any[]>([])
  
  const [formData, setFormData] = useState({
    codigo: "",
    tipo_pessoa: "FISICA",
    cpf_cnpj: "",
    nome_razao_social: "",
    nome_fantasia: "",
    rg_ie: "",
    inscricao_municipal: "",
    telefone: "",
    celular: "",
    email: "",
    cep: "",
    endereco: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    estado: "",
    cfop_codigo: "",
    cst_codigo: "",
    aliquota_icms: "0",
    condicao_faturamento_id: "",
    ativo: true,
    usuario_convenio: true,
    situacao_spc: "NAO_CONSULTADO",
    score_credito: "",
    nivel_score: "",
    limite_credito: "0",
    data_validade_limite: "",
    observacoes_credito: "",
  })

  useEffect(() => {
    fetchDadosAuxiliares()
  }, [])

  async function fetchDadosAuxiliares() {
    const [cfopsRes, cstsRes, condicoesRes] = await Promise.all([
      supabase.from("cfop").select("*").order("codigo"),
      supabase.from("cst_icms").select("*").order("codigo"),
      supabase.from("condicoes_faturamento").select("*").eq("ativo", true).order("codigo"),
    ])
    setCfops(cfopsRes.data || [])
    setCsts(cstsRes.data || [])
    setCondicoes(condicoesRes.data || [])
  }

  // Formatar CPF/CNPJ automaticamente
  const handleCpfCnpjChange = (value: string) => {
    const numbers = value.replace(/\D/g, "")
    let formatted = value
    
    if (formData.tipo_pessoa === "FISICA") {
      formatted = formatCPF(numbers)
    } else {
      formatted = formatCNPJ(numbers)
    }
    
    setFormData({ ...formData, cpf_cnpj: formatted })
  }

  // Buscar endereço pelo CEP
  const buscarCep = async (cep: string) => {
    const cepNumbers = cep.replace(/\D/g, "")
    if (cepNumbers.length !== 8) return
    
    setBuscandoCep(true)
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepNumbers}/json/`)
      const data = await response.json()
      
      if (data.erro) {
        toast.error("CEP não encontrado")
        return
      }
      
      setFormData(prev => ({
        ...prev,
        endereco: data.logradouro || "",
        bairro: data.bairro || "",
        cidade: data.localidade || "",
        estado: data.uf || "",
        complemento: data.complemento || prev.complemento,
      }))
      toast.success("Endereço carregado!")
    } catch (error) {
      toast.error("Erro ao buscar CEP")
    } finally {
      setBuscandoCep(false)
    }
  }

  const handleCepChange = (value: string) => {
    const formatted = formatCEP(value)
    setFormData({ ...formData, cep: formatted })
    
    // Buscar automaticamente quando CEP completo
    if (value.replace(/\D/g, "").length === 8) {
      buscarCep(value)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Buscar empresa_id
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error("Usuário não autenticado")

      // Tentar tabela company_users primeiro
      let empresaId = ""
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (companyUser?.empresa_id) {
        empresaId = companyUser.empresa_id
      } else {
        // Fallback para operadores
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("auth_user_id", user.id)
          .maybeSingle()
        empresaId = operador?.empresa_id || ""
      }

      if (!empresaId) throw new Error("Empresa não encontrada")

      // Gerar código automático
      let codigo = formData.codigo ? parseInt(formData.codigo) : 0
      if (!codigo || isNaN(codigo)) {
        // Buscar o maior código existente (sem usar single() para evitar erro se não houver registros)
        const { data: clientes } = await supabase
          .from("clientes")
          .select("codigo")
          .eq("empresa_id", empresaId)
          .order("codigo", { ascending: false })
          .limit(1)
        
        codigo = (clientes && clientes.length > 0 ? clientes[0].codigo : 0) + 1
      }

      const clienteData = {
        empresa_id: empresaId,
        codigo,
        tipo_pessoa: formData.tipo_pessoa === "FISICA" ? "F" : "J",
        cpf_cnpj: formData.cpf_cnpj.replace(/\D/g, "") || null, // Salvar apenas números
        ie_rg: formData.rg_ie || null,
        nome_razao_social: formData.nome_razao_social,
        fantasia: formData.nome_fantasia || null,
        endereco: formData.endereco || null,
        numero: formData.numero || null,
        complemento: formData.complemento || null,
        bairro: formData.bairro || null,
        cidade: formData.cidade || null,
        uf: formData.estado || null,
        cep: formData.cep ? formData.cep.replace(/\D/g, "") : null,
        telefone: formData.telefone || null,
        celular: formData.celular || null,
        email: formData.email || null,
        cfop_codigo: formData.cfop_codigo || null,
        cst_codigo: formData.cst_codigo || null,
        aliquota_icms: parseFloat(formData.aliquota_icms) || 0,
        condicao_faturamento_id: formData.condicao_faturamento_id ? parseInt(formData.condicao_faturamento_id) : null,
        situacao_spc: formData.situacao_spc,
        score_credito: formData.score_credito ? parseInt(formData.score_credito) : null,
        nivel_score: formData.nivel_score || null,
        limite_credito: parseFloat(formData.limite_credito) || 0,
        limite_credito_utilizado: 0,
        data_validade_limite: formData.data_validade_limite || null,
        observacoes_credito: formData.observacoes_credito || null,
        ativo: formData.ativo,
        usuario_convenio: formData.usuario_convenio,
        origem: "FUNCIONARIO",
      }

      const { error } = await supabase.from("clientes").insert(clienteData)
      if (error) throw error

      toast.success("Cliente cadastrado com sucesso!")
      router.push("/cadastros/clientes")
    } catch (error: any) {
      toast.error(error.message || "Erro ao cadastrar cliente")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Novo Cliente</h1>
            <p className="text-slate-600">Cadastrar novo cliente</p>
          </div>
          <Link href="/cadastros/clientes">
            <Button variant="outline">Voltar</Button>
          </Link>
        </div>

        <Card className="p-6">
          <form onSubmit={handleSubmit}>
            <Tabs defaultValue="cadastral" className="space-y-6">
              <TabsList>
                <TabsTrigger value="cadastral">Dados Cadastrais</TabsTrigger>
                <TabsTrigger value="endereco">Endereço</TabsTrigger>
                <TabsTrigger value="fiscal">Dados Fiscais</TabsTrigger>
                <TabsTrigger value="comercial">Dados Comerciais</TabsTrigger>
                <TabsTrigger value="credito">Análise de Crédito</TabsTrigger>
              </TabsList>

              <TabsContent value="cadastral" className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="codigo">Código</Label>
                    <Input 
                      id="codigo" 
                      type="number" 
                      placeholder="Auto" 
                      value={formData.codigo}
                      onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                    />
                    <span className="text-xs text-muted-foreground">Deixe vazio para gerar automaticamente</span>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tipo_pessoa">Tipo Pessoa *</Label>
                    <select
                      id="tipo_pessoa"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.tipo_pessoa}
                      onChange={(e) => setFormData({ ...formData, tipo_pessoa: e.target.value, cpf_cnpj: "" })}
                    >
                      <option value="FISICA">Física</option>
                      <option value="JURIDICA">Jurídica</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cpf_cnpj">{formData.tipo_pessoa === "FISICA" ? "CPF" : "CNPJ"}</Label>
                    <Input 
                      id="cpf_cnpj"
                      value={formData.cpf_cnpj}
                      onChange={(e) => handleCpfCnpjChange(e.target.value)}
                      placeholder={formData.tipo_pessoa === "FISICA" ? "000.000.000-00" : "00.000.000/0000-00"}
                    />
                  </div>

                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="nome_razao_social">Nome / Razão Social *</Label>
                    <Input 
                      id="nome_razao_social" 
                      required 
                      value={formData.nome_razao_social}
                      onChange={(e) => setFormData({ ...formData, nome_razao_social: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nome_fantasia">Nome Fantasia</Label>
                    <Input 
                      id="nome_fantasia"
                      value={formData.nome_fantasia}
                      onChange={(e) => setFormData({ ...formData, nome_fantasia: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="rg_ie">{formData.tipo_pessoa === "FISICA" ? "RG" : "Inscrição Estadual"}</Label>
                    <Input 
                      id="rg_ie"
                      value={formData.rg_ie}
                      onChange={(e) => setFormData({ ...formData, rg_ie: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="inscricao_municipal">Inscrição Municipal</Label>
                    <Input 
                      id="inscricao_municipal"
                      value={formData.inscricao_municipal}
                      onChange={(e) => setFormData({ ...formData, inscricao_municipal: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="telefone">Telefone</Label>
                    <Input 
                      id="telefone"
                      value={formData.telefone}
                      onChange={(e) => setFormData({ ...formData, telefone: formatPhone(e.target.value) })}
                      placeholder="(00) 0000-0000"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="celular">Celular</Label>
                    <Input 
                      id="celular"
                      value={formData.celular}
                      onChange={(e) => setFormData({ ...formData, celular: formatPhone(e.target.value) })}
                      placeholder="(00) 00000-0000"
                    />
                  </div>

                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="email">E-mail</Label>
                    <Input 
                      id="email" 
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="endereco" className="space-y-6">
                <div className="grid grid-cols-4 gap-4">
                  {/* CEP primeiro para buscar endereço */}
                  <div className="space-y-2">
                    <Label htmlFor="cep">CEP</Label>
                    <div className="relative">
                      <Input 
                        id="cep"
                        value={formData.cep}
                        onChange={(e) => handleCepChange(e.target.value)}
                        placeholder="00000-000"
                      />
                      {buscandoCep && (
                        <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">Digite o CEP para buscar o endereço</span>
                  </div>

                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="endereco">Endereço</Label>
                    <Input 
                      id="endereco"
                      value={formData.endereco}
                      onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="numero">Número</Label>
                    <Input 
                      id="numero"
                      value={formData.numero}
                      onChange={(e) => setFormData({ ...formData, numero: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="complemento">Complemento</Label>
                    <Input 
                      id="complemento"
                      value={formData.complemento}
                      onChange={(e) => setFormData({ ...formData, complemento: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bairro">Bairro</Label>
                    <Input 
                      id="bairro"
                      value={formData.bairro}
                      onChange={(e) => setFormData({ ...formData, bairro: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cidade">Cidade</Label>
                    <Input 
                      id="cidade"
                      value={formData.cidade}
                      onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="estado">Estado</Label>
                    <Input 
                      id="estado" 
                      maxLength={2} 
                      placeholder="SP"
                      value={formData.estado}
                      onChange={(e) => setFormData({ ...formData, estado: e.target.value.toUpperCase() })}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="fiscal" className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="cfop_codigo">CFOP</Label>
                    <select
                      id="cfop_codigo"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.cfop_codigo}
                      onChange={(e) => setFormData({ ...formData, cfop_codigo: e.target.value })}
                    >
                      <option value="">Selecione...</option>
                      {cfops.map((cfop) => (
                        <option key={cfop.id} value={cfop.codigo}>
                          {cfop.codigo} - {cfop.descricao}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="cst_codigo">CST</Label>
                    <select
                      id="cst_codigo"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.cst_codigo}
                      onChange={(e) => setFormData({ ...formData, cst_codigo: e.target.value })}
                    >
                      <option value="">Selecione...</option>
                      {csts.map((cst) => (
                        <option key={cst.id} value={cst.codigo}>
                          {cst.codigo} - {cst.descricao}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="aliquota_icms">Alíquota ICMS (%)</Label>
                    <Input
                      id="aliquota_icms"
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={formData.aliquota_icms}
                      onChange={(e) => setFormData({ ...formData, aliquota_icms: e.target.value })}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="comercial" className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="condicao_faturamento_id">Condição de Faturamento / Prazo</Label>
                    <select
                      id="condicao_faturamento_id"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.condicao_faturamento_id}
                      onChange={(e) => setFormData({ ...formData, condicao_faturamento_id: e.target.value })}
                    >
                      <option value="">Selecione...</option>
                      {condicoes.map((condicao) => (
                        <option key={condicao.id} value={condicao.id}>
                          {condicao.codigo} - {condicao.descricao}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2 space-y-2">
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id="ativo" 
                          checked={formData.ativo}
                          onCheckedChange={(checked) => setFormData({ ...formData, ativo: !!checked })}
                        />
                        <Label htmlFor="ativo">Cliente Ativo</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Checkbox 
                          id="usuario_convenio"
                          checked={formData.usuario_convenio}
                          onCheckedChange={(checked) => setFormData({ ...formData, usuario_convenio: !!checked })}
                        />
                        <Label htmlFor="usuario_convenio">Usuário de Convênio (PDV)</Label>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="credito" className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="situacao_spc">Situação SPC</Label>
                    <select
                      id="situacao_spc"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.situacao_spc}
                      onChange={(e) => setFormData({ ...formData, situacao_spc: e.target.value })}
                    >
                      <option value="NAO_CONSULTADO">Não Consultado</option>
                      <option value="REGULAR">Regular</option>
                      <option value="PENDENCIA">Pendência</option>
                      <option value="NEGATIVADO">Negativado</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="score_credito">Score de Crédito (0-1000)</Label>
                    <Input
                      id="score_credito"
                      type="number"
                      min="0"
                      max="1000"
                      placeholder="Ex: 750"
                      value={formData.score_credito}
                      onChange={(e) => setFormData({ ...formData, score_credito: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="nivel_score">Nível do Score</Label>
                    <select
                      id="nivel_score"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.nivel_score}
                      onChange={(e) => setFormData({ ...formData, nivel_score: e.target.value })}
                    >
                      <option value="">Selecione...</option>
                      <option value="EXCELENTE">Excelente (800-1000)</option>
                      <option value="BOM">Bom (600-799)</option>
                      <option value="REGULAR">Regular (400-599)</option>
                      <option value="RUIM">Ruim (200-399)</option>
                      <option value="MUITO_RUIM">Muito Ruim (0-199)</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="limite_credito">Limite de Crédito (R$)</Label>
                    <Input
                      id="limite_credito"
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="0,00"
                      value={formData.limite_credito}
                      onChange={(e) => setFormData({ ...formData, limite_credito: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="data_validade_limite">Validade do Limite</Label>
                    <Input 
                      id="data_validade_limite" 
                      type="date"
                      value={formData.data_validade_limite}
                      onChange={(e) => setFormData({ ...formData, data_validade_limite: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Saldo Disponível (R$)</Label>
                    <Input
                      type="text"
                      value={parseFloat(formData.limite_credito || "0").toFixed(2)}
                      readOnly
                      className="bg-green-50 text-green-700 font-semibold"
                    />
                    <span className="text-xs text-muted-foreground">Limite - Utilizado</span>
                  </div>

                  <div className="col-span-3 space-y-2">
                    <Label htmlFor="observacoes_credito">Observações sobre Crédito</Label>
                    <Textarea
                      id="observacoes_credito"
                      rows={4}
                      placeholder="Informações adicionais sobre análise de crédito, histórico, restrições, etc."
                      value={formData.observacoes_credito}
                      onChange={(e) => setFormData({ ...formData, observacoes_credito: e.target.value })}
                    />
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-end gap-4 pt-6">
              <Link href="/cadastros/clientes">
                <Button type="button" variant="outline">
                  Cancelar
                </Button>
              </Link>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Cliente
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  )
}
