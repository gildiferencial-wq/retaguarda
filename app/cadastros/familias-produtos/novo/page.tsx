"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { ArrowLeft, Save } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase-browser"

export default function NovaFamiliaProdutosPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    codigo: "",
    descricao: "",
    ordem: "0",
    ativo: true,
  })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!formData.codigo || !formData.descricao) {
      alert("Preencha todos os campos obrigatórios")
      return
    }

    try {
      setLoading(true)
      const supabase = createBrowserClient()

      const { error } = await supabase.from("familias_produtos").insert([
        {
          codigo: Number.parseInt(formData.codigo),
          descricao: formData.descricao.toUpperCase(),
          ordem: Number.parseInt(formData.ordem),
          ativo: formData.ativo,
        },
      ])

      if (error) throw error

      alert("Família de produtos cadastrada com sucesso!")
      router.push("/cadastros/familias-produtos")
    } catch (error: any) {
      console.error("Erro ao cadastrar família:", error)
      alert(error.message || "Erro ao cadastrar família de produtos")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="outline" size="icon" onClick={() => router.push("/cadastros/familias-produtos")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold">Nova Família de Produtos</h1>
          <p className="text-muted-foreground">Cadastre uma nova família para gerenciar preços em lote</p>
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
          <Button type="submit" disabled={loading}>
            <Save className="h-4 w-4 mr-2" />
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  )
}
