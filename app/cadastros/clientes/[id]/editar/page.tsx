"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { Loader2 } from "lucide-react"

export default function EditarClientePage() {
  const params = useParams()
  const id = params?.id as string
  const router = useRouter()
  const supabase = createBrowserClient()
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [cliente, setCliente] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  
  // Dados auxiliares
  const [cfops, setCfops] = useState<any[]>([])
  const [csts, setCsts] = useState<any[]>([])
  const [condicoes, setCondicoes] = useState<any[]>([])
  const [representantes, setRepresentantes] = useState<any[]>([])
  const [tipos, setTipos] = useState<any[]>([])
  const [representanteVinculado, setRepresentanteVinculado] = useState<string | null>(null)
  const [tabelasFlutuantes, setTabelasFlutuantes] = useState<any[]>([])
  
  // Form data
  const [formData, setFormData] = useState({
    codigo: "",
    tipo_pessoa: "F",
    cpf_cnpj: "",
    nome_razao_social: "",
    fantasia: "",
    endereco: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    uf: "",
    cep: "",
    telefone: "",
    celular: "",
    email: "",
    ie_rg: "",
    cfop_codigo: "",
    cst_codigo: "",
    limite_credito: "0",
    observacoes_credito: "",
    condicao_faturamento_id: "",
    tipo_id: "",
    ativo: true,
    usuario_convenio: true,
    tabela_preco_padrao: "A",
    saldo_credito_vendedor: "0",
  })

  useEffect(() => {
    if (!id || id === "undefined") {
      router.push("/cadastros/clientes")
      return
    }
    loadData()
  }, [id])

  async function loadData() {
    try {
      setLoading(true)
      
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push("/auth/login")
        return
      }
      
      // Buscar operador
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", user.id)
        .maybeSingle()
      
      const empresaId = operador?.empresa_id
      
      // Buscar cliente
      const { data: clienteData, error: clienteError } = await supabase
        .from("clientes")
        .select("*")
        .eq("id", id)
        .single()
      
      if (clienteError || !clienteData) {
        console.error("Cliente não encontrado:", clienteError?.message)
        router.push("/cadastros/clientes")
        return
      }
      
      setCliente(clienteData)
      
      // Preencher formulário com dados do cliente
      setFormData({
        codigo: clienteData.codigo?.toString() || "",
        tipo_pessoa: clienteData.tipo_pessoa || "F",
        cpf_cnpj: clienteData.cpf_cnpj || "",
        nome_razao_social: clienteData.nome_razao_social || "",
        fantasia: clienteData.fantasia || "",
        endereco: clienteData.endereco || "",
        numero: clienteData.numero || "",
        complemento: clienteData.complemento || "",
        bairro: clienteData.bairro || "",
        cidade: clienteData.cidade || "",
        uf: clienteData.uf || "",
        cep: clienteData.cep || "",
        telefone: clienteData.telefone || "",
        celular: clienteData.celular || "",
        email: clienteData.email || "",
        ie_rg: clienteData.ie_rg || "",
        cfop_codigo: clienteData.cfop_codigo || "",
        cst_codigo: clienteData.cst_codigo || "",
        limite_credito: clienteData.limite_credito?.toString() || "0",
        observacoes_credito: clienteData.observacoes_credito || "",
        condicao_faturamento_id: clienteData.condicao_faturamento_id || "",
        tipo_id: clienteData.tipo_id || "",
        ativo: clienteData.ativo !== false, // Default true
        usuario_convenio: clienteData.usuario_convenio !== false, // Default true
        tabela_preco_padrao: clienteData.tabela_preco_padrao || "A",
        saldo_credito_vendedor: clienteData.saldo_credito_vendedor?.toString() || "0",
      })
      
      // Buscar dados auxiliares em paralelo
      const [cfopsRes, cstsRes, condicoesRes, representantesRes, tiposRes, representanteRes, tabelasRes] = await Promise.all([
        supabase.from("cfop").select("codigo, descricao").order("codigo"),
        supabase.from("cst_pis").select("codigo, descricao").order("codigo"),
        supabase.from("condicoes_faturamento").select("id, codigo, descricao").eq("ativo", true).order("codigo"),
        empresaId 
          ? supabase.from("representantes").select("id, codigo, nome").eq("empresa_id", empresaId).eq("ativo", true).order("nome")
          : Promise.resolve({ data: [] }),
        empresaId
          ? supabase.from("tipos_cliente_fornecedor").select("id, codigo, descricao").eq("empresa_id", empresaId).eq("aplica_cliente", true).eq("ativo", true).order("codigo")
          : Promise.resolve({ data: [] }),
        supabase.from("clientes_representantes").select("representante_id").eq("cliente_id", id).eq("ativo", true).maybeSingle(),
        empresaId
          ? supabase.from("tabelas_precos_flutuantes").select("id, letra, descricao, percentual_acrescimo").eq("empresa_id", empresaId).eq("ativo", true).order("letra")
          : Promise.resolve({ data: [] }),
      ])
      
      setCfops(cfopsRes.data || [])
      setCsts(cstsRes.data || [])
      setCondicoes(condicoesRes.data || [])
      setRepresentantes(representantesRes.data || [])
      setTipos(tiposRes.data || [])
      setRepresentanteVinculado(representanteRes.data?.representante_id || null)
      // Calcular percentuais acumulados para cada tabela
      const tabelasOrdenadas = (tabelasRes.data || []).sort((a: any, b: any) => a.letra.localeCompare(b.letra))
      let acumulado = 0
      const tabelasComAcumulado = tabelasOrdenadas.map((tab: any) => {
        // Calcular: PrecoAnterior * (1 + indice) = PrecoNovo
        // O percentual acumulado eh o resultado acumulado de todos os indices anteriores
        acumulado = (1 + acumulado / 100) * (1 + tab.percentual_acrescimo / 100) - 1
        const percentualAcumulado = acumulado * 100
        return {
          ...tab,
          percentual_acumulado: percentualAcumulado
        }
      })
      setTabelasFlutuantes(tabelasComAcumulado)
      
    } catch (err) {
      console.error("Erro ao carregar dados:", err)
      setError("Erro ao carregar dados do cliente")
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(false)
    
    try {
      const { error: updateError } = await supabase
        .from("clientes")
        .update({
          codigo: parseInt(formData.codigo) || 0,
          tipo_pessoa: formData.tipo_pessoa,
          cpf_cnpj: formData.cpf_cnpj || null,
          nome_razao_social: formData.nome_razao_social,
          fantasia: formData.fantasia || null,
          endereco: formData.endereco || null,
          numero: formData.numero || null,
          complemento: formData.complemento || null,
          bairro: formData.bairro || null,
          cidade: formData.cidade || null,
          uf: formData.uf || null,
          cep: formData.cep || null,
          telefone: formData.telefone || null,
          celular: formData.celular || null,
          email: formData.email || null,
          ie_rg: formData.ie_rg || null,
          cfop_codigo: formData.cfop_codigo || null,
          cst_codigo: formData.cst_codigo || null,
          limite_credito: parseFloat(formData.limite_credito) || 0,
          observacoes_credito: formData.observacoes_credito || null,
          condicao_faturamento_id: formData.condicao_faturamento_id || null,
          tipo_id: formData.tipo_id || null,
          ativo: formData.ativo,
          usuario_convenio: formData.usuario_convenio,
          tabela_preco_padrao: formData.tabela_preco_padrao || "A",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
      
      if (updateError) {
        setError(`Erro ao atualizar: ${updateError.message}`)
        return
      }
      
      setSuccess(true)
      setTimeout(() => {
        router.push("/cadastros/clientes")
      }, 1500)
      
    } catch (err: any) {
      setError(`Erro: ${err.message}`)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  if (!cliente) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Cliente não encontrado</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Editar Cliente</h1>
            <p className="text-slate-500">{cliente.nome_razao_social}</p>
          </div>
          <Link href="/cadastros/clientes">
            <Button variant="outline">Voltar</Button>
          </Link>
        </div>

        <form onSubmit={handleSubmit}>
          <Card className="p-6">
            {/* Status Ativo/Inativo - Igual ao Produtos */}
            <div className="mb-6 flex items-center gap-4 p-3 border rounded-lg bg-slate-50">
              <span className="text-sm font-medium text-slate-600">Status:</span>
              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all ${formData.ativo ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-red-500 bg-red-50 text-red-700'}`}>
                <input 
                  type="checkbox" 
                  checked={formData.ativo} 
                  onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })} 
                  className="sr-only" 
                />
                {formData.ativo ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                )}
                <span className="text-xs font-medium">{formData.ativo ? 'Ativo' : 'Inativo'}</span>
              </label>

              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border cursor-pointer transition-all ${formData.usuario_convenio ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-300 bg-slate-100 text-slate-500'}`}>
                <input 
                  type="checkbox" 
                  checked={formData.usuario_convenio} 
                  onChange={(e) => setFormData({ ...formData, usuario_convenio: e.target.checked })} 
                  className="sr-only" 
                />
                {formData.usuario_convenio ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                )}
                <span className="text-xs font-medium">Convênio PDV</span>
              </label>
            </div>

            <Tabs defaultValue="cadastrais" className="w-full">
              <TabsList className="mb-4">
                <TabsTrigger value="cadastrais">Dados Cadastrais</TabsTrigger>
                <TabsTrigger value="endereco">Endereço</TabsTrigger>
                <TabsTrigger value="fiscais">Dados Fiscais</TabsTrigger>
                <TabsTrigger value="comerciais">Dados Comerciais</TabsTrigger>
              </TabsList>

              {/* Dados Cadastrais */}
              <TabsContent value="cadastrais" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Label htmlFor="codigo">Código</Label>
                    <Input id="codigo" value={formData.codigo} onChange={(e) => setFormData({ ...formData, codigo: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="tipo_pessoa">Tipo</Label>
                    <select id="tipo_pessoa" value={formData.tipo_pessoa} onChange={(e) => setFormData({ ...formData, tipo_pessoa: e.target.value })} className="w-full h-10 rounded-md border px-3">
                      <option value="F">Pessoa Física</option>
                      <option value="J">Pessoa Jurídica</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="cpf_cnpj">{formData.tipo_pessoa === "F" ? "CPF" : "CNPJ"}</Label>
                    <Input id="cpf_cnpj" value={formData.cpf_cnpj} onChange={(e) => setFormData({ ...formData, cpf_cnpj: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="nome_razao_social">{formData.tipo_pessoa === "F" ? "Nome" : "Razão Social"} *</Label>
                    <Input id="nome_razao_social" value={formData.nome_razao_social} onChange={(e) => setFormData({ ...formData, nome_razao_social: e.target.value })} required />
                  </div>
                  <div>
                    <Label htmlFor="fantasia">Fantasia</Label>
                    <Input id="fantasia" value={formData.fantasia} onChange={(e) => setFormData({ ...formData, fantasia: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="telefone">Telefone</Label>
                    <Input id="telefone" value={formData.telefone} onChange={(e) => setFormData({ ...formData, telefone: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="celular">Celular</Label>
                    <Input id="celular" value={formData.celular} onChange={(e) => setFormData({ ...formData, celular: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                  </div>
                </div>
              </TabsContent>

              {/* Endereço */}
              <TabsContent value="endereco" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Label htmlFor="cep">CEP</Label>
                    <Input id="cep" value={formData.cep} onChange={(e) => setFormData({ ...formData, cep: e.target.value })} />
                  </div>
                  <div className="md:col-span-2">
                    <Label htmlFor="endereco">Endereço</Label>
                    <Input id="endereco" value={formData.endereco} onChange={(e) => setFormData({ ...formData, endereco: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="numero">Número</Label>
                    <Input id="numero" value={formData.numero} onChange={(e) => setFormData({ ...formData, numero: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Label htmlFor="complemento">Complemento</Label>
                    <Input id="complemento" value={formData.complemento} onChange={(e) => setFormData({ ...formData, complemento: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="bairro">Bairro</Label>
                    <Input id="bairro" value={formData.bairro} onChange={(e) => setFormData({ ...formData, bairro: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="cidade">Cidade</Label>
                    <Input id="cidade" value={formData.cidade} onChange={(e) => setFormData({ ...formData, cidade: e.target.value })} />
                  </div>
                  <div>
                    <Label htmlFor="uf">UF</Label>
                    <Input id="uf" value={formData.uf} onChange={(e) => setFormData({ ...formData, uf: e.target.value })} maxLength={2} />
                  </div>
                </div>
              </TabsContent>

              {/* Dados Fiscais */}
              <TabsContent value="fiscais" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="ie_rg">IE/RG</Label>
                    <Input id="ie_rg" value={formData.ie_rg} onChange={(e) => setFormData({ ...formData, ie_rg: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="cfop_codigo">CFOP</Label>
                    <select id="cfop_codigo" value={formData.cfop_codigo} onChange={(e) => setFormData({ ...formData, cfop_codigo: e.target.value })} className="w-full h-10 rounded-md border px-3">
                      <option value="">Selecione...</option>
                      {cfops.map((cfop) => (
                        <option key={cfop.codigo} value={cfop.codigo}>{cfop.codigo} - {cfop.descricao?.substring(0, 50)}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="cst_codigo">CST</Label>
                    <select id="cst_codigo" value={formData.cst_codigo} onChange={(e) => setFormData({ ...formData, cst_codigo: e.target.value })} className="w-full h-10 rounded-md border px-3">
                      <option value="">Selecione...</option>
                      {csts.map((cst) => (
                        <option key={cst.codigo} value={cst.codigo}>{cst.codigo} - {cst.descricao?.substring(0, 50)}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </TabsContent>

              {/* Dados Comerciais */}
              <TabsContent value="comerciais" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="representante">Representante Vinculado</Label>
                    <select id="representante" value={representanteVinculado || ""} onChange={(e) => setRepresentanteVinculado(e.target.value || null)} className="w-full h-10 rounded-md border px-3">
                      <option value="">Sem representante</option>
                      {representantes.map((rep) => (
                        <option key={rep.id} value={rep.id}>{rep.codigo} - {rep.nome}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="condicao_faturamento_id">Condição de Faturamento / Prazo</Label>
                    <select id="condicao_faturamento_id" value={formData.condicao_faturamento_id} onChange={(e) => setFormData({ ...formData, condicao_faturamento_id: e.target.value })} className="w-full h-10 rounded-md border px-3">
                      <option value="">Selecione...</option>
                      {condicoes.map((cond) => (
                        <option key={cond.id} value={cond.id}>{cond.codigo} - {cond.descricao}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="tipo_id">Tipo de Cliente</Label>
                    <select id="tipo_id" value={formData.tipo_id} onChange={(e) => setFormData({ ...formData, tipo_id: e.target.value })} className="w-full h-10 rounded-md border px-3">
                      <option value="">Selecione...</option>
                      {tipos.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>{tipo.codigo} - {tipo.descricao}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="tabela_preco_padrao">Tabela de Preco Padrao</Label>
                    <select id="tabela_preco_padrao" value={formData.tabela_preco_padrao} onChange={(e) => setFormData({ ...formData, tabela_preco_padrao: e.target.value })} className="w-full h-10 rounded-md border px-3">
                      {tabelasFlutuantes.map((tab) => (
                        <option key={tab.id} value={tab.letra}>
                          {tab.letra} - {tab.descricao} - {tab.percentual_acumulado?.toFixed(2) || tab.percentual_acrescimo}% acrescimo (+{tab.percentual_acumulado?.toFixed(2) || tab.percentual_acrescimo}%)
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-muted-foreground mt-1">Percentual acumulado sobre o preco base</p>
                  </div>
                  <div>
                    <Label htmlFor="limite_credito">Limite de Crédito (R$)</Label>
                    <Input id="limite_credito" type="number" step="0.01" value={formData.limite_credito} onChange={(e) => setFormData({ ...formData, limite_credito: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Saldo Credito Vendedor</Label>
                    <div className="h-10 flex items-center px-3 bg-muted rounded-md border">
                      <span className={`font-medium ${parseFloat(formData.saldo_credito_vendedor) > 0 ? "text-green-600" : ""}`}>
                        R$ {parseFloat(formData.saldo_credito_vendedor || "0").toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">Credito acumulado para uso pelo vendedor</p>
                  </div>
                </div>
                <div>
                  <Label htmlFor="observacoes_credito">Observações de Crédito</Label>
                  <Textarea id="observacoes_credito" value={formData.observacoes_credito} onChange={(e) => setFormData({ ...formData, observacoes_credito: e.target.value })} rows={3} />
                </div>
              </TabsContent>
            </Tabs>

            {/* Mensagens */}
            {error && (
              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                {error}
              </div>
            )}
            {success && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-md text-green-700 text-sm">
                Cliente atualizado com sucesso! Redirecionando...
              </div>
            )}

            {/* Botões */}
            <div className="mt-6 flex justify-end gap-3">
              <Link href="/cadastros/clientes">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Atualizar Cliente"
                )}
              </Button>
            </div>
          </Card>
        </form>
      </div>
    </div>
  )
}
