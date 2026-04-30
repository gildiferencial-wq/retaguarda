"use client"

import React from "react"

import { useState, useRef, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Megaphone, Upload, X, Send, ImageIcon, CheckCircle, Users } from "lucide-react"
import Link from "next/link"

export default function EnviarNotificacaoPage() {
  const [titulo, setTitulo] = useState("")
  const [mensagem, setMensagem] = useState("")
  const [imagemFile, setImagemFile] = useState<File | null>(null)
  const [imagemPreview, setImagemPreview] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [resultado, setResultado] = useState<{ success: boolean; enviados: number; total: number } | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Buscar empresa_id no mount
  useEffect(() => {
    const fetchEmpresa = async () => {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { data } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .single()

      if (data) setEmpresaId(data.empresa_id)
    }
    fetchEmpresa()
  }, [])

  const handleImagemChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith("image/")) {
        alert("Selecione apenas imagens (PNG, JPG)")
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        alert("Imagem deve ter no maximo 5MB")
        return
      }
      setImagemFile(file)
      const reader = new FileReader()
      reader.onloadend = () => setImagemPreview(reader.result as string)
      reader.readAsDataURL(file)
    }
  }

  const removerImagem = () => {
    setImagemFile(null)
    setImagemPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const enviarNotificacao = async () => {
    if (!titulo.trim()) {
      alert("Informe o titulo da notificacao")
      return
    }
    if (!empresaId) {
      alert("Erro: empresa nao encontrada")
      return
    }

    setEnviando(true)
    setResultado(null)

    try {
      let imagemUrl: string | null = null

      // Upload da imagem se houver
      if (imagemFile) {
        const supabase = createClient()
        const ext = imagemFile.name.split(".").pop()
        const fileName = `notificacao_${Date.now()}.${ext}`
        const { error: uploadErr } = await supabase.storage
          .from("logos")
          .upload(fileName, imagemFile, { cacheControl: "3600", upsert: true })

        if (!uploadErr) {
          const { data: { publicUrl } } = supabase.storage.from("logos").getPublicUrl(fileName)
          imagemUrl = publicUrl
        }
      }

      const res = await fetch("/api/notifications/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: titulo.trim(),
          mensagem: mensagem.trim(),
          imagem_url: imagemUrl,
          empresa_id: empresaId,
        }),
      })

      const data = await res.json()

      if (data.success) {
        setResultado({
          success: true,
          enviados: data.enviados,
          total: data.total_subscriptions,
        })
        setTitulo("")
        setMensagem("")
        removerImagem()
      } else {
        alert("Erro ao enviar: " + (data.error || "Erro desconhecido"))
      }
    } catch (err) {
      alert("Erro ao enviar notificacao")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="container mx-auto py-6 max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/vendas/pedidos-online">
          <Button variant="outline" size="icon" className="h-9 w-9 bg-transparent">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Megaphone className="h-6 w-6" />
            Enviar Notificacao de Oferta
          </h1>
          <p className="text-muted-foreground">
            Envie ofertas especiais para clientes que instalaram o app
          </p>
        </div>
      </div>

      {/* Resultado do envio */}
      {resultado && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-full">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="font-bold text-green-800">Notificacao enviada com sucesso!</p>
                <p className="text-sm text-green-600">
                  {resultado.enviados} de {resultado.total} dispositivos receberam a notificacao.
                  {resultado.total === 0 && " Nenhum cliente instalou o app ainda."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Nova Notificacao
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="titulo">Titulo da Notificacao *</Label>
            <Input
              id="titulo"
              placeholder="Ex: Super Oferta! 50% de desconto"
              value={titulo}
              onChange={e => setTitulo(e.target.value)}
              maxLength={100}
            />
            <p className="text-xs text-muted-foreground">{titulo.length}/100 caracteres</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="mensagem">Mensagem</Label>
            <Textarea
              id="mensagem"
              placeholder="Ex: Aproveite nossas ofertas especiais. Valido ate amanha!"
              value={mensagem}
              onChange={e => setMensagem(e.target.value)}
              rows={3}
              maxLength={300}
            />
            <p className="text-xs text-muted-foreground">{mensagem.length}/300 caracteres</p>
          </div>

          <div className="space-y-2">
            <Label>Banner / Imagem da Oferta</Label>
            <div className="flex items-start gap-4">
              {imagemPreview ? (
                <div className="relative">
                  <img
                    src={imagemPreview || "/placeholder.svg"}
                    alt="Preview"
                    className="w-48 h-32 object-cover rounded-lg border"
                  />
                  <button
                    type="button"
                    onClick={removerImagem}
                    className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div
                  className="w-48 h-32 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-green-400 hover:bg-green-50 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImageIcon className="h-8 w-8 text-gray-400 mb-1" />
                  <span className="text-xs text-gray-500">Clique para adicionar</span>
                </div>
              )}
              <div className="space-y-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  {imagemPreview ? "Trocar Imagem" : "Selecionar Imagem"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  PNG, JPG ate 5MB. Aparece na notificacao e no sino do app.
                </p>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagemChange}
              className="hidden"
            />
          </div>

          {/* Preview da notificacao */}
          <div className="space-y-2">
            <Label>Preview da Notificacao</Label>
            <div className="bg-gray-900 text-white rounded-xl p-4 max-w-sm mx-auto">
              <div className="flex items-start gap-3">
                <div className="bg-green-500 rounded-lg p-2 flex-shrink-0 mt-0.5">
                  <Megaphone className="h-4 w-4 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">{titulo || "Titulo da notificacao"}</p>
                  <p className="text-xs text-gray-300 mt-0.5">
                    {mensagem || "Mensagem da notificacao aparece aqui"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">agora</p>
                </div>
              </div>
              {imagemPreview && (
                <img
                  src={imagemPreview || "/placeholder.svg"}
                  alt="Preview"
                  className="w-full h-28 object-cover rounded-lg mt-3"
                />
              )}
            </div>
          </div>

          <Button
            className="w-full bg-green-600 hover:bg-green-700 text-white h-12 text-base"
            onClick={enviarNotificacao}
            disabled={enviando || !titulo.trim()}
          >
            {enviando ? (
              <>Enviando...</>
            ) : (
              <>
                <Megaphone className="h-5 w-5 mr-2" />
                Enviar Notificacao para Clientes
              </>
            )}
          </Button>

          <div className="flex items-center gap-2 text-xs text-muted-foreground justify-center">
            <Users className="h-4 w-4" />
            <span>A notificacao sera enviada para todos os clientes que instalaram o app</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
