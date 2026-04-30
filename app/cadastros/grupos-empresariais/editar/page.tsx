"use client"

import type React from "react"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft, Save } from "lucide-react"
import Link from "next/link"
import { createBrowserClient } from "@/lib/supabase-browser"

function EditarGrupoEmpresarialContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get("id")
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    codigo: "",
    nome: "",
  })

  useEffect(() => {
    if (id) {
      fetchGrupo()
    }
  }, [id])

  const fetchGrupo = async () => {
    const supabase = createBrowserClient()
    const { data, error } = await supabase.from("grupos_empresariais").select("*").eq("id", id).single()

    if (error) {
      console.error("Erro ao buscar grupo:", error)
      return
    }

    if (data) {
      setFormData({
        codigo: data.codigo.toString(),
        nome: data.nome,
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const supabase = createBrowserClient()

      const { error } = await supabase
        .from("grupos_empresariais")
        .update({
          codigo: Number.parseInt(formData.codigo),
          nome: formData.nome.toUpperCase(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error

      router.push("/cadastros/grupos-empresariais")
      router.refresh()
    } catch (error) {
      console.error("Erro ao atualizar grupo empresarial:", error)
      alert("Erro ao atualizar grupo empresarial. Verifique os dados e tente novamente.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/cadastros/grupos-empresariais">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Editar Grupo Empresarial</h1>
          <p className="text-muted-foreground mt-1">Atualize os dados do grupo empresarial</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Tabs defaultValue="manutencao" className="space-y-4">
          <TabsList>
            <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
            <TabsTrigger value="ordem">Ordem</TabsTrigger>
            <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
          </TabsList>

          <TabsContent value="manutencao">
            <Card className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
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

              <div>
                <Label htmlFor="nome">Nome do Grupo Empresarial</Label>
                <Input
                  id="nome"
                  required
                  value={formData.nome}
                  onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                  placeholder="Digite o nome do grupo"
                />
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="ordem">
            <Card className="p-6">
              <p className="text-muted-foreground">Configurações de ordenação</p>
            </Card>
          </TabsContent>

          <TabsContent value="relatorios">
            <Card className="p-6">
              <p className="text-muted-foreground">Configurações de relatórios</p>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-4 mt-6">
          <Link href="/cadastros/grupos-empresariais">
            <Button type="button" variant="outline">
              Cancelar
            </Button>
          </Link>
          <Button type="submit" disabled={loading}>
            <Save className="h-4 w-4 mr-2" />
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function EditarGrupoEmpresarialPage() {
  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <EditarGrupoEmpresarialContent />
    </Suspense>
  )
}
