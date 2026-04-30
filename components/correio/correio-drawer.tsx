"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Send, 
  Paperclip, 
  Image as ImageIcon, 
  ArrowLeft, 
  Plus,
  Users,
  User,
  Clock,
  Check,
  CheckCheck,
  X,
  Search,
  Camera,
  Monitor
} from "lucide-react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"
import { NovaConversaDialog } from "./nova-conversa-dialog"
import { AgendarMensagemDialog } from "./agendar-mensagem-dialog"

interface Conversa {
  id: string
  tipo: "privada" | "grupo"
  titulo: string | null
  ultima_mensagem?: {
    conteudo: string
    created_at: string
    remetente_id: string
  }
  nao_lidas: number
  participantes: Array<{
    id: string
    usuario_id?: string
    nome: string
    avatar_url?: string
  }>
}

interface Mensagem {
  id: string
  conteudo: string
  tipo: string
  anexo_url?: string
  anexo_nome?: string
  anexo_tipo?: string
  created_at: string
  remetente_id: string
  agendado_para?: string
  remetente?: {
    id: string
    nome: string
    avatar_url?: string
  }
}

interface CorreioDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  operadorId: string
  empresaId: string
  conversaInicial?: string
}

export function CorreioDrawer({ 
  open, 
  onOpenChange, 
  operadorId, 
  empresaId,
  conversaInicial 
}: CorreioDrawerProps) {
  const [conversas, setConversas] = useState<Conversa[]>([])
  const [conversaSelecionada, setConversaSelecionada] = useState<Conversa | null>(null)
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  const [novaMensagem, setNovaMensagem] = useState("")
  const [loading, setLoading] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [busca, setBusca] = useState("")
  const [showNovaConversa, setShowNovaConversa] = useState(false)
  const [showAgendar, setShowAgendar] = useState(false)
  const [anexoSelecionado, setAnexoSelecionado] = useState<File | null>(null)
  const [capturandoTela, setCapturandoTela] = useState(false)
  
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputFileRef = useRef<HTMLInputElement>(null)
  const inputImageRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  // Capturar print da tela
  const capturarTela = async () => {
    try {
      setCapturandoTela(true)
      
      // Usar API de captura de tela do navegador
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" } as any,
        audio: false
      })
      
      // Criar video element para capturar frame
      const video = document.createElement("video")
      video.srcObject = stream
      await video.play()
      
      // Criar canvas e desenhar o frame
      const canvas = document.createElement("canvas")
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext("2d")
      ctx?.drawImage(video, 0, 0)
      
      // Parar o stream
      stream.getTracks().forEach(track => track.stop())
      
      // Converter para blob
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((b) => resolve(b!), "image/png", 0.9)
      })
      
      // Criar arquivo
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
      const file = new File([blob], `print-tela-${timestamp}.png`, { type: "image/png" })
      setAnexoSelecionado(file)
      
    } catch (error: any) {
      if (error.name !== "NotAllowedError") {
        console.error("Erro ao capturar tela:", error)
        alert("Erro ao capturar tela. Verifique as permissoes do navegador.")
      }
    } finally {
      setCapturandoTela(false)
    }
  }

  // Carregar conversas
  const carregarConversas = useCallback(async () => {
    if (!operadorId || !empresaId) return
    
    setLoading(true)
    try {
      const res = await fetch(
        `/api/correio/conversas?operador_id=${operadorId}&empresa_id=${empresaId}`
      )
      const data = await res.json()
      if (Array.isArray(data)) {
        setConversas(data)
      }
    } catch (error) {
      console.error("Erro ao carregar conversas:", error)
    } finally {
      setLoading(false)
    }
  }, [operadorId, empresaId])

  // Carregar mensagens de uma conversa
  const carregarMensagens = useCallback(async (conversaId: string) => {
    if (!operadorId) return
    
    try {
      const res = await fetch(
        `/api/correio/mensagens?conversa_id=${conversaId}&operador_id=${operadorId}`
      )
      const data = await res.json()
      if (Array.isArray(data)) {
        setMensagens(data)
        // Scroll para última mensagem
        setTimeout(() => {
          scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
        }, 100)
      }
    } catch (error) {
      console.error("Erro ao carregar mensagens:", error)
    }
  }, [operadorId])

  // Enviar mensagem
  const enviarMensagem = async (agendadoPara?: string) => {
    if ((!novaMensagem.trim() && !anexoSelecionado) || !conversaSelecionada || enviando) return
    
    setEnviando(true)
    try {
      let anexoUrl, anexoNome, anexoTipo

      // Upload de anexo se houver
      if (anexoSelecionado) {
        const formData = new FormData()
        formData.append("file", anexoSelecionado)
        formData.append("empresa_id", empresaId)

        const uploadRes = await fetch("/api/correio/upload", {
          method: "POST",
          body: formData
        })
        const uploadData = await uploadRes.json()
        
        if (uploadData.url) {
          anexoUrl = uploadData.url
          anexoNome = uploadData.nome
          anexoTipo = uploadData.tipo
        }
      }

      const res = await fetch("/api/correio/mensagens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversa_id: conversaSelecionada.id,
          remetente_id: operadorId,
          conteudo: novaMensagem || anexoNome || "Anexo",
          tipo: anexoUrl ? (anexoTipo?.startsWith("image/") ? "imagem" : "arquivo") : "texto",
          anexo_url: anexoUrl,
          anexo_nome: anexoNome,
          anexo_tipo: anexoTipo,
          agendado_para: agendadoPara
        })
      })

      const data = await res.json()
      
      if (data.id) {
        setMensagens(prev => [...prev, data])
        setNovaMensagem("")
        setAnexoSelecionado(null)
        setTimeout(() => {
          scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
        }, 100)
      }
    } catch (error) {
      console.error("Erro ao enviar mensagem:", error)
    } finally {
      setEnviando(false)
    }
  }

  // Carregar conversas ao abrir
  useEffect(() => {
    if (open) {
      carregarConversas()
    }
  }, [open, carregarConversas])

  // Abrir conversa inicial se fornecida
  useEffect(() => {
    if (conversaInicial && conversas.length > 0) {
      const conv = conversas.find(c => c.id === conversaInicial)
      if (conv) {
        setConversaSelecionada(conv)
        carregarMensagens(conv.id)
      }
    }
  }, [conversaInicial, conversas, carregarMensagens])

  // Realtime para novas mensagens
  useEffect(() => {
    if (!conversaSelecionada) return

    const channel = supabase
      .channel(`correio-${conversaSelecionada.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "correio_mensagens",
          filter: `conversa_id=eq.${conversaSelecionada.id}`
        },
        (payload) => {
          if (payload.new.remetente_id !== operadorId) {
            // Recarregar mensagens para pegar dados completos
            carregarMensagens(conversaSelecionada.id)
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [conversaSelecionada, operadorId, supabase, carregarMensagens])

  // Filtrar conversas pela busca
  const conversasFiltradas = conversas.filter(conv => {
    if (!busca) return true
    const titulo = conv.titulo || conv.participantes.map(p => p.nome).join(", ")
    return titulo.toLowerCase().includes(busca.toLowerCase())
  })

  const getNomeConversa = (conv: Conversa) => {
    if (conv.tipo === "grupo") return conv.titulo
    const outroParticipante = conv.participantes.find(p => p.id !== operadorId)
    return outroParticipante?.nome || "Conversa"
  }

  const getAvatarConversa = (conv: Conversa) => {
    if (conv.tipo === "grupo") return null
    const outroParticipante = conv.participantes.find(p => p.id !== operadorId)
    return outroParticipante?.avatar_url
  }

  const formatarHora = (dateStr: string) => {
    const date = new Date(dateStr)
    const hoje = new Date()
    const isHoje = date.toDateString() === hoje.toDateString()
    
    if (isHoje) {
      return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    }
    return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent 
          side="right" 
          className="w-full sm:w-[450px] p-0 flex flex-col"
        >
          {!conversaSelecionada ? (
            // Lista de conversas
            <>
              <SheetHeader className="p-4 border-b">
                <div className="flex items-center justify-between">
                  <SheetTitle>Correio Interno</SheetTitle>
                  <Button 
                    size="sm" 
                    onClick={() => setShowNovaConversa(true)}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Nova
                  </Button>
                </div>
                <div className="relative mt-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar conversas..."
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </SheetHeader>

              <ScrollArea className="flex-1">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                  </div>
                ) : conversasFiltradas.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p>Nenhuma conversa ainda</p>
                    <p className="text-sm">Inicie uma nova conversa</p>
                  </div>
                ) : (
                  <div className="divide-y">
                    {conversasFiltradas.map((conv) => (
                      <button
                        key={conv.id}
                        onClick={() => {
                          setConversaSelecionada(conv)
                          carregarMensagens(conv.id)
                        }}
                        className="w-full p-4 flex items-start gap-3 hover:bg-muted/50 transition-colors text-left"
                      >
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={getAvatarConversa(conv) || undefined} />
                          <AvatarFallback>
                            {conv.tipo === "grupo" ? (
                              <Users className="h-5 w-5" />
                            ) : (
                              <User className="h-5 w-5" />
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="font-medium truncate">
                              {getNomeConversa(conv)}
                            </span>
                            {conv.ultima_mensagem && (
                              <span className="text-xs text-muted-foreground">
                                {formatarHora(conv.ultima_mensagem.created_at)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-sm text-muted-foreground truncate">
                              {conv.ultima_mensagem?.conteudo || "Sem mensagens"}
                            </p>
                            {conv.nao_lidas > 0 && (
                              <Badge variant="default" className="ml-2 h-5 min-w-5 flex items-center justify-center">
                                {conv.nao_lidas}
                              </Badge>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </>
          ) : (
            // Conversa aberta
            <>
              <div className="p-4 border-b flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setConversaSelecionada(null)
                    setMensagens([])
                  }}
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <Avatar className="h-10 w-10">
                  <AvatarImage src={getAvatarConversa(conversaSelecionada) || undefined} />
                  <AvatarFallback>
                    {conversaSelecionada.tipo === "grupo" ? (
                      <Users className="h-5 w-5" />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <h3 className="font-medium">{getNomeConversa(conversaSelecionada)}</h3>
                  {conversaSelecionada.tipo === "grupo" && (
                    <p className="text-xs text-muted-foreground">
                      {conversaSelecionada.participantes.length} participantes
                    </p>
                  )}
                </div>
              </div>

              <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                <div className="space-y-4">
                  {mensagens.map((msg) => {
                    const isMinhaMsg = msg.remetente_id === operadorId
                    const isAgendada = msg.agendado_para && new Date(msg.agendado_para) > new Date()

                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "flex",
                          isMinhaMsg ? "justify-end" : "justify-start"
                        )}
                      >
                        <div
                          className={cn(
                            "max-w-[80%] rounded-lg px-3 py-2",
                            isMinhaMsg
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted",
                            isAgendada && "opacity-60"
                          )}
                        >
                          {!isMinhaMsg && conversaSelecionada.tipo === "grupo" && (
                            <p className="text-xs font-medium mb-1 opacity-70">
                              {msg.remetente?.nome}
                            </p>
                          )}
                          
                          {msg.tipo === "imagem" && msg.anexo_url && (
                            <img
                              src={msg.anexo_url}
                              alt={msg.anexo_nome || "Imagem"}
                              className="max-w-full rounded mb-1 cursor-pointer"
                              onClick={() => window.open(msg.anexo_url, "_blank")}
                            />
                          )}
                          
                          {msg.tipo === "arquivo" && msg.anexo_url && (
                            <a
                              href={msg.anexo_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2 text-sm underline mb-1"
                            >
                              <Paperclip className="h-4 w-4" />
                              {msg.anexo_nome}
                            </a>
                          )}
                          
                          <p className="text-sm whitespace-pre-wrap">{msg.conteudo}</p>
                          
                          <div className="flex items-center justify-end gap-1 mt-1">
                            {isAgendada && (
                              <Clock className="h-3 w-3 opacity-50" />
                            )}
                            <span className="text-[10px] opacity-50">
                              {formatarHora(msg.created_at)}
                            </span>
                            {isMinhaMsg && (
                              <CheckCheck className="h-3 w-3 opacity-50" />
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>

              {/* Área de input */}
              <div className="p-4 border-t">
                {anexoSelecionado && (
                  <div className="mb-2 p-2 bg-muted rounded">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium truncate flex-1">{anexoSelecionado.name}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0"
                        onClick={() => setAnexoSelecionado(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    {/* Preview de imagem */}
                    {anexoSelecionado.type.startsWith("image/") && (
                      <img 
                        src={URL.createObjectURL(anexoSelecionado)} 
                        alt="Preview" 
                        className="max-h-32 rounded border object-contain"
                      />
                    )}
                    <span className="text-xs text-muted-foreground">
                      {(anexoSelecionado.size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1">
                  {/* Input para arquivos */}
                  <input
                    type="file"
                    ref={inputFileRef}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) setAnexoSelecionado(file)
                    }}
                  />
                  {/* Input para imagens */}
                  <input
                    type="file"
                    ref={inputImageRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) setAnexoSelecionado(file)
                    }}
                  />
                  {/* Botao anexar arquivo */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => inputFileRef.current?.click()}
                    title="Anexar arquivo"
                  >
                    <Paperclip className="h-5 w-5" />
                  </Button>
                  {/* Botao selecionar imagem */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => inputImageRef.current?.click()}
                    title="Enviar imagem"
                  >
                    <ImageIcon className="h-5 w-5" />
                  </Button>
                  {/* Botao capturar tela (print) */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={capturarTela}
                    disabled={capturandoTela}
                    title="Capturar tela (print)"
                  >
                    <Monitor className={`h-5 w-5 ${capturandoTela ? "animate-pulse" : ""}`} />
                  </Button>
                  {/* Botao agendar */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowAgendar(true)}
                    title="Agendar mensagem"
                  >
                    <Clock className="h-5 w-5" />
                  </Button>
                  <Input
                    placeholder="Digite uma mensagem..."
                    value={novaMensagem}
                    onChange={(e) => setNovaMensagem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault()
                        enviarMensagem()
                      }
                    }}
                    className="flex-1"
                  />
                  <Button
                    size="icon"
                    onClick={() => enviarMensagem()}
                    disabled={enviando || (!novaMensagem.trim() && !anexoSelecionado)}
                  >
                    <Send className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <NovaConversaDialog
        open={showNovaConversa}
        onOpenChange={setShowNovaConversa}
        usuarioId={operadorId}
        empresaId={empresaId}
        onConversaCriada={(conversa) => {
          setConversas(prev => [conversa, ...prev])
          setConversaSelecionada(conversa)
          carregarMensagens(conversa.id)
          setShowNovaConversa(false)
        }}
      />

      <AgendarMensagemDialog
        open={showAgendar}
        onOpenChange={setShowAgendar}
        empresaId={empresaId}
        usuarioAtualId={operadorId}
        onAgendar={async (dados) => {
          // Criar ou buscar conversa com o destinatario
          let conversaId = conversaSelecionada?.id
          
          // Se nao tem conversa selecionada ou e para outro destinatario, buscar/criar
          if (!conversaId || (conversaSelecionada?.participantes?.every(p => p.usuario_id !== dados.destinatarioId))) {
            // Buscar conversa existente
            const { data: conversaExistente } = await supabase
              .from("correio_conversas")
              .select("id")
              .eq("empresa_id", empresaId)
              .eq("tipo", "individual")
              .contains("participantes", [{ usuario_id: operadorId }, { usuario_id: dados.destinatarioId }])
              .maybeSingle()
            
            if (conversaExistente) {
              conversaId = conversaExistente.id
            } else {
              // Criar nova conversa
              const { data: novaConversa } = await supabase
                .from("correio_conversas")
                .insert({
                  empresa_id: empresaId,
                  tipo: "individual",
                  criado_por: operadorId,
                  participantes: [
                    { usuario_id: operadorId },
                    { usuario_id: dados.destinatarioId }
                  ]
                })
                .select()
                .single()
              
              if (novaConversa) {
                conversaId = novaConversa.id
              }
            }
          }
          
          if (conversaId) {
            // Fazer upload do anexo se houver
            let anexoUrl = null
            if (dados.anexo) {
              const formData = new FormData()
              formData.append("file", dados.anexo)
              formData.append("empresa_id", empresaId)
              
              const response = await fetch("/api/correio/upload", {
                method: "POST",
                body: formData
              })
              
              if (response.ok) {
                const result = await response.json()
                anexoUrl = result.url
              }
            }
            
            // Inserir mensagem agendada
            await supabase
              .from("correio_mensagens")
              .insert({
                conversa_id: conversaId,
                remetente_id: operadorId,
                conteudo: dados.mensagem,
                anexo_url: anexoUrl,
                anexo_nome: dados.anexo?.name,
                agendada_para: dados.dataHora,
                status: "agendada"
              })
            
            setShowAgendar(false)
          }
        }}
      />
    </>
  )
}
