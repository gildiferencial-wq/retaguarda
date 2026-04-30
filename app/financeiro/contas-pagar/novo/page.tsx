"use client"

import { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { ArrowLeft, Save, Plus, X } from "lucide-react"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"

export default function NovoContaPagarPage() {
  useBlockBrowserKeys()
  const supabase = createBrowserClient()
  const router = useRouter()
  const [salvando, setSalvando] = useState(false)
  const [empresaIdState, setEmpresaIdState] = useState<string>("")

  // Dialog cadastro rapido de fornecedor
  const [showNovoFornecedor, setShowNovoFornecedor] = useState(false)
  const [salvandoFornecedor, setSalvandoFornecedor] = useState(false)
  const [novoFornCodigo, setNovoFornCodigo] = useState("")
  const [novoFornRazaoSocial, setNovoFornRazaoSocial] = useState("")
  const [novoFornCpfCnpj, setNovoFornCpfCnpj] = useState("")
  const [novoFornTelefone, setNovoFornTelefone] = useState("")
  const [novoFornErro, setNovoFornErro] = useState("")

  // Dados de lookup
  const [filiais, setFiliais] = useState<any[]>([])
  const [fornecedores, setFornecedores] = useState<any[]>([])
  const [locaisCobranca, setLocaisCobranca] = useState<any[]>([])
  const [formasPagamento, setFormasPagamento] = useState<any[]>([])
  const [tiposDespesa, setTiposDespesa] = useState<any[]>([])

  // Campos do formulario
  const [filialId, setFilialId] = useState("")
  const [documento, setDocumento] = useState("")
  const [numeroNf, setNumeroNf] = useState("")
  const [fornecedorId, setFornecedorId] = useState("")
  const [fornecedorNome, setFornecedorNome] = useState("")
  const [grupoFornecedor, setGrupoFornecedor] = useState("")
  const [localCobrancaId, setLocalCobrancaId] = useState("")
  const [formaPagamentoId, setFormaPagamentoId] = useState("")
  const [tipoDespesaId, setTipoDespesaId] = useState("")
  const [categoriaDespesa, setCategoriaDespesa] = useState("")
  const [localizarDocumento, setLocalizarDocumento] = useState("")
  const [dataEmissao, setDataEmissao] = useState("")
  const [dataVencimento, setDataVencimento] = useState("")
  const [valorDocumento, setValorDocumento] = useState("")
  const [observacao, setObservacao] = useState("")
  const [codigoBarrasPix, setCodigoBarrasPix] = useState("")

  useEffect(() => {
    async function carregarDados() {
      // Obter empresa_id do usuario logado
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .single()

      const empId = companyUser?.empresa_id
      if (!empId) return
      setEmpresaIdState(empId)

      // Filiais - sempre filtrar por empresa_id
      const { data: fData } = await supabase.from("filiais").select("id, nome, codigo").eq("ativa", true).eq("empresa_id", empId).order("codigo")
      setFiliais(fData || [])

      // Formas de pagamento - filtrar por empresa_id
      const { data: fpData } = await supabase.from("formas_pagamento").select("id, descricao").eq("ativo", true).eq("empresa_id", empId).order("descricao")
      setFormasPagamento(fpData || [])

      // Fornecedores - tentar com empresa_id, senao carregar todos (incluindo codigo_barras_pix)
      let forQuery = supabase.from("fornecedores").select("id, razao_social, codigo_barras_pix").order("razao_social")
      const { data: forData } = await forQuery.eq("empresa_id", empId)
      setFornecedores(forData || [])

      // Locais cobranca - tentar com empresa_id
      try {
        const { data: lData } = await supabase.from("locais_cobranca").select("id, nome").eq("ativo", true).eq("empresa_id", empId).order("nome")
        setLocaisCobranca(lData || [])
      } catch {
        const { data: lData } = await supabase.from("locais_cobranca").select("id, nome").eq("ativo", true).order("nome")
        setLocaisCobranca(lData || [])
      }

      // Verificar parâmetro usar_despesas_padrao
      const { data: parametros } = await supabase
        .from("parametros_compartilhamento")
        .select("usar_despesas_padrao")
        .eq("empresa_id", empId)
        .single()
      
      const usarPadrao = parametros?.usar_despesas_padrao || false

      // Tipos de despesa - tabela despesas (incluindo globais se parametro ativo)
      let despesasData: any[] = []
      if (usarPadrao) {
        const [{ data: empresaData }, { data: globalData }] = await Promise.all([
          supabase.from("despesas").select("id, descricao").eq("empresa_id", empId),
          supabase.from("despesas").select("id, descricao").eq("is_global", true)
        ])
        const combined = [...(empresaData || []), ...(globalData || [])]
        const uniqueMap = new Map(combined.map(item => [item.id, item]))
        despesasData = Array.from(uniqueMap.values()).sort((a, b) => (a.descricao || "").localeCompare(b.descricao || ""))
      } else {
        const { data } = await supabase.from("despesas").select("id, descricao").eq("empresa_id", empId).order("descricao")
        despesasData = data || []
      }
      setTiposDespesa(despesasData)
    }
    carregarDados()
  }, [])

  // Ao selecionar tipo de despesa, salvar o ID diretamente
  useEffect(() => {
    if (tipoDespesaId) {
      const despesa = tiposDespesa.find(d => d.id === tipoDespesaId)
      if (despesa) {
        setCategoriaDespesa(tipoDespesaId) // Salvar o UUID do tipo de despesa
      }
    } else {
      setCategoriaDespesa("")
    }
  }, [tipoDespesaId, tiposDespesa])

  // Ao selecionar fornecedor, preencher nome e codigo de barras/pix
  useEffect(() => {
    if (fornecedorId) {
      const forn = fornecedores.find(f => f.id === Number(fornecedorId))
      if (forn) {
        setFornecedorNome(forn.razao_social || "")
        // Preencher automaticamente o codigo de barras/pix do fornecedor
        if (forn.codigo_barras_pix) {
          setCodigoBarrasPix(forn.codigo_barras_pix)
        }
      }
    } else {
      setFornecedorNome("")
      setCodigoBarrasPix("")
    }
  }, [fornecedorId, fornecedores])

  async function handleSalvar() {
    if (salvando) return // Protecao contra duplo-clique
    
    if (!filialId || !documento || !dataEmissao || !dataVencimento || !valorDocumento) {
      alert("Preencha todos os campos obrigatorios.")
      return
    }

    setSalvando(true)
    try {
      const { error } = await supabase.from("contas_pagar").insert({
        filial_id: filialId,
        documento,
        numero_nf: numeroNf || null,
        fornecedor_id: fornecedorId ? Number(fornecedorId) : null,
        fornecedor_nome: fornecedorNome || null,
        grupo_fornecedor: grupoFornecedor || null,
        categoria_despesa: categoriaDespesa || null,
        localizar_documento: localizarDocumento || null,
        local_cobranca_id: localCobrancaId || null,
        forma_pagamento_id: formaPagamentoId || null,
        tipo_despesa_id: tipoDespesaId || null,
        data_emissao: dataEmissao,
        data_vencimento: dataVencimento,
        valor_documento: parseFloat(valorDocumento.replace(",", ".")),
        observacao: observacao || null,
        codigo_barras_pix: codigoBarrasPix || null,
      })

      if (error) {
        alert("Erro ao salvar: " + error.message)
      } else {
        router.push("/financeiro/contas-pagar")
      }
    } finally {
      setSalvando(false)
    }
  }

  // Cadastro rapido de fornecedor
  async function salvarNovoFornecedor() {
    setNovoFornErro("")
    if (!novoFornCodigo.trim()) { setNovoFornErro("Codigo e obrigatorio"); return }
    if (!novoFornRazaoSocial.trim()) { setNovoFornErro("Razao Social e obrigatoria"); return }
    if (!empresaIdState) { setNovoFornErro("Empresa nao identificada"); return }

    setSalvandoFornecedor(true)
    const { data: novoForn, error } = await supabase
      .from("fornecedores")
      .insert({
        empresa_id: empresaIdState,
        codigo: parseInt(novoFornCodigo),
        razao_social: novoFornRazaoSocial.toUpperCase(),
        cpf_cnpj: novoFornCpfCnpj || null,
        telefone: novoFornTelefone || null,
        ativo: true,
      })
      .select("id, razao_social")
      .single()

    setSalvandoFornecedor(false)
    if (error) { setNovoFornErro(`Erro: ${error.message}`); return }

    // Adicionar na lista e selecionar automaticamente
    setFornecedores(prev => [...prev, novoForn].sort((a, b) => a.razao_social.localeCompare(b.razao_social)))
    setFornecedorId(String(novoForn.id))
    setShowNovoFornecedor(false)
    setNovoFornCodigo("")
    setNovoFornRazaoSocial("")
    setNovoFornCpfCnpj("")
    setNovoFornTelefone("")
  }

  const inputClass = "w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm h-8"

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* Header fixo */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-background flex-shrink-0">
        <button onClick={() => router.push("/financeiro/contas-pagar")} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">Novo Titulo a Pagar</h1>
      </div>

      {/* Formulario enquadrado */}
      <div className="flex-1 overflow-hidden p-4">
        <div className="h-full rounded-lg border bg-card p-4 flex flex-col">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 flex-1">
            {/* Linha 1: Filial + Documento */}
            <div>
              <label className="text-xs font-medium mb-1 block">
                Filial <span className="text-red-600">*</span>
              </label>
              <select value={filialId} onChange={(e) => setFilialId(e.target.value)} required className={inputClass}>
                <option value="">Selecione a Filial...</option>
                {filiais.map((f) => (
                  <option key={f.id} value={f.id}>{f.codigo} - {f.nome}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">
                Documento <span className="text-red-600">*</span>
              </label>
              <input type="text" value={documento} onChange={(e) => setDocumento(e.target.value)} required className={inputClass} />
            </div>

            {/* Linha 2: Numero NF + Fornecedor */}
            <div>
              <label className="text-xs font-medium mb-1 block">Numero NF</label>
              <input type="text" value={numeroNf} onChange={(e) => setNumeroNf(e.target.value)} className={inputClass} />
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">Fornecedor</label>
              <div className="flex gap-1">
                <select value={fornecedorId} onChange={(e) => setFornecedorId(e.target.value)} className={inputClass + " flex-1"}>
                  <option value="">Selecione...</option>
                  {fornecedores.map((f) => (
                    <option key={f.id} value={f.id}>{f.razao_social}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNovoFornecedor(true)}
                  title="Cadastrar novo fornecedor"
                  className="h-8 w-8 flex items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-700 flex-shrink-0"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Linha 3: Grupo Fornecedor + Local de Pagamento */}
            <div>
              <label className="text-xs font-medium mb-1 block">Grupo Fornecedor</label>
              <input type="text" value={grupoFornecedor} onChange={(e) => setGrupoFornecedor(e.target.value)} className={inputClass} />
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">Local de Pagamento</label>
              <select value={localCobrancaId} onChange={(e) => setLocalCobrancaId(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {locaisCobranca.map((l) => (
                  <option key={l.id} value={l.id}>{l.nome}</option>
                ))}
              </select>
            </div>

            {/* Linha 4: Forma de Pagamento + Tipo de Despesa */}
            <div>
              <label className="text-xs font-medium mb-1 block">Forma de Pagamento</label>
              <select value={formaPagamentoId} onChange={(e) => setFormaPagamentoId(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {formasPagamento.map((f) => (
                  <option key={f.id} value={f.id}>{f.descricao}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">Tipo de Despesa</label>
              <select value={tipoDespesaId} onChange={(e) => setTipoDespesaId(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {tiposDespesa.map((d) => (
                  <option key={d.id} value={d.id}>{d.descricao}</option>
                ))}
              </select>
            </div>

            {/* Linha 5: Categoria Despesa (auto) + Localizar Documento */}
            <div>
              <label className="text-xs font-medium mb-1 block">
                Categoria Despesa
                {categoriaDespesa && <span className="text-xs text-green-600 ml-2">(carregado do tipo)</span>}
              </label>
              <input
                type="text"
                value={categoriaDespesa}
                readOnly
                placeholder="Selecione um Tipo de Despesa acima..."
                className={`${inputClass} bg-muted/50 cursor-not-allowed`}
              />
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">Localizar Documento</label>
              <input type="text" value={localizarDocumento} onChange={(e) => setLocalizarDocumento(e.target.value)} className={inputClass} />
            </div>

            {/* Linha 6: Data Emissao + Data Vencimento */}
            <div>
              <label className="text-xs font-medium mb-1 block">
                Data Emissao <span className="text-red-600">*</span>
              </label>
              <input type="date" value={dataEmissao} onChange={(e) => setDataEmissao(e.target.value)} required className={inputClass} />
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">
                Data Vencimento <span className="text-red-600">*</span>
              </label>
              <input type="date" value={dataVencimento} onChange={(e) => setDataVencimento(e.target.value)} required className={inputClass} />
            </div>

            {/* Linha 7: Valor Documento + Observacao */}
            <div>
              <label className="text-xs font-medium mb-1 block">
                Valor Documento <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={valorDocumento}
                onChange={(e) => setValorDocumento(e.target.value)}
                required
                placeholder="0,00"
                className={inputClass}
              />
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block text-blue-600">Codigo de Barras / Chave PIX</label>
              <input
                type="text"
                value={codigoBarrasPix}
                onChange={(e) => setCodigoBarrasPix(e.target.value)}
                placeholder="Carregado automaticamente do fornecedor"
                className={`${inputClass} border-blue-300`}
              />
              {codigoBarrasPix && fornecedorId && (
                <span className="text-xs text-green-600 mt-0.5 block">Carregado do fornecedor</span>
              )}
            </div>

            <div className="col-span-2">
              <label className="text-xs font-medium mb-1 block">Observacao</label>
              <input
                type="text"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {/* Botoes fixos na base */}
          <div className="flex gap-3 pt-3 mt-3 border-t flex-shrink-0">
            <button
              type="button"
              onClick={handleSalvar}
              disabled={salvando}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-blue-600 px-6 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {salvando ? "Salvando..." : "Salvar"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/financeiro/contas-pagar")}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-6 py-2 text-sm font-medium hover:bg-accent"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
      {/* Dialog Cadastro Rapido de Fornecedor */}
      {showNovoFornecedor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-background rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-blue-600 text-white rounded-t-lg">
              <h3 className="font-semibold text-sm flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Cadastro Rapido - Fornecedor
              </h3>
              <button onClick={() => setShowNovoFornecedor(false)} className="hover:bg-blue-700 rounded p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              {novoFornErro && (
                <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{novoFornErro}</div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium mb-1 block">
                    Codigo <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="number"
                    value={novoFornCodigo}
                    onChange={(e) => setNovoFornCodigo(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm h-8"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="text-xs font-medium mb-1 block">CPF/CNPJ</label>
                  <input
                    type="text"
                    value={novoFornCpfCnpj}
                    onChange={(e) => setNovoFornCpfCnpj(e.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm h-8"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">
                  Razao Social <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={novoFornRazaoSocial}
                  onChange={(e) => setNovoFornRazaoSocial(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm h-8"
                />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Telefone</label>
                <input
                  type="text"
                  value={novoFornTelefone}
                  onChange={(e) => setNovoFornTelefone(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm h-8"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowNovoFornecedor(false)}
                  className="px-4 py-1.5 text-sm rounded-md border hover:bg-accent"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={salvarNovoFornecedor}
                  disabled={salvandoFornecedor}
                  className="px-4 py-1.5 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1"
                >
                  <Save className="h-3.5 w-3.5" />
                  {salvandoFornecedor ? "Salvando..." : "Salvar e Selecionar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
