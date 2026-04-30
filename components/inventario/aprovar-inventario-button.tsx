"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { CheckCircle, XCircle, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface AprovarInventarioButtonProps {
  inventarioId: number
}

export function AprovarInventarioButton({ inventarioId }: AprovarInventarioButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  const handleAprovar = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/inventario/aprovar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inventarioId }),
      })

      if (response.ok) {
        router.push("/inventario")
        router.refresh()
      } else {
        alert("Erro ao aprovar inventário")
      }
    } catch (error) {
      console.error("Erro:", error)
      alert("Erro ao aprovar inventário")
    } finally {
      setLoading(false)
    }
  }

  const handleRejeitar = async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/inventario/rejeitar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inventarioId }),
      })

      if (response.ok) {
        router.push("/inventario")
        router.refresh()
      } else {
        alert("Erro ao rejeitar inventário")
      }
    } catch (error) {
      console.error("Erro:", error)
      alert("Erro ao rejeitar inventário")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex gap-2">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="outline"
            className="text-red-600 border-red-600 hover:bg-red-50 bg-transparent"
            disabled={loading}
          >
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <XCircle className="w-4 h-4 mr-2" />}
            Rejeitar
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Rejeitar Inventário?</AlertDialogTitle>
            <AlertDialogDescription>
              O inventário será marcado como rejeitado e não será aplicado ao estoque.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleRejeitar} className="bg-red-600 hover:bg-red-700">
              Confirmar Rejeição
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button className="bg-green-600 hover:bg-green-700" disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
            Aprovar e Aplicar
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Aprovar e Aplicar Inventário?</AlertDialogTitle>
            <AlertDialogDescription>
              O sistema fará backup do estoque atual e aplicará as quantidades do inventário. Esta ação não pode ser
              desfeita automaticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleAprovar} className="bg-green-600 hover:bg-green-700">
              Confirmar Aprovação
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
