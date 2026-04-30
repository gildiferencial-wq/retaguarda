"use client"

import { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Plus, Pencil, Trash2, Save, X, Tags } from "lucide-react"
import { toast } from "sonner"

interface Tipo {
  id: string
  codigo: string
  nome: string
  tipo: "CLIENTE" | "FORNECEDOR" | "AMBOS"
  ativo: boolean
}

interface TiposClienteFornecedorDialogProps {
  open: boolean
  onClose: () => void
  empresaId: string
  filtroTipo?: "CLIENTE" | "FORNECEDOR" | "AMBOS" // Filtrar por tipo
  onTipoAdicionado?: () => void
}

type TipoClassificacao = "CLIENTE" | "FORNECEDOR" | "AMBOS"

export function TiposClienteFornecedorDialog({
  open,
  onClose,
  empresaId,
  filtroTipo,
  onTipoAdicionado
}: TiposClienteFornecedorDialogProps) {
  const [tipos, setTipos] = useState<Tipo[]>([])
  const [loading, setLoading] = useState(true)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [novoTipo, setNovoTipo] = useState<{ codigo: string; nome: string; tipo: TipoClassificacao }>({
    codigo: "",
    nome: "",
    tipo: filtroTipo || "AMBOS",
  })
  const [editForm, setEditForm] = useState<{ codigo: string; nome: string; tipo: TipoClassificacao }>({
    codigo: "",
    nome: "",
    tipo: "AMBOS",
  })
  const [adicionando, setAdicionando] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    if (open) {
      carregarTipos()
    }
  }, [open, empresaId])

  async function carregarTipos() {
    setLoading(true)
    let query = supabase
      .from("tipos_cliente_fornecedor")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("codigo")

    // Filtrar por tipo se especificado
    if (filtroTipo && filtroTipo !== "AMBOS") {
      query = query.or(`tipo.eq.${filtroTipo},tipo.eq.AMBOS`)
    }

    const { data, error } = await query

    if (error) {
      toast.error("Erro ao carregar tipos")
    } else {
      setTipos(data || [])
    }
    setLoading(false)
  }

  async function adicionarTipo() {
    if (!novoTipo.codigo.trim() || !novoTipo.nome.trim()) {
      toast.error("Preencha código e nome")
      return
    }

    const { error } = await supabase.from("tipos_cliente_fornecedor").insert({
      empresa_id: empresaId,
      codigo: novoTipo.codigo.trim(),
      nome: novoTipo.nome.trim(),
      tipo: novoTipo.tipo,
      ativo: true
    })

    if (error) {
      toast.error("Erro ao adicionar tipo")
    } else {
      toast.success("Tipo adicionado com sucesso")
      setNovoTipo({ codigo: "", nome: "", tipo: filtroTipo || "AMBOS" })
      setAdicionando(false)
      carregarTipos()
      onTipoAdicionado?.()
    }
  }

  async function salvarEdicao(id: string) {
    if (!editForm.codigo.trim() || !editForm.nome.trim()) {
      toast.error("Preencha código e nome")
      return
    }

    const { error } = await supabase
      .from("tipos_cliente_fornecedor")
      .update({
        codigo: editForm.codigo.trim(),
        nome: editForm.nome.trim(),
        tipo: editForm.tipo
      })
      .eq("id", id)

    if (error) {
      toast.error("Erro ao atualizar tipo")
    } else {
      toast.success("Tipo atualizado com sucesso")
      setEditandoId(null)
      carregarTipos()
      onTipoAdicionado?.()
    }
  }

  async function excluirTipo(id: string) {
    if (!confirm("Deseja realmente excluir este tipo?")) return

    const { error } = await supabase
      .from("tipos_cliente_fornecedor")
      .delete()
      .eq("id", id)

    if (error) {
      toast.error("Erro ao excluir tipo. Pode estar em uso.")
    } else {
      toast.success("Tipo excluído com sucesso")
      carregarTipos()
      onTipoAdicionado?.()
    }
  }

  function iniciarEdicao(tipo: Tipo) {
    setEditandoId(tipo.id)
    setEditForm({ codigo: tipo.codigo, nome: tipo.nome, tipo: tipo.tipo })
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tags className="h-5 w-5" />
            Tipos de Cliente/Fornecedor
          </DialogTitle>
          <DialogDescription>
            Gerencie os tipos para categorizar clientes e fornecedores
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Botão Adicionar */}
          {!adicionando && (
            <Button onClick={() => setAdicionando(true)} size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Novo Tipo
            </Button>
          )}

          {/* Formulário de Adicionar */}
          {adicionando && (
            <div className="border rounded-lg p-4 bg-muted/30 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label>Código</Label>
                  <Input
                    value={novoTipo.codigo}
                    onChange={(e) => setNovoTipo({ ...novoTipo, codigo: e.target.value })}
                    placeholder="Ex: 01"
                  />
                </div>
                <div>
                  <Label>Nome</Label>
                  <Input
                    value={novoTipo.nome}
                    onChange={(e) => setNovoTipo({ ...novoTipo, nome: e.target.value })}
                    placeholder="Ex: Atacadista"
                  />
                </div>
                <div>
                  <Label>Aplicar a</Label>
                  <select
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                    value={novoTipo.tipo}
                    onChange={(e) => setNovoTipo({ ...novoTipo, tipo: e.target.value as any })}
                  >
                    <option value="AMBOS">Ambos</option>
                    <option value="CLIENTE">Somente Clientes</option>
                    <option value="FORNECEDOR">Somente Fornecedores</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={adicionarTipo} size="sm">
                  <Save className="h-4 w-4 mr-2" />
                  Salvar
                </Button>
                <Button variant="outline" size="sm" onClick={() => setAdicionando(false)}>
                  <X className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
              </div>
            </div>
          )}

          {/* Tabela de Tipos */}
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead className="w-32">Aplicar a</TableHead>
                  <TableHead className="w-24 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      Carregando...
                    </TableCell>
                  </TableRow>
                ) : tipos.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                      Nenhum tipo cadastrado
                    </TableCell>
                  </TableRow>
                ) : (
                  tipos.map((tipo) => (
                    <TableRow key={tipo.id}>
                      {editandoId === tipo.id ? (
                        <>
                          <TableCell>
                            <Input
                              value={editForm.codigo}
                              onChange={(e) => setEditForm({ ...editForm, codigo: e.target.value })}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              value={editForm.nome}
                              onChange={(e) => setEditForm({ ...editForm, nome: e.target.value })}
                              className="h-8"
                            />
                          </TableCell>
                          <TableCell>
                            <select
                              className="w-full h-8 rounded-md border border-input bg-background px-2 text-sm"
                              value={editForm.tipo}
                              onChange={(e) => setEditForm({ ...editForm, tipo: e.target.value as any })}
                            >
                              <option value="AMBOS">Ambos</option>
                              <option value="CLIENTE">Clientes</option>
                              <option value="FORNECEDOR">Fornecedores</option>
                            </select>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => salvarEdicao(tipo.id)}>
                                <Save className="h-4 w-4 text-green-600" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditandoId(null)}>
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell className="font-mono">{tipo.codigo}</TableCell>
                          <TableCell>{tipo.nome}</TableCell>
                          <TableCell>
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              tipo.tipo === "CLIENTE" ? "bg-blue-100 text-blue-700" :
                              tipo.tipo === "FORNECEDOR" ? "bg-purple-100 text-purple-700" :
                              "bg-gray-100 text-gray-700"
                            }`}>
                              {tipo.tipo === "CLIENTE" ? "Clientes" :
                               tipo.tipo === "FORNECEDOR" ? "Fornecedores" : "Ambos"}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => iniciarEdicao(tipo)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => excluirTipo(tipo.id)}>
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
