"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ProdutoForm } from "@/components/produtos/produto-form"

export default function EditarProdutoPage() {
  const params = useParams()
  const id = params?.id as string
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string>("")
  const [produto, setProduto] = useState<any>(null)
  const [ncms, setNcms] = useState<any[]>([])
  const [cfops, setCfops] = useState<any[]>([])
  const [cstIcms, setCstIcms] = useState<any[]>([])
  const [cstPis, setCstPis] = useState<any[]>([])
  const [cstIpi, setCstIpi] = useState<any[]>([])
  const supabase = createBrowserClient()

  useEffect(() => {
    if (!id || id === "undefined") {
      router.push("/cadastros/produtos")
      return
    }
    loadData()
  }, [id])

  async function loadData() {
    if (!id || id === "undefined") {
      router.push("/cadastros/produtos")
      return
    }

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

      // Buscar produto
      const { data: produtoData, error: produtoError } = await supabase
        .from("produtos")
        .select("*")
        .eq("id", id)
        .eq("empresa_id", operador.empresa_id)
        .single()

      if (produtoError || !produtoData) {
        console.error("Produto não encontrado:", produtoError?.message)
        router.push("/cadastros/produtos")
        return
      }

      setProduto(produtoData)

      // Buscar dados fiscais para selects
      const [{ data: ncmsData }, { data: cfopsData }, { data: cstIcmsData }, { data: cstPisData }, { data: cstIpiData }] = await Promise.all([
        supabase.from("ncm").select("*").eq("ativo", true).order("codigo"),
        supabase.from("cfop").select("*").eq("ativo", true).eq("tipo", "SAIDA").order("codigo"),
        supabase.from("cst_icms").select("*").eq("ativo", true).order("codigo"),
        supabase.from("cst_pis_cofins").select("*").eq("ativo", true).eq("tipo", "PIS").order("codigo"),
        supabase.from("cst_ipi").select("*").eq("ativo", true).order("codigo"),
      ])

      setNcms(ncmsData || [])
      setCfops(cfopsData || [])
      setCstIcms(cstIcmsData || [])
      setCstPis(cstPisData || [])
      setCstIpi(cstIpiData || [])
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
      router.push("/cadastros/produtos")
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg">Carregando...</div>
      </div>
    )
  }

  if (!produto) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-lg">Produto não encontrado</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Editar Produto</h1>
            <p className="text-sm text-gray-600">{produto.descricao}</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/cadastros/produtos">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <ProdutoForm
          empresaId={empresaId}
          produto={produto}
          ncms={ncms}
          cfops={cfops}
          cstIcms={cstIcms}
          cstPis={cstPis}
          cstIpi={cstIpi}
        />
      </main>
    </div>
  )
}
