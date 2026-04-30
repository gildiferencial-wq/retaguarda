"use client"

import type React from "react"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase-browser"

interface Grupo {
  id: number
  codigo: number
  descricao: string
}

interface Secao {
  id: string
  codigo: number
  descricao: string
}

function EditarSubgrupoForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get("id")
  const [loading, setLoading] = useState(false)
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const [secoes, setSecoes] = useState<Secao[]>([])
  const [formData, setFormData] = useState({
    codigo: "",
    descricao: "",
    grupo_id: "",
    secao_id: "",
    ativo: true,
    gerar_botao_comanda: false,
    cor_botao_comanda: "#3b82f6",
  })

  useEffect(() => {
    if (id) {
      fetchSubgrupo()
      fetchGrupos()
      fetchSecoes()
    }
  }, [id])

  const fetchSubgrupo = async () => {
    try {
      const supabase = createBrowserClient()
      const { data, error } = await supabase.from("subgrupos").select("*").eq("id", id).single()

      if (error) throw error
      if (data) {
        setFormData({
          codigo: data.codigo.toString(),
          descricao: data.descricao,
          grupo_id: data.grupo_id?.toString() || "",
          secao_id: data.secao_id?.toString() || "",
          ativo: data.ativo,
          gerar_botao_comanda: data.gerar_botao_comanda || false,
          cor_botao_comanda: data.cor_botao_comanda || "#3b82f6",
        })
      }
    } catch (error: any) {
      alert("Erro ao carregar subgrupo: " + error.message)
      router.back()
    }
  }

  const fetchGrupos = async () => {
    try {
      const supabase = createBrowserClient()
      
      // Buscar empresa_id do usuário logado
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      
      if (!companyUser?.empresa_id) return
      
      const { data } = await supabase
        .from("grupos")
        .select("*")
        .eq("empresa_id", companyUser.empresa_id)
        .eq("ativo", true)
        .order("descricao")
      setGrupos(data || [])
    } catch (error) {
      console.error("Erro ao buscar grupos:", error)
    }
  }

  const fetchSecoes = async () => {
    try {
      const supabase = createBrowserClient()
      
      // Buscar empresa_id do usuário logado
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()
      
      if (!companyUser?.empresa_id) return
      
      const { data } = await supabase
        .from("secoes")
        .select("*")
        .eq("empresa_id", companyUser.empresa_id)
        .eq("ativo", true)
        .order("descricao")
      setSecoes(data || [])
    } catch (error) {
      console.error("Erro ao buscar seções:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const supabase = createBrowserClient()
      const { error } = await supabase
        .from("subgrupos")
        .update({
          codigo: Number.parseInt(formData.codigo),
          descricao: formData.descricao,
          grupo_id: formData.grupo_id ? Number.parseInt(formData.grupo_id) : null,
          secao_id: formData.secao_id || null,
          ativo: formData.ativo,
          gerar_botao_comanda: formData.gerar_botao_comanda,
          cor_botao_comanda: formData.cor_botao_comanda,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error

      alert("SubGrupo atualizado com sucesso!")
      router.push("/cadastros/subgrupos")
    } catch (error: any) {
      alert("Erro ao atualizar subgrupo: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold text-foreground">Editar SubGrupo</h1>
          <p className="text-muted-foreground">Atualizar dados do subgrupo</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Tabs defaultValue="manutencao" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
            <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
          </TabsList>

          <TabsContent value="manutencao">
            <Card className="p-6">
              <div className="space-y-4">
                <div className="grid grid-cols-4 gap-4">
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
                  <Label htmlFor="descricao">Descrição do SubGrupo</Label>
                  <Input
                    id="descricao"
                    required
                    value={formData.descricao}
                    onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="grupo">Grupo</Label>
                    <select
                      id="grupo"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.grupo_id}
                      onChange={(e) => setFormData({ ...formData, grupo_id: e.target.value })}
                    >
                      <option value="">Selecione um grupo</option>
                      {grupos.map((grupo) => (
                        <option key={grupo.id} value={grupo.id}>
                          {grupo.codigo} - {grupo.descricao}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="secao">Seção</Label>
                    <select
                      id="secao"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.secao_id}
                      onChange={(e) => setFormData({ ...formData, secao_id: e.target.value })}
                    >
                      <option value="">Selecione uma seção</option>
                      {secoes.map((secao) => (
                        <option key={secao.id} value={secao.id}>
                          {secao.codigo} - {secao.descricao}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="ativo"
                    checked={formData.ativo}
                    onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
                  />
                  <Label htmlFor="ativo">Ativo</Label>
                </div>

                {/* Configuracoes da Comanda */}
                <div className="border-t pt-4 mt-4">
                  <h3 className="text-sm font-semibold mb-3 text-muted-foreground">Configuracoes da Tela de Comanda</h3>
                  
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="gerar_botao_comanda"
                        checked={formData.gerar_botao_comanda}
                        onChange={(e) => setFormData({ ...formData, gerar_botao_comanda: e.target.checked })}
                      />
                      <Label htmlFor="gerar_botao_comanda">Gerar Botao na Tela de Comanda</Label>
                    </div>

                    {formData.gerar_botao_comanda && (
                      <div className="flex items-center gap-2">
                        <Label htmlFor="cor_botao_comanda">Cor do Botao:</Label>
                        <input
                          type="color"
                          id="cor_botao_comanda"
                          value={formData.cor_botao_comanda}
                          onChange={(e) => setFormData({ ...formData, cor_botao_comanda: e.target.value })}
                          className="w-10 h-10 rounded border cursor-pointer"
                        />
                        <span className="text-sm text-muted-foreground">{formData.cor_botao_comanda}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="relatorios">
            <Card className="p-6">
              <p className="text-muted-foreground">Configurações de relatórios em desenvolvimento</p>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 mt-6">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            Cancelar
          </Button>
          <Button type="submit" disabled={loading}>
            {loading ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function EditarSubgrupoPage() {
  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <EditarSubgrupoForm />
    </Suspense>
  )
}
