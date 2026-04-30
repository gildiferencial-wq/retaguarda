"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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

export default function NovaDespesaPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [operadorId, setOperadorId] = useState<string | null>(null)

  const [descricao, setDescricao] = useState("")
  const [categoriaDespesaId, setCategoriaDespesaId] = useState<number | null>(null)
  const [planoContasId, setPlanoContasId] = useState<number | null>(null)
  const [observacoes, setObservacoes] = useState("")
  const [listarIndividualmente, setListarIndividualmente] = useState(false)
  const [contaBalancoPatrimonial, setContaBalancoPatrimonial] = useState(false)

  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [planoContas, setPlanoContas] = useState<PlanoContas[]>([])

  useEffect(() => {
    async function carregarDados() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", userData.user.id)
        .single()

      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
      } else {
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("auth_user_id", userData.user.id)
          .single()

        if (operador?.empresa_id) {
          setEmpresaId(operador.empresa_id)
        }
      }

      setOperadorId(userData.user.id)

      // Carregar categorias de despesa
      const { data: cats } = await supabase
        .from("categorias_despesas")
        .select("id, nome")
        .order("nome")
      if (cats) setCategorias(cats)

      // Carregar plano de contas
      const { data: contas } = await supabase
        .from("plano_contas")
        .select("id, codigo, descricao")
        .order("codigo")
      if (contas) setPlanoContas(contas)
    }

    carregarDados()
  }, [])

  async function handleSalvar() {
    if (!descricao.trim()) {
      alert("A descricao e obrigatoria.")
      return
    }

    if (!empresaId) {
      alert("Empresa nao identificada.")
      return
    }

    setLoading(true)

    const supabase = createClient()

    // Buscar dados selecionados para salvar texto tambem
    const catSelecionada = categorias.find(c => c.id === categoriaDespesaId)
    const contaSelecionada = planoContas.find(c => c.id === planoContasId)

    const { error } = await supabase.from("tipos_despesa").insert({
      empresa_id: empresaId,
      nome: descricao.trim(),
      ativo: true,
      listar_individualmente: listarIndividualmente,
      conta_balanco_patrimonial: contaBalancoPatrimonial,
    })

    if (error) {
      alert("Erro ao salvar: " + error.message)
      setLoading(false)
      return
    }

    router.push("/cadastros/despesas")
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      {/* Header */}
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
            <h1 className="text-2xl font-bold">Novo Tipo de Despesa</h1>
            <p className="text-sm text-muted-foreground">Cadastrar um novo tipo de despesa</p>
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
            <Input
              placeholder="Ex: Aluguel, Energia, Internet..."
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
            />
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
            <label className="text-sm font-medium mb-2 block">Observacoes</label>
            <textarea
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm min-h-[80px]"
              placeholder="Observacoes adicionais..."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </div>

          <div className="space-y-3 pt-2 border-t">
            <label className="text-sm font-medium block text-amber-700">Opcoes para Fechamento Mensal</label>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="listar_individualmente"
                checked={listarIndividualmente}
                onChange={(e) => setListarIndividualmente(e.target.checked)}
                className="rounded border-gray-300"
              />
              <label htmlFor="listar_individualmente" className="text-sm cursor-pointer">
                Listar Despesa Individualmente (aparece separada do total no relatorio de movimentacao)
              </label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="conta_balanco"
                checked={contaBalancoPatrimonial}
                onChange={(e) => setContaBalancoPatrimonial(e.target.checked)}
                className="rounded border-gray-300"
              />
              <label htmlFor="conta_balanco" className="text-sm cursor-pointer">
                Conta do Balanco Patrimonial (entra no calculo do balanco patrimonial)
              </label>
            </div>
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
