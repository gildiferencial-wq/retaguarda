"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Building2, ArrowLeft } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createBrowserClient } from "@/lib/supabase-browser"
import Link from "next/link"

export default function NovoTabelaPrecoPage() {
  const router = useRouter()
  const supabase = createBrowserClient()

  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    codigo: "",
    nome: "",
    descricao: "",
    percentual_acrescimo: "0",
    ativo: true,
  })
  const [loading, setLoading] = useState(false)
  
  // Buscar empresa_id do usuario logado
  useEffect(() => {
    async function getEmpresa() {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return

      // Tentar buscar de company_users primeiro
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", session.user.id)
        .maybeSingle()

      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
        return
      }

      // Fallback para operadores
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", session.user.id)
        .maybeSingle()

      if (operador?.empresa_id) {
        setEmpresaId(operador.empresa_id)
      }
    }
    getEmpresa()
  }, [supabase])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!empresaId) {
      alert("Empresa nao identificada. Por favor, recarregue a pagina.")
      return
    }
    
    setLoading(true)

    try {
      console.log("[v0] Salvando tabela de preços:", { empresaId, formData })
      
      const dadosInsert = {
        empresa_id: empresaId,
        codigo: Number.parseInt(formData.codigo),
        nome: formData.nome,
        descricao: formData.descricao || null,
        percentual_acrescimo: Number.parseFloat(formData.percentual_acrescimo) || 0,
        ativo: formData.ativo,
      }
      
      console.log("[v0] Dados para insert:", dadosInsert)
      
      const { data, error } = await supabase.from("tabelas_precos").insert([dadosInsert]).select()

      if (error) {
        console.error("[v0] Erro Supabase:", error)
        throw error
      }
      
      console.log("[v0] Tabela criada com sucesso:", data)

      router.push("/cadastros/tabelas-precos")
    } catch (error: any) {
      console.error("Erro ao criar tabela de preços:", error)
      alert(`Erro ao criar tabela de preços: ${error?.message || JSON.stringify(error)}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link href="/cadastros/tabelas-precos">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Building2 className="h-8 w-8" />
              Nova Tabela de Preços
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <Tabs defaultValue="manutencao" className="space-y-4">
            <TabsList>
              <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
              <TabsTrigger value="ordem">Ordem</TabsTrigger>
              <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
            </TabsList>

            <TabsContent value="manutencao" className="space-y-4">
              <div className="rounded-lg border bg-card p-6 space-y-4">
                <div className="grid grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="codigo">Código</Label>
                    <Input
                      id="codigo"
                      type="number"
                      required
                      value={formData.codigo}
                      onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="nome">Nome da Tabela</Label>
                  <Input
                    id="nome"
                    required
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="descricao">Descrição</Label>
                  <Textarea
                    id="descricao"
                    rows={3}
                    value={formData.descricao}
                    onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="percentual">% Acréscimo/Desconto</Label>
                    <Input
                      id="percentual"
                      type="number"
                      step="0.01"
                      value={formData.percentual_acrescimo}
                      onChange={(e) => setFormData({ ...formData, percentual_acrescimo: e.target.value })}
                      placeholder="Use valor negativo para desconto"
                    />
                    <p className="text-xs text-muted-foreground">Positivo = Acréscimo | Negativo = Desconto</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="ativo">Ativo</Label>
                    <div className="flex items-center h-10">
                      <Switch
                        id="ativo"
                        checked={formData.ativo}
                        onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="ordem">
              <div className="rounded-lg border bg-card p-6">
                <p className="text-muted-foreground">Configurações de ordem em desenvolvimento</p>
              </div>
            </TabsContent>

            <TabsContent value="relatorios">
              <div className="rounded-lg border bg-card p-6">
                <p className="text-muted-foreground">Configurações de relatórios em desenvolvimento</p>
              </div>
            </TabsContent>
          </Tabs>

          <div className="flex justify-end gap-2 mt-6">
            <Button type="button" variant="outline" asChild>
              <Link href="/cadastros/tabelas-precos">Cancelar</Link>
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
