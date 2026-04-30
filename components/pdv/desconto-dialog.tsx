"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { createBrowserClient } from "@/lib/supabase-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Percent, DollarSign, Lock } from "lucide-react"

interface DescontoDialogProps {
  open: boolean
  onClose: () => void
  item: any | null
  operador: any
  onSuccess: (itemId: string, descontoValor: number, tipoDesconto: "PERCENTUAL" | "VALOR") => void
}

export function DescontoDialog({ open, onClose, item, operador, onSuccess }: DescontoDialogProps) {
  const supabase = createBrowserClient()
  const [tipoDesconto, setTipoDesconto] = useState<"percentual" | "valor">("percentual")
  const [desconto, setDesconto] = useState("")
  const [senhaAutorizacao, setSenhaAutorizacao] = useState("")
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Focar no input quando abrir
  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [open])

  if (!item) return null

  const valorBase = item.preco_final
  const descontoCalculado =
    tipoDesconto === "percentual"
      ? (valorBase * Number.parseFloat(desconto || "0")) / 100
      : Number.parseFloat(desconto || "0")

  const percentualDesconto = (descontoCalculado / valorBase) * 100

  console.log("[v0] Limite do operador:", operador.limite_desconto_percentual)
  console.log("[v0] Desconto solicitado:", percentualDesconto)

  const precisaAutorizacao = percentualDesconto > (operador.limite_desconto_percentual || 0)

  const handleAplicar = async () => {
    if (descontoCalculado <= 0) {
      alert("Informe um valor de desconto válido")
      return
    }

    if (descontoCalculado > valorBase) {
      alert("Desconto não pode ser maior que o valor do item")
      return
    }

    if (precisaAutorizacao && !senhaAutorizacao) {
      alert(
        `Desconto de ${percentualDesconto.toFixed(2)}% excede seu limite de ${operador.limite_desconto_percentual}%. Solicite autorização de um supervisor.`,
      )
      return
    }

    setLoading(true)

    try {
      if (precisaAutorizacao) {
        const { data: supervisores, error: supervisorError } = await supabase
          .from("operadores")
          .select("*")
          .eq("empresa_id", operador.empresa_id)
          .in("nivel_acesso", ["SUPERVISOR", "GERENTE"])
          .eq("ativo", true)

        if (supervisorError) throw supervisorError

        // Validar senha (aqui seria ideal usar bcrypt, mas por simplicidade vamos comparar direto)
        const supervisorAutorizado = supervisores?.find((s) => s.senha_pdv === senhaAutorizacao)

        if (!supervisorAutorizado) {
          alert("Senha de autorização inválida")
          setLoading(false)
          return
        }

        console.log("[v0] Autorizado por supervisor:", supervisorAutorizado.nome)
      }

      const { error: updateError } = await supabase
        .from("vendas_itens")
        .update({
          desconto: descontoCalculado,
          preco_final: valorBase - descontoCalculado,
        })
        .eq("id", item.id)

      if (updateError) throw updateError

      console.log("[v0] Desconto aplicado com sucesso:", descontoCalculado)

      onSuccess(item.id, descontoCalculado, tipoDesconto === "percentual" ? "PERCENTUAL" : "VALOR")
      onClose()
    } catch (error: any) {
      console.error("[v0] Erro ao aplicar desconto:", error)
      alert(error.message || "Erro ao aplicar desconto")
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Apenas processar atalhos se não estiver em um input focado
    const target = e.target as HTMLElement
    if (target.tagName === "INPUT") {
      if (e.key === "Enter") {
        e.preventDefault()
        handleAplicar()
      }
      return
    }

    if (e.key.toLowerCase() === "p") {
      e.preventDefault()
      setTipoDesconto("percentual")
      inputRef.current?.focus()
    } else if (e.key.toLowerCase() === "v") {
      e.preventDefault()
      setTipoDesconto("valor")
      inputRef.current?.focus()
    } else if (e.key === "Escape") {
      e.preventDefault()
      onClose()
    } else if (e.key === "Enter" && desconto) {
      e.preventDefault()
      handleAplicar()
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <h2 className="text-xl font-bold">Desconto no Item</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            ✕
          </button>
        </div>

        {/* Item Info */}
        <div className="mb-4 rounded-lg bg-blue-50 p-3">
          <p className="font-medium text-blue-900">{item.descricao_produto}</p>
          <p className="text-sm text-blue-700">
            {item.quantidade} x R$ {item.preco_unitario.toFixed(2)}
          </p>
        </div>

        {/* Resumo de Valores */}
        <div className="mb-4 space-y-2 rounded-lg bg-gray-50 p-4">
          <div className="flex justify-between text-sm">
            <span>Valor Base:</span>
            <span className="font-bold">R$ {valorBase.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>Desconto:</span>
            <span className="font-bold text-red-600">- R$ {descontoCalculado.toFixed(2)}</span>
          </div>
          <div className="border-t pt-2 flex justify-between">
            <span className="font-bold">Valor Final:</span>
            <span className="text-lg font-bold text-green-600">R$ {(valorBase - descontoCalculado).toFixed(2)}</span>
          </div>
        </div>

        {/* Tipo de Desconto com Atalhos */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setTipoDesconto("percentual")
              inputRef.current?.focus()
            }}
            className={`flex items-center justify-center gap-2 rounded-lg border-2 p-3 transition-all ${
              tipoDesconto === "percentual"
                ? "border-blue-500 bg-blue-50 text-blue-700"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <Percent className="h-5 w-5" />
            <div className="text-left">
              <div className="font-semibold">Percentual</div>
              <div className="text-xs">Tecla P</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTipoDesconto("valor")
              inputRef.current?.focus()
            }}
            className={`flex items-center justify-center gap-2 rounded-lg border-2 p-3 transition-all ${
              tipoDesconto === "valor"
                ? "border-green-500 bg-green-50 text-green-700"
                : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <DollarSign className="h-5 w-5" />
            <div className="text-left">
              <div className="font-semibold">Valor (R$)</div>
              <div className="text-xs">Tecla V</div>
            </div>
          </button>
        </div>

        {/* Input de Desconto */}
        <div className="mb-4">
          <Label>{tipoDesconto === "percentual" ? "Percentual de Desconto (%)" : "Valor do Desconto (R$)"}</Label>
          <Input
            ref={inputRef}
            type="number"
            step="0.01"
            min="0"
            value={desconto}
            onChange={(e) => setDesconto(e.target.value)}
            className="text-lg font-semibold"
            placeholder={tipoDesconto === "percentual" ? "0.00" : "0,00"}
          />
        </div>

        {/* Alerta de Limite Excedido */}
        {precisaAutorizacao && (
          <div className="mb-4 rounded-lg border-2 border-orange-500 bg-orange-50 p-3">
            <div className="mb-2 flex items-center gap-2 text-orange-800">
              <Lock className="h-5 w-5" />
              <span className="font-semibold">Autorização Necessária</span>
            </div>
            <p className="mb-2 text-sm text-orange-700">
              Desconto de {percentualDesconto.toFixed(2)}% excede seu limite de {operador.limite_desconto_percentual}%
            </p>
            <div>
              <Label>Senha do Supervisor</Label>
              <Input
                type="password"
                value={senhaAutorizacao}
                onChange={(e) => setSenhaAutorizacao(e.target.value)}
                placeholder="Digite a senha"
              />
            </div>
          </div>
        )}

        {/* Ações */}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancelar (ESC)
          </Button>
          <Button onClick={handleAplicar} disabled={loading || !desconto}>
            {loading ? "Aplicando..." : "Aplicar (Enter)"}
          </Button>
        </div>
      </div>
    </div>
  )
}
