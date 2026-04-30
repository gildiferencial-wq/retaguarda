"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ArrowLeft } from "lucide-react"
import { createBrowserClient } from "@/lib/supabase-browser"

export default function NovaUnidadePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    codigo: "",
    sigla: "",
    descricao: "",
    tipo_unidade: "QUANTIDADES",
    fator_conversao: "1",
    ordem: "0",
    ativo: true,
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const supabase = createBrowserClient()
      const { error } = await supabase.from("unidades").insert({
        codigo: Number.parseInt(formData.codigo),
        sigla: formData.sigla.toUpperCase(),
        descricao: formData.descricao,
        tipo_unidade: formData.tipo_unidade,
        fator_conversao: Number.parseFloat(formData.fator_conversao),
        ordem: Number.parseInt(formData.ordem),
        ativo: formData.ativo,
      })

      if (error) throw error

      router.push("/cadastros/unidades")
    } catch (error: any) {
      console.error("Erro ao criar unidade:", error)
      alert(error.message || "Erro ao criar unidade")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Link href="/cadastros/unidades">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Nova Unidade de Medida</h1>
          <p className="text-muted-foreground">Cadastre uma nova unidade de medida</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Tabs defaultValue="manutencao" className="w-full">
          <TabsList>
            <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
            <TabsTrigger value="ordem">Ordem</TabsTrigger>
            <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
          </TabsList>

          <TabsContent value="manutencao">
            <Card className="p-6">
              <div className="space-y-6">
                <div className="grid grid-cols-4 gap-4">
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

                  <div className="space-y-2">
                    <Label htmlFor="sigla">Unidade *</Label>
                    <Input
                      id="sigla"
                      value={formData.sigla}
                      onChange={(e) => setFormData({ ...formData, sigla: e.target.value })}
                      maxLength={10}
                      placeholder="Ex: CX"
                      required
                    />
                  </div>

                  <div className="col-span-2 space-y-2">
                    <Label htmlFor="descricao">Descrição da Unidade *</Label>
                    <Input
                      id="descricao"
                      value={formData.descricao}
                      onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                      placeholder="Ex: Caixas"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <Label>Tipos de Unidades</Label>
                    <RadioGroup
                      value={formData.tipo_unidade}
                      onValueChange={(value) => setFormData({ ...formData, tipo_unidade: value })}
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="QUANTIDADES" id="quantidades" />
                        <Label htmlFor="quantidades" className="cursor-pointer">
                          Quantidades
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="PESOS" id="pesos" />
                        <Label htmlFor="pesos" className="cursor-pointer">
                          Pesos
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="MEDIDAS" id="medidas" />
                        <Label htmlFor="medidas" className="cursor-pointer">
                          Medidas
                        </Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="LIQUIDOS" id="liquidos" />
                        <Label htmlFor="liquidos" className="cursor-pointer">
                          Líquidos
                        </Label>
                      </div>
                    </RadioGroup>
                  </div>

                  <div className="space-y-4">
                    <Label>Fator de Conversão</Label>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Label htmlFor="fator" className="w-20">
                          Valor
                        </Label>
                        <Input
                          id="fator"
                          type="number"
                          step="0.0001"
                          value={formData.fator_conversao}
                          onChange={(e) => setFormData({ ...formData, fator_conversao: e.target.value })}
                          className="w-32"
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Fator de Conversão para mesma Unidade
                        <br />
                        Exemplo: Toneladas para Quilos (1000)
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="ordem">
            <Card className="p-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="ordem">Ordem de Exibição</Label>
                  <Input
                    id="ordem"
                    type="number"
                    value={formData.ordem}
                    onChange={(e) => setFormData({ ...formData, ordem: e.target.value })}
                  />
                  <p className="text-sm text-muted-foreground">Define a ordem de exibição nas listagens</p>
                </div>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="relatorios">
            <Card className="p-6">
              <p className="text-muted-foreground">Configurações de relatórios serão adicionadas em breve.</p>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-4 mt-6">
          <Link href="/cadastros/unidades">
            <Button type="button" variant="outline">
              Cancelar
            </Button>
          </Link>
          <Button type="submit" disabled={loading}>
            {loading ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </form>
    </div>
  )
}
