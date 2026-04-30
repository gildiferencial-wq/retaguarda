"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Lock, DollarSign, FileText, RefreshCw, Printer, BarChart3, LogOut, Settings, Shield, ClipboardList } from "lucide-react"
import { TravarCaixaDialog } from "./travar-caixa-dialog"
import { SangriaDialog } from "./sangria-dialog"
import { TrocaDialog } from "./troca-dialog"
import { ConfiguracoesPDVDialog } from "./configuracoes-pdv-dialog"

export function UtilitariosDialog({
  open,
  onClose,
  operador,
  caixa,
  onAtualizarCaixa,
}: {
  open: boolean
  onClose: () => void
  operador: any
  caixa: any
  onAtualizarCaixa: (caixa: any) => void
}) {
  const router = useRouter()
  const [showTravarCaixa, setShowTravarCaixa] = useState(false)
  const [showSangria, setShowSangria] = useState(false)
  const [showTroca, setShowTroca] = useState(false)
  const [showConfiguracoes, setShowConfiguracoes] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const cols = 2 // numero de colunas do grid

  // Resetar selecao quando abre o dialog
  useEffect(() => {
    if (open) {
      setSelectedIndex(0)
    }
  }, [open])

  const menuItems = [
    {
      icon: Lock,
      label: "Travar Caixa",
      onClick: () => setShowTravarCaixa(true),
      color: "text-orange-600",
    },
    {
      icon: DollarSign,
      label: "Sangria",
      onClick: () => setShowSangria(true),
      color: "text-red-600",
      requiresSupervisor: true,
    },
    {
      icon: FileText,
      label: "Fechamento de Caixa",
      onClick: () => router.push(`/caixa/fechamento?caixa_id=${caixa?.id}&modo=pdv`),
      color: "text-blue-600",
    },
    {
      icon: RefreshCw,
      label: "Geração de Trocas",
      onClick: () => setShowTroca(true),
      color: "text-purple-600",
    },
    {
      icon: Printer,
      label: "Reimprimir Último Cupom",
      onClick: () => alert("Reimprimindo último cupom..."),
      color: "text-green-600",
    },
    {
      icon: BarChart3,
      label: "Relatorio de Vendas",
      onClick: () => router.push("/relatorios/vendas"),
      color: "text-indigo-600",
    },
    {
      icon: ClipboardList,
      label: "Relatorio de Trocas",
      onClick: () => router.push("/relatorios/trocas"),
      color: "text-teal-600",
    },
    {
      icon: Settings,
      label: "Configuracoes PDV",
      onClick: () => setShowConfiguracoes(true),
      color: "text-slate-600",
    },
    {
      icon: Shield,
      label: "Certificado Digital",
      onClick: () => router.push("/configuracoes/certificado-digital"),
      color: "text-amber-600",
    },
    {
      icon: LogOut,
      label: "Sair",
      onClick: onClose,
      color: "text-gray-600",
    },
  ]

  // Navegacao por teclado
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!open || showTravarCaixa || showSangria || showTroca || showConfiguracoes) return
    
    const totalItems = menuItems.length
    let newIndex = selectedIndex
    
    switch (e.key) {
      case "ArrowRight":
        newIndex = selectedIndex < totalItems - 1 ? selectedIndex + 1 : selectedIndex
        e.preventDefault()
        break
      case "ArrowLeft":
        newIndex = selectedIndex > 0 ? selectedIndex - 1 : selectedIndex
        e.preventDefault()
        break
      case "ArrowDown":
        newIndex = selectedIndex + cols < totalItems ? selectedIndex + cols : selectedIndex
        e.preventDefault()
        break
      case "ArrowUp":
        newIndex = selectedIndex - cols >= 0 ? selectedIndex - cols : selectedIndex
        e.preventDefault()
        break
      case "Enter":
        e.preventDefault()
        // Executar acao do item selecionado
        menuItems[selectedIndex]?.onClick()
        return
    }
    setSelectedIndex(newIndex)
  }, [open, selectedIndex, showTravarCaixa, showSangria, showTroca, showConfiguracoes, cols])

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [handleKeyDown])

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Utilitários do PDV</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4 p-4">
            {menuItems.map((item, index) => {
              const Icon = item.icon
              const isSelected = selectedIndex === index
              return (
                <Button
                  key={index}
                  variant="outline"
                  className={`h-24 flex flex-col items-center justify-center gap-2 transition-all ${
                    isSelected 
                      ? "ring-2 ring-primary border-primary bg-primary/10 scale-[1.02] shadow-md" 
                      : "bg-transparent hover:bg-muted/50"
                  }`}
                  onClick={item.onClick}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onFocus={() => setSelectedIndex(index)}
                  tabIndex={isSelected ? 0 : -1}
                  ref={(el) => { if (isSelected && el) el.focus() }}
                >
                  <Icon className={`h-8 w-8 ${item.color}`} />
                  <span className="font-semibold">{item.label}</span>
                  {isSelected && <span className="text-xs text-muted-foreground">{'[Enter] para selecionar'}</span>}
                </Button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>

      {showTravarCaixa && (
        <TravarCaixaDialog
          open={showTravarCaixa}
          onClose={() => setShowTravarCaixa(false)}
          caixa={caixa}
          operador={operador}
          onSuccess={(caixaAtualizado) => {
            onAtualizarCaixa(caixaAtualizado)
            setShowTravarCaixa(false)
          }}
        />
      )}

      {showSangria && (
        <SangriaDialog
          open={showSangria}
          onClose={() => setShowSangria(false)}
          caixa={caixa}
          operador={operador}
          onSuccess={async () => {
            setShowSangria(false)
            // Buscar caixa atualizado do banco de dados
            const supabase = (await import("@/lib/supabase/client")).createClient()
            const { data: caixaAtualizado } = await supabase
              .from("caixas")
              .select("*")
              .eq("id", caixa.id)
              .single()
            if (caixaAtualizado) {
              onAtualizarCaixa(caixaAtualizado)
            }
          }}
        />
      )}

      {showTroca && (
        <TrocaDialog
          open={showTroca}
          onClose={() => setShowTroca(false)}
          empresaId={operador.empresa_id}
          caixaId={caixa?.id}
          operadorId={operador.id}
          onSuccess={() => setShowTroca(false)}
        />
      )}

      {showConfiguracoes && (
        <ConfiguracoesPDVDialog
          open={showConfiguracoes}
          onClose={() => setShowConfiguracoes(false)}
          empresaId={operador.empresa_id}
          empresaSlug={operador.empresas?.slug}
        />
      )}
    </>
  )
}
