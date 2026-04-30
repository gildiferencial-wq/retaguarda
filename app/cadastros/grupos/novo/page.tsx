"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase-browser"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Save } from "lucide-react"
import Link from "next/link"

export default function NovoGrupoPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    codigo: "",
    descricao: "",
    margem_grupo: "0",
    plano_contas: "",
    ordem: "0",
    ativo: true,
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      // Buscar empresa_id do usuário logado
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error("Usuário não autenticado")
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      
      if (!companyUser?.empresa_id) throw new Error("Usuário sem empresa vinculada")
      
      const { error } = await supabase.from("grupos").insert([
        {
          empresa_id: companyUser.empresa_id,
          codigo: Number.parseInt(formData.codigo),
          descricao: formData.descricao.toUpperCase(),
          margem_grupo: Number.parseFloat(formData.margem_grupo),
          plano_contas: formData.plano_contas || null,
          ordem: Number.parseInt(formData.ordem),
          ativo: formData.ativo,
        },
      ])

      if (error) throw error

      alert("Grupo cadastrado com sucesso!")
      router.push("/cadastros/grupos")
    } catch (error: any) {
      console.error("Erro ao cadastrar grupo:", error.message)
      alert("Erro ao cadastrar grupo: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/cadastros/grupos">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-800">Novo Grupo / Segmento</h1>
            <p className="text-slate-600">Cadastrar novo grupo de produtos</p>
          </div>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit}>
          <Card>
            <CardHeader>
              <CardTitle>Dados do Grupo</CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="manutencao" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
                  <TabsTrigger value="ordem">Ordem</TabsTrigger>
                  <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
                </TabsList>

                <TabsContent value="manutencao" className="space-y-4 pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="codigo">Código *</Label>
                      <Input
                        id="codigo"
                        type="number"
                        required
                        value={formData.codigo}
                        onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="margem_grupo">Margem do Grupo (%)</Label>
                      <Input
                        id="margem_grupo"
                        type="number"
                        step="0.01"
                        value={formData.margem_grupo}
                        onChange={(e) => setFormData({ ...formData, margem_grupo: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="descricao">Descrição do Grupo *</Label>
                    <Input
                      id="descricao"
                      required
                      value={formData.descricao}
                      onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="plano_contas">Plano de Contas</Label>
                    <Input
                      id="plano_contas"
                      value={formData.plano_contas}
                      onChange={(e) => setFormData({ ...formData, plano_contas: e.target.value })}
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="ativo"
                      checked={formData.ativo}
                      onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                      className="h-4 w-4"
                    />
                    <Label htmlFor="ativo">Ativo</Label>
                  </div>
                </TabsContent>

                <TabsContent value="ordem" className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="ordem">Ordem de Exibição</Label>
                    <Input
                      id="ordem"
                      type="number"
                      value={formData.ordem}
                      onChange={(e) => setFormData({ ...formData, ordem: e.target.value })}
                    />
                    <p className="text-sm text-slate-500">Define a ordem de exibição do grupo nas listagens</p>
                  </div>
                </TabsContent>

                <TabsContent value="relatorios" className="space-y-4 pt-4">
                  <p className="text-sm text-slate-500">Configurações de relatórios serão implementadas em breve</p>
                </TabsContent>
              </Tabs>

              <div className="mt-6 flex justify-end gap-4">
                <Link href="/cadastros/grupos">
                  <Button type="button" variant="outline">
                    Cancelar
                  </Button>
                </Link>
                <Button type="submit" disabled={loading}>
                  <Save className="mr-2 h-4 w-4" />
                  {loading ? "Salvando..." : "Salvar"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>
      </div>
    </div>
  )
}
