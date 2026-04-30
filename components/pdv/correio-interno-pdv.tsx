"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { 
  Mail, 
  MailOpen, 
  Send, 
  X, 
  Reply, 
  Trash2,
  Bell,
  CheckCheck,
  Clock,
  User
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogFooter 
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface Mensagem {
  id: string
  assunto: string
  conteudo: string
  remetente_id: string
  remetente_nome: string
  destinatario_id: string
  destinatario_nome: string
  lida: boolean
  respondida: boolean
  data_envio: string
  data_leitura?: string
  mensagem_pai_id?: string
}

interface Usuario {
  id: string
  nome: string
  email: string
}

interface CorreioInternoPDVProps {
  empresaId: string
  usuarioEmail: string // Email do usuário vinculado (chave única para mensagens)
  usuarioNome: string
}

export default function CorreioInternoPDV({ 
  empresaId, 
  usuarioEmail, 
  usuarioNome 
}: CorreioInternoPDVProps) {
  // Usar email como identificador único para mensagens
  // Isso unifica o correio interno entre PDV e Retaguarda
  const [open, setOpen] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [naoLidas, setNaoLidas] = useState(0)
  const [loading, setLoading] = useState(false)
  const [view, setView] = useState<"lista" | "ler" | "nova" | "responder">("lista")
  
  // Ref para focar no dialog quando abrir
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputBuscaRef = useRef<HTMLInputElement>(null)
  const botaoNovaRef = useRef<HTMLButtonElement>(null)
  
  // Focar no dialog quando abrir para tirar o foco do campo de código de barras
  useEffect(() => {
    if (open) {
      // Pequeno delay para garantir que o dialog está renderizado
      setTimeout(() => {
        if (botaoNovaRef.current) {
          botaoNovaRef.current.focus()
        } else if (dialogRef.current) {
          dialogRef.current.focus()
        }
      }, 100)
    }
  }, [open])
  const [mensagemSelecionada, setMensagemSelecionada] = useState<Mensagem | null>(null)
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  
  // Form nova mensagem
  const [destinatarioId, setDestinatarioId] = useState("")
  const [assunto, setAssunto] = useState("")
  const [conteudo, setConteudo] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [buscaDestinatario, setBuscaDestinatario] = useState("")
  
  // Filtrar usuários pela busca
  const usuariosFiltrados = usuarios.filter(u => 
    u.nome.toLowerCase().includes(buscaDestinatario.toLowerCase()) ||
    (u.email && u.email.toLowerCase().includes(buscaDestinatario.toLowerCase()))
  )
  
  const supabase = createClient()

  // Carregar mensagens usando EMAIL como identificador
  const carregarMensagens = useCallback(async () => {
    if (!usuarioEmail) return
    
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from("correio_interno")
        .select("*")
        .or(`destinatario_id.eq.${usuarioEmail},remetente_id.eq.${usuarioEmail}`)
        .order("data_envio", { ascending: false })
        .limit(50)
      
      if (error) throw error
      
      setMensagens(data || [])
      
      // Contar não lidas (onde o email é o destinatário)
      const qtdNaoLidas = (data || []).filter(
        m => m.destinatario_id === usuarioEmail && !m.lida
      ).length
      setNaoLidas(qtdNaoLidas)
      
    } catch (error) {
      console.error("Erro ao carregar mensagens:", error)
    } finally {
      setLoading(false)
    }
  }, [usuarioEmail, supabase])

  // Carregar usuários para enviar mensagem (usando EMAIL como identificador)
  const carregarUsuarios = async () => {
    try {
      // Buscar APENAS usuarios_sistema da mesma empresa (que tem email)
      // O email é a chave única para o correio interno
      const { data: usuariosSistema } = await supabase
        .from("usuarios_sistema")
        .select("id, nome, email")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .neq("email", usuarioEmail) // Excluir o próprio usuário
      
      const todosUsuarios: Usuario[] = []
      
      if (usuariosSistema) {
        usuariosSistema.forEach(us => {
          if (us.email) {
            todosUsuarios.push({ id: us.email, nome: us.nome, email: us.email })
          }
        })
      }
      
      setUsuarios(todosUsuarios)
    } catch (error) {
      console.error("Erro ao carregar usuários:", error)
    }
  }

  // Marcar como lida
  const marcarComoLida = async (mensagem: Mensagem) => {
    if (mensagem.lida || mensagem.destinatario_id !== usuarioEmail) return
    
    try {
      await supabase
        .from("correio_interno")
        .update({ 
          lida: true, 
          data_leitura: new Date().toISOString() 
        })
        .eq("id", mensagem.id)
      
      // Atualizar localmente
      setMensagens(prev => prev.map(m => 
        m.id === mensagem.id ? { ...m, lida: true } : m
      ))
      setNaoLidas(prev => Math.max(0, prev - 1))
    } catch (error) {
      console.error("Erro ao marcar como lida:", error)
    }
  }

  // Enviar mensagem
  const enviarMensagem = async () => {
    if (!destinatarioId || !assunto.trim() || !conteudo.trim()) {
      toast({
        title: "Campos obrigatórios",
        description: "Preencha destinatário, assunto e mensagem",
        variant: "destructive"
      })
      return
    }
    
    setEnviando(true)
    try {
      const destinatario = usuarios.find(u => u.id === destinatarioId)
      
      // Usar EMAIL como identificador (destinatarioId já é o email)
      const novaMensagem = {
        empresa_id: empresaId,
        remetente_id: usuarioEmail,
        remetente_nome: usuarioNome,
        destinatario_id: destinatarioId, // Este já é o email do destinatário
        destinatario_nome: destinatario?.nome || "Desconhecido",
        assunto: assunto.trim(),
        conteudo: conteudo.trim(),
        lida: false,
        respondida: false,
        data_envio: new Date().toISOString(),
        mensagem_pai_id: view === "responder" ? mensagemSelecionada?.id : null
      }
      
      const { error } = await supabase
        .from("correio_interno")
        .insert(novaMensagem)
      
      if (error) throw error
      
      // Se for resposta, marcar original como respondida
      if (view === "responder" && mensagemSelecionada) {
        await supabase
          .from("correio_interno")
          .update({ respondida: true })
          .eq("id", mensagemSelecionada.id)
      }
      
      toast({
        title: "Mensagem enviada",
        description: `Mensagem enviada para ${destinatario?.nome}`,
      })
      
      // Limpar form e voltar para lista
      setDestinatarioId("")
      setAssunto("")
      setConteudo("")
      setBuscaDestinatario("")
      setView("lista")
      carregarMensagens()
      
    } catch (error) {
      console.error("Erro ao enviar mensagem:", error)
      toast({
        title: "Erro",
        description: "Não foi possível enviar a mensagem",
        variant: "destructive"
      })
    } finally {
      setEnviando(false)
    }
  }

  // Excluir mensagem
  const excluirMensagem = async (id: string) => {
    try {
      await supabase
        .from("correio_interno")
        .delete()
        .eq("id", id)
      
      setMensagens(prev => prev.filter(m => m.id !== id))
      setView("lista")
      setMensagemSelecionada(null)
      
      toast({
        title: "Mensagem excluída",
      })
    } catch (error) {
      console.error("Erro ao excluir mensagem:", error)
    }
  }

  // Abrir mensagem para ler
  const abrirMensagem = (mensagem: Mensagem) => {
    setMensagemSelecionada(mensagem)
    setView("ler")
    marcarComoLida(mensagem)
  }

  // Responder mensagem
  const responderMensagem = (mensagem: Mensagem) => {
    setMensagemSelecionada(mensagem)
    setDestinatarioId(mensagem.remetente_id)
    setAssunto(`Re: ${mensagem.assunto}`)
    setConteudo("")
    setView("responder")
  }

  // Nova mensagem
  const novaMensagem = () => {
    setMensagemSelecionada(null)
    setDestinatarioId("")
    setAssunto("")
    setConteudo("")
    setBuscaDestinatario("")
    setView("nova")
    carregarUsuarios()
  }

  // Efeito para carregar mensagens ao abrir
  useEffect(() => {
    if (open) {
      carregarMensagens()
      carregarUsuarios()
    }
  }, [open, carregarMensagens])

  // Polling para novas mensagens (a cada 30 segundos)
  useEffect(() => {
    const interval = setInterval(() => {
      carregarMensagens()
    }, 30000)
    
    // Carregar ao montar
    carregarMensagens()
    
    return () => clearInterval(interval)
  }, [carregarMensagens])

  // Formatar data
  const formatarData = (data: string) => {
    const d = new Date(data)
    const hoje = new Date()
    
    if (d.toDateString() === hoje.toDateString()) {
      return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    }
    
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
  }

  return (
    <>
      {/* Botão flutuante com notificação */}
      <Button
        onClick={() => setOpen(true)}
        className={cn(
          "fixed bottom-4 right-4 z-50 rounded-full w-14 h-14 shadow-lg",
          "bg-blue-600 hover:bg-blue-700 text-white",
          naoLidas > 0 && "animate-pulse"
        )}
        size="icon"
      >
        <div className="relative">
          {naoLidas > 0 ? (
            <Mail className="h-6 w-6" />
          ) : (
            <MailOpen className="h-6 w-6" />
          )}
          
          {/* Badge de notificação */}
          {naoLidas > 0 && (
            <span className={cn(
              "absolute -top-3 -right-3 bg-red-500 text-white text-xs font-bold",
              "rounded-full min-w-[20px] h-5 flex items-center justify-center px-1",
              "animate-bounce"
            )}>
              {naoLidas > 9 ? "9+" : naoLidas}
            </span>
          )}
        </div>
      </Button>

{/* Dialog do correio */}
  <Dialog open={open} onOpenChange={setOpen}>
  <DialogContent 
    ref={dialogRef}
    tabIndex={-1}
    className="sm:max-w-[600px] max-h-[80vh]"
    onOpenAutoFocus={(e) => {
      e.preventDefault()
      // Focar no botão "Nova Mensagem" ao abrir para tirar foco do código de barras
      setTimeout(() => {
        if (botaoNovaRef.current) {
          botaoNovaRef.current.focus()
        } else if (dialogRef.current) {
          dialogRef.current.focus()
        }
      }, 50)
    }}
  >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Correio Interno
              {naoLidas > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {naoLidas} nova{naoLidas > 1 ? "s" : ""}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {/* Conteúdo */}
          <div className="flex flex-col gap-4">
            {/* Barra de ações */}
{view === "lista" && (
  <div className="flex justify-between items-center">
  <Button
  ref={botaoNovaRef}
  onClick={novaMensagem}
  size="sm"
  className="bg-green-600 hover:bg-green-700"
  >
  <Send className="h-4 w-4 mr-2" />
  Nova Mensagem
  </Button>
                <Button 
                  onClick={() => carregarMensagens()}
                  variant="outline"
                  size="sm"
                >
                  Atualizar
                </Button>
              </div>
            )}

            {view !== "lista" && (
              <Button 
                onClick={() => setView("lista")}
                variant="ghost"
                size="sm"
                className="w-fit"
              >
                <X className="h-4 w-4 mr-1" />
                Voltar
              </Button>
            )}

            {/* Lista de mensagens */}
            {view === "lista" && (
              <ScrollArea className="h-[400px]">
                {loading ? (
                  <div className="flex items-center justify-center py-8 text-muted-foreground">
                    Carregando...
                  </div>
                ) : mensagens.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <MailOpen className="h-12 w-12 mb-2 opacity-50" />
                    <p>Nenhuma mensagem</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {mensagens.map((msg) => {
                      const isRecebida = msg.destinatario_id === usuarioEmail
                      const isNaoLida = isRecebida && !msg.lida
                      
                      return (
                        <div
                          key={msg.id}
                          onClick={() => abrirMensagem(msg)}
                          className={cn(
                            "p-3 rounded-lg border cursor-pointer transition-colors",
                            isNaoLida 
                              ? "bg-blue-50 border-blue-200 hover:bg-blue-100" 
                              : "bg-white hover:bg-gray-50",
                            !isRecebida && "border-l-4 border-l-green-500"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                {isNaoLida && (
                                  <Bell className="h-4 w-4 text-blue-600 animate-pulse" />
                                )}
                                <span className={cn(
                                  "font-medium truncate",
                                  isNaoLida && "text-blue-700"
                                )}>
                                  {msg.assunto}
                                </span>
                                {msg.respondida && (
                                  <CheckCheck className="h-4 w-4 text-green-600" />
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground truncate">
                                {isRecebida ? (
                                  <span>De: {msg.remetente_nome}</span>
                                ) : (
                                  <span>Para: {msg.destinatario_nome}</span>
                                )}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground whitespace-nowrap">
                              <Clock className="h-3 w-3" />
                              {formatarData(msg.data_envio)}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </ScrollArea>
            )}

            {/* Ler mensagem */}
            {view === "ler" && mensagemSelecionada && (
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="font-bold text-lg">{mensagemSelecionada.assunto}</h3>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
                    <span className="flex items-center gap-1">
                      <User className="h-4 w-4" />
                      De: {mensagemSelecionada.remetente_nome}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      {new Date(mensagemSelecionada.data_envio).toLocaleString("pt-BR")}
                    </span>
                  </div>
                </div>
                
                <div className="p-4 bg-white border rounded-lg min-h-[150px] whitespace-pre-wrap">
                  {mensagemSelecionada.conteudo}
                </div>
                
                <div className="flex gap-2">
                  {mensagemSelecionada.remetente_id !== usuarioEmail && (
                    <Button 
                      onClick={() => responderMensagem(mensagemSelecionada)}
                      size="sm"
                    >
                      <Reply className="h-4 w-4 mr-2" />
                      Responder
                    </Button>
                  )}
                  <Button 
                    onClick={() => excluirMensagem(mensagemSelecionada.id)}
                    variant="destructive"
                    size="sm"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir
                  </Button>
                </div>
              </div>
            )}

            {/* Nova mensagem / Responder */}
            {(view === "nova" || view === "responder") && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Destinatário</label>
                  {view === "responder" ? (
                    <Input
                      value={usuarios.find(u => u.id === destinatarioId)?.nome || ""}
                      disabled
                      className="bg-gray-100"
                    />
                  ) : (
                    <div className="space-y-2">
                      <Input
                        value={buscaDestinatario}
                        onChange={(e) => setBuscaDestinatario(e.target.value)}
                        placeholder="Digite para buscar..."
                        className="mb-2"
                      />
                      {buscaDestinatario.length > 0 && (
                        <div className="max-h-[150px] overflow-y-auto border rounded-md">
                          {usuariosFiltrados.length === 0 ? (
                            <div className="p-2 text-sm text-muted-foreground text-center">
                              Nenhum usuário encontrado
                            </div>
                          ) : (
                            usuariosFiltrados.slice(0, 10).map(u => (
                              <div
                                key={u.id}
                                onClick={() => {
                                  setDestinatarioId(u.id)
                                  setBuscaDestinatario(u.nome)
                                }}
                                className={cn(
                                  "p-2 cursor-pointer hover:bg-blue-50 border-b last:border-b-0",
                                  destinatarioId === u.id && "bg-blue-100"
                                )}
                              >
                                <div className="font-medium text-sm">{u.nome}</div>
                                {u.email && (
                                  <div className="text-xs text-muted-foreground">{u.email}</div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                      {destinatarioId && !buscaDestinatario && (
                        <div className="p-2 bg-blue-50 rounded-md text-sm">
                          Selecionado: <strong>{usuarios.find(u => u.id === destinatarioId)?.nome}</strong>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Assunto</label>
                  <Input
                    value={assunto}
                    onChange={(e) => setAssunto(e.target.value)}
                    placeholder="Assunto da mensagem"
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium">Mensagem</label>
                  <Textarea
                    value={conteudo}
                    onChange={(e) => setConteudo(e.target.value)}
                    placeholder="Digite sua mensagem..."
                    rows={6}
                  />
                </div>
                
                <Button 
                  onClick={enviarMensagem}
                  disabled={enviando}
                  className="w-full"
                >
                  <Send className="h-4 w-4 mr-2" />
                  {enviando ? "Enviando..." : "Enviar Mensagem"}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
