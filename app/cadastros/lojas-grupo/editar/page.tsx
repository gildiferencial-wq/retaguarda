"use client"

import type React from "react"

import { useState, useEffect, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Store, ArrowLeft } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createBrowserClient } from "@/lib/supabase-browser"
import Link from "next/link"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

function EditarLojaForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = searchParams.get("id")
  const supabase = createBrowserClient()

  const [tabelasPrecos, setTabelasPrecos] = useState<any[]>([])
  const [formData, setFormData] = useState({
    codigo: "",
    nome: "",
    tabela_preco_id: "",
    endereco: "",
    numero: "",
    bairro: "",
    cidade: "",
    estado: "",
    cep: "",
    telefone: "",
    email: "",
    ativo: true,
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (id) {
      fetchLoja()
      fetchTabelasPrecos()
    }
  }, [id])

  const fetchLoja = async () => {
    const { data } = await supabase.from("lojas_grupo").select("*").eq("id", id).single()

    if (data) {
      setFormData({
        codigo: data.codigo.toString(),
        nome: data.nome,
        tabela_preco_id: data.tabela_preco_id?.toString() || "",
        endereco: data.endereco || "",
        numero: data.numero || "",
        bairro: data.bairro || "",
        cidade: data.cidade || "",
        estado: data.estado || "",
        cep: data.cep || "",
        telefone: data.telefone || "",
        email: data.email || "",
        ativo: data.ativo,
      })
    }
  }

  const fetchTabelasPrecos = async () => {
    const { data } = await supabase.from("tabelas_precos").select("*").eq("ativo", true).order("codigo")

    if (data) setTabelasPrecos(data)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { error } = await supabase
        .from("lojas_grupo")
        .update({
          codigo: Number.parseInt(formData.codigo),
          nome: formData.nome,
          tabela_preco_id: formData.tabela_preco_id ? Number.parseInt(formData.tabela_preco_id) : null,
          endereco: formData.endereco,
          numero: formData.numero,
          bairro: formData.bairro,
          cidade: formData.cidade,
          estado: formData.estado,
          cep: formData.cep,
          telefone: formData.telefone,
          email: formData.email,
          ativo: formData.ativo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)

      if (error) throw error

      router.push("/cadastros/lojas-grupo")
    } catch (error) {
      console.error("Erro ao atualizar loja:", error)
      alert("Erro ao atualizar loja")
    } finally {
      setLoading(false)
    }
  }

  return (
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
              <Label htmlFor="nome">Loja do Grupo</Label>
              <Input
                id="nome"
                required
                value={formData.nome}
                onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="tabela_preco">Tabela de Preços</Label>
              <Select
                value={formData.tabela_preco_id}
                onValueChange={(value) => setFormData({ ...formData, tabela_preco_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione uma tabela de preços" />
                </SelectTrigger>
                <SelectContent>
                  {tabelasPrecos.map((tabela) => (
                    <SelectItem key={tabela.id} value={tabela.id.toString()}>
                      {tabela.codigo} - {tabela.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-2">
                <Label htmlFor="endereco">Endereço</Label>
                <Input
                  id="endereco"
                  value={formData.endereco}
                  onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="numero">Número</Label>
                <Input
                  id="numero"
                  value={formData.numero}
                  onChange={(e) => setFormData({ ...formData, numero: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="bairro">Bairro</Label>
                <Input
                  id="bairro"
                  value={formData.bairro}
                  onChange={(e) => setFormData({ ...formData, bairro: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cidade">Cidade</Label>
                <Input
                  id="cidade"
                  value={formData.cidade}
                  onChange={(e) => setFormData({ ...formData, cidade: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="estado">Estado</Label>
                <Input
                  id="estado"
                  value={formData.estado}
                  onChange={(e) => setFormData({ ...formData, estado: e.target.value })}
                  maxLength={2}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="cep">CEP</Label>
                <Input
                  id="cep"
                  value={formData.cep}
                  onChange={(e) => setFormData({ ...formData, cep: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telefone">Telefone</Label>
                <Input
                  id="telefone"
                  value={formData.telefone}
                  onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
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
          <Link href="/cadastros/lojas-grupo">Cancelar</Link>
        </Button>
        <Button type="submit" disabled={loading}>
          {loading ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  )
}

export default function EditarLojaPage() {
  return (
    <div className="min-h-screen bg-background p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild>
            <Link href="/cadastros/lojas-grupo">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Store className="h-8 w-8" />
              Editar Loja do Grupo
            </h1>
          </div>
        </div>

        <Suspense fallback={<div>Carregando...</div>}>
          <EditarLojaForm />
        </Suspense>
      </div>
    </div>
  )
}
