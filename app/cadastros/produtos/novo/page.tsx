"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createClient as createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"
import { ProdutoForm } from "@/components/produtos/produto-form"
import { toast } from "sonner"

export default function NovoProdutoPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string>("")
  const [ncms, setNcms] = useState<any[]>([])
  const [cfops, setCfops] = useState<any[]>([])
  const [cstIcms, setCstIcms] = useState<any[]>([])
  const [cstPis, setCstPis] = useState<any[]>([])
  const [cstIpi, setCstIpi] = useState<any[]>([])
  const [produtoCopiado, setProdutoCopiado] = useState<any>(null)
  const [formKey, setFormKey] = useState(0) // Key para resetar o formulário
  const supabase = createBrowserClient()

  useEffect(() => {
    loadData()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadData() {
    try {
      setLoading(true)

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setLoading(false)
        return
      }

      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id, perm_edicao_cadastros")
        .eq("id", user.id)
        .maybeSingle()

      if (!operador || !operador.perm_edicao_cadastros) {
        router.push("/dashboard")
        return
      }

      setEmpresaId(operador.empresa_id)

      // Buscar dados fiscais para selects
      // NCM: buscar todos os registros (sem limite do Supabase default de 1000)
      const [{ data: ncmsData }, { data: cfopsData }, { data: cstIcmsData }, { data: cstPisData }, { data: cstIpiData }] = await Promise.all([
        supabase.from("ncm").select("*").eq("ativo", true).order("codigo").range(0, 50000),
        supabase.from("cfop").select("*").eq("ativo", true).eq("tipo", "SAIDA").order("codigo"),
        supabase.from("cst_icms").select("*").eq("ativo", true).order("codigo"),
        supabase.from("cst_pis_cofins").select("*").eq("ativo", true).eq("tipo", "PIS").order("codigo"),
        supabase.from("cst_ipi").select("*").eq("ativo", true).order("codigo"),
      ])

      // Filtrar apenas NCMs com 8 digitos (codigos completos para uso em produtos)
      // Remove pontos, espacos e hifens do codigo
      const ncmsFiltrados = (ncmsData || []).filter((ncm: any) => {
        const codigoLimpo = (ncm.codigo || "").replace(/[.\s-]/g, "").trim()
        return codigoLimpo.length === 8
      })
      setNcms(ncmsFiltrados)
      setCfops(cfopsData || [])
      setCstIcms(cstIcmsData || [])
      setCstPis(cstPisData || [])
      setCstIpi(cstIpiData || [])
      
      // Verificar se tem produto para copiar
      const copiarId = searchParams.get("copiar")
      if (copiarId) {
        const { data: produtoOrigem } = await supabase
          .from("produtos")
          .select("*")
          .eq("id", copiarId)
          .eq("empresa_id", operador.empresa_id)
          .single()
        
        if (produtoOrigem) {
          // Copiar produto removendo campos únicos
          const produtoCopia = {
            ...produtoOrigem,
            id: undefined, // remover ID para criar novo
            codigo: "", // código deve ser único
            codigo_barras: "", // código de barras deve ser único
            descricao: `${produtoOrigem.descricao} (Cópia)`,
            estoque_atual: 0, // estoque começa zerado
            created_at: undefined,
            updated_at: undefined,
          }
          setProdutoCopiado(produtoCopia)
        }
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      router.push("/dashboard")
    } finally {
      setLoading(false)
    }
  }

  // Callback para "Salvar e Novo" - limpa o formulário e prepara novo cadastro
  const handleSalvarENovo = useCallback(() => {
    toast.success("Produto cadastrado com sucesso!")
    // Incrementar key força o React a recriar o componente ProdutoForm
    setFormKey(prev => prev + 1)
    // Limpar produto copiado se houver
    setProdutoCopiado(null)
    // Scroll para o topo
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Cabeçalho Fixo */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex items-center justify-between px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="icon" className="shrink-0">
              <Link href="/cadastros/produtos">
                <ArrowLeft className="h-5 w-5" />
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-bold text-foreground md:text-2xl">
                {produtoCopiado ? "Copiar Produto" : "Novo Produto"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {produtoCopiado 
                  ? `Copiando de: ${produtoCopiado.descricao.replace(" (Cópia)", "")}` 
                  : "Cadastrar novo produto no sistema"}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal com Scroll */}
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto p-4 md:p-6 pb-24">
          <ProdutoForm 
            key={formKey}
            empresaId={empresaId} 
            ncms={ncms} 
            cfops={cfops} 
            cstIcms={cstIcms} 
            cstPis={cstPis}
            cstIpi={cstIpi}
            produtoInicial={produtoCopiado}
            onSalvarENovo={handleSalvarENovo}
            showFixedFooter={true}
          />
        </div>
      </main>
    </div>
  )
}
