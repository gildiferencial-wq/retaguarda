"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { QrCode, Copy, Check, Download, AlertCircle } from "lucide-react"

interface QRCodeAppButtonProps {
  empresaSlug: string | null
  empresaNome: string | null
}

// Componente simples de QR Code usando API externa
function QRCodeImage({ value, size = 256 }: { value: string; size?: number }) {
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(value)}&format=png&margin=10`
  
  return (
    <img 
      src={qrUrl} 
      alt="QR Code do App" 
      width={size}
      height={size}
      className="rounded-lg"
    />
  )
}

export function QRCodeAppButton({ empresaSlug, empresaNome }: QRCodeAppButtonProps) {
  const [open, setOpen] = useState(false)
  const [appUrl, setAppUrl] = useState<string>("")
  const [copied, setCopied] = useState(false)

  // Gerar URL quando o dialog abrir
  useEffect(() => {
    if (open && empresaSlug) {
      const baseUrl = typeof window !== "undefined" ? window.location.origin : ""
      const url = `${baseUrl}/app-vendas/login?empresa=${empresaSlug}`
      setAppUrl(url)
    }
  }, [open, empresaSlug])

  function copyToClipboard() {
    if (!appUrl) return
    navigator.clipboard.writeText(appUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function downloadQRCode() {
    if (!appUrl) return
    
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(appUrl)}&format=png&margin=10`
    
    const link = document.createElement("a")
    link.href = qrUrl
    link.download = `qrcode-app-${(empresaNome || "app").toLowerCase().replace(/\s+/g, "-")}.png`
    link.target = "_blank"
    link.click()
  }

  const hasEmpresa = !!empresaSlug

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <QrCode className="h-4 w-4" />
          QR Code
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5" />
            QR Code do App
          </DialogTitle>
          <DialogDescription>
            Escaneie o QR Code para acessar o App de Vendas
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col items-center gap-4 py-4">
          {/* QR Code */}
          {!hasEmpresa ? (
            <div className="w-64 h-64 bg-red-50 rounded-lg flex flex-col items-center justify-center gap-2 p-4">
              <AlertCircle className="h-8 w-8 text-red-500" />
              <span className="text-red-600 text-sm text-center">
                Empresa nao configurada.<br/>
                Verifique se voce esta logado corretamente.
              </span>
            </div>
          ) : appUrl ? (
            <div className="bg-white p-4 rounded-lg shadow-inner border">
              <QRCodeImage value={appUrl} size={256} />
            </div>
          ) : (
            <div className="w-64 h-64 bg-muted rounded-lg flex items-center justify-center">
              <span className="text-muted-foreground">Gerando QR Code...</span>
            </div>
          )}

          {/* Nome da empresa */}
          <p className="text-sm text-muted-foreground text-center">
            Escaneie o QR Code para acessar o<br />
            <strong className="text-foreground">{empresaNome || "App de Vendas"}</strong>
          </p>

          {/* Link */}
          <div className="w-full">
            <label className="text-xs text-muted-foreground mb-1 block">Link de acesso:</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={appUrl}
                readOnly
                id="qrcode-link"
                name="qrcode-link"
                aria-label="Link de acesso ao app"
                className="flex-1 px-3 py-2 text-sm bg-muted rounded-md border truncate"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={copyToClipboard}
                title="Copiar link"
                disabled={!appUrl}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Botoes */}
          <div className="flex gap-2 w-full">
            <Button 
              variant="outline" 
              className="flex-1 gap-2"
              onClick={downloadQRCode}
              disabled={!appUrl}
            >
              <Download className="h-4 w-4" />
              Baixar QR Code
            </Button>
            <Button 
              className="flex-1 gap-2"
              onClick={copyToClipboard}
              disabled={!appUrl}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  Copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar Link
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
