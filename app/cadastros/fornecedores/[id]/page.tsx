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
import { useRouter, useParams } from "next/navigation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TiposClienteFornecedorDialog } from "@/components/cadastros/tipos-cliente-fornecedor-dialog"
import { Loader2, Tags, Copy, Check } from "lucide-react"
import { toast } from "sonner"

export default function EditarFornecedorPage() {
  const router = useRouter()
  const params = useParams()
  const fornecedorId = params?.id as string
  const supabase = createBrowserClient()
  const [salvando, setSalvando] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState("")
  const [tabAtiva, setTabAtiva] = useState("cadastral")
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [cfops, setCfops] = useState<any[]>([])
  const [csts, setCsts] = useState<any[]>([])
  const [condicoes, setCondicoes] = useState<any[]>([])
  const [tipos, setTipos] = useState<any[]>([])
  const [showTiposDialog, setShowTiposDialog] = useState(false)
  const [copiado, setCopiado] = useState(false)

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
    tipo_id: "",
    codigo_barras_pix: "",
  })

  useEffect(() => {
    if (!fornecedorId) return
    
    async function carregarDados() {
      try {
        // Carregar usuario e empresa
        let empresaIdTemp: string | null = null
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: cu } = await supabase.from("company_users").select("empresa_id").eq("user_id", user.id).maybeSingle()
          if (cu?.empresa_id) {
            empresaIdTemp = cu.empresa_id
            setEmpresaId(cu.empresa_id)
          }
        }
        
        // Carregar dados auxiliares
        const [cfopRes, cstRes, condRes, tiposRes] = await Promise.all([
          supabase.from("cfop").select("*").order("codigo"),
          supabase.from("cst_icms").select("*").order("codigo"),
          supabase.from("condicoes_faturamento").select("*").eq("ativo", true).order("codigo"),
          empresaIdTemp ? supabase.from("tipos_cliente_fornecedor").select("*").eq("empresa_id", empresaIdTemp).or("tipo.eq.FORNECEDOR,tipo.eq.AMBOS").eq("ativo", true).order("codigo") : Promise.resolve({ data: [] }),
        ])
        setCfops(cfopRes.data || [])
        setCsts(cstRes.data || [])
        setCondicoes(condRes.data || [])
        setTipos(tiposRes.data || [])
        
        // Carregar dados do fornecedor
        const { data: fornecedor, error } = await supabase
          .from("fornecedores")
          .select("*")
          .eq("id", fornecedorId)
          .single()
        
        if (error || !fornecedor) {
          setErro("Fornecedor nao encontrado")
          setCarregando(false)
          return
        }
        
        // Preencher formulario com dados do fornecedor
        setForm({
          codigo: fornecedor.codigo?.toString() || "",
          tipo_pessoa: fornecedor.tipo_pessoa || "J",
          cpf_cnpj: fornecedor.cpf_cnpj || "",
          rg_ie: fornecedor.ie_rg || "",
          nome_razao_social: fornecedor.razao_social || "",
          nome_fantasia: fornecedor.nome_fantasia || "",
          telefone: fornecedor.telefone || "",
          celular: fornecedor.celular || "",
          email: fornecedor.email || "",
          contato: fornecedor.contato_principal || "",
          ativo: fornecedor.ativo ?? true,
          endereco: fornecedor.endereco || "",
          numero: fornecedor.numero || "",
          complemento: fornecedor.complemento || "",
          bairro: fornecedor.bairro || "",
          cidade: fornecedor.cidade || "",
          estado: fornecedor.uf || "",
          cep: fornecedor.cep || "",
          cfop_codigo: fornecedor.cfop_padrao || "",
          cst_codigo: fornecedor.cst_padrao || "",
          aliquota_icms: fornecedor.aliquota_icms?.toString() || "0",
          prazo_entrega: fornecedor.prazo_entrega_padrao?.toString() || "",
          condicao_faturamento_id: fornecedor.condicao_faturamento_id || "",
          observacoes: fornecedor.observacoes || "",
          fabricante: fornecedor.fabricante ?? false,
          tipo_id: fornecedor.tipo_id || "",
          codigo_barras_pix: fornecedor.codigo_barras_pix || "",
        })
      } catch (err: any) {
        setErro("Erro ao carregar dados: " + (err?.message || "Erro desconhecido"))
      } finally {
        setCarregando(false)
      }
    }
    carregarDados()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fornecedorId])

  const handleChange = (field: string, value: string | boolean) => {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  const salvarFornecedor = async () => {
    setErro("")
    if (!form.codigo) {
      setErro("Codigo e obrigatorio. Verifique a aba Dados Cadastrais.")
      setTabAtiva("cadastral")
      return
    }
    if (!form.nome_razao_social) {
      setErro("Razao Social e obrigatoria. Verifique a aba Dados Cadastrais.")
      setTabAtiva("cadastral")
      return
    }

    setSalvando(true)
    const { error } = await supabase.from("fornecedores").update({
      codigo: parseInt(form.codigo),
      tipo_pessoa: form.tipo_pessoa,
      cpf_cnpj: form.cpf_cnpj || null,
      ie_rg: form.rg_ie || null,
      razao_social: form.nome_razao_social,
      nome_fantasia: form.nome_fantasia || null,
      endereco: form.endereco || null,
      numero: form.numero || null,
      complemento: form.complemento || null,
      bairro: form.bairro || null,
      cidade: form.cidade || null,
      uf: form.estado || null,
      cep: form.cep || null,
      telefone: form.telefone || null,
      celular: form.celular || null,
      email: form.email || null,
      contato_principal: form.contato || null,
      prazo_entrega_padrao: form.prazo_entrega ? parseInt(form.prazo_entrega) : null,
      observacoes: form.observacoes || null,
      ativo: form.ativo,
      fabricante: form.fabricante,
      tipo_id: form.tipo_id || null,
      codigo_barras_pix: form.codigo_barras_pix || null,
      updated_at: new Date().toISOString(),
    }).eq("id", fornecedorId)

    setSalvando(false)
    if (error) {
      setErro(`Erro ao salvar: ${error.message}`)
      return
    }

    router.push("/cadastros/fornecedores")
  }

  if (carregando) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="flex items-center gap-4 p-4 border-b bg-background">
        <Link href="/cadastros/fornecedores">
          <Button variant="ghost" size="sm">
            <span className="mr-1">{'<-'}</span> Voltar
          </Button>
        </Link>
        <h1 className="text-lg font-bold">Editar Fornecedor</h1>
      </div>

      <div className="p-4 max-w-5xl mx-auto">
        {erro && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">
            {erro}
          </div>
        )}

        <Card className="p-6">
          <Tabs value={tabAtiva} onValueChange={setTabAtiva} className="space-y-6">
            <TabsList>
              <TabsTrigger value="cadastral">Dados Cadastrais</TabsTrigger>
              <TabsTrigger value="endereco">Endereco</TabsTrigger>
              <TabsTrigger value="fiscal">Dados Fiscais</TabsTrigger>
              <TabsTrigger value="comercial">Dados Comerciais</TabsTrigger>
            </TabsList>

            <TabsContent value="cadastral" className="space-y-4">
              <div className="grid grid-cols-5 gap-4">
                <div className="space-y-2">
                  <Label>Codigo *</Label>
                  <Input type="number" value={form.codigo} onChange={e => handleChange("codigo", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Tipo Pessoa</Label>
                  <select className="w-full rounded-md border p-2" value={form.tipo_pessoa} onChange={e => handleChange("tipo_pessoa", e.target.value)}>
                    <option value="F">Pessoa Fisica</option>
                    <option value="J">Pessoa Juridica</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Tipo Fornecedor</Label>
                  <div className="flex gap-1">
                    <Select value={form.tipo_id || "nenhum"} onValueChange={(v) => handleChange("tipo_id", v === "nenhum" ? "" : v)}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Selecione..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="nenhum">Nenhum</SelectItem>
                        {tipos.map((t) => (
                          <SelectItem key={t.id} value={t.id}>{t.codigo} - {t.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button type="button" variant="outline" size="icon" onClick={() => setShowTiposDialog(true)}>
                      <Tags className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>CPF/CNPJ</Label>
                  <Input value={form.cpf_cnpj} onChange={e => handleChange("cpf_cnpj", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>RG/IE</Label>
                  <Input value={form.rg_ie} onChange={e => handleChange("rg_ie", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Razao Social *</Label>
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
                  <Input value={form.telefone} onChange={e => handleChange("telefone", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Celular</Label>
                  <Input value={form.celular} onChange={e => handleChange("celular", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>E-mail</Label>
                  <Input type="email" value={form.email} onChange={e => handleChange("email", e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contato</Label>
                  <Input value={form.contato} onChange={e => handleChange("contato", e.target.value)} placeholder="Nome do contato principal" />
                </div>
                <div className="space-y-2">
                  <Label className="text-blue-600">Codigo de Barras / Chave PIX</Label>
                  <div className="flex gap-1">
                    <Input 
                      value={form.codigo_barras_pix} 
                      onChange={e => handleChange("codigo_barras_pix", e.target.value)} 
                      placeholder="Codigo de barras do boleto ou chave PIX"
                      className="flex-1 border-blue-300 focus:border-blue-500"
                    />
                    {form.codigo_barras_pix && (
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="icon"
                        onClick={() => {
                          navigator.clipboard.writeText(form.codigo_barras_pix)
                          setCopiado(true)
                          toast.success("Copiado!")
                          setTimeout(() => setCopiado(false), 2000)
                        }}
                      >
                        {copiado ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">Este campo sera preenchido automaticamente no Contas a Pagar</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox checked={form.ativo} onCheckedChange={(v) => handleChange("ativo", !!v)} />
                <Label>Fornecedor Ativo</Label>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox checked={form.fabricante} onCheckedChange={(v) => handleChange("fabricante", !!v)} />
                <Label className="text-amber-700">Fabricante/Industria (para relatorio de custo de mercadoria vendida)</Label>
              </div>
            </TabsContent>

            <TabsContent value="endereco" className="space-y-4">
              <div className="grid grid-cols-4 gap-4">
                <div className="col-span-2 space-y-2">
                  <Label>Endereco</Label>
                  <Input value={form.endereco} onChange={e => handleChange("endereco", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Numero</Label>
                  <Input value={form.numero} onChange={e => handleChange("numero", e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Complemento</Label>
                  <Input value={form.complemento} onChange={e => handleChange("complemento", e.target.value)} />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-4">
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
                  <Input value={form.estado} onChange={e => handleChange("estado", e.target.value)} maxLength={2} />
                </div>
                <div className="space-y-2">
                  <Label>CEP</Label>
                  <Input value={form.cep} onChange={e => handleChange("cep", e.target.value)} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="fiscal" className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>CFOP Padrao</Label>
                  <select className="w-full rounded-md border p-2" value={form.cfop_codigo} onChange={e => handleChange("cfop_codigo", e.target.value)}>
                    <option value="">Selecione...</option>
                    {cfops.map((cfop: any) => (
                      <option key={cfop.id} value={cfop.codigo}>{cfop.codigo} - {cfop.descricao}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>CST Padrao</Label>
                  <select className="w-full rounded-md border p-2" value={form.cst_codigo} onChange={e => handleChange("cst_codigo", e.target.value)}>
                    <option value="">Selecione...</option>
                    {csts.map((cst: any) => (
                      <option key={cst.id} value={cst.codigo}>{cst.codigo} - {cst.descricao}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Aliquota ICMS (%)</Label>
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
                  <Label>Condicao de Pagamento</Label>
                  <select className="w-full rounded-md border p-2" value={form.condicao_faturamento_id} onChange={e => handleChange("condicao_faturamento_id", e.target.value)}>
                    <option value="">Selecione...</option>
                    {condicoes.map((cond: any) => (
                      <option key={cond.id} value={cond.id}>{cond.codigo} - {cond.descricao}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Observacoes</Label>
                <Textarea rows={4} value={form.observacoes} onChange={e => handleChange("observacoes", e.target.value)} />
              </div>
            </TabsContent>
          </Tabs>

          <div className="mt-6 flex justify-end gap-4">
            <Link href="/cadastros/fornecedores">
              <Button type="button" variant="outline">Cancelar</Button>
            </Link>
            <Button type="button" className="bg-blue-600 hover:bg-blue-700" onClick={salvarFornecedor} disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar Alteracoes"}
            </Button>
          </div>
        </Card>
      </div>
      
      {/* Dialog de Tipos */}
      {empresaId && (
        <TiposClienteFornecedorDialog
          open={showTiposDialog}
          onClose={() => setShowTiposDialog(false)}
          empresaId={empresaId}
          filtroTipo="FORNECEDOR"
          onTipoAdicionado={async () => {
            const { data: tiposData } = await supabase
              .from("tipos_cliente_fornecedor")
              .select("*")
              .eq("empresa_id", empresaId)
              .or("tipo.eq.FORNECEDOR,tipo.eq.AMBOS")
              .eq("ativo", true)
              .order("codigo")
            setTipos(tiposData || [])
          }}
        />
      )}
    </div>
  )
}
