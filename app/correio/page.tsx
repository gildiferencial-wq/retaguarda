"use client"

import { useState, useEffect } from "react"
import { PageLayout } from "@/components/layout/page-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  Mail, 
  Users, 
  Plus, 
  Search, 
  MessageSquare,
  UserPlus,
  Settings,
  Trash2,
  Edit,
  MoreVertical
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"

interface Grupo {
  id: string
  titulo: string
  criador_id: string
  created_at: string
  correio_participantes: Array<{
    operador_id: string
    papel: string
    operadores: {
      id: string
      nome: string
      avatar_url?: string
    }
  }>
}

interface Operador {
  id: string
  nome: string
  email?: string
  avatar_url?: string
  ativo: boolean
}

export default function CorreioPage() {
  const [operadorId, setOperadorId] = useState<string | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [grupos, setGrupos] = useState<Grupo[]>([])
  const [operadores, setOperadores] = useState<Operador[]>([])
  const [busca, setBusca] = useState("")
  const [loading, setLoading] = useState(true)
  const [showNovoGrupo, setShowNovoGrupo] = useState(false)
  const [showEditarGrupo, setShowEditarGrupo] = useState(false)
  const [grupoSelecionado, setGrupoSelecionado] = useState<Grupo | null>(null)
  const [nomeGrupo, setNomeGrupo] = useState("")
  const [participantesSelecionados, setParticipantesSelecionados] = useState<string[]>([])
  const [salvando, setSalvando] = useState(false)

  const supabase = createClient()

  // Carregar dados iniciais
  useEffect(() => {
    const carregarDados = async () => {
      try {
        const operadorStr = localStorage.getItem("operador")
        if (!operadorStr) return

        const operador = JSON.parse(operadorStr)
        setOperadorId(operador.id)
        setEmpresaId(operador.empresa_id)

        // Carregar grupos
        const gruposRes = await fetch(`/api/correio/grupos?empresa_id=${operador.empresa_id}`)
        const gruposData = await gruposRes.json()
        if (Array.isArray(gruposData)) {
          setGrupos(gruposData)
        }

        // Carregar operadores
        const { data: operadoresData } = await supabase
          .from("operadores")
          .select("id, nome, email, avatar_url, ativo")
          .eq("empresa_id", operador.empresa_id)
          .eq("ativo", true)
          .order("nome")

        setOperadores(operadoresData || [])
      } catch (error) {
        console.error("Erro ao carregar dados:", error)
      } finally {
        setLoading(false)
      }
    }

    carregarDados()
  }, [supabase])

  const gruposFiltrados = grupos.filter(g =>
    g.titulo.toLowerCase().includes(busca.toLowerCase())
  )

  const criarGrupo = async () => {
    if (!nomeGrupo.trim() || !empresaId || !operadorId) return

    setSalvando(true)
    try {
      const res = await fetch("/api/correio/grupos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaId,
          criador_id: operadorId,
          titulo: nomeGrupo,
          participantes_ids: participantesSelecionados
        })
      })

      const data = await res.json()
      if (data.id) {
        // Recarregar grupos
        const gruposRes = await fetch(`/api/correio/grupos?empresa_id=${empresaId}`)
        const gruposData = await gruposRes.json()
        if (Array.isArray(gruposData)) {
          setGrupos(gruposData)
        }
        setShowNovoGrupo(false)
        setNomeGrupo("")
        setParticipantesSelecionados([])
      }
    } catch (error) {
      console.error("Erro ao criar grupo:", error)
    } finally {
      setSalvando(false)
    }
  }

  const atualizarGrupo = async () => {
    if (!grupoSelecionado || !nomeGrupo.trim()) return

    setSalvando(true)
    try {
      // Descobrir quem adicionar e quem remover
      const participantesAtuais = grupoSelecionado.correio_participantes.map(p => p.operador_id)
      const adicionar = participantesSelecionados.filter(id => !participantesAtuais.includes(id))
      const remover = participantesAtuais.filter(id => !participantesSelecionados.includes(id) && id !== operadorId)

      await fetch("/api/correio/grupos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          grupo_id: grupoSelecionado.id,
          titulo: nomeGrupo,
          adicionar_participantes: adicionar,
          remover_participantes: remover
        })
      })

      // Recarregar grupos
      const gruposRes = await fetch(`/api/correio/grupos?empresa_id=${empresaId}`)
      const gruposData = await gruposRes.json()
      if (Array.isArray(gruposData)) {
        setGrupos(gruposData)
      }
      setShowEditarGrupo(false)
      setGrupoSelecionado(null)
      setNomeGrupo("")
      setParticipantesSelecionados([])
    } catch (error) {
      console.error("Erro ao atualizar grupo:", error)
    } finally {
      setSalvando(false)
    }
  }

  const abrirEditarGrupo = (grupo: Grupo) => {
    setGrupoSelecionado(grupo)
    setNomeGrupo(grupo.titulo)
    setParticipantesSelecionados(grupo.correio_participantes.map(p => p.operador_id))
    setShowEditarGrupo(true)
  }

  return (
    <PageLayout 
      title="Correio Interno" 
      subtitle="Gerencie grupos e mensagens internas"
      icon={<Mail className="h-6 w-6" />}
    >
      <Tabs defaultValue="grupos" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="grupos">
              <Users className="h-4 w-4 mr-2" />
              Grupos
            </TabsTrigger>
            <TabsTrigger value="operadores">
              <MessageSquare className="h-4 w-4 mr-2" />
              Operadores
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        <TabsContent value="grupos">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Grupos de Mensagens</CardTitle>
                <CardDescription>
                  Crie e gerencie grupos para enviar mensagens para varios operadores
                </CardDescription>
              </div>
              <Button onClick={() => setShowNovoGrupo(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Novo Grupo
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : gruposFiltrados.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>Nenhum grupo criado ainda</p>
                  <p className="text-sm">Crie um grupo para enviar mensagens em massa</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {gruposFiltrados.map((grupo) => (
                    <Card key={grupo.id} className="hover:shadow-md transition-shadow">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <Users className="h-5 w-5 text-primary" />
                            </div>
                            <div>
                              <CardTitle className="text-base">{grupo.titulo}</CardTitle>
                              <CardDescription>
                                {grupo.correio_participantes.length} participantes
                              </CardDescription>
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => abrirEditarGrupo(grupo)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => abrirEditarGrupo(grupo)}>
                                <UserPlus className="h-4 w-4 mr-2" />
                                Gerenciar Participantes
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="flex -space-x-2">
                          {grupo.correio_participantes.slice(0, 5).map((p) => (
                            <Avatar key={p.operador_id} className="h-8 w-8 border-2 border-background">
                              <AvatarImage src={p.operadores?.avatar_url || undefined} />
                              <AvatarFallback className="text-xs">
                                {p.operadores?.nome?.substring(0, 2).toUpperCase() || "??"}
                              </AvatarFallback>
                            </Avatar>
                          ))}
                          {grupo.correio_participantes.length > 5 && (
                            <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs border-2 border-background">
                              +{grupo.correio_participantes.length - 5}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="operadores">
          <Card>
            <CardHeader>
              <CardTitle>Operadores</CardTitle>
              <CardDescription>
                Lista de operadores disponiveis para mensagens
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {operadores.map((op) => (
                    <div 
                      key={op.id}
                      className="flex items-center gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={op.avatar_url || undefined} />
                        <AvatarFallback>
                          {op.nome.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-medium">{op.nome}</p>
                        {op.email && (
                          <p className="text-sm text-muted-foreground">{op.email}</p>
                        )}
                      </div>
                      <Badge variant={op.ativo ? "default" : "secondary"}>
                        {op.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Novo Grupo */}
      <Dialog open={showNovoGrupo} onOpenChange={setShowNovoGrupo}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo Grupo</DialogTitle>
            <DialogDescription>
              Crie um grupo para enviar mensagens para varios operadores
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nome-grupo">Nome do Grupo</Label>
              <Input
                id="nome-grupo"
                placeholder="Ex: Equipe de Vendas"
                value={nomeGrupo}
                onChange={(e) => setNomeGrupo(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Participantes</Label>
              <ScrollArea className="h-[200px] border rounded-lg p-2">
                <div className="space-y-2">
                  {operadores.filter(op => op.id !== operadorId).map((op) => (
                    <label
                      key={op.id}
                      className="flex items-center gap-3 p-2 rounded hover:bg-muted/50 cursor-pointer"
                    >
                      <Checkbox
                        checked={participantesSelecionados.includes(op.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setParticipantesSelecionados(prev => [...prev, op.id])
                          } else {
                            setParticipantesSelecionados(prev => prev.filter(id => id !== op.id))
                          }
                        }}
                      />
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={op.avatar_url || undefined} />
                        <AvatarFallback>{op.nome.substring(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="flex-1">{op.nome}</span>
                    </label>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowNovoGrupo(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={criarGrupo}
              disabled={salvando || !nomeGrupo.trim()}
            >
              {salvando ? "Criando..." : "Criar Grupo"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Editar Grupo */}
      <Dialog open={showEditarGrupo} onOpenChange={setShowEditarGrupo}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar Grupo</DialogTitle>
            <DialogDescription>
              Altere o nome ou gerencie os participantes do grupo
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nome-grupo-edit">Nome do Grupo</Label>
              <Input
                id="nome-grupo-edit"
                value={nomeGrupo}
                onChange={(e) => setNomeGrupo(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Participantes</Label>
              <ScrollArea className="h-[200px] border rounded-lg p-2">
                <div className="space-y-2">
                  {operadores.map((op) => (
                    <label
                      key={op.id}
                      className="flex items-center gap-3 p-2 rounded hover:bg-muted/50 cursor-pointer"
                    >
                      <Checkbox
                        checked={participantesSelecionados.includes(op.id)}
                        disabled={op.id === operadorId}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setParticipantesSelecionados(prev => [...prev, op.id])
                          } else {
                            setParticipantesSelecionados(prev => prev.filter(id => id !== op.id))
                          }
                        }}
                      />
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={op.avatar_url || undefined} />
                        <AvatarFallback>{op.nome.substring(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <span className="flex-1">{op.nome}</span>
                      {op.id === operadorId && (
                        <Badge variant="secondary">Voce</Badge>
                      )}
                    </label>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowEditarGrupo(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={atualizarGrupo}
              disabled={salvando || !nomeGrupo.trim()}
            >
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PageLayout>
  )
}
