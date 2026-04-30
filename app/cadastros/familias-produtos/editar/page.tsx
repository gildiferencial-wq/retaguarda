"use client"

import type React from "react"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { ArrowLeft, Save } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase-browser"

function EditarFamiliaProdutosContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get("id")

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState({
    codigo: "",
    descricao: "",
    ordem: "0",
    ativo: true,
  })

  useEffect(() => {
    if (id) {
      fetchFamilia()
    }
  }, [id])

  async function fetchFamilia() {
    try {
      const supabase = createBrowserClient()
      const { data, error } = await supabase.from("familias_produtos").select("*").eq("id", id).single()

      if (error) throw error

      if (data) {
        setFormData({
          codigo: data.codigo.toString(),
          descricao: data.descricao,
          ordem: data.ordem.toString(),
          ativo: data.ativo,
        })
      }
    } catch (error) {
      console.error("Erro ao buscar família:", error)
      alert("Erro ao carregar dados da família")
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!formData.codigo || !formData.descricao) {
      alert("Preencha todos os campos obrigatórios")
      return
    }

    try {
      setSaving(true)
      const supabase = createBrowserClient()

      const { error } = await supabase
        .from("familias_produtos")
        .update({
          codigo: Number.parseInt(formData.codigo),
          descricao: formData.descricao.toUpperCase(),
          ordem: Number.parseInt(formData.ordem),
          ativo: formData.ativo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error

      alert("Família de produtos atualizada com sucesso!")
      router.push("/cadastros/familias-produtos")
    } catch (error: any) {
      console.error("Erro ao atualizar família:", error)
      alert(error.message || "Erro ao atualizar família de produtos")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="container mx-auto p-6 text-center">Carregando...</div>
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="icon" onClick={() => router.push("/cadastros/familias-produtos")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Editar Família de Produtos</h1>
          <p className="text-muted-foreground">Altere os dados da família de produtos</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Tabs defaultValue="manutencao" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
            <TabsTrigger value="ordem">Ordem</TabsTrigger>
            <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
          </TabsList>

          <TabsContent value="manutencao">
            <Card>
              <CardHeader>
                <CardTitle>Dados da Família</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="codigo">Código da Família *</Label>
                    <Input
                      id="codigo"
                      type="number"
                      value={formData.codigo}
                      onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                      placeholder="Digite o código"
                      required
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="descricao">Descrição da Família *</Label>
                    <Input
                      id="descricao"
                      value={formData.descricao}
                      onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                      placeholder="Digite a descrição"
                      required
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <Switch
                      id="ativo"
                      checked={formData.ativo}
                      onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                    />
                    <Label htmlFor="ativo">Família ativa</Label>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ordem">
            <Card>
              <CardHeader>
                <CardTitle>Ordenação</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-2">
                  <Label htmlFor="ordem">Ordem de Exibição</Label>
                  <Input
                    id="ordem"
                    type="number"
                    value={formData.ordem}
                    onChange={(e) => setFormData({ ...formData, ordem: e.target.value })}
                    placeholder="0"
                  />
                  <p className="text-sm text-muted-foreground">Define a ordem de exibição nas listagens</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="relatorios">
            <Card>
              <CardHeader>
                <CardTitle>Informações para Relatórios</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Configurações adicionais para relatórios serão adicionadas em breve.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-4 mt-6">
          <Button type="button" variant="outline" onClick={() => router.push("/cadastros/familias-produtos")}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function EditarFamiliaProdutosPage() {
  return (
    <Suspense fallback={<div className="container mx-auto p-6 text-center">Carregando...</div>}>
      <EditarFamiliaProdutosContent />
    </Suspense>
  )
}
