"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { ArrowLeft, Plus, Edit2, Trash2, Save, Percent, Tag } from "lucide-react"
import Link from "next/link"

interface TabelaFlutuante {
  id: string
  letra: string
  descricao: string
  percentual_acrescimo: number
  ativo: boolean
}

export default function TabelasFlutuantesPage() {
  const supabase = createClient()
  const { toast } = useToast()
  
  const [tabelas, setTabelas] = useState<TabelaFlutuante[]>([])
  const [loading, setLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState("")
  
  const [showDialog, setShowDialog] = useState(false)
  const [editando, setEditando] = useState<TabelaFlutuante | null>(null)
  const [form, setForm] = useState({
    letra: "",
    descricao: "",
    percentual_acrescimo: 0,
    ativo: true
  })

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    setLoading(true)
    
    // Buscar empresa do usuario
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: usuario } = await supabase
        .from("usuarios")
        .select("empresa_id")
        .eq("id", user.id)
        .single()
      
      if (usuario?.empresa_id) {
        setEmpresaId(usuario.empresa_id)
        
        // Buscar tabelas
        const { data: tabelasData } = await supabase
          .from("tabelas_precos_flutuantes")
          .select("*")
          .eq("empresa_id", usuario.empresa_id)
          .order("letra")
        
        setTabelas(tabelasData || [])
      }
    }
    
    setLoading(false)
  }

  function abrirNova() {
    setEditando(null)
    setForm({
      letra: "",
      descricao: "",
      percentual_acrescimo: 0,
      ativo: true
    })
    setShowDialog(true)
  }

  function abrirEditar(tabela: TabelaFlutuante) {
    setEditando(tabela)
    setForm({
      letra: tabela.letra,
      descricao: tabela.descricao,
      percentual_acrescimo: tabela.percentual_acrescimo,
      ativo: tabela.ativo
    })
    setShowDialog(true)
  }

  async function salvar() {
    if (!form.letra) {
      toast({ title: "Erro", description: "Informe a letra da tabela", variant: "destructive" })
      return
    }

    try {
      if (editando) {
        const { error } = await supabase
          .from("tabelas_precos_flutuantes")
          .update({
            letra: form.letra.toUpperCase(),
            descricao: form.descricao,
            percentual_acrescimo: form.percentual_acrescimo,
            ativo: form.ativo,
            updated_at: new Date().toISOString()
          })
          .eq("id", editando.id)
        
        if (error) throw error
        toast({ title: "Sucesso", description: "Tabela atualizada!" })
      } else {
        const { error } = await supabase
          .from("tabelas_precos_flutuantes")
          .insert({
            empresa_id: empresaId,
            letra: form.letra.toUpperCase(),
            descricao: form.descricao,
            percentual_acrescimo: form.percentual_acrescimo,
            ativo: form.ativo
          })
        
        if (error) throw error
        toast({ title: "Sucesso", description: "Tabela criada!" })
      }
      
      setShowDialog(false)
      carregarDados()
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }
  }

  async function excluir(id: string) {
    if (!confirm("Deseja realmente excluir esta tabela?")) return
    
    try {
      await supabase.from("tabelas_precos_flutuantes").delete().eq("id", id)
      toast({ title: "Sucesso", description: "Tabela excluida!" })
      carregarDados()
    } catch (error: any) {
      toast({ title: "Erro", description: error.message, variant: "destructive" })
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Voltar
              </Button>
            </Link>
            <div>
              <h1 className="text-lg font-semibold">Tabelas de Precos Flutuantes</h1>
              <p className="text-xs text-muted-foreground">
                Gerencie as tabelas de acrescimo para vendedores (A, B, C, D...)
              </p>
            </div>
          </div>
          <Button onClick={abrirNova}>
            <Plus className="h-4 w-4 mr-1" />
            Nova Tabela
          </Button>
        </div>
      </div>

      {/* Conteudo */}
      <div className="p-4 max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5" />
              Tabelas Cadastradas
            </CardTitle>
            <CardDescription>
              As tabelas flutuantes permitem aplicar acrescimos sobre o preco de venda.
              A diferenca entre a tabela usada e a tabela A gera credito para o vendedor.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center py-8 text-muted-foreground">Carregando...</p>
            ) : tabelas.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">Nenhuma tabela cadastrada</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">Letra</TableHead>
                    <TableHead>Descricao</TableHead>
                    <TableHead className="w-32 text-center">Acrescimo</TableHead>
                    <TableHead className="w-24 text-center">Status</TableHead>
                    <TableHead className="w-28 text-right">Acoes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tabelas.map((tabela) => (
                    <TableRow key={tabela.id}>
                      <TableCell>
                        <Badge 
                          variant={tabela.letra === "A" ? "default" : "secondary"}
                          className="text-lg font-bold"
                        >
                          {tabela.letra}
                        </Badge>
                      </TableCell>
                      <TableCell>{tabela.descricao}</TableCell>
                      <TableCell className="text-center">
                        <span className={`font-medium ${tabela.percentual_acrescimo > 0 ? "text-green-600" : ""}`}>
                          {tabela.percentual_acrescimo > 0 && "+"}
                          {tabela.percentual_acrescimo}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={tabela.ativo ? "default" : "secondary"}>
                          {tabela.ativo ? "Ativo" : "Inativo"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => abrirEditar(tabela)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        {tabela.letra !== "A" && (
                          <Button 
                            variant="ghost" 
                            size="sm"
                            className="text-red-600"
                            onClick={() => excluir(tabela.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Card explicativo */}
        <Card className="mt-4 bg-blue-50/50 border-blue-200">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <Percent className="h-4 w-4 text-blue-600" />
              Como funciona o sistema de creditos
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <p>
              <strong>1.</strong> O cliente tem uma tabela padrao (ex: A) cadastrada em seu perfil.
            </p>
            <p>
              <strong>2.</strong> Se o vendedor usar uma tabela diferente (ex: B com 4% de acrescimo), 
              o sistema calcula a diferenca.
            </p>
            <p>
              <strong>3.</strong> Apos a emissao da nota fiscal, a diferenca e creditada 
              automaticamente no saldo do vendedor.
            </p>
            <p>
              <strong>4.</strong> O vendedor pode usar esse saldo como desconto em qualquer cliente.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Dialog Nova/Editar */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editando ? "Editar Tabela" : "Nova Tabela"}
            </DialogTitle>
            <DialogDescription>
              Configure os dados da tabela de precos flutuante
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Letra *</Label>
                <Input
                  value={form.letra}
                  onChange={(e) => setForm({ ...form, letra: e.target.value.toUpperCase().slice(0, 2) })}
                  placeholder="Ex: A, B, C"
                  maxLength={2}
                  className="text-center text-lg font-bold"
                />
              </div>
              <div className="space-y-2">
                <Label>Percentual de Acrescimo (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.percentual_acrescimo}
                  onChange={(e) => setForm({ ...form, percentual_acrescimo: parseFloat(e.target.value) || 0 })}
                  placeholder="Ex: 4.00"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label>Descricao</Label>
              <Input
                value={form.descricao}
                onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                placeholder="Ex: Tabela B - 4% acrescimo"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <Switch
                checked={form.ativo}
                onCheckedChange={(v) => setForm({ ...form, ativo: v })}
              />
              <Label>Tabela ativa</Label>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={salvar}>
              <Save className="h-4 w-4 mr-1" />
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
