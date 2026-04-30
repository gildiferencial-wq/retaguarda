"use client"

import { useState, useEffect, useRef } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CalendarIcon, Clock, Paperclip, ImageIcon, Monitor, X, User } from "lucide-react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"

interface Usuario {
  id: string
  nome: string
  email: string
}

interface AgendarMensagemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAgendar: (dados: {
    dataHora: string
    destinatarioId: string
    mensagem: string
    anexo?: File
  }) => void
  empresaId: string
  usuarioAtualId: string
}

export function AgendarMensagemDialog({
  open,
  onOpenChange,
  onAgendar,
  empresaId,
  usuarioAtualId
}: AgendarMensagemDialogProps) {
  const [data, setData] = useState<Date | undefined>(undefined)
  const [hora, setHora] = useState("09:00")
  const [destinatarioId, setDestinatarioId] = useState("")
  const [mensagem, setMensagem] = useState("")
  const [anexo, setAnexo] = useState<File | null>(null)
  const [usuarios, setUsuarios] = useState<Usuario[]>([])
  const [carregando, setCarregando] = useState(false)
  const [capturandoTela, setCapturandoTela] = useState(false)
  
  const inputFileRef = useRef<HTMLInputElement>(null)
  const inputImageRef = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  // Carregar usuarios da empresa
  useEffect(() => {
    if (open && empresaId) {
      carregarUsuarios()
    }
  }, [open, empresaId])

  const carregarUsuarios = async () => {
    const { data } = await supabase
      .from("usuarios_sistema")
      .select("id, nome, email")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .neq("id", usuarioAtualId)
      .order("nome")
    
    if (data) {
      setUsuarios(data)
    }
  }

  // Capturar print da tela
  const capturarTela = async () => {
    try {
      setCapturandoTela(true)
      
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "monitor" } as any,
        audio: false
      })
      
      const video = document.createElement("video")
      video.srcObject = stream
      await video.play()
      
      const canvas = document.createElement("canvas")
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext("2d")
      ctx?.drawImage(video, 0, 0)
      
      stream.getTracks().forEach(track => track.stop())
      
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((b) => resolve(b!), "image/png", 0.9)
      })
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
      const file = new File([blob], `print-tela-${timestamp}.png`, { type: "image/png" })
      setAnexo(file)
      
    } catch (error: any) {
      if (error.name !== "NotAllowedError") {
        console.error("Erro ao capturar tela:", error)
      }
    } finally {
      setCapturandoTela(false)
    }
  }

  const handleAgendar = () => {
    if (!data || !destinatarioId || !mensagem.trim()) return

    const [horas, minutos] = hora.split(":").map(Number)
    const dataHora = new Date(data)
    dataHora.setHours(horas, minutos, 0, 0)

    onAgendar({
      dataHora: dataHora.toISOString(),
      destinatarioId,
      mensagem: mensagem.trim(),
      anexo: anexo || undefined
    })
    
    // Limpar campos
    setData(undefined)
    setHora("09:00")
    setDestinatarioId("")
    setMensagem("")
    setAnexo(null)
  }

  const limparCampos = () => {
    setData(undefined)
    setHora("09:00")
    setDestinatarioId("")
    setMensagem("")
    setAnexo(null)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Agendar Mensagem</DialogTitle>
          <DialogDescription>
            Programe uma mensagem para ser enviada automaticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Destinatario */}
          <div className="space-y-2">
            <Label>Destinatario *</Label>
            <Select value={destinatarioId} onValueChange={setDestinatarioId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o destinatario" />
              </SelectTrigger>
              <SelectContent>
                {usuarios.map((usuario) => (
                  <SelectItem key={usuario.id} value={usuario.id}>
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      <span>{usuario.nome}</span>
                      <span className="text-xs text-muted-foreground">({usuario.email})</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Mensagem */}
          <div className="space-y-2">
            <Label>Mensagem *</Label>
            <Textarea
              placeholder="Digite sua mensagem..."
              value={mensagem}
              onChange={(e) => setMensagem(e.target.value)}
              rows={4}
              className="resize-none"
            />
          </div>

          {/* Anexos */}
          <div className="space-y-2">
            <Label>Anexo (opcional)</Label>
            <div className="flex items-center gap-2">
              <input
                type="file"
                ref={inputFileRef}
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setAnexo(file)
                }}
              />
              <input
                type="file"
                ref={inputImageRef}
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setAnexo(file)
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => inputFileRef.current?.click()}
                title="Anexar arquivo"
              >
                <Paperclip className="h-4 w-4 mr-1" />
                Arquivo
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => inputImageRef.current?.click()}
                title="Anexar imagem"
              >
                <ImageIcon className="h-4 w-4 mr-1" />
                Imagem
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={capturarTela}
                disabled={capturandoTela}
                title="Capturar tela"
              >
                <Monitor className={`h-4 w-4 mr-1 ${capturandoTela ? "animate-pulse" : ""}`} />
                Print
              </Button>
            </div>
            
            {/* Preview do anexo */}
            {anexo && (
              <div className="mt-2 p-2 bg-muted rounded">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium truncate flex-1">{anexo.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0"
                    onClick={() => setAnexo(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                {anexo.type.startsWith("image/") && (
                  <img 
                    src={URL.createObjectURL(anexo)} 
                    alt="Preview" 
                    className="max-h-24 rounded border object-contain"
                  />
                )}
                <span className="text-xs text-muted-foreground">
                  {(anexo.size / 1024).toFixed(1)} KB
                </span>
              </div>
            )}
          </div>

          {/* Data e Hora */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !data && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {data ? format(data, "dd/MM/yyyy", { locale: ptBR }) : "Selecione"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={data}
                    onSelect={setData}
                    disabled={(date) => date < new Date()}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Hora *</Label>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <Input
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  className="flex-1"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={limparCampos}>
            Cancelar
          </Button>
          <Button 
            onClick={handleAgendar} 
            disabled={!data || !destinatarioId || !mensagem.trim()}
          >
            Agendar Envio
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
