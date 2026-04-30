"use client"

import { useState, useEffect, useRef } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { User, X, FileText } from "lucide-react"

interface CpfNotaDialogProps {
  open: boolean
  onClose: () => void
  onConfirm: (cpfCnpj: string) => void
  onRemover: () => void
  cpfAtual?: string
}

function formatarCpfCnpj(valor: string): string {
  const nums = valor.replace(/\D/g, "")
  if (nums.length <= 11) {
    // CPF: 000.000.000-00
    return nums
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})$/, "$1-$2")
  } else {
    // CNPJ: 00.000.000/0000-00
    return nums
      .substring(0, 14)
      .replace(/(\d{2})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1/$2")
      .replace(/(\d{4})(\d{1,2})$/, "$1-$2")
  }
}

function validarCpf(cpf: string): boolean {
  const nums = cpf.replace(/\D/g, "")
  if (nums.length !== 11 || /^(\d)\1+$/.test(nums)) return false
  let soma = 0
  for (let i = 0; i < 9; i++) soma += parseInt(nums[i]) * (10 - i)
  let resto = (soma * 10) % 11
  if (resto === 10) resto = 0
  if (resto !== parseInt(nums[9])) return false
  soma = 0
  for (let i = 0; i < 10; i++) soma += parseInt(nums[i]) * (11 - i)
  resto = (soma * 10) % 11
  if (resto === 10) resto = 0
  return resto === parseInt(nums[10])
}

function validarCnpj(cnpj: string): boolean {
  const nums = cnpj.replace(/\D/g, "")
  if (nums.length !== 14 || /^(\d)\1+$/.test(nums)) return false
  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  let soma = 0
  for (let i = 0; i < 12; i++) soma += parseInt(nums[i]) * pesos1[i]
  let resto = soma % 11
  const dig1 = resto < 2 ? 0 : 11 - resto
  if (dig1 !== parseInt(nums[12])) return false
  soma = 0
  for (let i = 0; i < 13; i++) soma += parseInt(nums[i]) * pesos2[i]
  resto = soma % 11
  const dig2 = resto < 2 ? 0 : 11 - resto
  return dig2 === parseInt(nums[13])
}

export function CpfNotaDialog({ open, onClose, onConfirm, onRemover, cpfAtual }: CpfNotaDialogProps) {
  const [cpfCnpj, setCpfCnpj] = useState("")
  const [erro, setErro] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setCpfCnpj(cpfAtual || "")
      setErro("")
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open, cpfAtual])

  const handleChange = (valor: string) => {
    const nums = valor.replace(/\D/g, "")
    if (nums.length <= 14) {
      setCpfCnpj(formatarCpfCnpj(nums))
      setErro("")
    }
  }

  const handleConfirmar = () => {
    const nums = cpfCnpj.replace(/\D/g, "")
    if (nums.length === 0) {
      onRemover()
      onClose()
      return
    }
    if (nums.length === 11) {
      if (!validarCpf(nums)) {
        setErro("CPF invalido. Verifique os digitos.")
        return
      }
    } else if (nums.length === 14) {
      if (!validarCnpj(nums)) {
        setErro("CNPJ invalido. Verifique os digitos.")
        return
      }
    } else {
      setErro("Digite um CPF (11 digitos) ou CNPJ (14 digitos) valido.")
      return
    }
    onConfirm(nums)
    onClose()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault()
      handleConfirmar()
    } else if (e.key === "Escape") {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            CPF/CNPJ na Nota
          </DialogTitle>
          <DialogDescription>
            Informe o CPF ou CNPJ do cliente para incluir na nota fiscal (Cupom Fiscal Paulista)
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="cpfCnpj" className="text-sm font-medium">
              CPF ou CNPJ do Cliente
            </Label>
            <Input
              ref={inputRef}
              id="cpfCnpj"
              type="text"
              inputMode="numeric"
              placeholder="Digite o CPF ou CNPJ..."
              value={cpfCnpj}
              onChange={(e) => handleChange(e.target.value)}
              onKeyDown={handleKeyDown}
              className={`text-lg font-mono h-12 ${erro ? "border-destructive" : ""}`}
              autoComplete="off"
            />
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <p className="text-xs text-muted-foreground">
              Pressione ENTER para confirmar ou ESC para cancelar
            </p>
          </div>

          {cpfAtual && (
            <div className="flex items-center gap-2 p-3 bg-muted/50 rounded-lg">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">CPF/CNPJ atual: <strong className="font-mono">{formatarCpfCnpj(cpfAtual)}</strong></span>
            </div>
          )}

          <div className="flex gap-2 justify-end">
            {cpfAtual && (
              <Button
                variant="outline"
                onClick={() => { onRemover(); onClose() }}
                className="bg-transparent"
              >
                <X className="h-4 w-4 mr-1" />
                Remover CPF
              </Button>
            )}
            <Button variant="outline" onClick={onClose} className="bg-transparent">
              Cancelar
            </Button>
            <Button onClick={handleConfirmar}>
              Confirmar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
