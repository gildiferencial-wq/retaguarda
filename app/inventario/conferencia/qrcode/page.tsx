"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ArrowLeft, Copy, Download, QrCode, Check, Share2 } from "lucide-react"
import Link from "next/link"

export default function ConferenciaQRCodePage() {
  const [loading, setLoading] = useState(true)
  const [empresa, setEmpresa] = useState<any>(null)
  const [baseUrl, setBaseUrl] = useState("")
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBaseUrl(window.location.origin)
    }
    carregarEmpresa()
  }, [])

  async function carregarEmpresa() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .single()

    if (!companyUser) return

    const { data } = await supabase
      .from("empresas")
      .select("id, razao_social, nome_fantasia")
      .eq("id", companyUser.empresa_id)
      .single()

    setEmpresa(data)
    setLoading(false)
  }

  const conferenciaUrl = `${baseUrl}/inventario/conferencia`
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(conferenciaUrl)}&bgcolor=ffffff&color=000000&margin=10`

  async function copiarLink() {
    await navigator.clipboard.writeText(conferenciaUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function baixarQRCode() {
    try {
      const response = await fetch(qrCodeUrl)
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = "qrcode-conferencia-estoque.png"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Erro ao baixar QR Code:", error)
    }
  }

  async function compartilhar() {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Conferencia de Estoque",
          text: "Acesse para realizar a conferencia de estoque pelo celular",
          url: conferenciaUrl
        })
      } catch { /* cancelled */ }
    } else {
      copiarLink()
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    )
  }

  return (
    <div className="container mx-auto py-6 px-4 max-w-2xl">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/inventario/conferencia">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <QrCode className="h-6 w-6" />
            QR Code - Conferencia Mobile
          </h1>
          <p className="text-muted-foreground text-sm">Escaneie pelo celular para realizar a conferencia</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            Conferencia de Estoque
          </CardTitle>
          <CardDescription>
            Escaneie este QR Code com a camera do celular para acessar a tela de conferencia de estoque
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col items-center space-y-4">
            <div className="bg-white p-4 rounded-lg shadow-inner border">
              <img
                src={qrCodeUrl}
                alt="QR Code Conferencia de Estoque"
                className="w-[250px] h-[250px]"
              />
            </div>
            <div className="text-center">
              <p className="font-semibold text-lg">{empresa?.nome_fantasia || empresa?.razao_social}</p>
              <p className="text-sm text-muted-foreground">Conferencia de Estoque Mobile</p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Link direto</label>
            <div className="flex gap-2">
              <Input value={conferenciaUrl} readOnly className="font-mono text-sm" />
              <Button variant="outline" size="icon" onClick={copiarLink}>
                {copied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Button onClick={copiarLink} variant="outline" className="bg-transparent">
              <Copy className="h-4 w-4 mr-2" />
              {copied ? "Copiado!" : "Copiar"}
            </Button>
            <Button onClick={baixarQRCode} variant="outline" className="bg-transparent">
              <Download className="h-4 w-4 mr-2" />
              Baixar
            </Button>
            <Button onClick={compartilhar} variant="outline" className="bg-transparent">
              <Share2 className="h-4 w-4 mr-2" />
              Enviar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
