"use client"

import { useEffect, useState, Suspense } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import Link from "next/link"
import { Copy, Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

interface Conta {
  id: number
  filial_id: string | null
  documento: string
  numero_nf: string | null
  fornecedor_id: number | null
  fornecedor_nome: string | null
  data_emissao: string
  data_vencimento: string
  valor_documento: number
  juros: number
  acrescimos: number
  descontos: number
  local_cobranca_id: string | null
  forma_pagamento_id: string | null
  tipo_despesa_id: string | null
  observacao: string | null
  codigo_barras_pix: string | null
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface Fornecedor {
  id: number
  razao_social: string
  codigo_barras_pix?: string | null
}

interface LocalCobranca {
  id: string
  nome: string
}

interface FormaPagamento {
  id: string
  descricao: string
}

interface TipoDespesa {
  id: string
  descricao: string
}

export default function EditarContaPagarPage() {
  useBlockBrowserKeys()
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const supabase = createBrowserClient()
  
  const id = params.id as string
  const returnUrl = searchParams.get("returnUrl") || "/financeiro/contas-pagar"
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [copiado, setCopiado] = useState(false)
  
  const [conta, setConta] = useState<Conta | null>(null)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [locaisCobranca, setLocaisCobranca] = useState<LocalCobranca[]>([])
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>([])
  const [tiposDespesa, setTiposDespesa] = useState<TipoDespesa[]>([])
  
  // Form state
  const [filialId, setFilialId] = useState("")
  const [documento, setDocumento] = useState("")
  const [numeroNf, setNumeroNf] = useState("")
  const [fornecedorId, setFornecedorId] = useState("")
  const [dataEmissao, setDataEmissao] = useState("")
  const [dataVencimento, setDataVencimento] = useState("")
  const [valorDocumento, setValorDocumento] = useState("")
  const [juros, setJuros] = useState("")
  const [acrescimos, setAcrescimos] = useState("")
  const [descontos, setDescontos] = useState("")
  const [localCobrancaId, setLocalCobrancaId] = useState("")
  const [formaPagamentoId, setFormaPagamentoId] = useState("")
  const [tipoDespesaId, setTipoDespesaId] = useState("")
  const [observacao, setObservacao] = useState("")
  const [codigoBarrasPix, setCodigoBarrasPix] = useState("")

  useEffect(() => {
    carregarDados()
  }, [id])
  
  // Ao mudar fornecedor, carregar codigo_barras_pix automaticamente se o titulo ainda nao tiver
  useEffect(() => {
    if (fornecedorId && fornecedores.length > 0) {
      const forn = fornecedores.find(f => f.id === Number(fornecedorId))
      // Só preenche se o fornecedor tiver o campo e o titulo ainda nao tiver
      if (forn?.codigo_barras_pix && !codigoBarrasPix) {
        setCodigoBarrasPix(forn.codigo_barras_pix)
      }
    }
  }, [fornecedorId, fornecedores])
  
  async function carregarDados() {
    setLoading(true)
    
    // Obter empresa do usuário
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      router.push("/auth/login")
      return
    }
    
    const { data: operador } = await supabase
      .from("operadores")
      .select("empresa_id")
      .eq("id", user.id)
      .single()
    
    const empresaId = operador?.empresa_id
    
    // Carregar conta
    const { data: contaData } = await supabase
      .from("contas_pagar")
      .select("*")
      .eq("id", id)
      .single()
    
    if (!contaData) {
      router.push("/financeiro/contas-pagar")
      return
    }
    
    setConta(contaData)
    setFilialId(contaData.filial_id || "")
    setDocumento(contaData.documento || "")
    setNumeroNf(contaData.numero_nf || "")
    setFornecedorId(contaData.fornecedor_id?.toString() || "")
    setDataEmissao(contaData.data_emissao?.split("T")[0] || "")
    setDataVencimento(contaData.data_vencimento?.split("T")[0] || "")
    setValorDocumento(contaData.valor_documento?.toString() || "0")
    setJuros(contaData.juros?.toString() || "0")
    setAcrescimos(contaData.acrescimos?.toString() || "0")
    setDescontos(contaData.descontos?.toString() || "0")
    setLocalCobrancaId(contaData.local_cobranca_id || "")
    setFormaPagamentoId(contaData.forma_pagamento_id || "")
    setTipoDespesaId(contaData.tipo_despesa_id || "")
    setObservacao(contaData.observacao || "")
    setCodigoBarrasPix(contaData.codigo_barras_pix || "")
    
    // Verificar parâmetro usar_despesas_padrao
    const { data: parametros } = await supabase
      .from("parametros_compartilhamento")
      .select("usar_despesas_padrao")
      .eq("empresa_id", empresaId)
      .single()
    
    const usarPadrao = parametros?.usar_despesas_padrao || false

    // Carregar dados auxiliares em paralelo
    const [filiaisRes, fornecedoresRes, locaisRes, formasRes] = await Promise.all([
      supabase.from("filiais").select("id, nome, codigo").eq("ativa", true).eq("empresa_id", empresaId).order("codigo"),
      supabase.from("fornecedores").select("id, razao_social, codigo_barras_pix").eq("empresa_id", empresaId).order("razao_social"),
      supabase.from("locais_cobranca").select("id, nome").eq("ativo", true).eq("empresa_id", empresaId).order("nome"),
      supabase.from("formas_pagamento").select("id, descricao").eq("ativo", true).eq("empresa_id", empresaId).order("descricao"),
    ])
    
    // Buscar despesas - incluindo globais se parâmetro ativo
    let despesasData: TipoDespesa[] = []
    if (usarPadrao) {
      const [{ data: empresaData }, { data: globalData }] = await Promise.all([
        supabase.from("despesas").select("id, descricao").eq("empresa_id", empresaId),
        supabase.from("despesas").select("id, descricao").eq("is_global", true)
      ])
      const combined = [...(empresaData || []), ...(globalData || [])]
      const uniqueMap = new Map(combined.map(item => [item.id, item]))
      despesasData = Array.from(uniqueMap.values()).sort((a, b) => (a.descricao || "").localeCompare(b.descricao || ""))
    } else {
      const { data } = await supabase.from("despesas").select("id, descricao").eq("empresa_id", empresaId).order("descricao")
      despesasData = data || []
    }
    
    setFiliais(filiaisRes.data || [])
    setFornecedores(fornecedoresRes.data || [])
    setLocaisCobranca(locaisRes.data || [])
    setFormasPagamento(formasRes.data || [])
    setTiposDespesa(despesasData)
    
    setLoading(false)
  }
  
  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    
    // Buscar nome do fornecedor
    let fornecedorNome = ""
    if (fornecedorId) {
      const { data: forn } = await supabase
        .from("fornecedores")
        .select("razao_social")
        .eq("id", fornecedorId)
        .single()
      fornecedorNome = forn?.razao_social || ""
    }
    
    const { error } = await supabase.from("contas_pagar").update({
      filial_id: filialId || null,
      documento,
      numero_nf: numeroNf || null,
      fornecedor_id: fornecedorId ? Number(fornecedorId) : null,
      fornecedor_nome: fornecedorNome,
      data_emissao: dataEmissao || null,
      data_vencimento: dataVencimento || null,
      valor_documento: Number(valorDocumento) || 0,
      juros: Number(juros) || 0,
      acrescimos: Number(acrescimos) || 0,
      descontos: Number(descontos) || 0,
      local_cobranca_id: localCobrancaId || null,
      forma_pagamento_id: formaPagamentoId || null,
      tipo_despesa_id: tipoDespesaId || null,
      observacao: observacao || null,
      codigo_barras_pix: codigoBarrasPix || null,
    }).eq("id", id)
    
    setSaving(false)
    
    if (error) {
      alert("Erro ao salvar: " + error.message)
      return
    }
    
    router.push(returnUrl)
  }
  
  function copiarCodigoBarras() {
    if (codigoBarrasPix) {
      navigator.clipboard.writeText(codigoBarrasPix)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }
  }

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    )
  }

  return (
    <div className="h-screen overflow-hidden flex flex-col p-4">
      <div className="flex items-center gap-3 mb-4">
        <Link href={returnUrl} className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-input bg-transparent hover:bg-accent">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>
        </Link>
        <h1 className="text-2xl font-bold">Editar Titulo a Pagar</h1>
      </div>

      <form onSubmit={handleSalvar} className="flex-1 rounded-lg border bg-card p-4 overflow-y-auto">
        {/* Linha 1: Filial, Documento, Numero NF */}
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div>
            <label className="text-xs font-medium mb-1 block">Filial</label>
            <select 
              value={filialId} 
              onChange={(e) => setFilialId(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm"
            >
              <option value="">Selecione...</option>
              {filiais.map((f) => (
                <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block">Documento</label>
            <input 
              type="text" 
              value={documento} 
              onChange={(e) => setDocumento(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm" 
            />
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block">Numero NF</label>
            <input 
              type="text" 
              value={numeroNf} 
              onChange={(e) => setNumeroNf(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm" 
            />
          </div>
        </div>

        {/* Linha 2: Fornecedor, Data Emissao, Data Vencimento */}
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div>
            <label className="text-xs font-medium mb-1 block">Fornecedor</label>
            <select 
              value={fornecedorId} 
              onChange={(e) => setFornecedorId(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm"
            >
              <option value="">Selecione...</option>
              {fornecedores.map((f) => (
                <option key={f.id} value={f.id}>{f.razao_social}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block">Data Emissao</label>
            <input 
              type="date" 
              value={dataEmissao} 
              onChange={(e) => setDataEmissao(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm" 
            />
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block">Data Vencimento</label>
            <input 
              type="date" 
              value={dataVencimento} 
              onChange={(e) => setDataVencimento(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm" 
            />
          </div>
        </div>

        {/* Linha 3: Valor Documento, Juros, Acrescimos, Descontos */}
        <div className="grid grid-cols-4 gap-3 mb-3">
          <div>
            <label className="text-xs font-medium mb-1 block">Valor Documento</label>
            <input 
              type="number" 
              step="0.01" 
              value={valorDocumento} 
              onChange={(e) => setValorDocumento(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm" 
            />
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block text-amber-600">Juros</label>
            <input 
              type="number" 
              step="0.01" 
              value={juros} 
              onChange={(e) => setJuros(e.target.value)} 
              className="w-full rounded-md border-2 border-amber-300 bg-background px-2 py-1.5 text-sm" 
              placeholder="0,00" 
            />
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block text-amber-600">Acrescimos</label>
            <input 
              type="number" 
              step="0.01" 
              value={acrescimos} 
              onChange={(e) => setAcrescimos(e.target.value)} 
              className="w-full rounded-md border-2 border-amber-300 bg-background px-2 py-1.5 text-sm" 
              placeholder="0,00" 
            />
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block text-green-600">Descontos</label>
            <input 
              type="number" 
              step="0.01" 
              value={descontos} 
              onChange={(e) => setDescontos(e.target.value)} 
              className="w-full rounded-md border-2 border-green-300 bg-background px-2 py-1.5 text-sm" 
              placeholder="0,00" 
            />
          </div>
        </div>

        {/* Linha 4: Local Cobranca, Forma Pagamento, Tipo Despesa */}
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div>
            <label className="text-xs font-medium mb-1 block">Local de Cobranca</label>
            <select 
              value={localCobrancaId} 
              onChange={(e) => setLocalCobrancaId(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm"
            >
              <option value="">Selecione...</option>
              {locaisCobranca.map((l) => (
                <option key={l.id} value={l.id}>{l.nome}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block">Forma de Pagamento</label>
            <select 
              value={formaPagamentoId} 
              onChange={(e) => setFormaPagamentoId(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm"
            >
              <option value="">Selecione...</option>
              {formasPagamento.map((f) => (
                <option key={f.id} value={f.id}>{f.descricao}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium mb-1 block">Tipo de Despesa</label>
            <select 
              value={tipoDespesaId} 
              onChange={(e) => setTipoDespesaId(e.target.value)} 
              className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm"
            >
              <option value="">Selecione...</option>
              {tiposDespesa.map((d) => (
                <option key={d.id} value={d.id}>{d.descricao}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Linha 5: Codigo de Barras / PIX - CAMPO NOVO */}
        <div className="mb-3">
          <label className="text-xs font-medium mb-1 block text-blue-600">Codigo de Barras / Chave PIX</label>
          <div className="flex gap-2">
            <input 
              type="text" 
              value={codigoBarrasPix} 
              onChange={(e) => setCodigoBarrasPix(e.target.value)} 
              className="flex-1 rounded-md border-2 border-blue-400 bg-background px-2 py-1.5 text-sm font-mono" 
              placeholder="Cole aqui o codigo de barras ou chave PIX para facilitar o pagamento"
            />
            <Button
              type="button"
              variant="outline"
              onClick={copiarCodigoBarras}
              disabled={!codigoBarrasPix}
              className={`px-4 border-2 ${copiado ? 'bg-green-100 border-green-500 text-green-700' : 'border-blue-400 text-blue-600 hover:bg-blue-50'}`}
            >
              {copiado ? (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1" />
                  Copiar
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Informe o codigo de barras ou chave PIX do boleto para facilitar na hora do pagamento.
          </p>
        </div>

        {/* Linha 6: Observacao */}
        <div className="mb-4">
          <label className="text-xs font-medium mb-1 block">Observacao</label>
          <textarea 
            rows={2} 
            value={observacao} 
            onChange={(e) => setObservacao(e.target.value)} 
            className="w-full rounded-md border-2 border-gray-400 bg-background px-2 py-1.5 text-sm" 
          />
        </div>

        {/* Botoes */}
        <div className="flex gap-3">
          <button 
            type="submit" 
            disabled={saving}
            className="rounded-md bg-blue-600 px-5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? "Salvando..." : "Salvar"}
          </button>
          <Link 
            href={returnUrl} 
            className="rounded-md border border-input bg-transparent px-5 py-1.5 text-sm font-medium hover:bg-accent"
          >
            Retornar
          </Link>
        </div>
      </form>
    </div>
  )
}
