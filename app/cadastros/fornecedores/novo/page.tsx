"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { createBrowserClient } from "@/lib/supabase/client"
import Link from "next/link"
import { useRouter } from "next/navigation"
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

export default function NovoFornecedorPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [salvando, setSalvando] = useState(false)
  const [buscandoCep, setBuscandoCep] = useState(false)
  const [tabAtiva, setTabAtiva] = useState("cadastral")
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [cfops, setCfops] = useState<any[]>([])
  const [csts, setCsts] = useState<any[]>([])
  const [condicoes, setCondicoes] = useState<any[]>([])

  // Form state
  const [form, setForm] = useState({
    codigo: "",
    tipo_pessoa: "J",
    cpf_cnpj: "",
    rg_ie: "",
    nome_razao_social: "",
    nome_fantasia: "",
    telefone: "",
    celular: "",
    email: "",
    contato: "",
    ativo: true,
    endereco: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    estado: "",
    cep: "",
    cfop_codigo: "",
    cst_codigo: "",
    aliquota_icms: "0",
    prazo_entrega: "",
    condicao_faturamento_id: "",
    observacoes: "",
    fabricante: false,
  })

  useEffect(() => {
    async function carregarDados() {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: cu } = await supabase.from("company_users").select("empresa_id").eq("user_id", user.id).maybeSingle()
        if (cu?.empresa_id) setEmpresaId(cu.empresa_id)
      }
      const [cfopRes, cstRes, condRes] = await Promise.all([
        supabase.from("cfop").select("*").order("codigo"),
        supabase.from("cst_icms").select("*").order("codigo"),
        supabase.from("condicoes_faturamento").select("*").eq("ativo", true).order("codigo"),
      ])
      setCfops(cfopRes.data || [])
      setCsts(cstRes.data || [])
      setCondicoes(condRes.data || [])
    }
    carregarDados()
  }, [])

  const handleChange = (field: string, value: string | boolean) => {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  // Formatar CPF/CNPJ automaticamente
  const handleCpfCnpjChange = (value: string) => {
    const numbers = value.replace(/\D/g, "")
    let formatted = value
    
    if (form.tipo_pessoa === "F") {
      formatted = formatCPF(numbers)
    } else {
      formatted = formatCNPJ(numbers)
    }
    
    setForm(prev => ({ ...prev, cpf_cnpj: formatted }))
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
      
      setForm(prev => ({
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
    setForm(prev => ({ ...prev, cep: formatted }))
    
    // Buscar automaticamente quando CEP completo
    if (value.replace(/\D/g, "").length === 8) {
      buscarCep(value)
    }
  }

  const salvarFornecedor = async () => {
    if (!form.nome_razao_social) {
      toast.error("Razão Social é obrigatória")
      setTabAtiva("cadastral")
      return
    }

    if (!empresaId) {
      toast.error("Empresa não identificada. Faça login novamente.")
      return
    }

    setSalvando(true)
    
    try {
      // Gerar código automático se não informado
      let codigo = parseInt(form.codigo) || null
      if (!codigo) {
        const { data: maxCodigo } = await supabase
          .from("fornecedores")
          .select("codigo")
          .eq("empresa_id", empresaId)
          .order("codigo", { ascending: false })
          .limit(1)
          .single()
        codigo = (maxCodigo?.codigo || 0) + 1
      }

      const { error } = await supabase.from("fornecedores").insert({
        empresa_id: empresaId,
        codigo: codigo,
        tipo_pessoa: form.tipo_pessoa,
        cpf_cnpj: form.cpf_cnpj.replace(/\D/g, "") || null, // Salvar apenas números
        ie_rg: form.rg_ie || null,
        razao_social: form.nome_razao_social,
        nome_fantasia: form.nome_fantasia || null,
        endereco: form.endereco || null,
        numero: form.numero || null,
        complemento: form.complemento || null,
        bairro: form.bairro || null,
        cidade: form.cidade || null,
        uf: form.estado || null,
        cep: form.cep.replace(/\D/g, "") || null, // Salvar apenas números
        telefone: form.telefone || null,
        celular: form.celular || null,
        email: form.email || null,
        contato_principal: form.contato || null,
        site: null,
        prazo_entrega_padrao: form.prazo_entrega ? parseInt(form.prazo_entrega) : null,
        valor_minimo_pedido: null,
        observacoes: form.observacoes || null,
        ativo: form.ativo,
        fabricante: form.fabricante,
      })

      if (error) throw error

      toast.success("Fornecedor cadastrado com sucesso!")
      router.push("/cadastros/fornecedores")
    } catch (error: any) {
      toast.error(`Erro ao salvar: ${error.message}`)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="flex items-center gap-4 p-4 border-b bg-background">
        <Link href="/cadastros/fornecedores">
          <Button variant="ghost" size="sm">
            <span className="mr-1">{'<-'}</span> Voltar
          </Button>
        </Link>
        <h1 className="text-lg font-bold">Novo Fornecedor</h1>
      </div>

      <div className="p-4 max-w-5xl mx-auto">
        <Card className="p-6">
          <Tabs value={tabAtiva} onValueChange={setTabAtiva} className="space-y-6">
            <TabsList>
              <TabsTrigger value="cadastral">Dados Cadastrais</TabsTrigger>
              <TabsTrigger value="endereco">Endereço</TabsTrigger>
              <TabsTrigger value="fiscal">Dados Fiscais</TabsTrigger>
              <TabsTrigger value="comercial">Dados Comerciais</TabsTrigger>
            </TabsList>

            <TabsContent value="cadastral" className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input 
                    type="number" 
                    placeholder="Auto"
                    value={form.codigo} 
                    onChange={e => handleChange("codigo", e.target.value)} 
                  />
                  <span className="text-xs text-muted-foreground">Deixe vazio para gerar automaticamente</span>
                </div>
                <div className="space-y-2">
                  <Label>Tipo Pessoa</Label>
                  <select 
                    className="w-full rounded-md border p-2" 
                    value={form.tipo_pessoa} 
                    onChange={e => {
                      handleChange("tipo_pessoa", e.target.value)
                      handleChange("cpf_cnpj", "") // Limpar CPF/CNPJ ao trocar tipo
                    }}
                  >
                    <option value="F">Pessoa Física</option>
                    <option value="J">Pessoa Jurídica</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>{form.tipo_pessoa === "F" ? "CPF" : "CNPJ"}</Label>
                  <Input 
                    value={form.cpf_cnpj} 
                    onChange={e => handleCpfCnpjChange(e.target.value)}
                    placeholder={form.tipo_pessoa === "F" ? "000.000.000-00" : "00.000.000/0000-00"}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{form.tipo_pessoa === "F" ? "RG" : "Inscrição Estadual"}</Label>
                  <Input value={form.rg_ie} onChange={e => handleChange("rg_ie", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Razão Social *</Label>
                  <Input value={form.nome_razao_social} onChange={e => handleChange("nome_razao_social", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Nome Fantasia</Label>
                  <Input value={form.nome_fantasia} onChange={e => handleChange("nome_fantasia", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Telefone</Label>
                  <Input 
                    value={form.telefone} 
                    onChange={e => handleChange("telefone", formatPhone(e.target.value))}
                    placeholder="(00) 0000-0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Celular</Label>
                  <Input 
                    value={form.celular} 
                    onChange={e => handleChange("celular", formatPhone(e.target.value))}
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label>E-mail</Label>
                  <Input type="email" value={form.email} onChange={e => handleChange("email", e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Contato</Label>
                <Input value={form.contato} onChange={e => handleChange("contato", e.target.value)} placeholder="Nome do contato principal" />
              </div>

              <div className="flex items-center gap-2">
                <Checkbox checked={form.ativo} onCheckedChange={(v) => handleChange("ativo", !!v)} />
                <Label>Fornecedor Ativo</Label>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox checked={form.fabricante} onCheckedChange={(v) => handleChange("fabricante", !!v)} />
                <Label className="text-amber-700">Fabricante/Indústria (para relatório de custo de mercadoria vendida)</Label>
              </div>
            </TabsContent>

            <TabsContent value="endereco" className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                {/* CEP primeiro para buscar endereço */}
                <div className="space-y-2">
                  <Label>CEP</Label>
                  <div className="relative">
                    <Input 
                      value={form.cep} 
                      onChange={e => handleCepChange(e.target.value)}
                      placeholder="00000-000"
                    />
                    {buscandoCep && (
                      <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-muted-foreground" />
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground">Digite o CEP para buscar o endereço</span>
                </div>
                <div className="col-span-2 space-y-2">
                  <Label>Endereço</Label>
                  <Input value={form.endereco} onChange={e => handleChange("endereco", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Número</Label>
                  <Input value={form.numero} onChange={e => handleChange("numero", e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>Complemento</Label>
                  <Input value={form.complemento} onChange={e => handleChange("complemento", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Bairro</Label>
                  <Input value={form.bairro} onChange={e => handleChange("bairro", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Cidade</Label>
                  <Input value={form.cidade} onChange={e => handleChange("cidade", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>UF</Label>
                  <Input 
                    value={form.estado} 
                    onChange={e => handleChange("estado", e.target.value.toUpperCase())} 
                    maxLength={2}
                    placeholder="SP"
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="fiscal" className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>CFOP Padrão</Label>
                  <select className="w-full rounded-md border p-2" value={form.cfop_codigo} onChange={e => handleChange("cfop_codigo", e.target.value)}>
                    <option value="">Selecione...</option>
                    {cfops.map((cfop: any) => (
                      <option key={cfop.id} value={cfop.codigo}>{cfop.codigo} - {cfop.descricao}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>CST Padrão</Label>
                  <select className="w-full rounded-md border p-2" value={form.cst_codigo} onChange={e => handleChange("cst_codigo", e.target.value)}>
                    <option value="">Selecione...</option>
                    {csts.map((cst: any) => (
                      <option key={cst.id} value={cst.codigo}>{cst.codigo} - {cst.descricao}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Alíquota ICMS (%)</Label>
                  <Input type="number" step="0.01" value={form.aliquota_icms} onChange={e => handleChange("aliquota_icms", e.target.value)} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="comercial" className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Prazo de Entrega (dias)</Label>
                  <Input type="number" value={form.prazo_entrega} onChange={e => handleChange("prazo_entrega", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Condição de Pagamento</Label>
                  <select className="w-full rounded-md border p-2" value={form.condicao_faturamento_id} onChange={e => handleChange("condicao_faturamento_id", e.target.value)}>
                    <option value="">Selecione...</option>
                    {condicoes.map((cond: any) => (
                      <option key={cond.id} value={cond.id}>{cond.codigo} - {cond.descricao}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Observações</Label>
                <Textarea rows={4} value={form.observacoes} onChange={e => handleChange("observacoes", e.target.value)} />
              </div>
            </TabsContent>
          </Tabs>

          <div className="mt-6 flex justify-end gap-4">
            <Link href="/cadastros/fornecedores">
              <Button type="button" variant="outline">Cancelar</Button>
            </Link>
            <Button type="button" className="bg-blue-600 hover:bg-blue-700" onClick={salvarFornecedor} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar Fornecedor"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
