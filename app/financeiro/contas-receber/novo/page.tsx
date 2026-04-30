"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { ArrowLeft, Save } from "lucide-react"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"

export default function NovoContaReceberPage() {
  useBlockBrowserKeys()
  const supabase = createClient()
  const router = useRouter()
  const [salvando, setSalvando] = useState(false)

  // Dados de lookup
  const [filiais, setFiliais] = useState<any[]>([])
  const [clientes, setClientes] = useState<any[]>([])
  const [locaisCobranca, setLocaisCobranca] = useState<any[]>([])
  const [formasPagamento, setFormasPagamento] = useState<any[]>([])
  const [tiposDespesa, setTiposDespesa] = useState<any[]>([])

  // Campos do formulario
  const [filialId, setFilialId] = useState("")
  const [titulo, setTitulo] = useState("")
  const [numeroBancario, setNumeroBancario] = useState("")
  const [clienteId, setClienteId] = useState("")
  const [clienteNome, setClienteNome] = useState("")
  const [localCobrancaId, setLocalCobrancaId] = useState("")
  const [formaPagamentoId, setFormaPagamentoId] = useState("")
  const [tipoDespesaId, setTipoDespesaId] = useState("")
  const [dataEmissao, setDataEmissao] = useState("")
  const [dataVencimento, setDataVencimento] = useState("")
  const [valorDocumento, setValorDocumento] = useState("")
  const [observacao, setObservacao] = useState("")

  useEffect(() => {
    async function carregarDados() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .single()

      const empId = companyUser?.empresa_id
      if (!empId) return

      const { data: fData } = await supabase.from("filiais").select("id, nome, codigo").eq("ativa", true).eq("empresa_id", empId).order("codigo")
      setFiliais(fData || [])

      const { data: cData } = await supabase.from("clientes").select("id, nome_razao_social, origem").eq("empresa_id", empId).order("nome_razao_social").limit(500)
      setClientes(cData || [])

      try {
        const { data: lData } = await supabase.from("locais_cobranca").select("id, nome").eq("ativo", true).eq("empresa_id", empId).order("nome")
        setLocaisCobranca(lData || [])
      } catch {
        const { data: lData } = await supabase.from("locais_cobranca").select("id, nome").eq("ativo", true).order("nome")
        setLocaisCobranca(lData || [])
      }

      const { data: fpData } = await supabase.from("formas_pagamento").select("id, descricao").eq("ativo", true).eq("empresa_id", empId).order("descricao")
      setFormasPagamento(fpData || [])

      try {
        const { data: tdData } = await supabase.from("despesas").select("id, descricao").eq("status", "ATIVO").eq("empresa_id", empId).order("descricao")
        setTiposDespesa(tdData || [])
      } catch {
        const { data: tdData } = await supabase.from("despesas").select("id, descricao").eq("status", "ATIVO").order("descricao")
        setTiposDespesa(tdData || [])
      }
    }
    carregarDados()
  }, [])

  useEffect(() => {
    if (clienteId) {
      const cli = clientes.find(c => c.id === Number(clienteId))
      if (cli) setClienteNome(cli.nome_razao_social || "")
    } else {
      setClienteNome("")
    }
  }, [clienteId, clientes])

  async function handleSalvar() {
    if (salvando) return

    if (!filialId || !titulo || !clienteId || !dataEmissao || !dataVencimento || !valorDocumento) {
      alert("Preencha todos os campos obrigatorios.")
      return
    }

    setSalvando(true)
    try {
      const { error } = await supabase.from("contas_receber").insert({
        filial_id: filialId,
        titulo,
        numero_bancario: numeroBancario || null,
        cliente_id: clienteId ? Number(clienteId) : null,
        cliente_nome: clienteNome || null,
        local_cobranca: locaisCobranca.find(l => l.id === localCobrancaId)?.nome || null,
        local_cobranca_id: localCobrancaId || null,
        forma_pagamento_id: formaPagamentoId || null,
        tipo_despesa_id: tipoDespesaId ? Number(tipoDespesaId) : null,
        data_emissao: dataEmissao,
        data_vencimento: dataVencimento,
        valor_documento: parseFloat(valorDocumento.replace(",", ".")),
        situacao: "ABERTO",
        observacao: observacao || null,
      })

      if (error) {
        alert("Erro ao salvar: " + error.message)
      } else {
        router.push("/financeiro/contas-receber")
      }
    } finally {
      setSalvando(false)
    }
  }

  const inputClass = "w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm h-8"

  return (
    <div className="flex flex-col h-[calc(100vh-64px)] overflow-hidden">
      {/* Header fixo */}
      <div className="flex items-center gap-3 px-4 py-3 border-b bg-background flex-shrink-0">
        <button onClick={() => router.push("/financeiro/contas-receber")} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">Novo Titulo a Receber</h1>
      </div>

      {/* Formulario enquadrado */}
      <div className="flex-1 overflow-hidden p-4">
        <div className="h-full rounded-lg border bg-card p-4 flex flex-col">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 flex-1">
            {/* Linha 1: Filial + Titulo */}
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
                Titulo <span className="text-red-600">*</span>
              </label>
              <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} required placeholder="Ex: P-630" className={inputClass} />
            </div>

            {/* Linha 2: Numero Bancario + Cliente */}
            <div>
              <label className="text-xs font-medium mb-1 block">Numero Bancario</label>
              <input type="text" value={numeroBancario} onChange={(e) => setNumeroBancario(e.target.value)} placeholder="Numero do boleto" className={inputClass} />
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">
                Cliente <span className="text-red-600">*</span>
              </label>
              <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} required className={inputClass}>
                <option value="">Selecione...</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome_razao_social}</option>
                ))}
              </select>
            </div>

            {/* Linha 3: Local de Pagamento + Forma de Pagamento */}
            <div>
              <label className="text-xs font-medium mb-1 block">Local de Pagamento</label>
              <select value={localCobrancaId} onChange={(e) => setLocalCobrancaId(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {locaisCobranca.map((l) => (
                  <option key={l.id} value={l.id}>{l.nome}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-medium mb-1 block">Forma de Pagamento</label>
              <select value={formaPagamentoId} onChange={(e) => setFormaPagamentoId(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {formasPagamento.map((f) => (
                  <option key={f.id} value={f.id}>{f.descricao}</option>
                ))}
              </select>
            </div>

            {/* Linha 4: Tipo de Despesa + vazio */}
            <div>
              <label className="text-xs font-medium mb-1 block">Tipo de Despesa</label>
              <select value={tipoDespesaId} onChange={(e) => setTipoDespesaId(e.target.value)} className={inputClass}>
                <option value="">Selecione...</option>
                {tiposDespesa.map((d) => (
                  <option key={d.id} value={d.id}>{d.descricao}</option>
                ))}
              </select>
            </div>
            <div />

            {/* Linha 5: Data Emissao + Data Vencimento */}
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

            {/* Linha 6: Valor Documento + Observacao */}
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
              onClick={() => router.push("/financeiro/contas-receber")}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-6 py-2 text-sm font-medium hover:bg-accent"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
