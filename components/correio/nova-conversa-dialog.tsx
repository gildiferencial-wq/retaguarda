"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Search, User, Users } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

interface Usuario {
  id: string
  nome: string
  email?: string
}

interface NovaConversaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  usuarioId: string
  empresaId: string
  onConversaCriada: (conversa: any) => void
}

export function NovaConversaDialog({
  open,
  onOpenChange,
  usuarioId,
  empresaId,
  onConversaCriada
}: NovaConversaDialogProps) {
  const [tab, setTab] = useState<"privada" | "grupo">("privada")
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [busca, setBusca] = useState("")
  const [selecionados, setSelecionados] = useState<string[]>([])
  const [nomeGrupo, setNomeGrupo] = useState("")
  const [loading, setLoading] = useState(false)
  const [criando, setCriando] = useState(false)

  const supabase = createClient()

  // Carregar usuarios da empresa
  useEffect(() => {
    if (!open) return

    const carregarUsuarios = async () => {
      setLoading(true)
      try {
        // Buscar empresa_id de várias fontes possíveis
        let empresaIdFinal = empresaId
        
        // 1. Tentar do operador
        if (!empresaIdFinal) {
          const operadorStr = localStorage.getItem("operador")
          if (operadorStr) {
            try {
              const operador = JSON.parse(operadorStr)
              empresaIdFinal = operador.empresa_id
            } catch (e) {}
          }
        }
        
        // 2. Tentar da licença/administrador
        if (!empresaIdFinal) {
          const licencaStr = localStorage.getItem("licenca")
          if (licencaStr) {
            try {
              const licenca = JSON.parse(licencaStr)
              empresaIdFinal = licenca.empresa_id
            } catch (e) {}
          }
        }
        
        // 3. Tentar empresa diretamente
        if (!empresaIdFinal) {
          const empresaStr = localStorage.getItem("empresa")
          if (empresaStr) {
            try {
              const empresa = JSON.parse(empresaStr)
              empresaIdFinal = empresa.id
            } catch (e) {}
          }
        }

        if (!empresaIdFinal) {
          setUsuarios([])
          setLoading(false)
          return
        }

        // Buscar de DUAS fontes:
        // 1. usuarios_sistema (usuários cadastrados pela empresa)
        const { data: usuariosSistema } = await supabase
          .from("usuarios_sistema")
          .select("id, nome, email")
          .eq("empresa_id", empresaIdFinal)
          .eq("ativo", true)

        // 2. company_users (administradores da empresa - cadastrados na licença)
        const { data: companyUsers } = await supabase
          .from("company_users")
          .select("id, nome, email")
          .eq("empresa_id", empresaIdFinal)
          .eq("ativo", true)

        // Combinar as listas removendo duplicatas por email
        const todosUsuarios: Usuario[] = []
        const emailsAdicionados = new Set<string>()

        // Adicionar usuarios_sistema
        if (usuariosSistema) {
          for (const u of usuariosSistema) {
            if (u.email && !emailsAdicionados.has(u.email.toLowerCase())) {
              todosUsuarios.push({ id: u.id, nome: u.nome, email: u.email })
              emailsAdicionados.add(u.email.toLowerCase())
            }
          }
        }

        // Adicionar company_users (administradores)
        if (companyUsers) {
          for (const u of companyUsers) {
            if (u.email && !emailsAdicionados.has(u.email.toLowerCase())) {
              todosUsuarios.push({ id: u.id, nome: u.nome || "Administrador", email: u.email })
              emailsAdicionados.add(u.email.toLowerCase())
            }
          }
        }

        // Ordenar por nome
        todosUsuarios.sort((a, b) => (a.nome || "").localeCompare(b.nome || ""))
        setUsuarios(todosUsuarios)
      } catch (error) {
        console.error("Erro ao carregar usuarios:", error)
      } finally {
        setLoading(false)
      }
    }

    carregarUsuarios()
  }, [open, empresaId, usuarioId, supabase])

  // Reset ao fechar
  useEffect(() => {
    if (!open) {
      setBusca("")
      setSelecionados([])
      setNomeGrupo("")
      setTab("privada")
    }
  }, [open])

  const usuariosFiltrados = usuarios.filter(u =>
    u.nome?.toLowerCase().includes(busca.toLowerCase()) ||
    u.email?.toLowerCase().includes(busca.toLowerCase())
  )

  const toggleSelecionado = (id: string) => {
    if (tab === "privada") {
      setSelecionados([id])
    } else {
      setSelecionados(prev =>
        prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
      )
    }
  }

  const criarConversa = async () => {
    if (selecionados.length === 0) return
    if (tab === "grupo" && !nomeGrupo.trim()) return

    // Usar empresaIdFinal que pode ter sido obtido do localStorage
    let empresaIdFinal = empresaId
    let criadorIdFinal = usuarioId
    
    // Buscar do operador se não tiver
    if (!criadorIdFinal || !empresaIdFinal) {
      const operadorStr = localStorage.getItem("operador")
      if (operadorStr) {
        try {
          const op = JSON.parse(operadorStr)
          if (!criadorIdFinal) criadorIdFinal = op.id
          if (!empresaIdFinal) empresaIdFinal = op.empresa_id
        } catch (e) {}
      }
    }

    console.log("[v0] criarConversa - empresaId:", empresaIdFinal, "criadorId:", criadorIdFinal, "selecionados:", selecionados)

    if (!empresaIdFinal || !criadorIdFinal) {
      console.error("[v0] Falta empresaId ou criadorId")
      alert("Erro: Não foi possível identificar o usuário. Faça login novamente.")
      return
    }

    setCriando(true)
    try {
      const res = await fetch("/api/correio/conversas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresa_id: empresaIdFinal,
          criador_id: criadorIdFinal,
          tipo: tab,
          titulo: tab === "grupo" ? nomeGrupo : null,
          participantes_ids: selecionados
        })
      })

      const data = await res.json()
      console.log("[v0] Resposta criar conversa:", data)
      
      if (!res.ok) {
        console.error("[v0] Erro ao criar conversa:", data.error)
        alert(`Erro ao criar conversa: ${data.error}`)
        return
      }
      
      if (data.id) {
        // Buscar dados completos da conversa
        const participantesData = selecionados.map(id => {
          const u = usuarios.find(usr => usr.id === id)
          return u ? { id: u.id, nome: u.nome, email: u.email } : null
        }).filter(Boolean)

        onConversaCriada({
          id: data.id,
          tipo: tab,
          titulo: tab === "grupo" ? nomeGrupo : null,
          participantes: participantesData,
          nao_lidas: 0
        })
      }
    } catch (error) {
      console.error("Erro ao criar conversa:", error)
    } finally {
      setCriando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova Conversa</DialogTitle>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => {
          setTab(v as "privada" | "grupo")
          setSelecionados([])
        }}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="privada">
              <User className="h-4 w-4 mr-2" />
              Privada
            </TabsTrigger>
            <TabsTrigger value="grupo">
              <Users className="h-4 w-4 mr-2" />
              Grupo
            </TabsTrigger>
          </TabsList>

          <div className="mt-4">
            {tab === "grupo" && (
              <div className="mb-4">
                <Label htmlFor="nome-grupo">Nome do Grupo</Label>
                <Input
                  id="nome-grupo"
                  placeholder="Digite o nome do grupo..."
                  value={nomeGrupo}
                  onChange={(e) => setNomeGrupo(e.target.value)}
                />
              </div>
            )}

            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar usuarios..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-9"
              />
            </div>

            <ScrollArea className="h-[250px]">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                </div>
              ) : usuariosFiltrados.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>Nenhum usuario encontrado</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {usuariosFiltrados.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => toggleSelecionado(u.id)}
                      className={`w-full p-2 flex items-center gap-3 rounded-lg hover:bg-muted/50 transition-colors ${
                        selecionados.includes(u.id) ? "bg-muted" : ""
                      }`}
                    >
                      {tab === "grupo" && (
                        <Checkbox checked={selecionados.includes(u.id)} />
                      )}
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>
                          {u.nome?.substring(0, 2).toUpperCase() || "??"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 text-left">
                        <p className="text-sm font-medium">{u.nome}</p>
                        {u.email && (
                          <p className="text-xs text-muted-foreground">{u.email}</p>
                        )}
                      </div>
                      {tab === "privada" && selecionados.includes(u.id) && (
                        <div className="h-2 w-2 rounded-full bg-primary"></div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        </Tabs>

        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            onClick={criarConversa}
            disabled={
              criando ||
              selecionados.length === 0 ||
              (tab === "grupo" && !nomeGrupo.trim())
            }
          >
            {criando ? "Criando..." : "Iniciar Conversa"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
