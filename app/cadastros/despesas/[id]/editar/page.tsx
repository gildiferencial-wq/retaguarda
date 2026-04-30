"use client"

import { useState, useEffect } from "react"
import { useRouter, useParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { ArrowLeft, Save, Receipt } from "lucide-react"
import Link from "next/link"

interface CategoriaDespesa {
  id: number
  nome: string
}

interface PlanoContas {
  id: number
  codigo: string
  descricao: string
}

export default function EditarDespesaPage() {
  const router = useRouter()
  const params = useParams()
  const despesaId = params.id as string

  const [loading, setLoading] = useState(false)
  const [loadingData, setLoadingData] = useState(true)

  const [descricao, setDescricao] = useState("")
  const [categoriaDespesaId, setCategoriaDespesaId] = useState<number | null>(null)
  const [planoContasId, setPlanoContasId] = useState<number | null>(null)
  const [observacoes, setObservacoes] = useState("")
  const [status, setStatus] = useState("ATIVO")
  
  // Checklist - classificacao contabil
  const [ativoCirculante, setAtivoCirculante] = useState(false)
  const [passivo, setPassivo] = useState(false)
  const [apuracaoHaveres, setApuracaoHaveres] = useState(false)
  const [receita, setReceita] = useState(false)

  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [planoContas, setPlanoContas] = useState<PlanoContas[]>([])

  useEffect(() => {
    async function carregarDados() {
      const supabase = createClient()

      // Carregar categorias e plano de contas em paralelo com a despesa
      const [despesaRes, catsRes, contasRes] = await Promise.all([
        supabase.from("despesas").select("*").eq("id", despesaId).single(),
        supabase.from("categorias_despesas").select("id, nome").order("nome"),
        supabase.from("plano_contas").select("id, codigo, descricao").order("codigo"),
      ])

      if (despesaRes.error || !despesaRes.data) {
        alert("Despesa nao encontrada.")
        router.push("/cadastros/despesas")
        return
      }

      const data = despesaRes.data
      setDescricao(data.descricao || "")
      setCategoriaDespesaId(data.categoria_despesa_id || null)
      setPlanoContasId(data.plano_contas_id || null)
      setObservacoes(data.observacoes || "")
      setStatus(data.status || "ATIVO")
      
      // Checklist
      setAtivoCirculante(data.ativo_circulante || false)
      setPassivo(data.passivo || false)
      setApuracaoHaveres(data.apuracao_haveres || false)
      setReceita(data.receita || false)

      if (catsRes.data) setCategorias(catsRes.data)
      if (contasRes.data) setPlanoContas(contasRes.data)

      setLoadingData(false)
    }

    carregarDados()
  }, [despesaId, router])

  async function handleSalvar() {
    if (!descricao.trim()) {
      alert("A descricao e obrigatoria.")
      return
    }

    setLoading(true)

    const supabase = createClient()

    const catSelecionada = categorias.find(c => c.id === categoriaDespesaId)
    const contaSelecionada = planoContas.find(c => c.id === planoContasId)

    const { error } = await supabase
      .from("despesas")
      .update({
        descricao: descricao.trim(),
        categoria: catSelecionada?.nome || null,
        categoria_despesa_id: categoriaDespesaId || null,
        conta_contabil: contaSelecionada ? `${contaSelecionada.codigo} - ${contaSelecionada.descricao}` : null,
        plano_contas_id: planoContasId || null,
        observacoes: observacoes.trim() || null,
        status,
        ativo_circulante: ativoCirculante,
        passivo: passivo,
        apuracao_haveres: apuracaoHaveres,
        receita: receita,
        updated_at: new Date().toISOString(),
      })
      .eq("id", despesaId)

    if (error) {
      alert("Erro ao salvar: " + error.message)
      setLoading(false)
      return
    }

    router.push("/cadastros/despesas")
  }

  if (loadingData) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="text-center py-8 text-muted-foreground">Carregando...</div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/cadastros/despesas">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-orange-100 dark:bg-orange-900 rounded-lg">
            <Receipt className="h-6 w-6 text-orange-600 dark:text-orange-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Editar Tipo de Despesa</h1>
            <p className="text-sm text-muted-foreground">Alterar dados do tipo de despesa</p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dados da Despesa</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">
              Descricao <span className="text-destructive">*</span>
            </label>
            <Input value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Categoria</label>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={categoriaDespesaId || ""}
                onChange={(e) => setCategoriaDespesaId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Selecione a categoria...</option>
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.nome}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Plano de Contas</label>
              <select
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={planoContasId || ""}
                onChange={(e) => setPlanoContasId(e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">Selecione a conta...</option>
                {planoContas.map((conta) => (
                  <option key={conta.id} value={conta.id}>
                    {conta.codigo} - {conta.descricao}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Status</label>
            <select
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="ATIVO">Ativo</option>
              <option value="INATIVO">Inativo</option>
            </select>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Classificacao Contabil</label>
            <div className="grid grid-cols-2 gap-3 p-3 border rounded-md bg-muted/30">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox 
                  checked={ativoCirculante} 
                  onCheckedChange={(checked) => setAtivoCirculante(checked === true)}
                />
                <span className="text-sm">Ativo Circulante</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox 
                  checked={passivo} 
                  onCheckedChange={(checked) => setPassivo(checked === true)}
                />
                <span className="text-sm">Passivo</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox 
                  checked={apuracaoHaveres} 
                  onCheckedChange={(checked) => setApuracaoHaveres(checked === true)}
                />
                <span className="text-sm">Apuracao de Haveres</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox 
                  checked={receita} 
                  onCheckedChange={(checked) => setReceita(checked === true)}
                />
                <span className="text-sm">Receita</span>
              </label>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">Observacoes</label>
            <textarea
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px]"
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Link href="/cadastros/despesas">
              <Button variant="outline">Cancelar</Button>
            </Link>
            <Button onClick={handleSalvar} disabled={loading}>
              <Save className="h-4 w-4 mr-2" />
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
