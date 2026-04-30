"use client"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Share2, Copy, Check } from "lucide-react"

interface GerarLinkSuporteProps {
  open: boolean
  onClose: () => void
}

export function GerarLinkSuporteDialog({ open, onClose }: GerarLinkSuporteProps) {
  const [copiado, setCopiado] = useState(false)

  const linkSuporteRemoto = typeof window !== "undefined" ? `${window.location.origin}/suporte-remoto` : ""

  const mensagemWhatsApp = `Olá! Para iniciar o suporte remoto, acesse este link no seu computador:\n\n${linkSuporteRemoto}\n\nDepois me envie o código de 6 dígitos que aparecerá na tela.`

  const copiarLink = () => {
    navigator.clipboard.writeText(linkSuporteRemoto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const compartilharWhatsApp = () => {
    const urlWhatsApp = `https://wa.me/?text=${encodeURIComponent(mensagemWhatsApp)}`
    window.open(urlWhatsApp, "_blank")
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enviar Link de Suporte</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Compartilhe este link com o cliente para que ele possa gerar o código de acesso:
          </p>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={linkSuporteRemoto}
              readOnly
              className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-md bg-gray-50"
            />
            <Button onClick={copiarLink} size="sm" variant="outline">
              {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </Button>
          </div>

          <div className="pt-4 border-t">
            <Button onClick={compartilharWhatsApp} className="w-full bg-green-600 hover:bg-green-700 text-white">
              <Share2 className="w-4 h-4 mr-2" />
              Enviar via WhatsApp
            </Button>
          </div>

          <div className="bg-blue-50 rounded-lg p-3">
            <p className="text-xs text-blue-800">
              <strong>💡 Dica:</strong> O cliente não precisa ter o sistema instalado. Basta abrir o link no navegador!
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default GerarLinkSuporteDialog
