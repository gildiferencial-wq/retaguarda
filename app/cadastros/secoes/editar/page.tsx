"use client"

import type React from "react"
import { createClient as createBrowserClient } from "@/lib/supabase/client"
import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Save } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { createClient } from "@/lib/supabase/client" // Import createClient

export default function EditarSecaoPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get("id")
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    codigo: "",
    descricao: "",
    ordem: "",
    ativo: true,
  })

  const supabase = createClient() // Use createClient

  useEffect(() => {
    if (id) fetchSecao()
  }, [id])

  async function fetchSecao() {
    try {
      const { data, error } = await supabase.from("secoes").select("*").eq("id", id).single()

      if (error) throw error

      setFormData({
        codigo: data.codigo.toString(),
        descricao: data.descricao,
        ordem: data.ordem?.toString() || "",
        ativo: data.ativo,
      })
    } catch (error) {
      console.error("Erro ao buscar seção:", error)
      alert("Erro ao carregar seção")
      router.push("/cadastros/secoes")
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      const { error } = await supabase
        .from("secoes")
        .update({
          codigo: Number.parseInt(formData.codigo),
          descricao: formData.descricao,
          ordem: formData.ordem ? Number.parseInt(formData.ordem) : 0,
          ativo: formData.ativo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error

      alert("Seção atualizada com sucesso!")
      router.push("/cadastros/secoes")
    } catch (error: any) {
      console.error("Erro ao atualizar seção:", error)
      alert(`Erro ao atualizar seção: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="mx-auto max-w-4xl">
        <Card className="shadow-lg">
          <CardHeader className="border-b bg-gradient-to-r from-blue-600 to-blue-700 text-white">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push("/cadastros/secoes")}
                className="text-white hover:bg-blue-500"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <CardTitle className="text-2xl font-bold">Editar Seção / Tipo de Produto</CardTitle>
            </div>
          </CardHeader>

          <CardContent className="p-6">
            <form onSubmit={handleSubmit}>
              <Tabs defaultValue="manutencao" className="w-full">
                <TabsList className="mb-6 grid w-full grid-cols-3">
                  <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
                  <TabsTrigger value="ordem">Ordem</TabsTrigger>
                  <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
                </TabsList>

                <TabsContent value="manutencao" className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="codigo">Código *</Label>
                      <Input
                        id="codigo"
                        type="number"
                        value={formData.codigo}
                        onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                        required
                      />
                    </div>

                    <div className="flex items-center space-x-2 pt-8">
                      <Switch
                        id="ativo"
                        checked={formData.ativo}
                        onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                      />
                      <Label htmlFor="ativo">Ativo</Label>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="descricao">Seção/Tipo de Produto *</Label>
                    <Input
                      id="descricao"
                      value={formData.descricao}
                      onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                      required
                      className="font-semibold"
                    />
                  </div>
                </TabsContent>

                <TabsContent value="ordem" className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="ordem">Ordem de Exibição</Label>
                    <Input
                      id="ordem"
                      type="number"
                      value={formData.ordem}
                      onChange={(e) => setFormData({ ...formData, ordem: e.target.value })}
                    />
                    <p className="text-sm text-gray-500">Define a ordem de exibição nos relatórios e listagens</p>
                  </div>
                </TabsContent>

                <TabsContent value="relatorios" className="space-y-6">
                  <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
                    <p className="font-semibold">Informação</p>
                    <p className="mt-1">
                      As seções cadastradas podem ser utilizadas nos relatórios de produtos para agrupar e filtrar por
                      categoria.
                    </p>
                  </div>
                </TabsContent>
              </Tabs>

              <div className="mt-8 flex justify-end gap-3 border-t pt-6">
                <Button type="button" variant="outline" onClick={() => router.push("/cadastros/secoes")}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                  <Save className="mr-2 h-4 w-4" />
                  {loading ? "Salvando..." : "Atualizar"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
