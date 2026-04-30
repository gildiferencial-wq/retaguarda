"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Upload, Loader2, Check, AlertCircle } from "lucide-react"
import { toast } from "sonner"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface ExportarProdutosButtonProps {
  totalProdutos: number
}

export default function ExportarProdutosButton({ totalProdutos }: ExportarProdutosButtonProps) {
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState("")
  const [erro, setErro] = useState<string | null>(null)

  const handleExportar = async () => {
    if (totalProdutos === 0) {
      toast.error("Nenhum produto cadastrado para exportar")
      return
    }

    setLoading(true)
    setSuccess(false)
    setErro(null)
    setProgress(10)
    setStatus("Conectando ao servidor...")

    try {
      setProgress(30)
      setStatus("Buscando produtos do banco de dados...")
      
      const response = await fetch("/api/inventario/exportar-produtos", {
        method: "POST",
      })

      setProgress(60)
      setStatus("Processando resposta...")

      if (!response.ok) {
        const text = await response.text()
        let errorMsg = "Erro desconhecido"
        try {
          const data = JSON.parse(text)
          errorMsg = data.error || text
        } catch {
          errorMsg = text || "Erro ao exportar produtos"
        }
        throw new Error(errorMsg)
      }

      setProgress(80)
      setStatus("Gerando arquivo Excel...")

      const blob = await response.blob()
      
      if (blob.size < 100) {
        throw new Error("Arquivo gerado esta vazio ou corrompido")
      }

      setProgress(90)
      setStatus("Preparando download...")

      const url = window.URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `produtos_inventario_${new Date().toISOString().split("T")[0]}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)

      setProgress(100)
      setStatus("Concluido!")
      setSuccess(true)
      toast.success(`${totalProdutos} produtos exportados!`, {
        description: "Verifique sua pasta de Downloads",
      })

      setTimeout(() => {
        setSuccess(false)
        setProgress(0)
        setStatus("")
      }, 3000)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Erro desconhecido"
      setErro(errorMessage)
      setProgress(0)
      setStatus("")
      toast.error("Falha na exportacao", { description: errorMessage })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      {erro && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}
      
      {loading && (
        <div className="space-y-2">
          <Progress value={progress} className="h-2" />
          <p className="text-sm text-muted-foreground">{status}</p>
        </div>
      )}
      
      <Button
        onClick={handleExportar}
        disabled={loading || totalProdutos === 0}
        className={success ? "bg-green-600 hover:bg-green-700" : "bg-green-700 hover:bg-green-800"}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Exportando...
          </>
        ) : success ? (
          <>
            <Check className="mr-2 h-4 w-4" />
            Exportado!
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" />
            Exportar Produtos
          </>
        )}
      </Button>
    </div>
  )
}
